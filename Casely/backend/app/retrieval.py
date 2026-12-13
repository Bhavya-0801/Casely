"""BM25 search over a case's document chunks. Cases are small, so this runs in memory per query."""

import math
from collections import Counter

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Chunk, Document
from .text import tokens

STOP = set(
    "the a an of to in on and or is was were for with by at what which who whom when where how why does did do any all "
    "show me tell about there this that from are be it its as has have had not no can could would should into than then "
    "case please list give".split()
)


def search(db: Session, case_id: str, query: str, k: int = 8) -> list[tuple[Chunk, Document, float]]:
    rows = db.execute(
        select(Chunk, Document).join(Document, Document.id == Chunk.document_id).where(Chunk.case_id == case_id)
    ).all()
    if not rows:
        return []
    q = [t for t in tokens(query) if t not in STOP and len(t) > 1]
    if not q:
        return [(c, d, 0.0) for c, d in rows[:k]]
    docs = [Counter(tokens(c.text)) for c, _ in rows]
    n = len(docs)
    avg = sum(sum(d.values()) for d in docs) / n
    df = Counter(t for d in docs for t in set(d))
    k1, b = 1.4, 0.75
    scored = []
    for (c, d), tf in zip(rows, docs):
        length = sum(tf.values()) or 1
        s = 0.0
        for t in q:
            if t not in tf:
                continue
            idf = math.log(1 + (n - df[t] + 0.5) / (df[t] + 0.5))
            s += idf * tf[t] * (k1 + 1) / (tf[t] + k1 * (1 - b + b * length / avg))
        if s > 0:
            scored.append((c, d, s))
    scored.sort(key=lambda x: -x[2])
    return scored[:k]
