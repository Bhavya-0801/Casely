"""LLM client for OpenAI or Grok (xAI), both via the Chat Completions API.

API keys are read from the server environment only and never logged or returned.
The model is chosen automatically from the provider's model list unless pinned
with OPENAI_MODEL / GROK_MODEL. Request parameters a model rejects are dropped
and the request retried, so newer models work without code changes.
"""

import json
import logging
import re
import threading
import time

import httpx

from .config import get_settings

log = logging.getLogger("casely.llm")
settings = get_settings()


class AIUnavailable(Exception):
    """No API key configured."""


class AIError(Exception):
    """The provider failed or returned something unusable."""


PROVIDERS = {
    "openai": {
        "key": lambda: settings.openai_api_key,
        "model": lambda: settings.openai_model,
        "base": lambda: settings.openai_base_url,
        # Everyday flagship first, then cheaper tiers, then older generations.
        "prefer": [r"^gpt-\d+(\.\d+)?-sol$", r"^gpt-\d+(\.\d+)?-terra$", r"^gpt-\d+(\.\d+)?$", r"^gpt-\d+(\.\d+)?-mini$", r"^gpt-\d+(\.\d+)?-luna$", r"^gpt-4\.1", r"^gpt-4o$"],
        "exclude": r"audio|realtime|transcribe|tts|image|search|codex|embedding|moderation|whisper|dall|davinci|babbage|preview|cyber|chat-latest|pro|nano|-\d{4}-\d{2}-\d{2}$",
        "fallback": "gpt-5.4-mini",
    },
    "grok": {
        "key": lambda: settings.grok_api_key,
        "model": lambda: settings.grok_model,
        "base": lambda: settings.grok_base_url,
        "prefer": [r"^grok-\d+(\.\d+)?$", r"^grok-\d.*fast", r"^grok-\d", r"^grok"],
        "exclude": r"image|vision|imagine",
        "fallback": "grok-4.7",
    },
}


def provider() -> str | None:
    if settings.openai_api_key:
        return "openai"
    if settings.grok_api_key:
        return "grok"
    return None


def available() -> bool:
    return provider() is not None


def provider_label() -> str:
    return {"openai": "OpenAI", "grok": "Grok"}.get(provider() or "", "")


_models: dict[str, str] = {}
_lock = threading.Lock()
_dropped: set[str] = set()  # parameters the provider has rejected


def _client(p: str) -> httpx.Client:
    cfg = PROVIDERS[p]
    return httpx.Client(
        base_url=cfg["base"](),
        headers={"Authorization": f"Bearer {cfg['key']()}"},
        timeout=httpx.Timeout(settings.ai_timeout_seconds, connect=10),
    )


def _version_key(model_id: str) -> tuple:
    return tuple(int(n) for n in re.findall(r"\d+", model_id)[:3])


def model() -> str:
    p = provider()
    if not p:
        raise AIUnavailable()
    cfg = PROVIDERS[p]
    if cfg["model"]():
        return cfg["model"]()
    with _lock:
        if p in _models:
            return _models[p]
        try:
            with _client(p) as c:
                r = c.get("/models")
                r.raise_for_status()
                ids = [m["id"] for m in r.json().get("data", [])]
        except Exception as e:  # noqa: BLE001
            log.warning("Could not list %s models (%s); using fallback", p, type(e).__name__)
            ids = []
        usable = [i for i in ids if not re.search(cfg["exclude"], i)]
        chosen = None
        for pattern in cfg["prefer"]:
            matches = sorted((i for i in usable if re.search(pattern, i)), key=_version_key, reverse=True)
            if matches:
                chosen = matches[0]
                break
        _models[p] = chosen or cfg["fallback"]
        log.info("Using %s model %s", p, _models[p])
        return _models[p]


def chat_json(system: str, user: str, max_tokens: int = 4000) -> dict:
    p = provider()
    if not p:
        raise AIUnavailable()
    body: dict = {
        "model": model(),
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "response_format": {"type": "json_object"},
    }
    if p == "openai":
        body["max_completion_tokens"] = max_tokens * 4  # room for reasoning tokens
        body["reasoning_effort"] = "low"
    else:
        body["max_tokens"] = max_tokens
        body["temperature"] = 0.1
    for k in list(body):
        if k in _dropped:
            body.pop(k)

    last_err = ""
    attempt = 0
    while attempt < 5:
        attempt += 1
        try:
            with _client(p) as c:
                r = c.post("/chat/completions", json=body)
        except httpx.HTTPError as e:
            last_err = type(e).__name__
            time.sleep(2 * attempt)
            continue
        if r.status_code == 400:
            # Drop a parameter this model doesn't accept and try again.
            text = r.text.lower()
            bad = next((k for k in ("reasoning_effort", "temperature", "response_format", "max_completion_tokens", "max_tokens") if k in body and k in text), None)
            if bad:
                body.pop(bad)
                _dropped.add(bad)
                if bad == "max_completion_tokens":
                    body["max_tokens"] = max_tokens
                continue
        if r.status_code in (429, 500, 502, 503, 504):
            last_err = f"HTTP {r.status_code}"
            time.sleep(2 * attempt)
            continue
        if r.status_code == 401:
            raise AIError("The AI provider rejected the API key. Check it in the server settings.")
        if r.status_code >= 400:
            raise AIError(f"AI provider returned HTTP {r.status_code}: {r.text[:300]}")
        choice = r.json()["choices"][0]
        content = (choice.get("message") or {}).get("content") or ""
        if not content.strip():
            raise AIError("The AI provider returned an empty response.")
        return _parse(content)
    raise AIError(f"AI request failed ({last_err or 'too many retries'})")


def _parse(content: str) -> dict:
    content = content.strip()
    if content.startswith("```"):
        content = re.sub(r"^```(?:json)?|```$", "", content, flags=re.M).strip()
    try:
        data = json.loads(content)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", content, flags=re.S)
        if not m:
            raise AIError("The AI provider returned non-JSON output") from None
        data = json.loads(m.group(0))
    if not isinstance(data, dict):
        raise AIError("The AI provider returned an unexpected shape")
    return data
