import re
from urllib.parse import quote

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, undefer

from .. import audit, ingest, serialize
from ..config import get_settings
from ..db import get_db
from ..models import Document, User
from ..security import current_user, limit, sha256
from ..text import SUPPORTED, UnsupportedFile, extension, extract_text
from .cases import get_case, start_processing

router = APIRouter(prefix="/api/cases/{case_id}/documents", tags=["documents"])
settings = get_settings()
MAX_FILES = 10


def _clean_name(name: str) -> str:
    name = re.sub(r"[\\/\x00-\x1f]", "_", name or "document").strip() or "document"
    return name[-200:]


@router.post("", status_code=201)
async def upload(case_id: str, request: Request, files: list[UploadFile] = File(...), user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    limit(request, "upload", 60, 3600, extra=user.id)
    if len(files) > MAX_FILES:
        raise HTTPException(400, f"Upload up to {MAX_FILES} files at a time.")
    max_bytes = settings.max_upload_mb * 1024 * 1024
    seq = db.scalar(select(func.max(Document.seq)).where(Document.case_id == case.id)) or 0
    created, skipped = [], []
    for f in files:
        name = _clean_name(f.filename)
        data = await f.read(max_bytes + 1)
        if len(data) > max_bytes:
            skipped.append({"filename": name, "reason": f"Larger than {settings.max_upload_mb} MB."})
            continue
        if not data:
            skipped.append({"filename": name, "reason": "The file is empty."})
            continue
        digest = sha256(data)
        dup = db.scalar(select(Document).where(Document.case_id == case.id, Document.sha256 == digest))
        if dup:
            skipped.append({"filename": name, "reason": f"Already in this case as D{dup.seq} ({dup.filename})."})
            continue
        try:
            text = extract_text(name, data)
        except UnsupportedFile as e:
            skipped.append({"filename": name, "reason": str(e)})
            continue
        seq += 1
        doc = Document(
            case_id=case.id, seq=seq, filename=name, mime=SUPPORTED[extension(name)], size=len(data),
            sha256=digest, text=text, content=data, status="queued", uploaded_by=user.id,
        )
        db.add(doc)
        db.commit()
        audit.record(db, action="document.uploaded", target=f"D{doc.seq} {name} · sha256 {digest}", case_id=case.id, user=user)
        created.append(doc)
    for doc in created:
        start_processing(doc.id)
    return {"documents": [serialize.document(d) for d in created], "skipped": skipped}


def _doc(db: Session, case_id: str, doc_id: str) -> Document:
    doc = db.get(Document, doc_id)
    if not doc or doc.case_id != case_id:
        raise HTTPException(404, "Document not found")
    return doc


@router.get("/{doc_id}")
def read(case_id: str, doc_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    doc = _doc(db, case.id, doc_id)
    audit.record(db, action="document.viewed", target=f"D{doc.seq} {doc.filename}", case_id=case.id, user=user)
    return {"document": serialize.document(doc, with_text=True)}


@router.get("/{doc_id}/download")
def download(case_id: str, doc_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    doc = db.scalar(select(Document).options(undefer(Document.content)).where(Document.id == doc_id, Document.case_id == case.id))
    if not doc:
        raise HTTPException(404, "Document not found")
    if sha256(doc.content) != doc.sha256:
        raise HTTPException(409, "Integrity check failed: the stored file no longer matches its recorded SHA-256.")
    audit.record(db, action="document.downloaded", target=f"D{doc.seq} {doc.filename}", case_id=case.id, user=user)
    return Response(
        content=doc.content,
        media_type=doc.mime,
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(doc.filename)}",
            "X-Content-SHA256": doc.sha256,
            "Cache-Control": "no-store",
        },
    )


@router.post("/{doc_id}/reprocess")
def reprocess(case_id: str, doc_id: str, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    limit(request, "reprocess", 20, 3600, extra=user.id)
    doc = _doc(db, case.id, doc_id)
    if doc.status in ("queued", "processing"):
        raise HTTPException(409, "This document is already being processed.")
    doc.status, doc.error = "queued", ""
    db.commit()
    audit.record(db, action="document.reprocessed", target=f"D{doc.seq} {doc.filename}", case_id=case.id, user=user)
    start_processing(doc.id)
    return {"document": serialize.document(doc)}


@router.delete("/{doc_id}")
def remove(case_id: str, doc_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    doc = _doc(db, case.id, doc_id)
    if doc.status == "processing":
        raise HTTPException(409, "Wait for processing to finish before deleting.")
    ingest.clear_derived(db, doc)
    db.delete(doc)
    db.commit()
    audit.record(db, action="document.deleted", target=f"D{doc.seq} {doc.filename} · sha256 {doc.sha256}", case_id=case.id, user=user)
    return {"ok": True}
