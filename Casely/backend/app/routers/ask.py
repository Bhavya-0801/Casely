from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import audit, ingest, llm, prompts
from ..db import get_db
from ..models import Document, User
from ..retrieval import search
from ..security import current_user, limit
from ..text import best_line, grounded
from .cases import get_case

router = APIRouter(prefix="/api/cases/{case_id}", tags=["ask"])


class Turn(BaseModel):
    question: str = Field(max_length=1000)
    answer: str = Field(default="", max_length=3000)


class AskIn(BaseModel):
    question: str = Field(min_length=2, max_length=1000)
    history: list[Turn] = Field(default_factory=list, max_length=6)


def _clip(s: str, n: int = 260) -> str:
    s = " ".join(s.split())
    if len(s) <= n:
        return s
    cut = s[:n]
    return cut[: cut.rfind(" ")] + "…"


@router.post("/ask")
def ask(case_id: str, body: AskIn, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    case = get_case(db, user, case_id)
    limit(request, "ask", 40, 600, extra=user.id)
    audit.record(db, action="ai.question", target=body.question, case_id=case.id, user=user)

    docs = {d.id: d for d in db.scalars(select(Document).where(Document.case_id == case.id)).all()}
    by_code = {f"D{d.seq}": d for d in docs.values()}
    hits = search(db, case.id, body.question + " " + " ".join(t.question for t in body.history[-2:]), k=8)

    if not llm.available():
        return {
            "answer": "AI answers are not configured on this server. These are the passages in the evidence that best match your question.",
            "facts": [],
            "inferences": [],
            "citations": [{"doc": f"D{d.seq}", "doc_id": d.id, "excerpt": _clip(c.text)} for c, d, _ in hits[:4]],
            "limitations": "Passage match only.",
            "mode": "search",
        }
    if not docs:
        return {
            "answer": "This case has no evidence yet. Upload documents first, then ask about them.",
            "facts": [], "inferences": [], "citations": [], "limitations": "", "mode": "ai",
        }

    excerpts = "\n\n".join(f"[D{d.seq} · {d.filename}]\n{c.text}" for c, d, _ in hits) or "(no matching passages)"
    history = "\n".join(f"Q: {t.question}\nA: {t.answer[:600]}" for t in body.history[-3:])
    prompt = (
        f"CASE RECORD\n{ingest.case_record(db, case)[:14000]}\n\n"
        f"DOCUMENT EXCERPTS\n{excerpts}\n\n"
        + (f"EARLIER IN THIS CONVERSATION\n{history}\n\n" if history else "")
        + f"QUESTION\n{body.question}"
    )
    try:
        data = llm.chat_json(prompts.ASK, prompt, max_tokens=2500)
    except llm.AIError as e:
        raise HTTPException(502, "The AI service didn't respond. Try again in a moment.") from e

    citations = []
    for c in data.get("citations") or []:
        if not isinstance(c, dict):
            continue
        d = by_code.get(str(c.get("doc", "")).strip().upper())
        excerpt = str(c.get("excerpt") or "")
        if d and grounded(excerpt, d.text):
            line = excerpt if excerpt.lower() in d.text.lower() else (best_line(excerpt, d.text) or excerpt)
            citations.append({"doc": f"D{d.seq}", "doc_id": d.id, "excerpt": _clip(line, 300)})
    strs = lambda k: [str(x)[:600] for x in (data.get(k) or []) if isinstance(x, (str, int, float)) and str(x).strip()]  # noqa: E731
    return {
        "answer": str(data.get("answer") or "")[:3000],
        "facts": strs("facts")[:12],
        "inferences": strs("inferences")[:6],
        "citations": citations[:5],
        "limitations": str(data.get("limitations") or "")[:800],
        "mode": "ai",
    }
