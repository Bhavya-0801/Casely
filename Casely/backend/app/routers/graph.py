from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .. import audit, serialize
from ..db import get_db
from ..ingest import ENTITY_TYPES
from ..models import Entity, Event, Link, User
from ..security import current_user
from .cases import get_case

router = APIRouter(prefix="/api/cases/{case_id}", tags=["graph"])


class EntityIn(BaseModel):
    label: str = Field(min_length=1, max_length=200)
    type: str = Field(default="other")
    role: str = Field(default="", max_length=200)
    note: str = Field(default="", max_length=2000)


class EntityPatch(BaseModel):
    label: str | None = Field(default=None, min_length=1, max_length=200)
    type: str | None = None
    role: str | None = Field(default=None, max_length=200)
    note: str | None = Field(default=None, max_length=2000)


def _entity(db: Session, case_id: str, eid: str) -> Entity:
    e = db.get(Entity, eid)
    if not e or e.case_id != case_id:
        raise HTTPException(404, "Entity not found")
    return e


@router.post("/entities", status_code=201)
def add_entity(case_id: str, body: EntityIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    if body.type not in ENTITY_TYPES:
        raise HTTPException(422, "Unknown entity type")
    e = Entity(case_id=case.id, origin="manual", aliases=[], doc_ids=[], **body.model_dump())
    db.add(e)
    db.commit()
    audit.record(db, action="entity.added", target=e.label, case_id=case.id, user=user)
    return {"entity": serialize.entity(e)}


@router.patch("/entities/{eid}")
def edit_entity(case_id: str, eid: str, body: EntityPatch, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    e = _entity(db, case.id, eid)
    changes = body.model_dump(exclude_unset=True)
    if "type" in changes and changes["type"] not in ENTITY_TYPES:
        raise HTTPException(422, "Unknown entity type")
    old = e.label
    for k, v in changes.items():
        setattr(e, k, v)
    if "label" in changes and old != e.label and old not in (e.aliases or []):
        e.aliases = [*(e.aliases or []), old]
    db.commit()
    audit.record(db, action="entity.edited", target=f"{e.label}: {', '.join(changes)}", case_id=case.id, user=user)
    return {"entity": serialize.entity(e)}


@router.delete("/entities/{eid}")
def delete_entity(case_id: str, eid: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    e = _entity(db, case.id, eid)
    db.execute(delete(Link).where((Link.source_id == e.id) | (Link.target_id == e.id)))
    for ev in db.scalars(select(Event).where(Event.case_id == case.id)).all():
        if e.id in (ev.entity_ids or []):
            ev.entity_ids = [x for x in ev.entity_ids if x != e.id]
    for other in db.scalars(select(Entity).where(Entity.case_id == case.id, Entity.owner_id == e.id)).all():
        other.owner_id = None
    db.delete(e)
    db.commit()
    audit.record(db, action="entity.deleted", target=e.label, case_id=case.id, user=user)
    return {"ok": True}


@router.delete("/links/{lid}")
def delete_link(case_id: str, lid: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    l = db.get(Link, lid)
    if not l or l.case_id != case.id:
        raise HTTPException(404, "Link not found")
    db.delete(l)
    db.commit()
    audit.record(db, action="link.deleted", target=f"{l.type} {l.label}", case_id=case.id, user=user)
    return {"ok": True}


@router.delete("/events/{evid}")
def delete_event(case_id: str, evid: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    ev = db.get(Event, evid)
    if not ev or ev.case_id != case.id:
        raise HTTPException(404, "Event not found")
    db.delete(ev)
    db.commit()
    audit.record(db, action="event.deleted", target=f"{ev.at} {ev.title}", case_id=case.id, user=user)
    return {"ok": True}
