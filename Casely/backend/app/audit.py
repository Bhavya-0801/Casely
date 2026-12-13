"""Tamper-evident activity log.

Each case (and each account) has its own chain. An entry's hash is
SHA-256(previous hash | chain | timestamp | actor | action | target), so editing,
deleting or reordering any past entry breaks every hash after it.
"""

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import AuditEntry, now
from .security import sha256


def _genesis(chain: str) -> str:
    return sha256(f"casely-genesis:{chain}")


def _ts(dt: datetime) -> str:
    if dt.tzinfo:
        dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt.isoformat(timespec="seconds")


def _digest(prev: str, e: AuditEntry) -> str:
    return sha256("|".join([prev, e.chain, _ts(e.at), e.actor, e.action, e.target]))


def record(db: Session, *, action: str, target: str = "", case_id: str | None = None, user=None, commit: bool = True) -> AuditEntry:
    chain = f"case:{case_id}" if case_id else f"user:{user.id if user else 'system'}"
    last = db.scalar(select(AuditEntry).where(AuditEntry.chain == chain).order_by(AuditEntry.id.desc()).limit(1))
    prev = last.hash if last else _genesis(chain)
    entry = AuditEntry(
        chain=chain,
        case_id=case_id,
        user_id=user.id if user else None,
        actor=user.email if user else "system",
        action=action,
        target=target[:2000],
        at=now().replace(microsecond=0),
        prev_hash=prev,
        hash="",
    )
    entry.hash = _digest(prev, entry)
    db.add(entry)
    if commit:
        db.commit()
    return entry


def verify(db: Session, chain: str) -> dict:
    entries = db.scalars(select(AuditEntry).where(AuditEntry.chain == chain).order_by(AuditEntry.id)).all()
    prev = _genesis(chain)
    for e in entries:
        if e.prev_hash != prev or _digest(prev, e) != e.hash:
            return {"intact": False, "count": len(entries), "broken_at": e.id}
        prev = e.hash
    return {"intact": True, "count": len(entries), "head": prev}
