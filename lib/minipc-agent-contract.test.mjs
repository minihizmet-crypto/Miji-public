import test from "node:test";
import assert from "node:assert/strict";
import { parseMiniPcAction } from "./minipc-agent-contract.mjs";

test("accepts bounded single GUI actions and strips a JSON fence", () => {
  assert.deepEqual(parseMiniPcAction('```json\n{"action":"click","x":50,"y":80,"note":"Tıkla"}\n```', 1024, 768), {
    action: "click", note: "Tıkla", done: false, x: 50, y: 80,
  });
  assert.deepEqual(parseMiniPcAction('{"action":"done","note":"Tamam"}', 1024, 768), {
    action: "done", note: "Tamam", done: true,
  });
});

test("rejects unsupported actions, invalid JSON, and out-of-bounds coordinates", () => {
  assert.throws(() => parseMiniPcAction("not json", 1024, 768), /INVALID_ACTION_JSON/);
  assert.throws(() => parseMiniPcAction('{"action":"shell","command":"id"}', 1024, 768), /INVALID_ACTION/);
  assert.throws(() => parseMiniPcAction('{"action":"click","x":1024,"y":1}', 1024, 768), /INVALID_COORDINATES/);
});

test("bounds typed text and validates keys and scroll direction", () => {
  assert.throws(() => parseMiniPcAction(JSON.stringify({ action: "type", text: "x".repeat(2001) }), 1024, 768), /INVALID_TEXT/);
  assert.throws(() => parseMiniPcAction('{"action":"key","keys":["ctrl;rm"]}', 1024, 768), /INVALID_KEYS/);
  assert.throws(() => parseMiniPcAction('{"action":"scroll","direction":"sideways"}', 1024, 768), /INVALID_DIRECTION/);
  assert.deepEqual(parseMiniPcAction('{"action":"scroll","direction":"down"}', 1024, 768), {
    action: "scroll", note: "", done: false, direction: "down",
  });
});
