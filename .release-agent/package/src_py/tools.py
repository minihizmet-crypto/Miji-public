"""
Tool definitions and implementations for the CLI agent
"""

import subprocess
import os
import json
import shlex
from typing import Dict, Any, List, Optional, Tuple
from pathlib import Path
from datetime import datetime, timedelta, timezone
import time
import hashlib
import re
import threading
import sqlite3

try:
    import requests
except Exception:
    requests = None

class ToolRegistry:
    """Registry for all available tools"""
    
    # Read cache: {file_path: (mtime_ns, sha256, content)}
    _read_cache: Dict[str, tuple] = {}
    
    def __init__(self, agent_mailbox_path: Optional[str] = None):
        # Optional bound handlers (set by CLIAgent) so subagent tools work
        # even if a call site forgets to pass an explicit runner argument.
        self._subagent_runner = None
        self._subagent_runner_async = None
        self._subagent_poller = None
        self._subagent_lister = None
        self._subagent_canceller = None
        # Messaging (threads/inbox) support, bound by CLIAgent/WebAgent when a
        # billing client is available.
        self._messaging_client = None
        self._messaging_channel_id = ""
        self._messaging_get_variant = None
        # Persistent agent-to-agent mailbox (SQLite) so subagents can coordinate
        # across turns and restarts. Lives on the registry so every agent
        # (parent + all subagent threads) shares it. Path override via
        # MINI_AGENT_MAILBOX_DB or agent_mailbox_path (e.g. ":memory:" for tests).
        self._agent_mailbox_path = agent_mailbox_path or self._default_agent_mailbox_path()
        self._agent_mailbox_lock = threading.Lock()
        self._agent_mailbox_conn = None
        self._agent_mailbox_inserts = 0
        self._init_agent_mailbox()
        self.tools = {
            "run_command": self.run_command,
            "read_file": self.read_file,
            "write_file": self.write_file,
            "modify_file": self.modify_file,
            "list_directory": self.list_directory,
            "manage_todos": self.manage_todos,
            "web_search": self.web_search,
            # Billing / usage tools
            "check_usage": self.check_usage,
            # Messaging tools (threads + inbox via billing server)
            "check_messages": self.check_messages,
            "list_threads": self.list_threads,
            "read_thread": self.read_thread,
            "reply_to_thread": self.reply_to_thread,
            "create_thread": self.create_thread,
            # Memory system (journals + saved memories)
            "search_memories": self.search_memories,
            "get_memory": self.get_memory,
            "save_memory": self.save_memory,
            # Subagent orchestration (agent can spawn + coordinate subagents)
            "run_subagent": self.run_subagent,
            "run_subagent_async": self.run_subagent_async,
            "poll_subagent": self.poll_subagent,
            "list_subagents": self.list_subagents,
            "cancel_subagent_job": self.cancel_subagent_job,
            # Agent-to-agent messaging + shared coordination threads
            "send_agent_message": self.send_agent_message,
            "check_agent_messages": self.check_agent_messages,
            "list_agents": self.list_agents,
            "create_agent_thread": self.create_agent_thread,
            "post_to_thread": self.post_to_thread,
            "read_agent_thread": self.read_agent_thread,
            "list_agent_threads": self.list_agent_threads,
            "view_image": self.view_image,
            "analyze_image": self.analyze_image,
            "context_usage": self.context_usage,
        }

    def bind_subagent_handlers(
        self,
        *,
        run_subagent=None,
        run_subagent_async=None,
        poll_subagent=None,
        list_subagents=None,
        cancel_subagent_job=None,
    ) -> None:
        """Bind subagent handlers once so tool calls don't rely on per-call callbacks."""
        self._subagent_runner = run_subagent
        self._subagent_runner_async = run_subagent_async
        self._subagent_poller = poll_subagent
        self._subagent_lister = list_subagents
        self._subagent_canceller = cancel_subagent_job

    def bind_messaging(self, mini_client, channel_id: str, get_variant=None) -> None:
        """Bind the billing client used by messaging tools and interruptible sleep."""
        self._messaging_client = mini_client
        self._messaging_channel_id = channel_id
        self._messaging_get_variant = get_variant

    def _messaging_variant(self) -> str:
        try:
            if callable(self._messaging_get_variant):
                return str(self._messaging_get_variant() or "flash")
        except Exception:
            pass
        return "flash"
    
    def _get_compact_tool_definitions(self) -> List[Dict[str, Any]]:
        """Compact tool definitions for local/small models (much faster prefill)."""
        return [
            {"type":"function","function":{"name":"run_command","description":"Execute a shell command. Batch with && or ; to reduce round-trips.","parameters":{"type":"object","properties":{"command":{"type":"string","description":"The shell command to execute"},"working_directory":{"type":"string","description":"Optional working directory"},"timeout":{"type":"integer","description":"Timeout in seconds (default 30)"},"timeout_action":{"type":"string","enum":["kill","detach"],"description":"On timeout: kill or detach"}},"required":["command"]}}},
            {"type":"function","function":{"name":"web_search","description":"Search the web. Uses billing relay or Serper API.","parameters":{"type":"object","properties":{"query":{"type":"string","description":"Search query"},"num_results":{"type":"integer","description":"Number of results (default 5)"}},"required":["query"]}}},
            {"type":"function","function":{"name":"read_file","description":"Read file contents. Use start_line/end_line for large files (~100-line chunks).","parameters":{"type":"object","properties":{"file_path":{"type":"string","description":"Path to the file"},"start_line":{"type":"integer","description":"Optional start line (1-indexed)"},"end_line":{"type":"integer","description":"Optional end line (inclusive)"}},"required":["file_path"]}}},
            {"type":"function","function":{"name":"write_file","description":"Write content to a file (creates or overwrites)","parameters":{"type":"object","properties":{"file_path":{"type":"string","description":"Path to the file to write"},"content":{"type":"string","description":"Content to write to the file"}},"required":["file_path","content"]}}},
            {"type":"function","function":{"name":"modify_file","description":"Modify a file. Use operation=apply_edits with edits=[{old_text,new_text},...] and expected_sha256 to guarantee you're editing the exact snapshot you just read. Batch all edits to one file into a single call. Also supports replace_text, insert, delete.","parameters":{"type":"object","properties":{"file_path":{"type":"string","description":"Path to the file to modify"},"operation":{"type":"string","enum":["apply_edits","replace_text","replace","insert","delete"],"description":"Edit operation type"},"edits":{"type":"array","description":"For apply_edits: list of {old_text, new_text} edits"},"old_text":{"type":"string","description":"For replace_text: exact text to replace"},"new_text":{"type":"string","description":"For replace_text: replacement text"},"expected_sha256":{"type":"string","description":"SHA256 of file content you expect. Pass the sha256 from your last read_file result to guard against conflicts."},"content":{"type":"string","description":"Replacement/insert content"},"patch":{"type":"string","description":"Optional unified diff patch"}},"required":["file_path"]}}},
            {"type":"function","function":{"name":"list_directory","description":"List contents of a directory.","parameters":{"type":"object","properties":{"directory_path":{"type":"string","description":"Path to the directory"}},"required":["directory_path"]}}},
            {"type":"function","function":{"name":"manage_todos","description":"Manage the todo list. Use to create, update, or view todos.","parameters":{"type":"object","properties":{"action":{"type":"string","enum":["create","update","list","clear"],"description":"Action to perform"},"todos":{"type":"array","description":"Array of todo items (for create/update)","items":{"type":"object","properties":{"id":{"type":"string","description":"Unique identifier"},"content":{"type":"string","description":"Task description"},"status":{"type":"string","enum":["pending","in_progress","completed","cancelled"],"description":"Status"}},"required":["id","content","status"]}}},"required":["action"]}}},
            {"type":"function","function":{"name":"check_usage","description":"Check current usage percent against the plan allowance (and optional token activity). Does not expose internal rates.","parameters":{"type":"object","properties":{"interval":{"type":"string","enum":["today","last_hour","last_24h","this_week","this_month","this_session"],"description":"Time interval for usage summary"}},"required":["interval"]}}},
            {"type":"function","function":{"name":"check_messages","description":"Check inbox for new (unread) messages from the user.","parameters":{"type":"object","properties":{},"required":[]}}},
            {"type":"function","function":{"name":"list_threads","description":"List all conversation threads with the user.","parameters":{"type":"object","properties":{},"required":[]}}},
            {"type":"function","function":{"name":"read_thread","description":"Read messages in a specific thread.","parameters":{"type":"object","properties":{"thread_id":{"type":"integer","description":"The thread id to read"}},"required":["thread_id"]}}},
            {"type":"function","function":{"name":"reply_to_thread","description":"Send a reply to the user in a specific thread.","parameters":{"type":"object","properties":{"thread_id":{"type":"integer","description":"Target thread id"},"content":{"type":"string","description":"Reply message content"}},"required":["thread_id","content"]}}},
            {"type":"function","function":{"name":"create_thread","description":"Create a new conversation thread.","parameters":{"type":"object","properties":{"title":{"type":"string","description":"Short thread title"},"content":{"type":"string","description":"Optional first message"}},"required":["title"]}}},
            {"type":"function","function":{"name":"search_memories","description":"Search archived agent memories (journals + saved memories) by title/keywords. Recent memories are already listed in the system prompt; use this to find older or broader matches, then call get_memory to load one.","parameters":{"type":"object","properties":{"query":{"type":"string","description":"Search query/terms"},"limit":{"type":"integer","description":"Max results (default 10)"}},"required":["query"]}}},
            {"type":"function","function":{"name":"get_memory","description":"Load the full content of a memory/journal entry by filename or title substring.","parameters":{"type":"object","properties":{"file":{"type":"string","description":"Journal/memory filename (from search_memories)"},"title":{"type":"string","description":"Alternative: a title substring to match"}},"required":["file"]}}},
            {"type":"function","function":{"name":"save_memory","description":"Persist a durable memory (a notable fact, decision, or preference) so it is indexed and searchable across sessions. Not for routine progress — use when something is worth remembering long-term.","parameters":{"type":"object","properties":{"content":{"type":"string","description":"The memory text to save"},"title":{"type":"string","description":"Optional short title"},"keywords":{"type":"string","description":"Optional comma-separated keywords"}},"required":["content"]}}},
        ]

    def _memory_dir(self) -> Path:
        """Directory holding archived memories/journals. Overridable via env for tests."""
        return Path(os.environ.get("MINI_MEMORY_DIR", "agent_journal"))

    def _collect_memory_entries(self) -> List[Dict[str, Any]]:
        """Parse the memory catalog into entries. Prefers agent_memory_index.md
        (fast, source of truth); falls back to scanning journal-*/memory-* headers."""
        entries: List[Dict[str, Any]] = []
        d = self._memory_dir()
        index = d / "agent_memory_index.md"
        if index.exists():
            try:
                for line in index.read_text(encoding="utf-8", errors="replace").splitlines():
                    if not line.lstrip().startswith("|"):
                        continue
                    cells = [c.strip() for c in line.strip().strip("|").split("|")]
                    if len(cells) < 5:
                        continue
                    _, date, title, keywords, file_ = cells[:5]
                    # Skip header/separator/footnote rows (date must be YYYY-MM-DD).
                    if not re.match(r"^\d{4}-\d{2}-\d{2}$", str(date or "")):
                        continue
                    if file_.startswith("`") and file_.endswith("`"):
                        file_ = file_[1:-1]
                    ts = (date.replace("-", "") if date else "") + "000000"
                    entries.append({"ts": ts, "date": date, "title": title,
                                    "keywords": keywords, "file": file_})
                return entries
            except Exception:
                pass
        for p in sorted(d.glob("journal-*.md")) + sorted(d.glob("memory-*.md")):
            try:
                with open(p, "rb") as fh:
                    head = fh.read(1200).decode("utf-8", errors="replace")
            except Exception:
                continue
            ts = title = keywords = ""
            for line in head.splitlines():
                if line.startswith("- timestamp:"):
                    ts = line.split(":", 1)[1].strip()
                elif line.startswith("- title:"):
                    title = line.split(":", 1)[1].strip()
                elif line.startswith("- keywords:"):
                    keywords = line.split(":", 1)[1].strip()
            date = f"{ts[:4]}-{ts[4:6]}-{ts[6:8]}" if (len(ts) >= 8 and ts[:8].isdigit()) else ts[:10]
            entries.append({"ts": ts, "date": date, "title": title,
                            "keywords": keywords, "file": p.name})
        return entries

    def search_memories(self, args: Dict[str, Any]) -> Dict[str, Any]:
        """Search archived agent memories (journal entries + saved memories) by
        title/keywords. The most recent memories are already shown in the system
        prompt — use this to find older or broader matches, then get_memory to load one."""
        if not isinstance(args, dict):
            args = {}
        query = str(args.get("query") or "").strip().lower()
        try:
            limit = int(args.get("limit") or 10)
        except (TypeError, ValueError):
            limit = 10
        try:
            entries = self._collect_memory_entries()
        except Exception as e:
            return {"success": False, "error": str(e)}
        if query:
            terms = query.split()
            def score(e):
                hay = (str(e.get("title", "")) + " " + str(e.get("keywords", ""))).lower()
                return sum(t in hay for t in terms) + (2 if query in hay else 0)
            matches = [e for e in entries if score(e) > 0]
            matches.sort(key=lambda e: (score(e), e.get("ts", "")), reverse=True)
        else:
            matches = sorted(entries, key=lambda e: e.get("ts", ""), reverse=True)
        matches = matches[: max(1, min(50, limit))]
        return {"success": True, "count": len(matches), "query": args.get("query") or "",
                "entries": [{"date": e.get("date"), "title": e.get("title"),
                              "keywords": e.get("keywords"), "file": e.get("file")}
                             for e in matches]}

    def get_memory(self, args: Dict[str, Any]) -> Dict[str, Any]:
        """Load the full content of a specific memory/journal entry by filename or
        title substring match."""
        if not isinstance(args, dict):
            args = {}
        want = str(args.get("file") or args.get("id") or args.get("title") or "").strip()
        if not want:
            return {"success": False, "error": "Provide 'file' (or a title/id to match)"}
        try:
            entries = self._collect_memory_entries()
        except Exception as e:
            return {"success": False, "error": str(e)}
        matches = [e for e in entries if want in e.get("file", "") or want in str(e.get("title", ""))]
        if not matches:
            return {"success": False,
                    "error": f"No memory matched '{want}'. Use search_memories to find it first."}
        entry = matches[0]
        p = self._memory_dir() / entry["file"]
        try:
            content = p.read_text(encoding="utf-8", errors="replace")
        except Exception as e:
            return {"success": False, "error": str(e)}
        return {"success": True, "file": str(p), "title": entry.get("title"),
                "date": entry.get("date"), "size": len(content), "content": content}

    def save_memory(self, args: Dict[str, Any]) -> Dict[str, Any]:
        """Agent-initiated save of a durable memory (a notable fact, decision, or
        preference worth remembering across sessions). Writes a memory-*.md entry and
        refreshes the memory index so it is immediately findable via search_memories /
        the recent-N catalog. NOT for routine progress notes."""
        if not isinstance(args, dict):
            args = {}
        content = str(args.get("content") or "").strip()
        if not content:
            return {"success": False, "error": "Provide 'content' to save."}
        title = str(args.get("title") or "").strip()
        if not title:
            title = content.split("\n")[0].strip()[:70] or "memory"
        keywords = str(args.get("keywords") or "").strip()
        slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:40] or "memory"
        ts = time.strftime("%Y%m%d-%H%M%S")
        fname = f"memory-{ts}-{slug}.md"
        d = self._memory_dir()
        try:
            d.mkdir(parents=True, exist_ok=True)
        except Exception as e:
            return {"success": False, "error": f"Cannot create memory dir {d}: {e}"}
        p = d / fname
        body = [f"- timestamp: {ts}", f"- title: {title}", f"- keywords: {keywords}",
                "- kind: agent", "", content, ""]
        try:
            p.write_text("\n".join(body), encoding="utf-8")
        except Exception as e:
            return {"success": False, "error": str(e)}
        try:
            self._rebuild_memory_index()
        except Exception as e:
            return {"success": True, "file": str(p), "title": title,
                    "warning": f"saved but index refresh failed: {e}"}
        return {"success": True, "file": str(p), "title": title, "kind": "agent"}

    def _rebuild_memory_index(self) -> None:
        """Rebuild agent_memory_index.md from journal-* AND memory-* headers, so
        agent-saved memories are catalogued alongside compaction journals. Best-effort."""
        d = self._memory_dir()
        rows = []
        for p in sorted(d.glob("journal-*.md")) + sorted(d.glob("memory-*.md")):
            try:
                with open(p, "rb") as fh:
                    head = fh.read(1600).decode("utf-8", errors="replace")
            except Exception:
                continue
            ts = title = keywords = ""
            for line in head.splitlines():
                if line.startswith("- timestamp:"):
                    ts = line.split(":", 1)[1].strip()
                elif line.startswith("- title:"):
                    title = line.split(":", 1)[1].strip()
                elif line.startswith("- keywords:"):
                    keywords = line.split(":", 1)[1].strip()
            if not ts:
                continue
            date = f"{ts[:4]}-{ts[4:6]}-{ts[6:8]}" if (len(ts) >= 8 and ts[:8].isdigit()) else ts[:10]
            rows.append((ts, date, title, keywords, p.name))
        rows.sort(key=lambda r: r[0])
        idx = d / "agent_memory_index.md"
        out = ["# Agent Memory Index",
               "",
               f"_Updated: {time.strftime('%Y-%m-%d %H:%M:%S')} - entries: {len(rows)}_",
               "",
               "| # | Date | Title | Keywords | Journal file |",
               "|---|------|-------|----------|--------------|"]
        for i, (ts, date, title, keywords, fname) in enumerate(rows, 1):
            tc = title.replace("|", "/").replace("\n", " ")
            kc = (keywords or "-").replace("|", "/").replace("\n", " ")
            out.append(f"| {i} | {date} | {tc} | {kc} | `{fname}` |")
        try:
            idx.write_text("\n".join(out) + "\n", encoding="utf-8")
        except Exception:
            pass

    def _get_full_tool_definitions(self, compact: bool = False) -> List[Dict[str, Any]]:
        """Get OpenAI-compatible tool definitions"""
        if compact:
            return self._get_compact_tool_definitions()
        return [
            {
                "type": "function",
                "function": {
                    "name": "run_command",
                    "description": "Execute a shell command and return output. PERFORMANCE: batch independent commands with `&&` or `;` to reduce round-trips. Use `&` to background non-dependent work within a single call.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "command": {
                                "type": "string",
                                "description": "The shell command to execute"
                            },
                            "working_directory": {
                                "type": "string",
                                "description": "Optional working directory for the command"
                            },
                            "timeout": {
                                "type": "integer",
                                "description": "Timeout in seconds. Default is 30."
                            },
                            "timeout_action": {
                                "type": "string",
                                "enum": ["kill", "detach"],
                                "description": "What to do on timeout: kill the process or detach and return partial output and PID. Default is kill."
                            }
                        },
                        "required": ["command"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "web_search",
                    "description": "Search the web for recent information. Uses billing relay if available; otherwise falls back to Serper API if SERPER_API_KEY is set.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "query": {
                                "type": "string",
                                "description": "Search query string"
                            },
                            "num_results": {
                                "type": "integer",
                                "description": "Number of results to return (default 5)",
                                "minimum": 1,
                                "maximum": 10
                            }
                        },
                        "required": ["query"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "read_file",
                    "description": "Read the contents of a file. Always use start_line/end_line for files >120 lines; read in ~100-line overlapping chunks (e.g., 1-120, 101-220, 201-320). Never read a whole large file at once — it wastes tokens and budget.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "file_path": {
                                "type": "string",
                                "description": "Path to the file to read"
                            },
                            "start_line": {
                                "type": "integer",
                                "description": "Optional: Starting line number (1-indexed). If provided with end_line, reads only that range. Prefer ~100-line chunks."
                            },
                            "end_line": {
                                "type": "integer",
                                "description": "Optional: Ending line number (1-indexed, inclusive). Use with start_line to read a bounded range."
                            }
                        },
                        "required": ["file_path"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "write_file",
                    "description": "Write content to a file (creates or overwrites)",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "file_path": {
                                "type": "string",
                                "description": "Path to the file to write"
                            },
                            "content": {
                                "type": "string",
                                "description": "Content to write to the file"
                            }
                        },
                        "required": ["file_path", "content"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "modify_file",
                    "description": (
                        "Modify a file safely.\n\n"
                        "Preferred (Cursor/Claude-Code-like): operation=apply_edits with edits=[{old_text,new_text}, ...] "
                        "and expected_sha256 to guarantee you're editing the exact snapshot you just read.\n"
                        "Also supported: operation=replace_text with old_text/new_text (must match exactly once).\n"
                        "Fallback: line-based replace/insert/delete with start_line/end_line (brittle; use expected_original/expected_sha256).\n"
                        "Legacy: provide `patch` (unified diff) to apply a patch.\n"
                        "PERFORMANCE: batch all edits to a single file into one apply_edits call with multiple old_text/new_text pairs. Do not call modify_file repeatedly for the same file."
                    ),
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "file_path": {"type": "string", "description": "Path to the file to modify"},
                            "operation": {"type": "string", "enum": ["apply_edits", "replace_text", "replace", "insert", "delete"], "description": "Edit operation (ignored if patch is provided)"},
                            "patch": {"type": "string", "description": "Optional unified diff patch to apply (legacy). If provided, operation is ignored."},
                            "start_line": {"type": "integer", "description": "1-indexed start line"},
                            "end_line": {"type": "integer", "description": "1-indexed end line (inclusive) for replace/delete"},
                            "content": {"type": "string", "description": "Replacement/insert content"},
                            "expected_original": {"type": "string", "description": "Optional exact current text in the target line range; if it doesn't match, the tool refuses to apply."},
                            "expected_sha256": {"type": "string", "description": "Optional sha256 hex digest of the full file content you expect. If it doesn't match, the tool refuses to apply."},
                            "edits": {
                                "type": "array",
                                "description": "For apply_edits: list of anchored replacements applied atomically (each old_text must match exactly once at time of application).",
                                "items": {
                                    "type": "object",
                                    "properties": {
                                        "old_text": {"type": "string"},
                                        "new_text": {"type": "string"},
                                    },
                                    "required": ["old_text", "new_text"],
                                    "additionalProperties": False
                                }
                            },
                            "old_text": {"type": "string", "description": "For replace_text: exact text to replace (must match exactly once)."},
                            "new_text": {"type": "string", "description": "For replace_text: replacement text."}
                        },
                        "required": ["file_path"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "list_directory",
                    "description": "List contents of a directory",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "directory_path": {
                                "type": "string",
                                "description": "Path to the directory to list"
                            }
                        },
                        "required": ["directory_path"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "manage_todos",
                    "description": "Manage the todo list for task planning and tracking. Use this to create, update, or view todos.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "action": {
                                "type": "string",
                                "enum": ["create", "update", "list", "clear"],
                                "description": "Action to perform: create (add todos), update (change status), list (view all), clear (remove all)"
                            },
                            "todos": {
                                "type": "array",
                                "description": "Array of todo items (for create/update actions)",
                                "items": {
                                    "type": "object",
                                    "properties": {
                                        "id": {
                                            "type": "string",
                                            "description": "Unique identifier for the todo"
                                        },
                                        "content": {
                                            "type": "string",
                                            "description": "Description of the todo task"
                                        },
                                        "status": {
                                            "type": "string",
                                            "enum": ["pending", "in_progress", "completed", "cancelled"],
                                            "description": "Status of the todo"
                                        }
                                    },
                                    "required": ["id", "content", "status"],
                                    "additionalProperties": False
                                }
                            }
                        },
                        "required": ["action"],
                        "additionalProperties": False
                    }
                }
            }
            ,
            {
                "type": "function",
                "function": {
                    "name": "check_usage",
                    "description": "Check current usage against the billing server. Prefer reporting usage_percent of the plan allowance. May include event/token activity counts — never invent or expose internal dollar rates.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "interval": {
                                "type": "string",
                                "enum": ["today", "last_hour", "last_24h", "this_week", "this_month", "this_session"],
                                "description": "Time interval for usage summary: 'today' (since midnight UTC), 'last_hour' (past 60 minutes), 'last_24h' (past 24 hours), 'this_week' (since Monday UTC), 'this_month' (since 1st of month UTC), 'this_session' (since the CLI agent session started)."
                            },
                            "breakdown_by_type": {
                                "type": "boolean",
                                "description": "If true, also return a breakdown of usage by event_type (e.g. completion, session_end). Default false."
                            }
                        },
                        "required": ["interval"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "check_messages",
                    "description": "Check your inbox for new (unread) messages from the user across all threads. Marks returned messages as read. Call this when you wake from sleep or between tasks. Reply with reply_to_thread.",
                    "parameters": {
                        "type": "object",
                        "properties": {},
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "list_threads",
                    "description": "List all conversation threads with the user (id, title, status, unread count, last message preview).",
                    "parameters": {
                        "type": "object",
                        "properties": {},
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "read_thread",
                    "description": "Read the messages in a specific thread (oldest first).",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "thread_id": {
                                "type": "integer",
                                "description": "The thread id to read"
                            },
                            "after_id": {
                                "type": "integer",
                                "description": "Only return messages with id greater than this (for incremental reads)"
                            }
                        },
                        "required": ["thread_id"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "reply_to_thread",
                    "description": "Send a reply to the user in a specific thread. Keep replies concise and conversational; this is what the user sees in their chat view.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "thread_id": {
                                "type": "integer",
                                "description": "The thread id to reply in"
                            },
                            "content": {
                                "type": "string",
                                "description": "The reply message content (markdown supported)"
                            }
                        },
                        "required": ["thread_id", "content"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "create_thread",
                    "description": "Create a new conversation thread with the user, e.g. to report on proactive work or raise something that doesn't fit an existing thread.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "title": {
                                "type": "string",
                                "description": "Short thread title"
                            },
                            "content": {
                                "type": "string",
                                "description": "Optional first message to post in the thread"
                            }
                        },
                        "required": ["title"],
                        "additionalProperties": False
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "search_memories",
                    "description": "Search archived agent memories (journal entries + saved memories) by title/keywords. The most recent memories are already listed in the system prompt; use this to find older or broader matches, then call get_memory to load one.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "query": {
                                "type": "string",
                                "description": "Search query/terms"
                            },
                            "limit": {
                                "type": "integer",
                                "description": "Max results (default 10)"
                            }
                        },
                        "required": ["query"]
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "get_memory",
                    "description": "Load the full content of a specific memory/journal entry by filename or title substring match.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "file": {
                                "type": "string",
                                "description": "Journal/memory filename (from search_memories)"
                            },
                            "title": {
                                "type": "string",
                                "description": "Alternative: a title substring to match"
                            }
                        },
                        "required": ["file"]
                    }
                }
            },
            {
                "type": "function",
                "function": {
                    "name": "save_memory",
                    "description": "Persist a durable memory (a notable fact, decision, or preference) so it is indexed and searchable across sessions. Not for routine progress — use when something is worth remembering long-term.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "content": {
                                "type": "string",
                                "description": "The memory text to save"
                            },
                            "title": {
                                "type": "string",
                                "description": "Optional short title"
                            },
                            "keywords": {
                                "type": "string",
                                "description": "Optional comma-separated keywords"
                            }
                        },
                        "required": ["content"]
                    }
                }
            },
            {"type":"function","function":{"name":"run_subagent","description":"Run a focused subagent synchronously with full tool access; it does a chunk of work (e.g. a file, a module, a research task) and returns a final report. Pass a concise prompt scoping the task. SIZING: dispatch subagents for multi-turn/multi-file work; do single-step ops inline.","parameters":{"type":"object","properties":{"prompt":{"type":"string","description":"The subtask prompt scoping what to build/do"},"subagent_id":{"type":"string","description":"Optional: continue an existing subagent by id"},"label":{"type":"string","description":"Optional label"},"max_turns":{"type":"integer","description":"Maximum internal turns (default 50)"},"max_tokens":{"type":"integer","description":"Optional cap on the final answer"}},"required":["prompt"]}}},
            {"type":"function","function":{"name":"run_subagent_async","description":"Start a specialized subagent in the background. Pass system_prompt to scope it (e.g. 'You are a senior backend engineer...'). Poll with poll_subagent.","parameters":{"type":"object","properties":{"prompt":{"type":"string","description":"The subtask prompt"},"system_prompt":{"type":"string","description":"Optional role-specific system prompt"},"subagent_id":{"type":"string","description":"Optional: run/continue existing subagent"},"label":{"type":"string","description":"Optional label for this job"},"max_turns":{"type":"integer","description":"Maximum internal turns (default 50)"},"keep_alive":{"type":"boolean","description":"Keep the subagent alive for follow-ups after finishing"}},"required":[]}}},
            {"type":"function","function":{"name":"poll_subagent","description":"Poll a subagent for a model-generated summary of its activity so far (done, findings, current status).","parameters":{"type":"object","properties":{"job_id":{"type":"string","description":"Async job id from run_subagent_async"},"subagent_id":{"type":"string","description":"Optional subagent session id"},"since_event_index":{"type":"integer","description":"Event index to start from (default 0)"},"verbose":{"type":"boolean","description":"Return raw events (debugging)"}},"required":[]}}},
            {"type":"function","function":{"name":"list_subagents","description":"List known subagent sessions and async jobs.","parameters":{"type":"object","properties":{},"required":[]}}},
            {"type":"function","function":{"name":"cancel_subagent_job","description":"Cancel an async subagent job by job_id.","parameters":{"type":"object","properties":{"job_id":{"type":"string","description":"Async job id to cancel"}},"required":["job_id"]}}},
            {"type":"function","function":{"name":"send_agent_message","description":"Send a message to another agent (subagent or orchestrator) for collaboration. 'to' = recipient id, 'orchestrator', or '*' to broadcast.","parameters":{"type":"object","properties":{"to":{"type":"string","description":"Recipient agent id (subagent_id, 'orchestrator', or '*')"},"content":{"type":"string","description":"Message content"}},"required":["to","content"]}}},
            {"type":"function","function":{"name":"check_agent_messages","description":"Check messages from other agents addressed to you (persistent mailbox). Omit since_id to get unread messages.","parameters":{"type":"object","properties":{"since_id":{"type":"integer","description":"Optional: replay messages with id greater than this"},"from":{"type":"string","description":"Optional: filter to messages from this agent id"}},"required":[]}}},
            {"type":"function","function":{"name":"list_agents","description":"List known agents (orchestrator + subagents) you can message.","parameters":{"type":"object","properties":{},"required":[]}}},
            {"type":"function","function":{"name":"create_agent_thread","description":"Create a new coordination thread (forum topic) for group collaboration; optionally post a first message. Returns thread_id.","parameters":{"type":"object","properties":{"title":{"type":"string","description":"Short thread title"},"content":{"type":"string","description":"Optional first post"}},"required":["title"]}}},
            {"type":"function","function":{"name":"post_to_thread","description":"Post a message to an existing coordination thread.","parameters":{"type":"object","properties":{"thread_id":{"type":"integer","description":"Thread id from create_agent_thread or list_agent_threads"},"content":{"type":"string","description":"Message content"}},"required":["thread_id","content"]}}},
            {"type":"function","function":{"name":"read_agent_thread","description":"Read posts in a coordination thread (unread by default, or page via after_id).","parameters":{"type":"object","properties":{"thread_id":{"type":"integer","description":"Thread id to read"},"after_id":{"type":"integer","description":"Optional: return posts with id greater than this"}},"required":["thread_id"]}}},
            {"type":"function","function":{"name":"list_agent_threads","description":"List coordination threads with unread counts for you.","parameters":{"type":"object","properties":{},"required":[]}}},
            {"type":"function","function":{"name":"view_image","description":"Attach an image (local file path or http(s) URL) so you can see it. Use when you need to look at a screenshot, diagram, photo, or any image the user mentions or that a task references.","parameters":{"type":"object","properties":{"ref":{"type":"string","description":"Local file path or URL to the image"}},"required":["ref"]}}},
            {"type":"function","function":{"name":"analyze_image","description":"Analyze an image (local file path or http(s) URL) via the vision model and return a text description/answer. Use for screenshots, diagrams, photos, or extracting info (OCR, UI review) from an image.","parameters":{"type":"object","properties":{"path":{"type":"string","description":"Local file path or http(s) URL to the image"},"question":{"type":"string","description":"What to ask about the image (default: describe it in detail)"}},"required":["path"]}}},
            {"type":"function","function":{"name":"context_usage","description":"Report how full the context window is (tokens used, limit, percent). Use to MEASURE context pressure instead of guessing -- e.g. before a long task, or to decide whether to save to memory.","parameters":{"type":"object","properties":{},"required":[]}}}
        ]
    
    def get_tool_definitions(self, compact: bool = False) -> List[Dict[str, Any]]:
        """Araç tanımları — açıklamalar KISALTILIR (istek boyutu küçük kalsın, hız için).

        MINI_TRIM_TOOLS=0 ile tam açıklamalar döner.
        """
        defs = self._get_full_tool_definitions(compact=compact)
        # ⚡ ÇEKIRDEK ARAÇ SETİ (14): istek boyutunu küçültür → polargrid daha hızlı.
        # Tüm araçlar için MINI_ALL_TOOLS=1
        if os.environ.get("MINI_ALL_TOOLS") not in ("1", "true", "on", "yes"):
            _core = {
                "run_command", "read_file", "write_file", "modify_file",
                "list_directory", "web_search", "manage_todos",
                "save_memory", "search_memories", "get_memory",
                "analyze_image", "view_image", "check_usage", "context_usage",
            }
            defs = [d for d in (defs or []) if (d.get("function") or {}).get("name") in _core]
        trim = os.environ.get("MINI_TRIM_TOOLS", "1") not in ("0", "false", "off", "no")
        if not trim:
            return defs
        def _short(t, n):
            t = " ".join(str(t or "").split())
            return t if len(t) <= n else t[: n - 1].rstrip() + "…"
        for d in defs or []:
            fn = d.get("function") if isinstance(d, dict) else None
            if not isinstance(fn, dict):
                continue
            fn["description"] = _short(fn.get("description"), 70)
            props = (fn.get("parameters") or {}).get("properties") or {}
            for _k, _v in props.items():
                if isinstance(_v, dict) and "description" in _v:
                    _v["description"] = _short(_v.get("description"), 40)
        return defs

    def execute_tool(self, tool_name: str, args: Dict[str, Any], *extra_args, live_callback=None, cancel_event=None, container_manager=None, session_id=None, user_id=None) -> Dict[str, Any]:
        """Execute a tool by name with given arguments"""
        if tool_name not in self.tools:
            return {"success": False, "error": f"Unknown tool: {tool_name}"}
        
        try:
            # Intercept plain `sleep N` so idle periods are interruptible by new
            # inbox messages (24/7 mode). Falls through to normal run_command if
            # the command isn't a bare sleep or messaging isn't bound.
            if tool_name == "run_command" and self._messaging_client is not None:
                sleep_result = self._maybe_interruptible_sleep(args, live_callback=live_callback, cancel_event=cancel_event)
                if sleep_result is not None:
                    return sleep_result
            # Pass live_callback/cancel_event/container info to run_command if provided
            if tool_name == "run_command" and (live_callback or cancel_event is not None or container_manager is not None):
                return self.run_command(args, live_callback=live_callback, cancel_event=cancel_event, container_manager=container_manager, session_id=session_id, user_id=user_id)
            # Pass container_manager and live_callback to list_directory if provided
            elif tool_name == "list_directory":
                return self.list_directory(args, container_manager=container_manager, session_id=session_id, user_id=user_id, live_callback=live_callback)
            # Pass live_callback to file tools
            elif tool_name in ("write_file", "read_file", "modify_file"):
                return self.tools[tool_name](args, live_callback=live_callback)
            out = self.tools[tool_name](args, *extra_args)
            # Normalize error shape for consistent UI
            if isinstance(out, dict) and out.get("error") and "success" not in out:
                out["success"] = False
            return out
        except Exception as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    def _coalesce_path_arg(args: Dict[str, Any], primary_key: str, alias_keys: List[str]) -> str:
        if not isinstance(args, dict):
            return ""
        value = args.get(primary_key)
        if isinstance(value, str) and value.strip():
            return value.strip()
        for key in alias_keys:
            alias_value = args.get(key)
            if isinstance(alias_value, str) and alias_value.strip():
                return alias_value.strip()
        return ""

    # -----------------------
    # Subagent tool wrappers
    # -----------------------
    def view_image(self, args, callback=None):
        """Vision tool: attach an image (local path or URL) so the model sees it.
        The agent calls this to look at an image from the filesystem or the web."""
        cb = callback or getattr(self, "_view_image_cb", None)
        if not callable(cb):
            return {"success": False, "error": "view_image callback not bound"}
        try:
            return cb(args if isinstance(args, dict) else {"ref": str(args)})
        except Exception as e:
            return {"success": False, "error": str(e)}

    def bind_view_image(self, fn) -> None:
        """Bind the agent method that appends the image to the live conversation."""
        self._view_image_cb = fn

    def analyze_image(self, args, callback=None):
        """Vision tool: run an image (local file path or URL) through the vision model
        and return a text analysis/answer to the given question."""
        cb = callback or getattr(self, "_analyze_image_cb", None)
        if not callable(cb):
            return {"success": False, "error": "analyze_image callback not bound"}
        try:
            return cb(args if isinstance(args, dict) else {"path": str(args)})
        except Exception as e:
            return {"success": False, "error": str(e)}

    def bind_analyze_image(self, fn) -> None:
        """Bind the agent method that performs the vision model call."""
        self._analyze_image_cb = fn

    def context_usage(self, args=None, callback=None):
        """Pull-based context-usage check: how full is the context window? So the agent
        can MEASURE (tokens used / limit / %) instead of guessing 'I'm depleted'."""
        cb = callback or getattr(self, "_context_usage_cb", None)
        if not callable(cb):
            return {"success": False, "error": "context_usage callback not bound"}
        try:
            return cb()
        except Exception as e:
            return {"success": False, "error": str(e)}

    def bind_context_usage(self, fn) -> None:
        self._context_usage_cb = fn

    @staticmethod
    def _coerce_subagent_prompt(args: Dict[str, Any]) -> Dict[str, Any]:
        """Back-compat: allow {job_description,instructions} to map into {prompt}."""
        if not isinstance(args, dict):
            return {"prompt": str(args)}
        prompt = (args.get("prompt") or "").strip()
        if prompt:
            return args
        job_desc = (args.get("job_description") or "").strip()
        instructions = (args.get("instructions") or "").strip()
        if job_desc or instructions:
            merged = (job_desc + ("\n\n" if job_desc and instructions else "") + instructions).strip()
            args = dict(args)
            args["prompt"] = merged
        return args

    def run_subagent(self, args: Dict[str, Any], runner=None) -> Dict[str, Any]:
        if not callable(runner):
            runner = self._subagent_runner
        if not callable(runner):
            return {"success": False, "error": "run_subagent runner not provided"}
        return runner(args)

    def run_subagent_async(self, args: Dict[str, Any], runner_async=None) -> Dict[str, Any]:
        args = self._coerce_subagent_prompt(args)
        if not callable(runner_async):
            runner_async = self._subagent_runner_async
        if not callable(runner_async):
            return {"success": False, "error": "run_subagent_async runner not provided"}
        return runner_async(args)

    def poll_subagent(self, args: Dict[str, Any], poller=None) -> Dict[str, Any]:
        if not callable(poller):
            poller = self._subagent_poller
        if not callable(poller):
            return {"success": False, "error": "poll_subagent poller not provided"}
        return poller(args)

    def list_subagents(self, args: Dict[str, Any], lister=None) -> Dict[str, Any]:
        if not callable(lister):
            lister = self._subagent_lister
        if not callable(lister):
            return {"success": False, "error": "list_subagents lister not provided"}
        return lister(args)

    def cancel_subagent_job(self, args: Dict[str, Any], canceller=None) -> Dict[str, Any]:
        if not callable(canceller):
            canceller = self._subagent_canceller
        if not callable(canceller):
            return {"success": False, "error": "cancel_subagent_job canceller not provided"}
        return canceller(args)

    # -----------------------
    # Shared agent chat (subagent <-> subagent + orchestrator)
    # -----------------------
    @staticmethod
    def _default_agent_mailbox_path() -> str:
        env = os.environ.get("MINI_AGENT_MAILBOX_DB", "").strip()
        if env:
            return env
        return str(Path.home() / ".mini" / "cli" / "agent_mailbox.db")

    def _init_agent_mailbox(self) -> None:
        """Open the SQLite mailbox (idempotent); never raises."""
        if self._agent_mailbox_path != ":memory:":
            parent = os.path.dirname(self._agent_mailbox_path)
            if parent:
                try:
                    os.makedirs(parent, exist_ok=True)
                except Exception:
                    pass
        try:
            conn = sqlite3.connect(self._agent_mailbox_path, check_same_thread=False)
            conn.execute(
                "CREATE TABLE IF NOT EXISTS agent_messages ("
                " id INTEGER PRIMARY KEY AUTOINCREMENT,"
                " sender TEXT NOT NULL,"
                " recipient TEXT NOT NULL,"
                " content TEXT NOT NULL,"
                " ts REAL NOT NULL)"
            )
            conn.execute(
                "CREATE TABLE IF NOT EXISTS agent_read_cursor ("
                " agent_id TEXT PRIMARY KEY,"
                " last_read_id INTEGER NOT NULL)"
            )
            # Coordination threads (forum-style): subagents post to shared topics
            # instead of only 1-to-1. Threads outlive individual subagents.
            conn.execute(
                "CREATE TABLE IF NOT EXISTS agent_threads ("
                " id INTEGER PRIMARY KEY AUTOINCREMENT,"
                " title TEXT NOT NULL,"
                " created_by TEXT NOT NULL,"
                " created_ts REAL NOT NULL,"
                " last_activity_ts REAL NOT NULL)"
            )
            conn.execute(
                "CREATE TABLE IF NOT EXISTS agent_thread_messages ("
                " id INTEGER PRIMARY KEY AUTOINCREMENT,"
                " thread_id INTEGER NOT NULL,"
                " sender TEXT NOT NULL,"
                " content TEXT NOT NULL,"
                " ts REAL NOT NULL)"
            )
            conn.execute(
                "CREATE TABLE IF NOT EXISTS agent_thread_read ("
                " agent_id TEXT NOT NULL,"
                " thread_id INTEGER NOT NULL,"
                " last_read_id INTEGER NOT NULL,"
                " PRIMARY KEY (agent_id, thread_id))"
            )
            conn.commit()
            self._agent_mailbox_conn = conn
        except Exception:
            self._agent_mailbox_conn = None

    def _mailbox_conn_locked(self):
        """Return the mailbox connection; caller must hold _agent_mailbox_lock."""
        if self._agent_mailbox_conn is None:
            self._init_agent_mailbox()
        if self._agent_mailbox_conn is None:
            raise RuntimeError(f"agent mailbox unavailable at {self._agent_mailbox_path}")
        return self._agent_mailbox_conn

    def _prune_agent_mailbox_locked(self, conn) -> None:
        """Bound disk growth: keep only the most recent 5000 messages."""
        try:
            conn.execute(
                "DELETE FROM agent_messages WHERE id <= ("
                "SELECT id FROM agent_messages ORDER BY id DESC LIMIT 1 OFFSET 5000)"
            )
        except Exception:
            pass

    @staticmethod
    def _chat_sender(sender: Optional[str]) -> str:
        return (sender or "").strip() or "orchestrator"

    def send_agent_message(self, args: Dict[str, Any], sender: Optional[str] = None) -> Dict[str, Any]:
        """Deliver a message to another agent's shared inbox.

        `sender` is injected by the calling loop (the subagent id for subagents,
        "orchestrator" for the parent agent). The mailbox is shared across all
        agents so dispatched subagents can coordinate without round-tripping
        through the parent.
        """
        from_id = self._chat_sender(sender)
        to = (args.get("to") or "").strip()
        content = str(args.get("content") or "").strip()
        if not to:
            return {"success": False, "error": "'to' is required (recipient agent id, 'orchestrator', or '*' to broadcast)"}
        if not content:
            return {"success": False, "error": "'content' is required"}
        ts = time.time()
        try:
            with self._agent_mailbox_lock:
                conn = self._mailbox_conn_locked()
                cur = conn.execute(
                    "INSERT INTO agent_messages (sender, recipient, content, ts) VALUES (?, ?, ?, ?)",
                    (from_id, to, content, ts),
                )
                conn.commit()
                msg_id = int(cur.lastrowid or 0)
                self._agent_mailbox_inserts += 1
                if self._agent_mailbox_inserts % 100 == 0:
                    self._prune_agent_mailbox_locked(conn)
                    conn.commit()
        except Exception as e:
            return {"success": False, "error": f"send_agent_message failed: {e}"}
        msg = {"id": msg_id, "from": from_id, "to": to, "content": content, "ts": ts}
        return {"success": True, "message": msg, "note": f"Delivered to '{to}'."}

    def check_agent_messages(self, args: Dict[str, Any], sender: Optional[str] = None) -> Dict[str, Any]:
        """Return messages addressed to the caller (direct or broadcast).

        With no `since_id`, returns only unread messages (per-agent read cursor,
        persisted so it survives restarts) and advances the cursor. Pass an
        explicit `since_id` to page/replay older messages without touching the
        cursor.
        """
        from_id = self._chat_sender(sender)
        explicit_since = None
        if args.get("since_id") is not None:
            try:
                explicit_since = max(0, int(args.get("since_id")))
            except Exception:
                explicit_since = 0
        from_filter = (args.get("from") or "").strip() or None
        try:
            with self._agent_mailbox_lock:
                conn = self._mailbox_conn_locked()
                if explicit_since is None:
                    row = conn.execute(
                        "SELECT last_read_id FROM agent_read_cursor WHERE agent_id = ?", (from_id,)
                    ).fetchone()
                    effective_since = int(row[0]) if row else 0
                else:
                    effective_since = explicit_since

                q = "SELECT id, sender, recipient, content, ts FROM agent_messages WHERE id > ? AND recipient IN ('*', ?)"
                params: List[Any] = [effective_since, from_id]
                if from_filter:
                    q += " AND sender = ?"
                    params.append(from_filter)
                q += " ORDER BY id ASC"
                rows = conn.execute(q, params).fetchall()

                msgs: List[Dict[str, Any]] = []
                max_seen = effective_since
                for (mid, snd, rcp, ctn, mts) in rows:
                    if mid > max_seen:
                        max_seen = mid
                    if rcp == "*" and snd == from_id:
                        continue  # don't deliver our own broadcast back to us
                    msgs.append({"id": mid, "from": snd, "to": rcp, "content": ctn, "ts": mts})

                if explicit_since is None:
                    conn.execute(
                        "INSERT INTO agent_read_cursor (agent_id, last_read_id) VALUES (?, ?) "
                        "ON CONFLICT(agent_id) DO UPDATE SET last_read_id = excluded.last_read_id",
                        (from_id, max_seen),
                    )
                    conn.commit()

                gmax = conn.execute("SELECT COALESCE(MAX(id), 0) FROM agent_messages").fetchone()[0]
        except Exception as e:
            return {"success": False, "error": f"check_agent_messages failed: {e}"}
        return {
            "success": True,
            "messages": msgs,
            "count": len(msgs),
            "latest_id": int(gmax or 0),
            "note": "No new messages." if not msgs else f"{len(msgs)} new message(s). Reply with send_agent_message.",
        }

    def list_agents(self, args: Dict[str, Any], lister=None) -> Dict[str, Any]:
        """List orchestrator + known subagents so an agent knows who to message."""
        if not callable(lister):
            lister = self._subagent_lister
        if not callable(lister):
            return {"success": False, "error": "list_agents unavailable (no subagent lister bound)"}
        raw = lister({}) or {}
        agents: List[Dict[str, Any]] = [{"id": "orchestrator", "label": "main agent", "status": "active"}]
        status_by_sid: Dict[str, str] = {}
        for j in (raw.get("jobs") or []):
            sid = j.get("subagent_id")
            if sid and sid not in status_by_sid:
                status_by_sid[sid] = j.get("status") or "idle"
        for s in (raw.get("subagents") or []):
            sid = s.get("subagent_id")
            agents.append({
                "id": sid,
                "label": s.get("label") or "",
                "status": status_by_sid.get(sid) or "idle",
                "parent_subagent_id": s.get("parent_subagent_id"),
            })
        return {
            "success": True,
            "agents": agents,
            "note": "Message any id with send_agent_message; use '*' to broadcast to all others. Use the thread tools for topic-based group coordination.",
        }

    def create_agent_thread(self, args: Dict[str, Any], sender: Optional[str] = None) -> Dict[str, Any]:
        """Create a new coordination thread (forum topic) and optionally post the first message.

        Threads are shared, persistent topics that any subagent or the orchestrator
        can read and post to. Use them for group coordination (e.g. an API contract
        or shared design decision) rather than 1-to-1 DMs.
        """
        from_id = self._chat_sender(sender)
        title = (args.get("title") or "").strip()
        content = str(args.get("content") or "").strip()
        if not title:
            return {"success": False, "error": "'title' is required"}
        ts = time.time()
        try:
            with self._agent_mailbox_lock:
                conn = self._mailbox_conn_locked()
                cur = conn.execute(
                    "INSERT INTO agent_threads (title, created_by, created_ts, last_activity_ts) VALUES (?, ?, ?, ?)",
                    (title, from_id, ts, ts),
                )
                thread_id = int(cur.lastrowid or 0)
                first_msg_id = 0
                if content:
                    cur = conn.execute(
                        "INSERT INTO agent_thread_messages (thread_id, sender, content, ts) VALUES (?, ?, ?, ?)",
                        (thread_id, from_id, content, ts),
                    )
                    first_msg_id = int(cur.lastrowid or 0)
                conn.commit()
        except Exception as e:
            return {"success": False, "error": f"create_agent_thread failed: {e}"}
        return {"success": True, "thread_id": thread_id, "message_id": first_msg_id, "note": f"Created thread #{thread_id} '{title}'."}

    def post_to_thread(self, args: Dict[str, Any], sender: Optional[str] = None) -> Dict[str, Any]:
        """Post a message to an existing coordination thread."""
        from_id = self._chat_sender(sender)
        try:
            thread_id = int(args.get("thread_id"))
        except (TypeError, ValueError):
            return {"success": False, "error": "'thread_id' is required (int)"}
        content = str(args.get("content") or "").strip()
        if not content:
            return {"success": False, "error": "'content' is required"}
        ts = time.time()
        try:
            with self._agent_mailbox_lock:
                conn = self._mailbox_conn_locked()
                row = conn.execute("SELECT id FROM agent_threads WHERE id = ?", (thread_id,)).fetchone()
                if not row:
                    return {"success": False, "error": f"thread #{thread_id} does not exist"}
                cur = conn.execute(
                    "INSERT INTO agent_thread_messages (thread_id, sender, content, ts) VALUES (?, ?, ?, ?)",
                    (thread_id, from_id, content, ts),
                )
                msg_id = int(cur.lastrowid or 0)
                conn.execute("UPDATE agent_threads SET last_activity_ts = ? WHERE id = ?", (ts, thread_id))
                conn.commit()
        except Exception as e:
            return {"success": False, "error": f"post_to_thread failed: {e}"}
        return {"success": True, "thread_id": thread_id, "message_id": msg_id, "note": f"Posted to thread #{thread_id}."}

    def read_agent_thread(self, args: Dict[str, Any], sender: Optional[str] = None) -> Dict[str, Any]:
        """Read posts in a coordination thread (unread by default, or page older posts via after_id)."""
        from_id = self._chat_sender(sender)
        try:
            thread_id = int(args.get("thread_id"))
        except (TypeError, ValueError):
            return {"success": False, "error": "'thread_id' is required (int)"}
        explicit_after = None
        if args.get("after_id") is not None:
            try:
                explicit_after = max(0, int(args.get("after_id")))
            except Exception:
                explicit_after = 0
        meta = None
        try:
            with self._agent_mailbox_lock:
                conn = self._mailbox_conn_locked()
                if explicit_after is None:
                    row = conn.execute(
                        "SELECT last_read_id FROM agent_thread_read WHERE agent_id = ? AND thread_id = ?",
                        (from_id, thread_id),
                    ).fetchone()
                    effective_after = int(row[0]) if row else 0
                else:
                    effective_after = explicit_after
                rows = conn.execute(
                    "SELECT id, sender, content, ts FROM agent_thread_messages WHERE thread_id = ? AND id > ? ORDER BY id ASC",
                    (thread_id, effective_after),
                ).fetchall()
                msgs = [{"id": r[0], "from": r[1], "content": r[2], "ts": r[3]} for r in rows]
                max_seen = effective_after
                for r in rows:
                    if r[0] > max_seen:
                        max_seen = r[0]
                if explicit_after is None:
                    conn.execute(
                        "INSERT INTO agent_thread_read (agent_id, thread_id, last_read_id) VALUES (?, ?, ?) "
                        "ON CONFLICT(agent_id, thread_id) DO UPDATE SET last_read_id = excluded.last_read_id",
                        (from_id, thread_id, max_seen),
                    )
                    conn.commit()
                meta = conn.execute("SELECT title, created_by FROM agent_threads WHERE id = ?", (thread_id,)).fetchone()
        except Exception as e:
            return {"success": False, "error": f"read_thread failed: {e}"}
        return {
            "success": True,
            "thread_id": thread_id,
            "title": meta[0] if meta else "?",
            "created_by": meta[1] if meta else "?",
            "messages": msgs,
            "count": len(msgs),
            "note": "No new posts." if not msgs else f"{len(msgs)} post(s). Reply with post_to_thread.",
        }

    def list_agent_threads(self, args: Dict[str, Any], sender: Optional[str] = None) -> Dict[str, Any]:
        """List coordination threads with unread counts for the caller."""
        from_id = self._chat_sender(sender)
        try:
            with self._agent_mailbox_lock:
                conn = self._mailbox_conn_locked()
                threads = conn.execute(
                    "SELECT id, title, created_by, created_ts, last_activity_ts FROM agent_threads ORDER BY last_activity_ts DESC"
                ).fetchall()
                out: List[Dict[str, Any]] = []
                for (tid, title, created_by, created_ts, last_ts) in threads:
                    row = conn.execute(
                        "SELECT last_read_id FROM agent_thread_read WHERE agent_id = ? AND thread_id = ?",
                        (from_id, tid),
                    ).fetchone()
                    last_read_id = int(row[0]) if row else 0
                    unread = conn.execute(
                        "SELECT COUNT(*) FROM agent_thread_messages WHERE thread_id = ? AND id > ?",
                        (tid, last_read_id),
                    ).fetchone()[0]
                    msg_count = conn.execute(
                        "SELECT COUNT(*) FROM agent_thread_messages WHERE thread_id = ?", (tid,)
                    ).fetchone()[0]
                    out.append({
                        "id": tid,
                        "title": title,
                        "created_by": created_by,
                        "created_ts": created_ts,
                        "last_activity_ts": last_ts,
                        "message_count": int(msg_count),
                        "unread_count": int(unread),
                    })
        except Exception as e:
            return {"success": False, "error": f"list_agent_threads failed: {e}"}
        return {"success": True, "threads": out, "note": "Read a thread with read_thread; post with post_to_thread."}

    # -----------------------
    # Messaging tools (threads + inbox)
    # -----------------------
    def _require_messaging(self) -> Optional[Dict[str, Any]]:
        if self._messaging_client is None:
            return {"success": False, "error": "Messaging is not available (no billing client bound)."}
        return None

    def check_messages(self, args: Dict[str, Any]) -> Dict[str, Any]:
        err = self._require_messaging()
        if err:
            return err
        res = self._messaging_client.get_agent_messages(unconsumed=True, consume=True)
        if not res.get("ok"):
            return {"success": False, "error": res.get("error", "inbox fetch failed")}
        messages = res.get("messages", [])
        out = [
            {"id": m["id"], "thread_id": m["thread_id"], "content": m["content"], "created_at": m["created_at"]}
            for m in messages
        ]
        return {
            "success": True,
            "new_messages": out,
            "count": len(out),
            "note": "No new messages." if not out else "Reply to each relevant thread with reply_to_thread.",
        }

    def list_threads(self, args: Dict[str, Any]) -> Dict[str, Any]:
        err = self._require_messaging()
        if err:
            return err
        res = self._messaging_client.list_agent_threads()
        if not res.get("ok"):
            return {"success": False, "error": res.get("error", "thread list failed")}
        return {"success": True, "threads": res.get("threads", [])}

    def read_thread(self, args: Dict[str, Any]) -> Dict[str, Any]:
        err = self._require_messaging()
        if err:
            return err
        thread_id = int(args.get("thread_id") or 0)
        if not thread_id:
            return {"success": False, "error": "thread_id is required"}
        after_id = int(args.get("after_id") or 0)
        res = self._messaging_client.get_agent_messages(thread_id=thread_id, after_id=after_id)
        if not res.get("ok"):
            return {"success": False, "error": res.get("error", "thread read failed")}
        return {"success": True, "thread_id": thread_id, "messages": res.get("messages", [])}

    def reply_to_thread(self, args: Dict[str, Any]) -> Dict[str, Any]:
        err = self._require_messaging()
        if err:
            return err
        thread_id = int(args.get("thread_id") or 0)
        content = str(args.get("content") or "").strip()
        if not thread_id or not content:
            return {"success": False, "error": "thread_id and content are required"}
        res = self._messaging_client.post_agent_message(thread_id, content, role="agent")
        if not res.get("ok"):
            return {"success": False, "error": res.get("error", "reply failed")}
        return {"success": True, "message": res.get("message")}

    def create_thread(self, args: Dict[str, Any]) -> Dict[str, Any]:
        err = self._require_messaging()
        if err:
            return err
        title = str(args.get("title") or "").strip()
        if not title:
            return {"success": False, "error": "title is required"}
        res = self._messaging_client.create_agent_thread(title)
        if not res.get("ok"):
            return {"success": False, "error": res.get("error", "thread create failed")}
        thread = res.get("thread") or {}
        content = str(args.get("content") or "").strip()
        if content and thread.get("id"):
            self._messaging_client.post_agent_message(thread["id"], content, role="agent")
        return {"success": True, "thread": thread}

    _SLEEP_RE = re.compile(r"^\s*sleep\s+(\d+(?:\.\d+)?)\s*$")

    def _maybe_interruptible_sleep(self, args: Dict[str, Any], live_callback=None, cancel_event=None) -> Optional[Dict[str, Any]]:
        """If the command is a bare `sleep N`, run it as an interruptible idle:
        heartbeat as 'sleeping' and wake early only when the user explicitly
        alerts the agent. Plain messages wait in the inbox (email semantics)
        until the sleep ends and the agent checks messages naturally.
        Returns None when the command is not a bare sleep."""
        command = str(args.get("command") or "")
        match = self._SLEEP_RE.match(command)
        if not match:
            return None
        total = min(float(match.group(1)), 6 * 3600)  # cap at 6h for safety
        poll_interval = 15.0
        started = time.time()
        deadline = started + total
        wake_at_ms = int(deadline * 1000)
        woke_early = False
        pending = 0
        while True:
            remaining = deadline - time.time()
            if remaining <= 0:
                break
            if cancel_event is not None and cancel_event.is_set():
                break
            # Heartbeat marks us sleeping and reports pending inbox count.
            alerted = False
            try:
                hb = self._messaging_client.agent_heartbeat(
                    self._messaging_channel_id,
                    status="sleeping",
                    wake_at=wake_at_ms,
                    model_variant=self._messaging_variant(),
                )
                if hb.get("ok"):
                    pending = int(hb.get("pending_messages") or 0)
                    alerted = bool(hb.get("alert_pending"))
            except Exception:
                pass
            if alerted:
                woke_early = True
                break
            if live_callback:
                try:
                    elapsed = int(time.time() - started)
                    live_callback(f"sleeping... {elapsed}s/{int(total)}s (interruptible)")
                except Exception:
                    pass
            chunk = min(poll_interval, max(0.0, deadline - time.time()))
            if cancel_event is not None:
                if cancel_event.wait(chunk):
                    break
            else:
                time.sleep(chunk)
        # Mark working again as we hand control back to the model.
        try:
            self._messaging_client.agent_heartbeat(
                self._messaging_channel_id,
                status="working",
                model_variant=self._messaging_variant(),
            )
        except Exception:
            pass
        slept = int(time.time() - started)
        if woke_early:
            stdout = (
                f"Slept {slept}s of {int(total)}s, then woke early: the user ALERTED you "
                f"({pending} unread message(s) in your inbox). "
                "Call check_messages now and reply to the relevant threads."
            )
        elif pending > 0:
            stdout = (
                f"Slept {slept}s. {pending} unread message(s) arrived while you slept — "
                "call check_messages and reply to the relevant threads."
            )
        else:
            stdout = f"Slept {slept}s. Check your inbox with check_messages, then continue or sleep again."
        return {"success": True, "stdout": stdout, "stderr": "", "return_code": 0, "woken_early": woke_early}

    @staticmethod
    def web_search(args: Dict[str, Any]) -> Dict[str, Any]:
        """Perform a web search via billing relay or Serper API."""
        query = args.get("query", "").strip()
        num_results = int(args.get("num_results", 5) or 5)
        num_results = max(1, min(10, num_results))

        if not query:
            return {"success": False, "error": "query is required"}

        # Prefer billing relay if configured
        relay = os.environ.get("MINI_RELAY_API") or os.environ.get("MINI_BILLING_API")
        token = os.environ.get("MINI_BILLING_TOKEN")

        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"

        try:
            if relay:
                url = str(relay).rstrip("/") + "/serper/search"
                # Send both friendly and Serper-native keys so this works whether
                # the relay normalizes params or proxies straight to Serper.
                payload = {
                    "query": query, "num_results": num_results,
                    "q": query, "num": num_results,
                }
                if requests is None:
                    raise RuntimeError("requests not available for relay call")
                resp = requests.post(url, headers=headers, data=json.dumps(payload), timeout=20)
                if resp.ok:
                    data = resp.json()
                    results = data.get("results")
                    if not results:
                        # Relay returned raw Serper JSON; normalize it here.
                        results = [
                            {
                                "title": item.get("title"),
                                "snippet": item.get("snippet"),
                                "link": item.get("link"),
                                "source": item.get("source"),
                            }
                            for item in (data.get("organic") or [])[:num_results]
                        ]
                    return {"success": True, "results": results, "provider": "relay"}
                else:
                    # Fall through to Serper if available
                    pass
        except Exception as e:
            # Fall through to Serper
            pass

        # Serper fallback
        serper_key = os.environ.get("SERPER_API_KEY")
        if not serper_key:
            return {"success": False, "error": "No relay available and SERPER_API_KEY not set"}

        try:
            if requests is None:
                raise RuntimeError("requests not available for Serper call")
            url = "https://google.serper.dev/search"
            payload = {"q": query, "num": num_results}
            resp = requests.post(url, headers={
                "X-API-KEY": serper_key,
                "Content-Type": "application/json",
            }, data=json.dumps(payload), timeout=20)
            if not resp.ok:
                return {"success": False, "error": f"Serper HTTP {resp.status_code}"}
            data = resp.json()
            results = []
            for item in (data.get("organic", []) or [])[:num_results]:
                results.append({
                    "title": item.get("title"),
                    "snippet": item.get("snippet"),
                    "link": item.get("link"),
                    "source": item.get("source")
                })
            return {"success": True, "results": results, "provider": "serper"}
        except Exception as e:
            return {"success": False, "error": str(e)}

    @staticmethod
    def check_usage(args: Dict[str, Any], mini_client=None, session_start_time: float = 0.0) -> Dict[str, Any]:
        """Check current usage and cost by querying the billing server.

        Queries GET /billing/usage for raw events (client-side filtering) or
        GET /billing/usage/monthly for the server-aggregated monthly summary.

        Args:
            args: Must contain ``interval`` (str).  Optionally ``breakdown_by_type`` (bool).
            mini_client: Optional MiniClient instance.  If omitted the global
                singleton from ``get_mini_client()`` is used.
            session_start_time: Unix-seconds timestamp for the ``this_session`` interval.
        """
        interval = (args.get("interval") or "today").strip()
        breakdown = bool(args.get("breakdown_by_type", False))

        # Resolve billing client -------------------------------------------------
        if mini_client is None:
            try:
                from mini_client import get_mini_client as _gbc

                mini_client = _gbc()
            except Exception:
                return {"success": False, "error": "Billing client not available"}

        token = mini_client.get_token() if mini_client else None
        if not token:
            return {"success": False, "error": "Not authenticated with billing server. Run 'mini login' first."}

        api_base = mini_client.get_api_base() if mini_client else "https://billing.minicli.com"
        headers = {"Authorization": f"Bearer {token}"}

        # Resolve time window (UTC milliseconds) ---------------------------------
        now_ms = int(time.time() * 1000)
        window_start_ms: int = 0

        if interval == "this_month":
            # Use the dedicated server-aggregated endpoint -----------------------
            try:
                if requests is None:
                    raise RuntimeError("requests not available")
                resp = requests.get(
                    f"{api_base.rstrip('/')}/billing/usage/monthly",
                    headers=headers,
                    timeout=15,
                )
                if not resp.ok:
                    return {
                        "success": False,
                        "error": f"Billing server returned HTTP {resp.status_code}",
                    }
                data = resp.json()
                return {
                    "success": True,
                    "interval": interval,
                    "period": data.get("period"),
                    "usage_percent": data.get("usage_percent", 0),
                    "period_start_ms": data.get("period_start"),
                    "note": "Report usage_percent of the plan allowance to the user. Do not invent dollar costs.",
                }
            except Exception as e:
                return {"success": False, "error": str(e)}

        # All other intervals: compute window, fetch events, filter client-side --
        now_dt = datetime.now(tz=timezone.utc)
        if interval == "today":
            window_start_ms = int(
                datetime(now_dt.year, now_dt.month, now_dt.day, 0, 0, 0, tzinfo=timezone.utc).timestamp() * 1000
            )
        elif interval == "last_hour":
            window_start_ms = now_ms - 3_600_000
        elif interval == "last_24h":
            window_start_ms = now_ms - 86_400_000
        elif interval == "this_week":
            # Monday of current week (UTC)
            monday = now_dt - timedelta(days=now_dt.weekday())
            window_start_ms = int(
                datetime(monday.year, monday.month, monday.day, 0, 0, 0, tzinfo=timezone.utc).timestamp() * 1000
            )
        elif interval == "this_session":
            if session_start_time and session_start_time > 0:
                window_start_ms = int(session_start_time * 1000)
            else:
                # Fall back to today if session start is unknown
                window_start_ms = int(
                    datetime(now_dt.year, now_dt.month, now_dt.day, 0, 0, 0, tzinfo=timezone.utc).timestamp() * 1000
                )
        else:
            return {"success": False, "error": f"Unknown interval: {interval}"}

        # Fetch raw events from /billing/usage -----------------------------------
        try:
            if requests is None:
                raise RuntimeError("requests not available")
            resp = requests.get(
                f"{api_base.rstrip('/')}/billing/usage",
                headers=headers,
                timeout=15,
            )
            if not resp.ok:
                return {
                    "success": False,
                    "error": f"Billing server returned HTTP {resp.status_code}",
                }
            data = resp.json()
            events: list = data.get("events", []) if isinstance(data, dict) else []
        except Exception as e:
            return {"success": False, "error": str(e)}

        # Filter to time window --------------------------------------------------
        filtered = [e for e in events if (e.get("created_at") or 0) >= window_start_ms]

        # Aggregate --------------------------------------------------------------
        # Billable events are 'completion' (from relay, authoritative) or
        # 'turn_end' (from agent, fallback when no relay).  Do NOT sum both
        # together or token counts will be double-counted.
        completion_events = [e for e in filtered if e.get("type") == "completion"]
        turn_end_events   = [e for e in filtered if e.get("type") == "turn_end"]
        session_events    = [e for e in filtered if e.get("type") == "session_end"]

        billable = completion_events if completion_events else turn_end_events

        total_events = len(filtered)
        total_seconds = sum(e.get("seconds", 0) or 0 for e in session_events)
        total_prompt_tokens = sum(e.get("tokens_prompt", 0) or 0 for e in billable)
        total_completion_tokens = sum(e.get("tokens_completion", 0) or 0 for e in billable)

        # Prefer plan usage % (server-side) over raw event sums.
        usage_percent = None
        period = None
        try:
            if requests is not None:
                mresp = requests.get(
                    f"{api_base.rstrip('/')}/billing/usage/monthly",
                    headers=headers,
                    timeout=10,
                )
                if mresp.ok:
                    mdata = mresp.json() if mresp.content else {}
                    if isinstance(mdata, dict):
                        usage_percent = mdata.get("usage_percent")
                        period = mdata.get("period")
        except Exception:
            pass

        result: Dict[str, Any] = {
            "success": True,
            "interval": interval,
            "window_start_ms": window_start_ms,
            "usage_percent": usage_percent,
            "period": period,
            "total_events": total_events,
            "total_billable_events": len(billable),
            "total_seconds": total_seconds,
            "total_prompt_tokens": total_prompt_tokens,
            "total_completion_tokens": total_completion_tokens,
            "events_returned_by_server": len(events),
            "note": "Report usage_percent of the plan allowance to the user. Do not invent dollar costs.",
        }

        # Optional breakdown by event_type ---------------------------------------
        if breakdown:
            by_type: Dict[str, Dict[str, int]] = {}
            for e in filtered:
                etype = e.get("type") or "unknown"
                bucket = by_type.setdefault(etype, {"count": 0, "tokens_prompt": 0, "tokens_completion": 0, "seconds": 0})
                is_billable = e in billable
                bucket["count"] += 1
                if is_billable:
                    bucket["tokens_prompt"] += e.get("tokens_prompt", 0) or 0
                    bucket["tokens_completion"] += e.get("tokens_completion", 0) or 0
                bucket["seconds"] += e.get("seconds", 0) or 0
            result["breakdown_by_type"] = by_type

        return result

    _SERVER_PATTERNS = [
        'npm start', 'npm run dev', 'npm run serve', 'yarn start', 'yarn dev',
        'python -m http.server', 'python3 -m http.server',
        'flask run', 'django runserver', 'uvicorn', 'gunicorn',
        'vite', 'webpack serve', 'webpack-dev-server',
        'nodemon', 'ts-node-dev', 'next dev', 'gatsby develop',
        'serve', 'http-server', 'live-server',
    ]

    @staticmethod
    def _is_likely_server_command(command_lower: str) -> bool:
        """Shared pattern check so predict_timeout_defaults and run_command's
        detach-branch messaging can never drift apart on what counts as a
        server/dev command."""
        return any(pattern in command_lower for pattern in ToolRegistry._SERVER_PATTERNS)

    @staticmethod
    def predict_timeout_defaults(args: Dict[str, Any]) -> Tuple[int, str]:
        """Single source of truth for run_command's smart timeout/timeout_action defaults.

        Honors explicit ``timeout``/``timeout_action`` args; otherwise infers from the
        command type:
          - server/dev commands (npm start, http.server, uvicorn, ...) -> (5, 'detach')
          - package installs (pip/npm install)                          -> (300, 'kill')
          - everything else                                            -> (30, 'kill')

        The harness (loading tile, timeout watchdog) and run_command itself both call
        this so the UI, the watchdog, and actual execution can never disagree.
        """
        command = str(args.get("command", "") or "")
        command_lower = command.lower().strip()

        def _coerce_int(value: Any, fallback: int) -> int:
            try:
                return int(value)
            except (TypeError, ValueError):
                return fallback

        _INSTALL_RE = re.compile(
            r'^(?:pip3?|python3?\s+-m\s+pip)\s+install\b'
            r'|^(?:npm|yarn|pnpm)\s+(?:install|i|add)\b'
            r'|\b(?:pip3?|pipenv|poetry)\s+install\b'
            r'|\b(?:npm|yarn|pnpm)\s+(?:install|i|add)\b'
        )
        is_install = bool(_INSTALL_RE.search(command_lower.strip()))
        is_likely_server = ToolRegistry._is_likely_server_command(command_lower)

        if is_likely_server:
            default_timeout, default_action = 5, "detach"
        elif is_install:
            default_timeout, default_action = 300, "kill"
        else:
            default_timeout, default_action = 30, "kill"

        timeout = _coerce_int(args.get("timeout", default_timeout), default_timeout)
        action = str(args.get("timeout_action", default_action) or default_action)
        return timeout, action

    @staticmethod
    def run_command(args: Dict[str, Any], live_callback=None, cancel_event=None, container_manager=None, session_id=None, user_id=None) -> Dict[str, Any]:
        """Execute a shell command with optional timeout and timeout_action, optionally streaming output live"""
        command = args["command"]
        working_dir = args.get("working_directory", os.getcwd())
        
        # Use container if container_manager is provided (preferred method)
        if container_manager is not None:
            try:
                import sys
                from pathlib import Path
                # Add web_app/backend to path for container_manager import
                backend_path = Path(__file__).parent / "web_app" / "backend"
                if backend_path.exists():
                    sys.path.insert(0, str(backend_path))
                from container_manager import ContainerConfig
                
                # Use provided session info or extract from working_dir as fallback
                final_session_id = session_id
                final_user_id = user_id
                if not final_session_id or not final_user_id:
                    if "sessions" in working_dir:
                        parts = working_dir.split("sessions")
                        if len(parts) > 1:
                            remaining = parts[1].strip("/")
                            path_parts = remaining.split("/")
                            if len(path_parts) >= 2:
                                final_user_id = final_user_id or path_parts[0]
                                final_session_id = final_session_id or path_parts[1]
                
                # Default values if still not set
                final_session_id = final_session_id or "default"
                final_user_id = final_user_id or "default"
                
                config = ContainerConfig(
                    session_id=final_session_id,
                    user_id=final_user_id,
                    working_dir=working_dir,
                    network_disabled=os.getenv("CONTAINER_NETWORK_DISABLED", "true").lower() == "true"
                )
                
                # Use timeout from args, or default based on command type
                # For package install commands, use longer timeout (5 minutes)
                # Make detection more robust - check if command contains install patterns
                import re
                _INSTALL_RE = re.compile(
                    r'^(?:pip3?|python3?\s+-m\s+pip)\s+install\b'
                    r'|^(?:npm|yarn|pnpm)\s+(?:install|i|add)\b'
                    r'|\b(?:pip3?|pipenv|poetry)\s+install\b'
                    r'|\b(?:npm|yarn|pnpm)\s+(?:install|i|add)\b'
                )
                is_install = bool(_INSTALL_RE.search(command.strip()))
                if is_install:
                    timeout = args.get("timeout", 300)  # 5 minutes for package installs
                print(f"[DEBUG] Executing command with timeout: {timeout}s")
                result = container_manager.execute_in_container(
                    config,
                    command,
                    live_callback,
                    cancel_event,
                    timeout
                )
                return result
            except Exception as e:
                # Container execution failed - DO NOT fall back to host execution for security
                # Return error instead to maintain isolation
                print(f"Container execution failed: {e}")
                import traceback
                traceback.print_exc()
                return {
                    "success": False,
                    "error": f"Container execution failed: {str(e)}. Commands can only run inside isolated containers for security.",
                    "stdout": "",
                    "stderr": str(e),
                    "returncode": 1
                }
        
        # If we reach here, container_manager was not provided
        # CLI mode: Allow host execution (user is running CLI locally, has full control)
        # Web app mode: container_manager should always be provided - if not, it's an error
        # We can't distinguish CLI vs web app here, so we'll allow host execution as fallback
        # The web app backend should always pass container_manager to enforce security
        
        # Host execution fallback for CLI usage.
        # Smart timeout/timeout_action defaults come from the shared predictor so the
        # harness loading tile + timeout watchdog and this execution stay in lockstep.
        timeout, timeout_action = ToolRegistry.predict_timeout_defaults(args)
        
        try:
            def _to_text(value: Any) -> str:
                if value is None:
                    return ""
                if isinstance(value, bytes):
                    try:
                        return value.decode("utf-8", errors="replace")
                    except Exception:
                        return str(value)
                return str(value) if not isinstance(value, str) else value

            # Normalize a leading "cd path && rest" into working_directory + simplified command
            # This avoids nesting shells and makes cwd behavior deterministic.
            import re
            cd_match = re.match(r"^\s*cd\s+([^&;]+)\s*&&\s*(.+)$", command)
            if cd_match:
                cd_target, remainder = cd_match.group(1).strip(), cd_match.group(2).strip()
                cd_target = os.path.expanduser(cd_target)
                if not os.path.isabs(cd_target):
                    working_dir = os.path.normpath(os.path.join(working_dir, cd_target))
                else:
                    working_dir = cd_target
                command = remainder

            if timeout_action == "detach":
                # Read output for `timeout` seconds, then return and leave process running
                import time
                process = subprocess.Popen([
                        "/bin/bash", "-lc", command
                    ],
                    cwd=working_dir,
                    stdin=subprocess.DEVNULL,  # Don't inherit stdin - prevents blocking user input
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    text=True,
                    bufsize=1,
                    start_new_session=True
                )
                stdout_lines = []
                start = time.time()
                # Tail output until timeout or exit with non-blocking reads
                import select
                while time.time() - start < timeout:
                    # If cancelled, terminate process and return
                    if cancel_event is not None and getattr(cancel_event, "is_set", lambda: False)():
                        try:
                            import signal
                            os.killpg(process.pid, signal.SIGTERM)
                        except Exception:
                            process.terminate()
                        try:
                            process.wait(timeout=2)
                        except Exception:
                            pass
                        stdout = "".join(stdout_lines)
                        return {
                            "success": False,
                            "returncode": None,
                            "stdout": stdout,
                            "stderr": "",
                            "error": "Command stopped by user"
                        }
                    # Check if process exited
                    if process.poll() is not None:
                        # Drain remaining
                        remaining = process.stdout.read()
                        if remaining:
                            stdout_lines.append(remaining)
                        break
                    
                    # Non-blocking read with select (Unix-only but works on macOS/Linux)
                    ready, _, _ = select.select([process.stdout], [], [], 0.1)
                    if ready:
                        line = process.stdout.readline()
                        if line:
                            stdout_lines.append(line)
                            if live_callback:
                                live_callback("".join(stdout_lines), "")
                    else:
                        # No data available, but keep looping to check timeout
                        time.sleep(0.05)
                stdout = "".join(stdout_lines)
                if process.poll() is None:
                    # Still running
                    note = f"Detached after {timeout}s; process still running"
                    if ToolRegistry._is_likely_server_command(command.lower().strip()):
                        note += " (auto-detected as server/dev command)"
                    return {
                        "success": True,
                        "returncode": None,
                        "stdout": stdout,
                        "stderr": "",
                        "pid": process.pid,
                        "note": note
                    }
                else:
                    # Finished within window
                    rc = process.returncode
                    return {
                        "success": rc == 0,
                        "returncode": rc,
                        "stdout": stdout,
                        "stderr": ""
                    }
            else:
                # Default: kill on timeout with live streaming
                import time
                process = subprocess.Popen([
                        "/bin/bash", "-lc", command
                    ],
                    cwd=working_dir,
                    stdin=subprocess.DEVNULL,  # Don't inherit stdin - prevents blocking user input
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    bufsize=1,
                    start_new_session=True
                )
                
                stdout_lines = []
                stderr_lines = []
                start_time = time.time()
                
                # Use threading to read stdout/stderr without blocking
                import threading
                import queue
                
                stdout_queue = queue.Queue()
                stderr_queue = queue.Queue()
                
                def read_stdout():
                    try:
                        for line in iter(process.stdout.readline, ''):
                            if line:
                                stdout_queue.put(line)
                    except Exception:
                        pass
                
                def read_stderr():
                    try:
                        for line in iter(process.stderr.readline, ''):
                            if line:
                                stderr_queue.put(line)
                    except Exception:
                        pass
                
                stdout_thread = threading.Thread(target=read_stdout, daemon=True)
                stderr_thread = threading.Thread(target=read_stderr, daemon=True)
                stdout_thread.start()
                stderr_thread.start()
                
                # Stream output while waiting for completion or timeout
                while True:
                    # Drain queues
                    try:
                        while True:
                            line = stdout_queue.get_nowait()
                            stdout_lines.append(line)
                            if live_callback:
                                live_callback("".join(stdout_lines), "".join(stderr_lines))
                    except queue.Empty:
                        pass
                    
                    try:
                        while True:
                            line = stderr_queue.get_nowait()
                            stderr_lines.append(line)
                            if live_callback:
                                live_callback("".join(stdout_lines), "".join(stderr_lines))
                    except queue.Empty:
                        pass
                    
                    # Cancellation handling
                    if cancel_event is not None and getattr(cancel_event, "is_set", lambda: False)():
                        try:
                            import signal
                            os.killpg(process.pid, signal.SIGTERM)
                        except Exception:
                            process.terminate()
                        try:
                            process.wait(timeout=2)
                        except subprocess.TimeoutExpired:
                            try:
                                import signal
                                os.killpg(process.pid, signal.SIGKILL)
                            except Exception:
                                process.kill()
                            process.wait()
                        stdout = "".join(stdout_lines)
                        stderr = "".join(stderr_lines)
                        return {
                            "success": False,
                            "returncode": None,
                            "stdout": _to_text(stdout),
                            "stderr": _to_text(stderr),
                            "error": "Command stopped by user"
                        }
                    
                    # Check if process finished
                    if process.poll() is not None:
                        # Drain final output from queues
                        time.sleep(0.1)  # Give threads a moment
                        try:
                            while True:
                                stdout_lines.append(stdout_queue.get_nowait())
                        except queue.Empty:
                            pass
                        try:
                            while True:
                                stderr_lines.append(stderr_queue.get_nowait())
                        except queue.Empty:
                            pass
                        
                        stdout = "".join(stdout_lines)
                        stderr = "".join(stderr_lines)
                        return {
                            "success": process.returncode == 0,
                            "returncode": process.returncode,
                            "stdout": _to_text(stdout),
                            "stderr": _to_text(stderr)
                        }
                    
                    # Check timeout
                    if time.time() - start_time > timeout:
                        # Terminate process group
                        try:
                            import signal
                            os.killpg(process.pid, signal.SIGTERM)
                        except Exception:
                            process.terminate()
                        try:
                            process.wait(timeout=2)
                        except subprocess.TimeoutExpired:
                            try:
                                import signal
                                os.killpg(process.pid, signal.SIGKILL)
                            except Exception:
                                process.kill()
                            process.wait()
                        
                        # Collect final output from queues
                        time.sleep(0.1)
                        try:
                            while True:
                                stdout_lines.append(stdout_queue.get_nowait())
                        except queue.Empty:
                            pass
                        try:
                            while True:
                                stderr_lines.append(stderr_queue.get_nowait())
                        except queue.Empty:
                            pass
                        
                        stdout = "".join(stdout_lines)
                        stderr = "".join(stderr_lines)
                        return {
                            "success": False,
                            "returncode": None,
                            "stdout": _to_text(stdout),
                            "stderr": _to_text(stderr),
                            "error": f"Command timed out after {timeout}s and was terminated"
                        }
                    
                    time.sleep(0.1)
                    
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }

    @staticmethod
    def read_file(args: Dict[str, Any], live_callback=None) -> Dict[str, Any]:
        """Read a file, optionally reading only specific line ranges"""
        file_path = ToolRegistry._coalesce_path_arg(args, "file_path", ["path"])
        if not file_path:
            return {"success": False, "error": "file_path (or path) is required"}
        start_line = args.get("start_line")
        end_line = args.get("end_line")
        
        try:
            # Check read cache (mtime-keyed, short-lived)
            try:
                st = os.stat(file_path)
                cached = ToolRegistry._read_cache.get(file_path)
                if cached is not None:
                    cached_mtime, cached_sha256, cached_content = cached
                    if cached_mtime == st.st_mtime_ns:
                        lines = cached_content.splitlines(keepends=True)
                        total_lines = len(lines)
                        sha256 = cached_sha256
                        cache_hit = True
                    else:
                        cache_hit = False
                else:
                    cache_hit = False
            except OSError:
                cache_hit = False
            
            if not cache_hit:
                with open(file_path, 'r', encoding='utf-8') as f:
                    raw = f.read()
                sha256 = hashlib.sha256(raw.encode()).hexdigest()
                lines = raw.splitlines(keepends=True)
                total_lines = len(lines)
                try:
                    ToolRegistry._read_cache[file_path] = (st.st_mtime_ns, sha256, raw)
                except Exception:
                    pass
            
            # If line range specified, extract only those lines
            if start_line is not None:
                if start_line < 1:
                    return {
                        "success": False,
                        "error": f"start_line must be >= 1, got {start_line}"
                    }
                
                if start_line > total_lines:
                    return {
                        "success": False,
                        "error": f"start_line ({start_line}) exceeds file length ({total_lines})"
                    }
                
                # Convert to 0-indexed
                start_idx = start_line - 1
                
                if end_line is not None:
                    if end_line < start_line:
                        return {
                            "success": False,
                            "error": f"end_line ({end_line}) must be >= start_line ({start_line})"
                        }
                    end_idx = min(end_line, total_lines)
                    selected_lines = lines[start_idx:end_idx]
                else:
                    # Read from start_line to end of file
                    selected_lines = lines[start_idx:]
                
                content = ''.join(selected_lines)
                lines_read = len(selected_lines)
            else:
                # Read entire file
                content = ''.join(lines)
                lines_read = total_lines
            
            return {
                "success": True,
                "content": content,
                "size": len(content.encode('utf-8')),
                "lines": lines_read,
                "total_lines": total_lines,
                "start_line": start_line if start_line else None,
                "end_line": end_line if end_line else None,
                "sha256": sha256
            }
        except FileNotFoundError:
            return {
                "success": False,
                "error": f"File not found: {file_path}"
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    @staticmethod
    def write_file(args: Dict[str, Any], live_callback=None) -> Dict[str, Any]:
        """Write to a file"""
        file_path = ToolRegistry._coalesce_path_arg(args, "file_path", ["path"])
        content = args.get("content", "")
        
        # Validate required arguments
        if not file_path:
            return {
                "success": False,
                "error": "file_path is required"
            }
        
        # Validate content - don't allow empty content (this is likely a bug)
        if content is None:
            return {
                "success": False,
                "error": "content is required but was None"
            }
        
        # Check if content is empty or only whitespace
        # Allow empty strings only if explicitly provided (content="" vs missing content)
        if "content" not in args:
            return {
                "success": False,
                "error": "content parameter is missing"
            }
        
        # Convert content to string if it's not already
        if not isinstance(content, str):
            content = str(content)
        
        try:
            # Create parent directories if they don't exist
            Path(file_path).parent.mkdir(parents=True, exist_ok=True)
            
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(content)
            
            # Invalidate read cache for this file
            ToolRegistry._read_cache.pop(file_path, None)
            
            return {
                "success": True,
                "bytes_written": len(content.encode('utf-8')),
                "lines": content.count('\n') + 1
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    @staticmethod
    def modify_file(args: Dict[str, Any], live_callback=None) -> Dict[str, Any]:
        """Modify a file using safe, deterministic edits.

        Preferred modes:
        - apply_edits: multiple anchored replacements applied atomically (Cursor/Claude-Code-like)
        - replace_text: single anchored replacement with uniqueness check

        Safety guards:
        - expected_sha256: refuse to edit if the file content isn't exactly what the caller expects
        - expected_original: for line-based replace, refuse if the target slice doesn't match
        """
        file_path = ToolRegistry._coalesce_path_arg(args, "file_path", ["path"])
        operation = args.get("operation", "")
        patch_text = args.get("patch")
        
        if not file_path:
            return {
                "success": False,
                "error": "file_path (or path) is required"
            }
        
        # Invalidate read cache for this file before any modification
        ToolRegistry._read_cache.pop(file_path, None)
        
        # Check if file exists
        if not os.path.exists(file_path):
            return {
                "success": False,
                "error": f"File does not exist: {file_path}"
            }
        
        try:
            # Use caller-provided content if available (avoids redundant disk read after read_file)
            provided_content = args.get("content")
            if isinstance(provided_content, str) and provided_content:
                raw = provided_content.encode("utf-8")
                full_text = provided_content
                current_sha256 = hashlib.sha256(raw).hexdigest()
            else:
                # Read existing file (preserve bytes -> decode as utf-8)
                with open(file_path, 'rb') as f:
                    raw = f.read()
                full_text = raw.decode("utf-8")
                current_sha256 = hashlib.sha256(raw).hexdigest()
            expected_sha256 = args.get("expected_sha256")
            if isinstance(expected_sha256, str) and expected_sha256:
                if current_sha256 != expected_sha256:
                    preview = full_text
                    if len(preview) > 500:
                        preview = preview[:250] + "\n… [truncated] …\n" + preview[-200:]
                    return {
                        "success": False,
                        "error": (
                            "Refusing to apply edit: file content sha256 does not match expected_sha256. "
                            "Re-read the file and retry with the latest snapshot."
                        ),
                        "file_path": file_path,
                        "expected_sha256": expected_sha256,
                        "current_sha256": current_sha256,
                        "current_preview": preview,
                    }

            # Legacy mode: apply unified diff patch if provided
            if isinstance(patch_text, str) and patch_text.strip():
                res = ToolRegistry._apply_unified_diff(full_text, patch_text)
                if not res["success"]:
                    res["file_path"] = file_path
                    res["current_sha256"] = current_sha256
                    return res
                updated_text = res["updated_text"]
                with open(file_path, "wb") as f:
                    f.write(updated_text.encode("utf-8"))
                updated_sha256 = hashlib.sha256(updated_text.encode("utf-8")).hexdigest()
                before_lines = full_text.count("\n") + 1 if full_text else 0
                after_lines = updated_text.count("\n") + 1 if updated_text else 0
                return {
                    "success": True,
                    "operation": "patch",
                    "bytes_written": len(updated_text.encode("utf-8")),
                    "total_lines": updated_text.count("\n") + 1 if updated_text else 0,
                    "lines_inserted": max(0, after_lines - before_lines),
                    "lines_deleted": max(0, before_lines - after_lines),
                    "sha256_before": current_sha256,
                    "sha256_after": updated_sha256,
                }

            if operation not in ["apply_edits", "replace_text", "replace", "insert", "delete"]:
                return {
                    "success": False,
                    "error": (
                        f"Invalid operation: {operation}. Must be 'apply_edits', 'replace_text', 'replace', 'insert', or 'delete' "
                        "or provide 'patch'."
                    )
                }
            
            # Cursor-like mode: exact-text replace with uniqueness check
            if operation == "replace_text":
                old_text = args.get("old_text")
                new_text = args.get("new_text")
                if not isinstance(old_text, str) or not old_text:
                    return {"success": False, "error": "old_text is required for replace_text"}
                if not isinstance(new_text, str):
                    return {"success": False, "error": "new_text must be a string for replace_text"}
                
                count = full_text.count(old_text)
                if count != 1:
                    return {
                        "success": False,
                        "error": f"replace_text requires old_text to match exactly once; found {count} matches.",
                        "matches_found": count,
                    }
                
                updated = full_text.replace(old_text, new_text, 1)
                with open(file_path, 'wb') as f:
                    f.write(updated.encode("utf-8"))
                
                total_lines_after = updated.count("\n") + 1
                old_lines = old_text.count("\n") + 1
                new_lines = new_text.count("\n") + 1
                return {
                    "success": True,
                    "operation": "replace_text",
                    "matches_found": 1,
                    "bytes_written": len(updated.encode('utf-8')),
                    # Provide line metrics so the UI panel doesn't show "Total lines: 0"
                    "total_lines": total_lines_after,
                    "lines_modified": old_lines,
                    "lines_added": new_lines,
                    # Explicit counters for UI display
                    "lines_inserted": new_lines,
                    "lines_deleted": old_lines,
                    "sha256_before": current_sha256,
                    "sha256_after": hashlib.sha256(updated.encode("utf-8")).hexdigest(),
                }

            # Claude-Code-like: multiple anchored edits, applied atomically to one snapshot
            if operation == "apply_edits":
                edits = args.get("edits")
                if not isinstance(edits, list) or not edits:
                    return {"success": False, "error": "edits (non-empty array) is required for apply_edits"}
                updated = full_text
                applied = 0
                for i, e in enumerate(edits):
                    if not isinstance(e, dict):
                        return {"success": False, "error": f"Invalid edit at index {i}: must be object"}
                    old_text = e.get("old_text")
                    new_text = e.get("new_text")
                    if not isinstance(old_text, str) or not old_text:
                        return {"success": False, "error": f"Invalid edit at index {i}: old_text must be non-empty string"}
                    if not isinstance(new_text, str):
                        return {"success": False, "error": f"Invalid edit at index {i}: new_text must be string"}

                    count = updated.count(old_text)
                    if count != 1:
                        return {
                            "success": False,
                            "error": f"apply_edits requires each old_text to match exactly once at time of application; edit[{i}] found {count} matches.",
                            "edit_index": i,
                            "matches_found": count,
                        }
                    updated = updated.replace(old_text, new_text, 1)
                    applied += 1

                with open(file_path, "wb") as f:
                    f.write(updated.encode("utf-8"))
                updated_sha256 = hashlib.sha256(updated.encode("utf-8")).hexdigest()
                before_lines = full_text.count("\n") + 1 if full_text else 0
                after_lines = updated.count("\n") + 1 if updated else 0
                return {
                    "success": True,
                    "operation": "apply_edits",
                    "edits_applied": applied,
                    "bytes_written": len(updated.encode("utf-8")),
                    "total_lines": updated.count("\n") + 1 if updated else 0,
                    "lines_inserted": max(0, after_lines - before_lines),
                    "lines_deleted": max(0, before_lines - after_lines),
                    "sha256_before": current_sha256,
                    "sha256_after": updated_sha256,
                }
            
            # Line-based fallback mode: operate on readlines()-style list
            lines = full_text.splitlines(keepends=True)
            total_lines = len(lines)
            start_line = args.get("start_line")
            end_line = args.get("end_line")
            content = args.get("content", "")
            expected_original = args.get("expected_original")
            
            # Validate line numbers
            if start_line is None:
                return {
                    "success": False,
                    "error": "start_line is required"
                }
            
            if start_line < 1:
                return {
                    "success": False,
                    "error": f"start_line must be >= 1, got {start_line}"
                }
            
            if start_line > total_lines + 1:
                return {
                    "success": False,
                    "error": f"start_line ({start_line}) exceeds file length ({total_lines})"
                }
            
            # Convert to 0-indexed
            start_idx = start_line - 1
            
            if operation == "replace":
                if end_line is None:
                    return {
                        "success": False,
                        "error": "end_line is required for replace operation"
                    }
                
                if end_line < start_line:
                    return {
                        "success": False,
                        "error": f"end_line ({end_line}) must be >= start_line ({start_line})"
                    }
                
                # Allow end_line to be slightly beyond file length (within 2 lines) - LLM might miscount
                # Clamp it to total_lines instead of failing
                if end_line > total_lines:
                    if end_line <= total_lines + 2:
                        # Within tolerance - clamp to file length
                        end_line = total_lines
                    else:
                        # Too far beyond - return error
                        return {
                            "success": False,
                            "error": f"end_line ({end_line}) exceeds file length ({total_lines}) by more than 2 lines. Please check line numbers."
                        }
                
                # end_line is inclusive (1-indexed), Python slicing is exclusive
                # To include end_line (1-indexed), we need end_idx = end_line (exclusive)
                # Example: end_line=72 (1-indexed) = line 71 (0-indexed), need end_idx=72 (exclusive) to include line 71
                # Note: lines[68:72] includes indices 68,69,70,71 which are lines 69,70,71,72 (1-indexed)
                end_idx = end_line  # end_idx is exclusive for Python slicing, so end_line works correctly

                # Optional safety: verify the existing slice matches what the caller expects
                if isinstance(expected_original, str):
                    current_slice = "".join(lines[start_idx:end_idx])
                    if current_slice != expected_original:
                        # Provide a short preview to help caller recover without corrupting the file
                        preview = current_slice
                        if len(preview) > 500:
                            preview = preview[:250] + "\n… [truncated] …\n" + preview[-200:]
                        return {
                            "success": False,
                            "error": (
                                "Refusing to apply replace: target range content does not match expected_original. "
                                "Re-read the file and retry with updated line numbers or expected_original."
                            ),
                            "file_path": file_path,
                            "operation": operation,
                            "start_line": start_line,
                            "end_line": end_line,
                            "current_preview": preview,
                        }
                
                # Split content into lines, preserving newlines
                # CRITICAL: splitlines(keepends=True) preserves newlines but doesn't add one to the last line
                # if the content doesn't end with a newline. We need to ensure ALL lines have newlines
                # to match the file format (files read with readlines() have newlines on all lines)
                new_lines = content.splitlines(keepends=True)
                
                # Ensure all lines have newlines (matching file format from readlines())
                for i in range(len(new_lines)):
                    if not new_lines[i].endswith('\n'):
                        new_lines[i] = new_lines[i] + '\n'
                
                # Special case: If replacing up to the end of file and original file doesn't end with newline,
                # preserve that behavior
                if end_idx == len(lines) and lines and not lines[-1].endswith('\n'):
                    # File doesn't end with newline, remove it from our last replacement line
                    if new_lines and new_lines[-1].endswith('\n'):
                        new_lines[-1] = new_lines[-1][:-1]
                
                # Replace lines: Python slice [start_idx:end_idx] is start_idx inclusive, end_idx exclusive
                # So to include end_line (1-indexed), we use end_idx = end_line (which is exclusive)
                lines[start_idx:end_idx] = new_lines
                # Calculate how many lines were replaced (end_idx is exclusive, so end_idx - start_idx is correct)
                lines_modified = end_idx - start_idx
                lines_added = len(new_lines)
                lines_inserted = len(new_lines)
                lines_deleted = lines_modified
                
            elif operation == "insert":
                # Insert at start_line (i.e., BEFORE the current start_line).
                # Note: start_line == total_lines+1 inserts at end of file.
                # CRITICAL: Insert lines individually to preserve newlines.
                new_lines = content.splitlines(keepends=True)
                
                # Ensure all lines have newlines (matching file format from readlines())
                for i in range(len(new_lines)):
                    if not new_lines[i].endswith('\n'):
                        new_lines[i] = new_lines[i] + '\n'
                
                # Handle empty content case
                if not new_lines and content:
                    new_lines = [content + '\n']
                
                # Special case: If inserting at end of file and file doesn't have trailing newline, preserve that behavior.
                if start_idx >= len(lines) and lines and not lines[-1].endswith('\n'):
                    if new_lines and new_lines[-1].endswith('\n'):
                        new_lines[-1] = new_lines[-1][:-1]

                # Insert lines at start_idx (before start_line). Insert in reverse so positions don't shift.
                for line in reversed(new_lines):
                    lines.insert(start_idx, line)
                lines_modified = 0
                lines_added = len(new_lines)
                lines_inserted = len(new_lines)
                lines_deleted = 0
                
            elif operation == "delete":
                if end_line is None:
                    return {
                        "success": False,
                        "error": "end_line is required for delete operation"
                    }
                
                if end_line < start_line:
                    return {
                        "success": False,
                        "error": f"end_line ({end_line}) must be >= start_line ({start_line})"
                    }
                
                # Allow end_line to be slightly beyond file length (within 2 lines) - LLM might miscount
                # Clamp it to total_lines instead of failing
                if end_line > total_lines:
                    if end_line <= total_lines + 2:
                        # Within tolerance - clamp to file length
                        end_line = total_lines
                    else:
                        # Too far beyond - return error
                        return {
                            "success": False,
                            "error": f"end_line ({end_line}) exceeds file length ({total_lines}) by more than 2 lines. Please check line numbers."
                        }
                
                # end_line is inclusive (1-indexed), Python slicing is exclusive
                # To include end_line (1-indexed), we need end_idx = end_line (exclusive)
                # Note: lines[68:72] includes indices 68,69,70,71 which are lines 69,70,71,72 (1-indexed)
                end_idx = end_line  # end_idx is exclusive for Python slicing, so end_line works correctly
                # Calculate how many lines will be deleted (end_idx is exclusive, so end_idx - start_idx is correct)
                lines_deleted = end_idx - start_idx
                del lines[start_idx:end_idx]
                lines_modified = lines_deleted
                lines_added = 0
                lines_inserted = 0
            
            # Write back to file
            updated_text = "".join(lines)
            with open(file_path, 'wb') as f:
                f.write(updated_text.encode("utf-8"))
            
            return {
                "success": True,
                "operation": operation,
                "start_line": start_line,
                "end_line": end_line if operation != "insert" else None,
                "lines_modified": lines_modified if operation != "insert" else 0,
                "lines_added": lines_added if operation == "insert" else (len(new_lines) if operation == "replace" else 0),
                "lines_inserted": lines_inserted,
                "lines_deleted": lines_deleted,
                "total_lines": updated_text.count("\n") + 1 if updated_text else 0,
                "sha256_before": current_sha256,
                "sha256_after": hashlib.sha256(updated_text.encode("utf-8")).hexdigest(),
            }
            
        except FileNotFoundError:
            return {
                "success": False,
                "error": f"File not found: {file_path}"
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }

    @staticmethod
    def _apply_unified_diff(original_text: str, patch_text: str) -> Dict[str, Any]:
        """
        Apply a unified diff patch to original_text.

        Supports common git-style headers and tolerates hunk headers with trailing text:
          @@ -1,2 +1,2 @@ optional
        Also tolerates hunks with no leading context lines.
        """
        try:
            orig_lines = original_text.splitlines(keepends=True)
            patch_lines = patch_text.splitlines(keepends=False)

            # Strip leading file headers (--- / +++) if present
            i = 0
            while i < len(patch_lines) and (patch_lines[i].startswith("--- ") or patch_lines[i].startswith("+++ ")):
                i += 1

            out: List[str] = []
            orig_idx = 0  # 0-based pointer into orig_lines

            hunk_re = re.compile(r"^@@\s+\-(\d+)(?:,(\d+))?\s+\+(\d+)(?:,(\d+))?\s+@@")

            while i < len(patch_lines):
                line = patch_lines[i]
                if not line.startswith("@@"):
                    # Skip any junk between headers/hunks
                    i += 1
                    continue

                m = hunk_re.match(line)
                if not m:
                    return {"success": False, "error": f"Invalid hunk header: {line}"}

                old_start = int(m.group(1))
                # old_count = int(m.group(2) or "1")  # not strictly needed

                # Copy unchanged lines before this hunk
                target_orig_idx = max(0, old_start - 1)
                if target_orig_idx < orig_idx:
                    return {"success": False, "error": "Overlapping or out-of-order hunks are not supported."}
                out.extend(orig_lines[orig_idx:target_orig_idx])
                orig_idx = target_orig_idx

                i += 1  # move past @@ header

                # Process hunk lines until next hunk or end
                while i < len(patch_lines) and not patch_lines[i].startswith("@@"):
                    pl = patch_lines[i]
                    if pl.startswith("\\ No newline at end of file"):
                        i += 1
                        continue
                    if not pl:
                        # Empty line is a valid context line representing "\n"
                        tag = " "
                        text = ""
                    else:
                        tag = pl[0]
                        text = pl[1:]

                    if tag == " ":
                        expected = text + "\n"
                        if orig_idx >= len(orig_lines):
                            return {"success": False, "error": "Patch context exceeds original file length."}
                        if orig_lines[orig_idx] != expected:
                            return {"success": False, "error": "Patch context does not match original content."}
                        out.append(orig_lines[orig_idx])
                        orig_idx += 1
                    elif tag == "-":
                        expected = text + "\n"
                        if orig_idx >= len(orig_lines):
                            return {"success": False, "error": "Patch removal exceeds original file length."}
                        if orig_lines[orig_idx] != expected:
                            return {"success": False, "error": "Patch removal does not match original content."}
                        orig_idx += 1
                    elif tag == "+":
                        out.append(text + "\n")
                    else:
                        # Unknown line prefix; ignore
                        pass
                    i += 1

            # Copy remainder
            out.extend(orig_lines[orig_idx:])
            updated_text = "".join(out)
            return {"success": True, "updated_text": updated_text}
        except Exception as e:
            return {"success": False, "error": str(e)}
    
    @staticmethod
    def list_directory(args: Dict[str, Any], container_manager=None, session_id=None, user_id=None, live_callback=None) -> Dict[str, Any]:
        """List directory contents"""
        directory_path = ToolRegistry._coalesce_path_arg(args, "directory_path", ["path"])
        if not directory_path:
            return {"success": False, "error": "directory_path (or path) is required"}
        
        # Use container if container_manager is provided (preferred method)
        if container_manager is not None:
            try:
                import sys
                from pathlib import Path
                # Add web_app/backend to path for container_manager import
                backend_path = Path(__file__).parent / "web_app" / "backend"
                if backend_path.exists():
                    sys.path.insert(0, str(backend_path))
                from container_manager import ContainerConfig
                
                # Use provided session info or extract from directory_path as fallback
                final_session_id = session_id
                final_user_id = user_id
                if not final_session_id or not final_user_id:
                    if "sessions" in directory_path:
                        parts = directory_path.split("sessions")
                        if len(parts) > 1:
                            remaining = parts[1].strip("/")
                            path_parts = remaining.split("/")
                            if len(path_parts) >= 2:
                                final_user_id = final_user_id or path_parts[0]
                                final_session_id = final_session_id or path_parts[1]
                
                # Default values if still not set
                final_session_id = final_session_id or "default"
                final_user_id = final_user_id or "default"
                
                # Convert host path to container path
                # If directory_path is already /workspace or starts with /workspace/, use it directly
                if directory_path == "/workspace" or directory_path.startswith("/workspace/"):
                    container_path = directory_path
                elif "sessions" in directory_path:
                    # Extract relative path from sessions directory
                    parts = directory_path.split("sessions")
                    if len(parts) > 1:
                        remaining = parts[1].strip("/")
                        # Remove user_id/session_id prefix to get relative path
                        path_parts = remaining.split("/")
                        if len(path_parts) >= 2:
                            # Skip user_id and session_id
                            relative_path = "/".join(path_parts[2:]) if len(path_parts) > 2 else ""
                            container_path = f"/workspace/{relative_path}" if relative_path else "/workspace"
                        else:
                            container_path = "/workspace"
                    else:
                        container_path = "/workspace"
                elif directory_path.startswith("/"):
                    # Other absolute path - default to /workspace
                    container_path = "/workspace"
                else:
                    # Relative path - use as-is in /workspace
                    container_path = f"/workspace/{directory_path}" if directory_path else "/workspace"
                
                config = ContainerConfig(
                    session_id=final_session_id,
                    user_id=final_user_id,
                    working_dir=directory_path,  # Use original path for config
                    network_disabled=os.getenv("CONTAINER_NETWORK_DISABLED", "false").lower() == "true"
                )
                
                # Execute ls command in container
                result = container_manager.execute_in_container(
                    config,
                    f"ls -la {shlex.quote(container_path)}",
                    None,  # No live callback for list_directory
                    None,  # No cancel event
                    10  # Short timeout
                )
                
                if not result.get("success"):
                    return {
                        "success": False,
                        "error": f"Container list_directory failed: {result.get('error', 'Unknown error')}"
                    }
                
                # Parse ls output
                stdout = result.get("stdout", "")
                items = []
                lines = stdout.strip().split("\n")
                
                for line in lines:
                    if not line.strip() or line.startswith("total"):
                        continue
                    parts = line.split()
                    if len(parts) >= 9:
                        # ls -la format: permissions links owner group size date time name
                        name = " ".join(parts[8:])  # Handle names with spaces
                        is_dir = parts[0].startswith("d")
                        try:
                            size = int(parts[4]) if not is_dir else None
                        except (ValueError, IndexError):
                            size = None
                        
                        items.append({
                            "name": name,
                            "type": "directory" if is_dir else "file",
                            "size": size
                        })
                
                return {
                    "success": True,
                    "items": sorted(items, key=lambda x: (x["type"] != "directory", x["name"])),
                    "count": len(items)
                }
            except ImportError:
                return {
                    "success": False,
                    "error": "Container manager import failed; refusing host fallback for list_directory"
                }
            except Exception as e:
                return {
                    "success": False,
                    "error": f"Container list_directory failed: {e}"
                }
        
        # Fallback to host execution
        try:
            items = []
            for item in sorted(os.listdir(directory_path)):
                item_path = os.path.join(directory_path, item)
                items.append({
                    "name": item,
                    "type": "directory" if os.path.isdir(item_path) else "file",
                    "size": os.path.getsize(item_path) if os.path.isfile(item_path) else None
                })
            
            return {
                "success": True,
                "items": items,
                "count": len(items)
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }
    
    @staticmethod
    def manage_todos(args: Dict[str, Any], todo_manager) -> Dict[str, Any]:
        """Manage todo list"""
        try:
            action = args.get("action") if isinstance(args, dict) else None
            if not action:
                return {
                    "success": False,
                    "error": "manage_todos requires action: create, update, list, or clear"
                }

            if action == "create":
                todos = args.get("todos", [])
                for todo in todos:
                    todo_manager.add_todo(todo["id"], todo["content"], todo["status"])
                all_todos = todo_manager.get_all_todos()
                return {
                    "success": True,
                    "message": f"Created {len(todos)} todo(s)",
                    "todos": all_todos
                }
            
            elif action == "update":
                todos = args.get("todos", [])
                for todo in todos:
                    todo_manager.update_todo(todo["id"], todo.get("content"), todo["status"])
                all_todos = todo_manager.get_all_todos()
                return {
                    "success": True,
                    "message": f"Updated {len(todos)} todo(s)",
                    "todos": all_todos
                }
            
            elif action == "list":
                todos = todo_manager.get_all_todos()
                return {
                    "success": True,
                    "todos": todos
                }
            
            elif action == "clear":
                todo_manager.clear_todos()
                return {
                    "success": True,
                    "message": "Cleared all todos",
                    "todos": []
                }
            
            else:
                return {
                    "success": False,
                    "error": f"Unknown action: {action}"
                }
        
        except Exception as e:
            return {
                "success": False,
                "error": str(e)
            }

