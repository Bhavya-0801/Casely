"""Grok (xAI) client. The API key is read from the environment on the server only."""

import json
import logging
import re
import threading
import time

import httpx

from .config import get_settings

log = logging.getLogger("casely.llm")
settings = get_settings()

PREFERRED = [r"^grok-4\.\d+$", r"^grok-4.*fast", r"^grok-4", r"^grok-3-mini", r"^grok-3", r"^grok"]
_model: str | None = None
_lock = threading.Lock()


class AIUnavailable(Exception):
    """No API key configured."""


class AIError(Exception):
    """The provider failed or returned something unusable."""


def available() -> bool:
    return bool(settings.grok_api_key)


def _client() -> httpx.Client:
    return httpx.Client(
        base_url=settings.grok_base_url,
        headers={"Authorization": f"Bearer {settings.grok_api_key}"},
        timeout=httpx.Timeout(settings.grok_timeout_seconds, connect=10),
    )


def model() -> str:
    global _model
    if settings.grok_model:
        return settings.grok_model
    with _lock:
        if _model:
            return _model
        try:
            with _client() as c:
                r = c.get("/models")
                r.raise_for_status()
                ids = [m["id"] for m in r.json().get("data", [])]
        except Exception as e:  # noqa: BLE001
            log.warning("Could not list Grok models (%s); using default", type(e).__name__)
            ids = []
        chat = [i for i in ids if "image" not in i and "vision" not in i and "imagine" not in i]
        for pattern in PREFERRED:
            matches = sorted((i for i in chat if re.search(pattern, i)), reverse=True)
            if matches:
                _model = matches[0]
                break
        else:
            _model = chat[0] if chat else "grok-4.7"
        log.info("Using Grok model %s", _model)
        return _model


def chat_json(system: str, user: str, max_tokens: int = 4000) -> dict:
    if not available():
        raise AIUnavailable()
    body = {
        "model": model(),
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "response_format": {"type": "json_object"},
        "temperature": 0.1,
        "max_tokens": max_tokens,
    }
    last_err = ""
    for attempt in range(3):
        try:
            with _client() as c:
                r = c.post("/chat/completions", json=body)
            if r.status_code in (429, 500, 502, 503, 504):
                last_err = f"HTTP {r.status_code}"
                time.sleep(2 * (attempt + 1))
                continue
            if r.status_code >= 400:
                # Never log the request; the response body has no secrets.
                raise AIError(f"Grok returned HTTP {r.status_code}: {r.text[:300]}")
            content = r.json()["choices"][0]["message"]["content"] or ""
            return _parse(content)
        except httpx.HTTPError as e:
            last_err = type(e).__name__
            time.sleep(2 * (attempt + 1))
    raise AIError(f"Grok request failed ({last_err})")


def _parse(content: str) -> dict:
    content = content.strip()
    if content.startswith("```"):
        content = re.sub(r"^```(?:json)?|```$", "", content, flags=re.M).strip()
    try:
        data = json.loads(content)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", content, flags=re.S)
        if not m:
            raise AIError("Grok returned non-JSON output") from None
        data = json.loads(m.group(0))
    if not isinstance(data, dict):
        raise AIError("Grok returned an unexpected shape")
    return data
