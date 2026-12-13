"""Plain-dict views of models for API responses. Never includes password hashes, tokens or file bytes."""

from datetime import datetime

from .models import AuditEntry, Case, Document, Entity, Event, Link, User


def iso(dt: datetime | None) -> str | None:
    return dt.isoformat() if dt else None


def user(u: User) -> dict:
    return {"id": u.id, "email": u.email, "name": u.name, "created_at": iso(u.created_at)}


def case_summary(c: Case, counts: dict | None = None) -> dict:
    return {
        "id": c.id,
        "ref": c.ref,
        "title": c.title,
        "category": c.category,
        "location": c.location,
        "status": c.status,
        "summary": c.summary,
        "reported_loss": c.reported_loss,
        "currency": c.currency,
        "is_sample": c.is_sample,
        "created_at": iso(c.created_at),
        "updated_at": iso(c.updated_at),
        "counts": counts or {},
    }


def document(d: Document, with_text: bool = False) -> dict:
    out = {
        "id": d.id,
        "code": f"D{d.seq}",
        "seq": d.seq,
        "filename": d.filename,
        "kind": d.kind,
        "ref": d.ref,
        "summary": d.summary,
        "mime": d.mime,
        "size": d.size,
        "sha256": d.sha256,
        "status": d.status,
        "error": d.error,
        "counts": d.counts or {},
        "created_at": iso(d.created_at),
    }
    if with_text:
        out["text"] = d.text
    return out


def entity(e: Entity) -> dict:
    return {
        "id": e.id,
        "label": e.label,
        "type": e.type,
        "role": e.role,
        "note": e.note,
        "owner_id": e.owner_id,
        "aliases": e.aliases or [],
        "doc_ids": e.doc_ids or [],
        "origin": e.origin,
    }


def link(l: Link) -> dict:
    return {
        "id": l.id,
        "source": l.source_id,
        "target": l.target_id,
        "type": l.type,
        "label": l.label,
        "amount": l.amount,
        "occurred_at": l.occurred_at,
        "duration_seconds": l.duration_seconds,
        "basis": l.basis,
        "caveat": l.caveat,
        "classification": l.classification,
        "doc_id": l.doc_id,
        "origin": l.origin,
    }


def event(e: Event) -> dict:
    return {
        "id": e.id,
        "at": e.at,
        "end": e.end_at,
        "date_only": e.date_only,
        "category": e.category,
        "title": e.title,
        "detail": e.detail,
        "basis": e.basis,
        "entities": e.entity_ids or [],
        "doc_id": e.doc_id,
        "origin": e.origin,
    }


def audit(a: AuditEntry) -> dict:
    return {"id": a.id, "at": iso(a.at), "actor": a.actor, "action": a.action, "target": a.target, "hash": a.hash}
