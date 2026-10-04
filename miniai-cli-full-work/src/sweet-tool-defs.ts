// Otomatik üretildi: Sweet tools.py get_tool_definitions() çıktısı
export const SWEET_TOOL_DEFS: any[] = [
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
      "enum": [
       "kill",
       "detach"
      ],
      "description": "What to do on timeout: kill the process or detach and return partial output and PID. Default is kill."
     }
    },
    "required": [
     "command"
    ],
    "additionalProperties": false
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
    "required": [
     "query"
    ],
    "additionalProperties": false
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
    "required": [
     "file_path"
    ],
    "additionalProperties": false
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
    "required": [
     "file_path",
     "content"
    ],
    "additionalProperties": false
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "modify_file",
   "description": "Modify a file safely.\n\nPreferred (Cursor/Claude-Code-like): operation=apply_edits with edits=[{old_text,new_text}, ...] and expected_sha256 to guarantee you're editing the exact snapshot you just read.\nAlso supported: operation=replace_text with old_text/new_text (must match exactly once).\nFallback: line-based replace/insert/delete with start_line/end_line (brittle; use expected_original/expected_sha256).\nLegacy: provide `patch` (unified diff) to apply a patch.\nPERFORMANCE: batch all edits to a single file into one apply_edits call with multiple old_text/new_text pairs. Do not call modify_file repeatedly for the same file.",
   "parameters": {
    "type": "object",
    "properties": {
     "file_path": {
      "type": "string",
      "description": "Path to the file to modify"
     },
     "operation": {
      "type": "string",
      "enum": [
       "apply_edits",
       "replace_text",
       "replace",
       "insert",
       "delete"
      ],
      "description": "Edit operation (ignored if patch is provided)"
     },
     "patch": {
      "type": "string",
      "description": "Optional unified diff patch to apply (legacy). If provided, operation is ignored."
     },
     "start_line": {
      "type": "integer",
      "description": "1-indexed start line"
     },
     "end_line": {
      "type": "integer",
      "description": "1-indexed end line (inclusive) for replace/delete"
     },
     "content": {
      "type": "string",
      "description": "Replacement/insert content"
     },
     "expected_original": {
      "type": "string",
      "description": "Optional exact current text in the target line range; if it doesn't match, the tool refuses to apply."
     },
     "expected_sha256": {
      "type": "string",
      "description": "Optional sha256 hex digest of the full file content you expect. If it doesn't match, the tool refuses to apply."
     },
     "edits": {
      "type": "array",
      "description": "For apply_edits: list of anchored replacements applied atomically (each old_text must match exactly once at time of application).",
      "items": {
       "type": "object",
       "properties": {
        "old_text": {
         "type": "string"
        },
        "new_text": {
         "type": "string"
        }
       },
       "required": [
        "old_text",
        "new_text"
       ],
       "additionalProperties": false
      }
     },
     "old_text": {
      "type": "string",
      "description": "For replace_text: exact text to replace (must match exactly once)."
     },
     "new_text": {
      "type": "string",
      "description": "For replace_text: replacement text."
     }
    },
    "required": [
     "file_path"
    ],
    "additionalProperties": false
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
    "required": [
     "directory_path"
    ],
    "additionalProperties": false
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
      "enum": [
       "create",
       "update",
       "list",
       "clear"
      ],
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
         "enum": [
          "pending",
          "in_progress",
          "completed",
          "cancelled"
         ],
         "description": "Status of the todo"
        }
       },
       "required": [
        "id",
        "content",
        "status"
       ],
       "additionalProperties": false
      }
     }
    },
    "required": [
     "action"
    ],
    "additionalProperties": false
   }
  }
 },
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
      "enum": [
       "today",
       "last_hour",
       "last_24h",
       "this_week",
       "this_month",
       "this_session"
      ],
      "description": "Time interval for usage summary: 'today' (since midnight UTC), 'last_hour' (past 60 minutes), 'last_24h' (past 24 hours), 'this_week' (since Monday UTC), 'this_month' (since 1st of month UTC), 'this_session' (since the CLI agent session started)."
     },
     "breakdown_by_type": {
      "type": "boolean",
      "description": "If true, also return a breakdown of usage by event_type (e.g. completion, session_end). Default false."
     }
    },
    "required": [
     "interval"
    ],
    "additionalProperties": false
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
    "additionalProperties": false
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
    "additionalProperties": false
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
    "required": [
     "thread_id"
    ],
    "additionalProperties": false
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
    "required": [
     "thread_id",
     "content"
    ],
    "additionalProperties": false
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
    "required": [
     "title"
    ],
    "additionalProperties": false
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
    "required": [
     "query"
    ]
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
    "required": [
     "file"
    ]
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
    "required": [
     "content"
    ]
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "run_subagent",
   "description": "Run a focused subagent synchronously with full tool access; it does a chunk of work (e.g. a file, a module, a research task) and returns a final report. Pass a concise prompt scoping the task. SIZING: dispatch subagents for multi-turn/multi-file work; do single-step ops inline.",
   "parameters": {
    "type": "object",
    "properties": {
     "prompt": {
      "type": "string",
      "description": "The subtask prompt scoping what to build/do"
     },
     "subagent_id": {
      "type": "string",
      "description": "Optional: continue an existing subagent by id"
     },
     "label": {
      "type": "string",
      "description": "Optional label"
     },
     "max_turns": {
      "type": "integer",
      "description": "Maximum internal turns (default 50)"
     },
     "max_tokens": {
      "type": "integer",
      "description": "Optional cap on the final answer"
     }
    },
    "required": [
     "prompt"
    ]
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "run_subagent_async",
   "description": "Start a specialized subagent in the background. Pass system_prompt to scope it (e.g. 'You are a senior backend engineer...'). Poll with poll_subagent.",
   "parameters": {
    "type": "object",
    "properties": {
     "prompt": {
      "type": "string",
      "description": "The subtask prompt"
     },
     "system_prompt": {
      "type": "string",
      "description": "Optional role-specific system prompt"
     },
     "subagent_id": {
      "type": "string",
      "description": "Optional: run/continue existing subagent"
     },
     "label": {
      "type": "string",
      "description": "Optional label for this job"
     },
     "max_turns": {
      "type": "integer",
      "description": "Maximum internal turns (default 50)"
     },
     "keep_alive": {
      "type": "boolean",
      "description": "Keep the subagent alive for follow-ups after finishing"
     }
    },
    "required": []
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "poll_subagent",
   "description": "Poll a subagent for a model-generated summary of its activity so far (done, findings, current status).",
   "parameters": {
    "type": "object",
    "properties": {
     "job_id": {
      "type": "string",
      "description": "Async job id from run_subagent_async"
     },
     "subagent_id": {
      "type": "string",
      "description": "Optional subagent session id"
     },
     "since_event_index": {
      "type": "integer",
      "description": "Event index to start from (default 0)"
     },
     "verbose": {
      "type": "boolean",
      "description": "Return raw events (debugging)"
     }
    },
    "required": []
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "list_subagents",
   "description": "List known subagent sessions and async jobs.",
   "parameters": {
    "type": "object",
    "properties": {},
    "required": []
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "cancel_subagent_job",
   "description": "Cancel an async subagent job by job_id.",
   "parameters": {
    "type": "object",
    "properties": {
     "job_id": {
      "type": "string",
      "description": "Async job id to cancel"
     }
    },
    "required": [
     "job_id"
    ]
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "send_agent_message",
   "description": "Send a message to another agent (subagent or orchestrator) for collaboration. 'to' = recipient id, 'orchestrator', or '*' to broadcast.",
   "parameters": {
    "type": "object",
    "properties": {
     "to": {
      "type": "string",
      "description": "Recipient agent id (subagent_id, 'orchestrator', or '*')"
     },
     "content": {
      "type": "string",
      "description": "Message content"
     }
    },
    "required": [
     "to",
     "content"
    ]
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "check_agent_messages",
   "description": "Check messages from other agents addressed to you (persistent mailbox). Omit since_id to get unread messages.",
   "parameters": {
    "type": "object",
    "properties": {
     "since_id": {
      "type": "integer",
      "description": "Optional: replay messages with id greater than this"
     },
     "from": {
      "type": "string",
      "description": "Optional: filter to messages from this agent id"
     }
    },
    "required": []
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "list_agents",
   "description": "List known agents (orchestrator + subagents) you can message.",
   "parameters": {
    "type": "object",
    "properties": {},
    "required": []
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "create_agent_thread",
   "description": "Create a new coordination thread (forum topic) for group collaboration; optionally post a first message. Returns thread_id.",
   "parameters": {
    "type": "object",
    "properties": {
     "title": {
      "type": "string",
      "description": "Short thread title"
     },
     "content": {
      "type": "string",
      "description": "Optional first post"
     }
    },
    "required": [
     "title"
    ]
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "post_to_thread",
   "description": "Post a message to an existing coordination thread.",
   "parameters": {
    "type": "object",
    "properties": {
     "thread_id": {
      "type": "integer",
      "description": "Thread id from create_agent_thread or list_agent_threads"
     },
     "content": {
      "type": "string",
      "description": "Message content"
     }
    },
    "required": [
     "thread_id",
     "content"
    ]
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "read_agent_thread",
   "description": "Read posts in a coordination thread (unread by default, or page via after_id).",
   "parameters": {
    "type": "object",
    "properties": {
     "thread_id": {
      "type": "integer",
      "description": "Thread id to read"
     },
     "after_id": {
      "type": "integer",
      "description": "Optional: return posts with id greater than this"
     }
    },
    "required": [
     "thread_id"
    ]
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "list_agent_threads",
   "description": "List coordination threads with unread counts for you.",
   "parameters": {
    "type": "object",
    "properties": {},
    "required": []
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "view_image",
   "description": "Attach an image (local file path or http(s) URL) so you can see it. Use when you need to look at a screenshot, diagram, photo, or any image the user mentions or that a task references.",
   "parameters": {
    "type": "object",
    "properties": {
     "ref": {
      "type": "string",
      "description": "Local file path or URL to the image"
     }
    },
    "required": [
     "ref"
    ]
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "analyze_image",
   "description": "Analyze an image (local file path or http(s) URL) via the vision model and return a text description/answer. Use for screenshots, diagrams, photos, or extracting info (OCR, UI review) from an image.",
   "parameters": {
    "type": "object",
    "properties": {
     "path": {
      "type": "string",
      "description": "Local file path or http(s) URL to the image"
     },
     "question": {
      "type": "string",
      "description": "What to ask about the image (default: describe it in detail)"
     }
    },
    "required": [
     "path"
    ]
   }
  }
 },
 {
  "type": "function",
  "function": {
   "name": "context_usage",
   "description": "Report how full the context window is (tokens used, limit, percent). Use to MEASURE context pressure instead of guessing -- e.g. before a long task, or to decide whether to save to memory.",
   "parameters": {
    "type": "object",
    "properties": {},
    "required": []
   }
  }
 }
]
