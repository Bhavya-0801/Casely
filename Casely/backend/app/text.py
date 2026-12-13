"""Turning uploaded files into text, chunks, and checks that quotes really appear in them."""

import io
import re
import unicodedata

SUPPORTED = {
    ".txt": "text/plain",
    ".md": "text/markdown",
    ".csv": "text/csv",
    ".tsv": "text/tab-separated-values",
    ".log": "text/plain",
    ".json": "application/json",
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


class UnsupportedFile(Exception):
    pass


def extension(filename: str) -> str:
    m = re.search(r"\.[A-Za-z0-9]+$", filename or "")
    return m.group(0).lower() if m else ""


def extract_text(filename: str, data: bytes) -> str:
    ext = extension(filename)
    if ext not in SUPPORTED:
        raise UnsupportedFile(f"{ext or 'This file type'} is not supported. Upload PDF, DOCX, TXT, CSV, MD or JSON.")
    if ext == ".pdf":
        from pypdf import PdfReader

        try:
            reader = PdfReader(io.BytesIO(data))
            pages = [(p.extract_text() or "") for p in reader.pages]
        except Exception as e:  # noqa: BLE001
            raise UnsupportedFile("The PDF could not be read. It may be encrypted or damaged.") from e
        text = "\n\n".join(pages)
    elif ext == ".docx":
        import docx

        try:
            d = docx.Document(io.BytesIO(data))
        except Exception as e:  # noqa: BLE001
            raise UnsupportedFile("The Word file could not be read.") from e
        parts = [p.text for p in d.paragraphs]
        for table in d.tables:
            for row in table.rows:
                parts.append(" | ".join(c.text for c in row.cells))
        text = "\n".join(parts)
    else:
        if data.startswith(b"\xff\xfe") or data.startswith(b"\xfe\xff"):
            text = data.decode("utf-16", errors="replace")
        else:
            text = data.decode("utf-8-sig", errors="replace")
    text = text.replace("\r\n", "\n").replace("\x00", "")
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{4,}", "\n\n\n", text)
    return text.strip()


def chunk(text: str, size: int = 1200, overlap: int = 150) -> list[str]:
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks: list[str] = []
    buf = ""
    for p in paras:
        while len(p) > size:
            head, p = p[:size], p[size - overlap:]
            if buf:
                chunks.append(buf)
                buf = ""
            chunks.append(head)
        if len(buf) + len(p) + 2 > size and buf:
            chunks.append(buf)
            buf = buf[-overlap:] + "\n" + p if overlap else p
        else:
            buf = f"{buf}\n\n{p}" if buf else p
    if buf:
        chunks.append(buf)
    return chunks


def segments(text: str, size: int = 14000) -> list[str]:
    """Large pieces for extraction calls, split on paragraph boundaries."""
    if len(text) <= size:
        return [text]
    out, buf = [], ""
    for p in re.split(r"(\n\s*\n)", text):
        if len(buf) + len(p) > size and buf:
            out.append(buf)
            buf = ""
        buf += p
    if buf:
        out.append(buf)
    return out


_TRANS = str.maketrans({"‘": "'", "’": "'", "“": '"', "”": '"', "–": "-", "—": "-", "₹": "rs "})


def normalize(s: str) -> str:
    s = unicodedata.normalize("NFKC", s or "").translate(_TRANS).lower()
    return re.sub(r"\s+", " ", s).strip()


def tokens(s: str) -> list[str]:
    return re.findall(r"[a-z0-9]+(?:[-.:][a-z0-9]+)*", normalize(s))


def grounded(quote: str, text: str) -> bool:
    """True if the quote appears in the text, allowing for small formatting differences."""
    q = normalize(quote).strip(" .\"'")
    if len(q) < 4:
        return False
    t = normalize(text)
    if q in t:
        return True
    qt = [w for w in tokens(q) if len(w) > 2]
    if len(qt) < 3:
        return False
    tt = set(tokens(t))
    return sum(w in tt for w in qt) / len(qt) >= 0.85


def best_line(quote: str, text: str) -> str:
    """The line of the document that best matches a quote, for display."""
    qt = set(w for w in tokens(quote) if len(w) > 2)
    best, score = "", 0.0
    for line in text.split("\n"):
        lt = set(tokens(line))
        if not lt:
            continue
        s = len(qt & lt) / (len(qt) or 1)
        if s > score:
            best, score = line.strip(), s
    return best
