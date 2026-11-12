export const MINIPC_ACTIONS = new Set([
  "click",
  "double_click",
  "right_click",
  "type",
  "key",
  "scroll",
  "wait",
  "done",
]);

export function parseMiniPcAction(rawText, width, height) {
  const text = String(rawText ?? "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("INVALID_ACTION_JSON");

  let action;
  try {
    action = JSON.parse(match[0]);
  } catch {
    throw new Error("INVALID_ACTION_JSON");
  }
  if (!action || typeof action !== "object" || Array.isArray(action) || !MINIPC_ACTIONS.has(action.action)) {
    throw new Error("INVALID_ACTION");
  }

  const note = typeof action.note === "string" ? action.note.slice(0, 300) : "";
  const result = { action: action.action, note, done: action.action === "done" };
  if (["click", "double_click", "right_click"].includes(action.action)) {
    const x = Number(action.x);
    const y = Number(action.y);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) {
      throw new Error("INVALID_COORDINATES");
    }
    result.x = x;
    result.y = y;
  } else if (action.action === "type") {
    if (typeof action.text !== "string" || action.text.length < 1 || action.text.length > 2000 || action.text.includes("\0")) {
      throw new Error("INVALID_TEXT");
    }
    result.text = action.text;
  } else if (action.action === "key") {
    if (!Array.isArray(action.keys) || action.keys.length < 1 || action.keys.length > 5 || action.keys.some((key) => typeof key !== "string" || !/^[A-Za-z0-9+_-]{1,30}$/.test(key))) {
      throw new Error("INVALID_KEYS");
    }
    result.keys = action.keys;
  } else if (action.action === "scroll") {
    if (!["up", "down"].includes(action.direction)) throw new Error("INVALID_DIRECTION");
    result.direction = action.direction;
  }
  return result;
}
