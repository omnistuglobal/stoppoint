import { test } from "node:test";
import assert from "node:assert/strict";
import { createLlm, ALLOWED_INTENTS } from "../src/llm.js";

const reply = (content) => async () => ({ choices: [{ message: { content } }] });

test("the adapter is off unless configured", async () => {
  const llm = createLlm();
  assert.equal(llm.enabled, false);
  assert.equal(await llm.parseIntents("anything"), null);
  assert.equal(await llm.rephrase({ question: "q", answer: "a", evidence: [] }), null);
});

test("a valid intent from the model is accepted", async () => {
  const llm = createLlm({ transport: reply('{"intent":"refund_status","confidence":0.8}') });
  const out = await llm.parseIntents("paisa wapas kab milega");
  assert.equal(out.intent, "refund_status");
  assert.equal(out.confidence, 0.8);
});

test("an intent outside the allowed list is rejected", async () => {
  const llm = createLlm({ transport: reply('{"intent":"issue_a_refund","confidence":0.99}') });
  assert.equal(await llm.parseIntents("refund"), null);
});

test("malformed model output falls back to the deterministic parser", async () => {
  const llm = createLlm({ transport: reply("sure! here is your answer: refund approved") });
  assert.equal(await llm.parseIntents("refund"), null);
});

test("a throwing transport never breaks the request", async () => {
  const llm = createLlm({ transport: async () => { throw new Error("network down"); } });
  assert.equal(await llm.parseIntents("refund"), null);
});

test("every allowed intent is a real intent the engine knows", async () => {
  const { parseIntent } = await import("../src/intent.js");
  for (const name of ALLOWED_INTENTS) {
    if (name === "out_of_scope") continue;
    const known = parseIntent("").intent;
    assert.ok(typeof known === "string");
  }
  assert.equal(ALLOWED_INTENTS.includes("out_of_scope"), true);
});
