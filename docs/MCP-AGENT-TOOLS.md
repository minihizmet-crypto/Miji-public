# Mini MCP autonomous-agent tools

The feature preview exposes `mini_status`, `mini_chat`, and `mini_agent_task`.

## Advanced tool

`mini_agent_task` delegates a task to the existing Mini autonomous agent in its remote Ubuntu XFCE sandbox. Its internal tools include guarded shell execution, file read/write/edit/list, web search and URL reading, screenshots, clicks, typing, keyboard input, scrolling, opening URLs/apps, and desktop window listing. This is a remote sandbox, not the user's local desktop. Tasks may execute commands and change files in that sandbox.

## Protecting advanced execution

Set `MINI_MCP_AGENT_KEY` as a **sensitive Vercel environment variable**. The advanced tool requires the MCP request header:

`Authorization: Bearer <MINI_MCP_AGENT_KEY>`

The current feature preview uses a branch-scoped Preview environment variable. Do not commit the key, put it in source code, or share it publicly. Basic status/chat remain available in temporary anonymous mode; advanced execution is key-protected.

## MCP tool arguments

- `task` (required): concrete task, up to 6000 characters.
- `sandboxId` (optional): pass back the sandbox ID returned by a prior call to continue in the same remote workspace.

The agent call has a 52-second proxy timeout; split long tasks into smaller steps. This MCP proxy does not inherit the frontend's automatic multi-call resume loop.
