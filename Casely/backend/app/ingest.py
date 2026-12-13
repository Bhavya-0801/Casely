"""Document processing: text → chunks → AI extraction → merged case graph → refreshed brief."""

import json
import logging
import re
import threading
from datetime import datetime, timezone

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from . import llm, prompts
from .db import SessionLocal
from .models import Case, Chunk, Document, Entity, Event, Link
from .text import chunk, grounded, normalize, segments

log = logging.getLogger("casely.ingest")

ENTITY_TYPES = {"person", "organization", "phone", "account", "device", "vehicle", "place", "other"}
LINK_TYPES = {"transfer", "call", "message", "ownership", "access", "association", "other"}
CATEGORIES = {"communication", "digital", "financial", "physical", "legal", "other"}
IDENTIFIER_TYPES = {"phone", "account", "device", "vehicle"}

_case_locks: dict[str, threading.Lock] = {}
_locks_guard = threading.Lock()


def _case_lock(case_id: str) -> threading.Lock:
    with _locks_guard:
        return _case_locks.setdefault(case_id, threading.Lock())


def key(label: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", normalize(label)).strip()


def store_chunks(db: Session, doc: Document) -> None:
    db.execute(delete(Chunk).where(Chunk.document_id == doc.id))
    for i, c in enumerate(chunk(doc.text)):
        db.add(Chunk(case_id=doc.case_id, document_id=doc.id, seq=i, text=c))


def clear_derived(db: Session, doc: Document) -> None:
    """Remove links, events and entity references that came from this document."""
    db.execute(delete(Link).where(Link.doc_id == doc.id))
    db.execute(delete(Event).where(Event.doc_id == doc.id))
    for e in db.scalars(select(Entity).where(Entity.case_id == doc.case_id)).all():
        if doc.id in (e.doc_ids or []):
            e.doc_ids = [d for d in e.doc_ids if d != doc.id]
            if not e.doc_ids and e.origin != "manual":
                db.execute(delete(Link).where((Link.source_id == e.id) | (Link.target_id == e.id)))
                db.delete(e)


def _str(v, limit: int = 500) -> str:
    return (v if isinstance(v, str) else "" if v is None else str(v)).strip()[:limit]


_AT = re.compile(r"^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2}))?")


def _when(v) -> tuple[str, bool] | None:
    m = _AT.match(_str(v, 30))
    if not m:
        return None
    try:
        datetime.strptime(m.group(1), "%Y-%m-%d")
    except ValueError:
        return None
    if m.group(2):
        return f"{m.group(1)}T{m.group(2)}:{m.group(3)}", False
    return f"{m.group(1)}T00:00", True


def _amount(v) -> float | None:
    if isinstance(v, (int, float)):
        return float(v)
    s = re.sub(r"[^\d.]", "", _str(v, 40))
    try:
        return float(s) if s else None
    except ValueError:
        return None


def merge(db: Session, case: Case, doc: Document, data: dict) -> dict:
    """Merge one extraction result into the case. Items without a verifiable quote are dropped."""
    entities = db.scalars(select(Entity).where(Entity.case_id == case.id)).all()
    index: dict[str, Entity] = {}
    for e in entities:
        for name in [e.label, *(e.aliases or [])]:
            index.setdefault(key(name), e)

    counts = {"entities": 0, "links": 0, "events": 0, "dropped": 0}

    def resolve(label: str, type_hint: str = "other", create: bool = True) -> Entity | None:
        k = key(label)
        if not k:
            return None
        if k in index:
            return index[k]
        if not create:
            return None
        e = Entity(case_id=case.id, label=label[:200], type=type_hint, doc_ids=[doc.id], aliases=[], origin="ai")
        db.add(e)
        db.flush()
        index[k] = e
        counts["entities"] += 1
        return e

    owners: list[tuple[Entity, str]] = []
    for raw in data.get("entities") or []:
        if not isinstance(raw, dict):
            continue
        label = _str(raw.get("label"), 200)
        if not label or key(label) not in key(doc.text) and not grounded(label, doc.text):
            counts["dropped"] += 1
            continue
        etype = _str(raw.get("type"), 30).lower()
        etype = etype if etype in ENTITY_TYPES else "other"
        e = resolve(label, etype)
        if not e:
            continue
        if e.type == "other" and etype != "other":
            e.type = etype
        if doc.id not in (e.doc_ids or []):
            e.doc_ids = [*(e.doc_ids or []), doc.id]
        if not e.role:
            e.role = _str(raw.get("role"), 200)
        if not e.note:
            e.note = _str(raw.get("note"), 600)
        aliases = [a for a in (_str(x, 200) for x in raw.get("aliases") or []) if a and key(a) != key(e.label)]
        if aliases:
            e.aliases = sorted(set([*(e.aliases or []), *aliases]))
            for a in aliases:
                index.setdefault(key(a), e)
        owner = _str(raw.get("owner"), 200)
        if owner and e.type in IDENTIFIER_TYPES:
            owners.append((e, owner))

    existing_links = {
        (l.source_id, l.target_id, l.type, l.amount, l.occurred_at)
        for l in db.scalars(select(Link).where(Link.case_id == case.id)).all()
    }

    def add_link(**kw) -> None:
        sig = (kw["source_id"], kw["target_id"], kw["type"], kw.get("amount"), kw.get("occurred_at"))
        if sig in existing_links or kw["source_id"] == kw["target_id"]:
            return
        existing_links.add(sig)
        db.add(Link(case_id=case.id, doc_id=doc.id, origin="ai", **kw))
        counts["links"] += 1

    for ident, owner_label in owners:
        owner = resolve(owner_label, "person", create=key(owner_label) in key(doc.text))
        if not owner or owner.id == ident.id:
            continue
        ident.owner_id = ident.owner_id or owner.id
        add_link(
            source_id=owner.id,
            target_id=ident.id,
            type="ownership",
            label={"phone": "subscriber", "account": "account holder", "vehicle": "registered owner", "device": "issued to"}.get(ident.type, "holds"),
            basis=f"{doc.kind or doc.filename}",
            caveat="Records who the identifier is registered or issued to, not who used it.",
            classification="documented",
        )

    for raw in data.get("links") or []:
        if not isinstance(raw, dict):
            continue
        if not grounded(_str(raw.get("quote"), 600), doc.text):
            counts["dropped"] += 1
            continue
        ltype = _str(raw.get("type"), 30).lower()
        ltype = ltype if ltype in LINK_TYPES else "other"
        src = resolve(_str(raw.get("source"), 200), "other")
        tgt = resolve(_str(raw.get("target"), 200), "other")
        if not src or not tgt:
            counts["dropped"] += 1
            continue
        for e in (src, tgt):
            if doc.id not in (e.doc_ids or []):
                e.doc_ids = [*(e.doc_ids or []), doc.id]
        when = _when(raw.get("occurred_at"))
        cls = _str(raw.get("classification"), 20).lower()
        dur = raw.get("duration_seconds")
        add_link(
            source_id=src.id,
            target_id=tgt.id,
            type=ltype,
            label=_str(raw.get("label"), 200),
            amount=_amount(raw.get("amount")) if ltype == "transfer" else None,
            occurred_at=when[0] if when and not when[1] else (when[0][:10] if when else None),
            duration_seconds=int(dur) if isinstance(dur, (int, float)) and dur >= 0 else None,
            basis=_str(raw.get("basis"), 500),
            caveat=_str(raw.get("caveat"), 500),
            classification=cls if cls in {"documented", "testimony", "inferred"} else "documented",
        )

    existing_events = {(ev.at, key(ev.title)) for ev in db.scalars(select(Event).where(Event.case_id == case.id)).all()}
    for raw in data.get("events") or []:
        if not isinstance(raw, dict):
            continue
        when = _when(raw.get("at"))
        title = _str(raw.get("title"), 300)
        if not when or not title or not grounded(_str(raw.get("quote"), 600), doc.text):
            counts["dropped"] += 1
            continue
        if (when[0], key(title)) in existing_events:
            continue
        existing_events.add((when[0], key(title)))
        end = _when(raw.get("end"))
        cat = _str(raw.get("category"), 20).lower()
        ids = []
        for label in raw.get("entities") or []:
            e = resolve(_str(label, 200), create=False)
            if e and e.id not in ids:
                ids.append(e.id)
        db.add(
            Event(
                case_id=case.id,
                doc_id=doc.id,
                at=when[0],
                date_only=when[1],
                end_at=end[0] if end and not end[1] else None,
                category=cat if cat in CATEGORIES else "other",
                title=title,
                detail=_str(raw.get("detail"), 600),
                basis="testimony" if _str(raw.get("basis")).lower() == "testimony" else "record",
                entity_ids=ids,
                origin="ai",
            )
        )
        counts["events"] += 1

    meta = data.get("document") or {}
    if isinstance(meta, dict):
        doc.kind = doc.kind or _str(meta.get("kind"), 120)
        ref = _str(meta.get("ref"), 120)
        doc.ref = doc.ref or (ref if ref and grounded(ref, doc.text) else "")
        doc.summary = doc.summary or _str(meta.get("summary"), 400)
    return counts


def _known(db: Session, case_id: str) -> str:
    rows = db.scalars(select(Entity).where(Entity.case_id == case_id)).all()
    return "\n".join(f"- {e.label} ({e.type})" for e in rows[:200]) or "(none yet)"


def process_document(doc_id: str) -> None:
    """Runs in the background after upload."""
    db = SessionLocal()
    try:
        doc = db.get(Document, doc_id)
        if not doc:
            return
        lock = _case_lock(doc.case_id)
        with lock:
            doc.status, doc.error = "processing", ""
            db.commit()
            case = db.get(Case, doc.case_id)
            clear_derived(db, doc)
            store_chunks(db, doc)
            db.commit()

            if not doc.text.strip():
                doc.status, doc.error = "failed", "No readable text was found. Scanned PDFs need OCR before upload."
                db.commit()
                return
            if not llm.available():
                doc.status, doc.error = "stored", "AI extraction is not configured on the server."
                db.commit()
                return

            totals = {"entities": 0, "links": 0, "events": 0, "dropped": 0}
            parts = segments(doc.text)
            for i, part in enumerate(parts):
                user = (
                    f"KNOWN ENTITIES in this case:\n{_known(db, case.id)}\n\n"
                    f"DOCUMENT {doc.filename} (part {i + 1} of {len(parts)}):\n<<<\n{part}\n>>>"
                )
                data = llm.chat_json(prompts.EXTRACT, user, max_tokens=8000)
                for k, v in merge(db, case, doc, data).items():
                    totals[k] += v
                db.commit()
            doc.counts = totals
            doc.status = "ready"
            db.commit()
        try:
            refresh_brief(db, case)
        except Exception:  # noqa: BLE001
            log.exception("Brief refresh failed for case %s", case.id)
    except llm.AIError as e:
        db.rollback()
        _fail(db, doc_id, f"AI extraction failed: {e}")
    except Exception:  # noqa: BLE001
        log.exception("Processing failed for document %s", doc_id)
        db.rollback()
        _fail(db, doc_id, "Processing failed unexpectedly. Try again.")
    finally:
        db.close()


def _fail(db: Session, doc_id: str, message: str) -> None:
    doc = db.get(Document, doc_id)
    if doc:
        doc.status, doc.error = "failed", message[:500]
        db.commit()


def case_record(db: Session, case: Case, limit: int = 120) -> str:
    """Compact text form of the structured case, for prompts."""
    docs = db.scalars(select(Document).where(Document.case_id == case.id).order_by(Document.seq)).all()
    dmap = {d.id: f"D{d.seq}" for d in docs}
    ents = db.scalars(select(Entity).where(Entity.case_id == case.id)).all()
    emap = {e.id: e.label for e in ents}
    links = db.scalars(select(Link).where(Link.case_id == case.id)).all()
    events = db.scalars(select(Event).where(Event.case_id == case.id).order_by(Event.at)).all()
    out = [f"CASE {case.ref}: {case.title}. {case.category}. {case.location}."]
    if case.reported_loss:
        out.append(f"Reported loss: {case.reported_loss:,.0f} {case.currency}")
    out.append("\nDOCUMENTS:")
    out += [f"{dmap[d.id]} {d.filename} | {d.kind} | ref {d.ref or '-'} | {d.summary}" for d in docs]
    out.append("\nENTITIES:")
    out += [
        f"- {e.label} ({e.type}){' · ' + e.role if e.role else ''}{' · owned by ' + emap.get(e.owner_id, '') if e.owner_id else ''}"
        for e in ents[:limit]
    ]
    out.append("\nLINKS:")
    for l in links[:limit]:
        extra = []
        if l.amount is not None:
            extra.append(f"amount {l.amount:,.0f}")
        if l.occurred_at:
            extra.append(l.occurred_at)
        if l.duration_seconds:
            extra.append(f"{l.duration_seconds}s")
        out.append(
            f"- {emap.get(l.source_id)} -[{l.type}{': ' + l.label if l.label else ''}]-> {emap.get(l.target_id)}"
            f"{' (' + ', '.join(extra) + ')' if extra else ''} [{l.classification}, {dmap.get(l.doc_id, '-')}]"
        )
    out.append("\nEVENTS (local time):")
    for ev in events[:limit * 2]:
        t = ev.at[:10] if ev.date_only else ev.at.replace("T", " ")
        end = f"–{ev.end_at[11:16]}" if ev.end_at else ""
        out.append(f"- {t}{end} [{ev.category}{', testimony' if ev.basis == 'testimony' else ''}] {ev.title} ({dmap.get(ev.doc_id, '-')})")
    return "\n".join(out)


def refresh_brief(db: Session, case: Case) -> None:
    if not llm.available():
        return
    docs = {f"D{d.seq}" for d in db.scalars(select(Document).where(Document.case_id == case.id)).all()}
    if not docs:
        case.brief = {}
        db.commit()
        return
    data = llm.chat_json(prompts.BRIEF, case_record(db, case), max_tokens=3000)
    findings = []
    for f in data.get("findings") or []:
        if isinstance(f, dict) and _str(f.get("text")):
            refs = [d for d in (f.get("docs") or []) if isinstance(d, str) and d in docs]
            findings.append({"text": _str(f["text"], 500), "docs": refs})
    questions = [_str(q, 400) for q in data.get("open_questions") or [] if _str(q)]
    summary = _str(data.get("summary"), 1500)
    if summary:
        case.summary = summary
    case.brief = {"findings": findings[:8], "open_questions": questions[:8]}
    case.brief_updated_at = datetime.now(timezone.utc)
    db.commit()


def resume_pending() -> None:
    """After a restart, pick up documents that were mid-processing."""
    db = SessionLocal()
    try:
        ids = db.scalars(select(Document.id).where(Document.status.in_(["queued", "processing"]))).all()
    finally:
        db.close()
    for doc_id in ids:
        threading.Thread(target=process_document, args=(doc_id,), daemon=True).start()


def dumps(o) -> str:
    return json.dumps(o, ensure_ascii=False)
