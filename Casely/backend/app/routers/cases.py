import threading

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import audit, ingest, llm, serialize
from ..db import get_db
from ..models import AuditEntry, Case, Document, Entity, Event, Link, User
from ..security import current_user, limit

router = APIRouter(prefix="/api/cases", tags=["cases"])


def get_case(db: Session, user: User, case_id: str) -> Case:
    case = db.get(Case, case_id)
    if not case or case.owner_id != user.id:
        raise HTTPException(404, "Case not found")
    return case


def _counts(db: Session, case_ids: list[str]) -> dict[str, dict]:
    out: dict[str, dict] = {cid: {"documents": 0, "entities": 0, "events": 0} for cid in case_ids}
    for model, name in ((Document, "documents"), (Entity, "entities"), (Event, "events")):
        for cid, n in db.execute(select(model.case_id, func.count()).where(model.case_id.in_(case_ids)).group_by(model.case_id)):
            out[cid][name] = n
    return out


@router.get("")
def list_cases(user: User = Depends(current_user), db: Session = Depends(get_db)):
    cases = db.scalars(select(Case).where(Case.owner_id == user.id).order_by(Case.updated_at.desc())).all()
    counts = _counts(db, [c.id for c in cases])
    return {"cases": [serialize.case_summary(c, counts[c.id]) for c in cases]}


class CaseIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    ref: str = Field(default="", max_length=60)
    category: str = Field(default="", max_length=200)
    location: str = Field(default="", max_length=200)
    summary: str = Field(default="", max_length=4000)
    reported_loss: float | None = Field(default=None, ge=0)
    currency: str = Field(default="INR", max_length=8)


class CasePatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    ref: str | None = Field(default=None, max_length=60)
    category: str | None = Field(default=None, max_length=200)
    location: str | None = Field(default=None, max_length=200)
    summary: str | None = Field(default=None, max_length=4000)
    status: str | None = Field(default=None, pattern="^(open|closed)$")
    reported_loss: float | None = Field(default=None, ge=0)
    currency: str | None = Field(default=None, max_length=8)


@router.post("", status_code=201)
def create_case(body: CaseIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    n = db.scalar(select(func.count()).select_from(Case).where(Case.owner_id == user.id)) or 0
    case = Case(owner_id=user.id, **body.model_dump())
    case.ref = body.ref.strip() or f"CAS-{n + 1:04d}"
    case.currency = (body.currency or "INR").upper()
    db.add(case)
    db.commit()
    audit.record(db, action="case.created", target=f"{case.ref} · {case.title}", case_id=case.id, user=user)
    return {"case": serialize.case_summary(case, {"documents": 0, "entities": 0, "events": 0})}


@router.get("/{case_id}")
def get_full_case(case_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    docs = db.scalars(select(Document).where(Document.case_id == case.id).order_by(Document.seq)).all()
    ents = db.scalars(select(Entity).where(Entity.case_id == case.id).order_by(Entity.label)).all()
    links = db.scalars(select(Link).where(Link.case_id == case.id)).all()
    events = db.scalars(select(Event).where(Event.case_id == case.id).order_by(Event.at)).all()
    return {
        "case": {
            **serialize.case_summary(case),
            "brief": case.brief or {},
            "brief_updated_at": serialize.iso(case.brief_updated_at),
        },
        "documents": [serialize.document(d) for d in docs],
        "entities": [serialize.entity(e) for e in ents],
        "links": [serialize.link(l) for l in links],
        "events": [serialize.event(e) for e in events],
        "ai_enabled": llm.available(),
    }


@router.patch("/{case_id}")
def update_case(case_id: str, body: CasePatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    changes = body.model_dump(exclude_unset=True)
    for k, v in changes.items():
        setattr(case, k, v.upper() if k == "currency" and v else v)
    db.commit()
    audit.record(db, action="case.updated", target=", ".join(changes) or "no changes", case_id=case.id, user=user)
    return {"case": serialize.case_summary(case)}


@router.delete("/{case_id}")
def delete_case(case_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    audit.record(db, action="case.deleted", target=f"{case.ref} · {case.title}", user=user)
    db.delete(case)
    db.commit()
    return {"ok": True}


@router.post("/{case_id}/brief")
def regenerate_brief(case_id: str, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    if not llm.available():
        raise HTTPException(503, "AI is not configured on the server.")
    limit(request, "brief", 10, 3600, extra=user.id)
    try:
        ingest.refresh_brief(db, case)
    except llm.AIError as e:
        raise HTTPException(502, f"The AI service failed: {e}") from e
    audit.record(db, action="brief.generated", case_id=case.id, user=user)
    return {"brief": case.brief, "summary": case.summary, "brief_updated_at": serialize.iso(case.brief_updated_at)}


@router.get("/{case_id}/activity")
def case_activity(case_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    chain = f"case:{case.id}"
    rows = db.scalars(select(AuditEntry).where(AuditEntry.chain == chain).order_by(AuditEntry.id.desc()).limit(300)).all()
    return {"entries": [serialize.audit(a) for a in rows], "verification": audit.verify(db, chain)}


CLIENT_ACTIONS = {"report.printed": "Printed report", "report.exported": "Exported report"}


class ActivityIn(BaseModel):
    action: str
    target: str = Field(default="", max_length=300)


@router.post("/{case_id}/activity", status_code=201)
def log_client_activity(case_id: str, body: ActivityIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    if body.action not in CLIENT_ACTIONS:
        raise HTTPException(400, "Unknown action")
    audit.record(db, action=body.action, target=body.target, case_id=case.id, user=user)
    return {"ok": True}


def start_processing(doc_id: str) -> None:
    threading.Thread(target=ingest.process_document, args=(doc_id,), daemon=True).start()
