#!/usr/bin/env python3
"""Remote control for the Mini! CLI agent.

Mirrors the live local CLI session to the billing server as a persistent
"Live CLI session" thread (rendered in the web app), and picks up instructions
posted to that thread from the web app so the user can drive the running local
agent "on the go".

It reuses the existing agent thread/message endpoints on the billing server
(list_agent_threads / create_agent_thread / get_agent_messages /
post_agent_message), so no new server routes are needed beyond a small
`consumed` flag (see server.js /agent/messages POST) that lets locally-typed
user prompts be mirrored for display WITHOUT becoming unconsumed inbox items.

Everything is best-effort and never raises: if the server is unreachable or
messaging isn't configured, remote control silently no-ops.

The class is duck-typed against MiniClient (pass anything with the four
message/thread methods), so it's trivial to unit test with a fake.
"""
import os
import time
from typing import Any, Dict, List, Optional


class RemoteSession:
    SESSION_THREAD_TITLE = "Live CLI session"

    def __init__(self, bc: Any, channel_id: str, *, enabled: Optional[bool] = None,
                 session_thread_title: Optional[str] = None):
        self.bc = bc
        self.channel_id = channel_id or "cli-host"
        self.session_thread_title = session_thread_title or self.SESSION_THREAD_TITLE
        self.thread_id: Optional[int] = None
        # Disable via MINI_REMOTE=0
        self.enabled = ((os.environ.get("MINI_REMOTE", "1") or "1") != "0") if enabled is None else enabled

    def ensure_session_thread(self) -> Optional[int]:
        """Find or create THIS channel's own session thread, so each CLI session gets
        its own thread (otherwise all channels share one -> sessions get mixed)."""
        if self.thread_id:
            return self.thread_id
        if not self.enabled:
            return None
        want = self.session_thread_title.strip().lower()
        # Prefer a thread already bound to THIS channel. Do NOT fall back to the
        # old shared thread (all channels previously shared one -> sessions mixed).
        if self.channel_id:
            try:
                for t in self._threads():
                    if str(t.get("channel_id") or "") == self.channel_id:
                        self.thread_id = t.get("id") or t.get("thread_id")
                        return self.thread_id
            except Exception:
                pass
        try:
            r = self.bc.create_agent_thread(self.session_thread_title,
                                            content="Live remote-control session for your CLI agent.",
                                            channel_id=self.channel_id)
            tid = r.get("thread_id") or r.get("id") or (r.get("thread") or {}).get("id")
            if tid:
                self.thread_id = int(tid)
        except Exception:
            pass
        return self.thread_id

    def _threads(self) -> List[Dict[str, Any]]:
        data = self.bc.list_agent_threads()
        out = data.get("threads", []) if isinstance(data, dict) else (data or [])
        return list(out) if isinstance(out, list) else []

    def emit_activity(self, kind: str, text: str, *, max_len: int = 4000, min_interval: float = 1.0) -> None:
        """Best-effort, rate-limited push of a live CLI activity event (reasoning /
        tool / status / output / answer). Powers the web app's Logs view for the
        remote session. Never raises; throttled so it can't cost much."""
        if not self.enabled or not kind or not text:
            return
        now = time.time()
        if now - getattr(self, "_last_emit_ts", 0.0) < min_interval:
            return
        self._last_emit_ts = now
        try:
            self.bc.post_agent_activity(self.channel_id, str(kind), str(text)[:max_len])
        except Exception:
            pass

    def mirror_user(self, text: str) -> None:
        """Mirror a locally-typed user prompt to the session thread (for display).
        Uses consumed=True so it renders in the web app but is not treated as an
        inbox request for the agent."""
        if not self.enabled or not text:
            return
        tid = self.ensure_session_thread()
        if not tid:
            return
        try:
            self.bc.post_agent_message(tid, str(text), role="user", consumed=True)
        except Exception:
            pass
        self.emit_activity("user", str(text))

    def mirror_response(self, text: str) -> None:
        """Mirror the assistant's answer for a turn to the session thread."""
        if not self.enabled or not text or not str(text).strip():
            return
        tid = self.ensure_session_thread()
        if not tid:
            return
        try:
            self.bc.post_agent_message(tid, str(text), role="agent")
        except Exception:
            pass
        self.emit_activity("answer", str(text))

    def poll_remote_requests(self) -> List[str]:
        """Fetch + consume any user instructions posted to the session thread from
        the web app. Returns their text so the caller can inject them into the
        running session."""
        if not self.enabled:
            return []
        tid = self.ensure_session_thread()
        if not tid:
            return []
        try:
            data = self.bc.get_agent_messages(thread_id=tid, unconsumed=True, consume=True)
            msgs = data.get("messages", []) if isinstance(data, dict) else (data or [])
        except Exception:
            return []
        out: List[str] = []
        for m in (msgs or []):
            if not isinstance(m, dict):
                continue
            content = str(m.get("content") or "").strip()
            if content:
                out.append(content)
        return out

    def sync_history(self, history: List[Dict[str, Any]], *, max_echo_chars: int = 8000) -> None:
        """Best-effort incremental mirror of the live conversation history. Tracks
        the last role/content it mirrored and posts any new user (display-only) and
        assistant turns to the session thread. Called periodically from a background
        thread while the agent runs."""
        if not self.enabled:
            return
        tid = self.ensure_session_thread()
        if not tid:
            return
        mirrored_user = getattr(self, "_mirrored_user", {})
        mirrored_resp = getattr(self, "_mirrored_resp", {})
        # First call = baseline: snapshot current user+assistant content without
        # posting, so a freshly started session doesn't dump its past into the thread.
        if not getattr(self, "_baselined", False):
            for m in history:
                if not isinstance(m, dict) or m.get("role") not in ("user", "assistant"):
                    continue
                t = str(m.get("content") or "").strip()
                if not t:
                    continue
                if m.get("role") == "user" and (t.startswith("Conversation summary") or t.startswith("[Full archived detail")):
                    continue
                (mirrored_user if m.get("role") == "user" else mirrored_resp)[hash(t)] = True
            self._mirrored_user = mirrored_user
            self._mirrored_resp = mirrored_resp
            self._baselined = True
            return
        # Incremental: mirror ONLY content we haven't already pushed. Without dedup
        # this re-posted every assistant answer every pump cycle — flooding the relay
        # with tens of thousands of duplicate messages/events.
        for m in history:
            if not isinstance(m, dict) or m.get("role") not in ("user", "assistant"):
                continue
            role = m.get("role")
            text = str(m.get("content") or "").strip()
            if not text:
                continue
            if role == "user" and (text.startswith("Conversation summary") or text.startswith("[Full archived detail")):
                continue
            if role == "assistant" and m.get("tool_calls"):
                continue
            h = hash(text)
            bucket = mirrored_user if role == "user" else mirrored_resp
            if bucket.get(h) is True:
                continue
            if role == "user":
                self.mirror_user(text[:max_echo_chars])
            else:
                self.mirror_response(text[:max_echo_chars])
            bucket[h] = True
        self._mirrored_user = mirrored_user
        self._mirrored_resp = mirrored_resp
class SessionSync:
    """Register this CLI's session on the billing relay and keep it visible as a
    recent/active session (shared with the web app). A session on the relay is
    shared data whose 'compute' is chosen at load time (remote CLI vs VM).

    Best-effort and duck-typed against MiniClient; never raises."""

    def __init__(self, bc: Any, *, session_title: str = "Mini CLI session"):
        self.bc = bc
        self.session_title = session_title
        self.session_id: Optional[int] = None

    def _pick(self) -> Optional[int]:
        try:
            data = self.bc.list_sessions()
            for s in (data.get("sessions", []) if isinstance(data, dict) else []):
                if isinstance(s, dict) and str(s.get("title") or "").strip().lower() == self.session_title.lower():
                    return s.get("id")
        except Exception:
            pass
        return None

    def ensure(self) -> Optional[int]:
        """Find-or-create our relay session and mark it active/remote."""
        if not self.session_id:
            self.session_id = self._pick()
        if self.session_id:
            try:
                self.bc.patch_session(self.session_id, status="active", compute="remote")
            except Exception:
                pass
            return self.session_id
        try:
            r = self.bc.create_session(title=self.session_title, compute="remote")
            self.session_id = (r.get("session") or {}).get("id") or r.get("id")
            if self.session_id:
                self.bc.patch_session(self.session_id, status="active", compute="remote")
        except Exception:
            pass
        return self.session_id

    def touch(self) -> None:
        """Keep the session fresh (called periodically while the CLI runs)."""
        try:
            self.ensure()
            if self.session_id:
                self.bc.patch_session(self.session_id, status="active", compute="remote")
        except Exception:
            pass

    def list_relay(self) -> List[Dict[str, Any]]:
        """All relay sessions for this user (shared with the web app)."""
        try:
            data = self.bc.list_sessions()
            return data.get("sessions", []) if isinstance(data, dict) else []
        except Exception:
            return []
