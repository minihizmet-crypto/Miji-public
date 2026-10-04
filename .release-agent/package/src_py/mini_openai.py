"""
mini_openai.py — Hafif, OpenAI-uyumlu minimal istemci.

NEDEN: `import openai` (SDK) tek başına ~9 saniye sürüyor (yüzlerce pydantic tip
modülü). Ajan her başlatıldığında bu bedeli ödüyordu. Bu modül aynı arayüzü
(`client.chat.completions.create(...)`) `requests` ile sağlar; başlangıç ~0.2 sn.

Kapsam: non-stream yanıt + stream (SSE) + tool_calls + usage.
"""
from __future__ import annotations
import json
from types import SimpleNamespace
import requests


class _NS(SimpleNamespace):
    """Eksik alanlar için None döndürür (OpenAI SDK'nın isteğe bağlı alanları gibi)."""
    def __getattr__(self, name):
        return None


def _wrap(obj):
    if isinstance(obj, dict):
        return _NS(**{k: _wrap(v) for k, v in obj.items()})
    if isinstance(obj, list):
        return [_wrap(x) for x in obj]
    return obj


def _raise(resp):
    """OpenAI SDK benzeri hata fırlat (mesaj gövdesinden)."""
    msg = resp.content.decode("utf-8", errors="replace")
    try:
        j = json.loads(msg)
        if isinstance(j, dict) and j.get("error"):
            e = j["error"]
            msg = e.get("message") if isinstance(e, dict) else str(e)
    except Exception:
        pass
    raise RuntimeError(f"HTTP {resp.status_code}: {msg[:400]}")


class _Completions:
    def __init__(self, client):
        self._c = client

    def create(self, **kwargs):
        c = self._c
        stream = bool(kwargs.pop("stream", False))
        kwargs.pop("stream_options", None)
        extra = kwargs.pop("extra_body", None) or {}
        # SDK'ya özel / desteklenmeyen alanları temizle
        for k in ("parallel_tool_calls", "reasoning_effort", "reasoning_history", "thinking"):
            kwargs.pop(k, None)
        body = dict(kwargs)
        body.update(extra)  # extra_body alanları gövdeye
        url = c.base_url.rstrip("/") + "/chat/completions"
        headers = {"Content-Type": "application/json", **(c.default_headers or {})}
        headers["Authorization"] = f"Bearer {c.api_key}"

        if stream:
            return self._stream(url, headers, body, c.timeout)

        r = requests.post(url, headers=headers, data=json.dumps(body), timeout=c.timeout)
        if r.status_code >= 400:
            _raise(r)
        # UTF-8'i ZORLA (charset yoksa requests latin-1 varsayıp bozuyor)
        import json as _json
        return _wrap(_json.loads(r.content.decode("utf-8", errors="replace")))

    def _stream(self, url, headers, body, timeout):
        body["stream"] = True
        with requests.post(url, headers=headers, data=json.dumps(body), timeout=timeout, stream=True) as r:
            if r.status_code >= 400:
                _raise(r)
            for raw in r.iter_lines(decode_unicode=False):
                if isinstance(raw, (bytes, bytearray)):
                    raw = raw.decode("utf-8", errors="replace")
                if not raw:
                    continue
                line = raw.strip()
                if not line.startswith("data:"):
                    continue
                payload = line[5:].strip()
                if payload == "[DONE]":
                    break
                try:
                    j = json.loads(payload)
                except Exception:
                    continue
                yield _wrap(j)


class _Chat:
    def __init__(self, client):
        self.completions = _Completions(client)


class LightOpenAI:
    """OpenAI SDK'ya benzer minimal istemci: .chat.completions.create(...)"""
    def __init__(self, api_key=None, base_url=None, default_headers=None, timeout=120.0, max_retries=0, **kw):
        self.api_key = api_key or ""
        self.base_url = (base_url or "https://api.openai.com/v1").rstrip("/")
        self.default_headers = default_headers or {}
        self.timeout = timeout or 120.0
        self.max_retries = max(0, int(max_retries or 0))
        self.chat = _Chat(self)
