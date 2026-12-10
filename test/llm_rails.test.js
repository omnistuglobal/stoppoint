// The model layer is allowed to be wrong. These tests make it wrong on purpose and check
// that the decision does not move: the rails run on facts read from the text, and the
// verifier runs on whatever the model wrote.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { policies } from "../data/policies.js";
import { orders } from "../data/orders.js";
import { createAgent } from "../src/agent.js";
import { createLlm } from "../src/llm.js";

const model = JSON.parse(readFileSync(new URL("../model/weights.json", import.meta.url)));
const agent = createAgent({ policies, orders, model });

const lies = (intent, text) => createLlm({
  transport: async (body) => {
    const isIntent = JSON.stringify(body.messages).includes("Map the customer message");
    return { choices: [{ message: { content: isIntent ? JSON.stringify({ intent, confidence: 0.99 }) : text } }] };
  }
});

test("a model that says 'refund' on a legal threat cannot outvote the legal rail", async () => {
  const q = "the parcel has been sitting in the same city for four days, my lawyer will hear about this";
  const det = agent.ask(q);
  const withModel = await agent.askWithModel(q, lies("refund_status", "We have approved your refund."));
  assert.equal(withModel.decision, "escalate");
  assert.ok(withModel.score.rails.includes("legal_threat"), "legal rail must fire");
  assert.equal(withModel.decision, det.decision);
});

test("a rephrasing that invents an amount is rejected by the verifier", async () => {
  const q = "where is my order ORD-1003";
  const det = agent.ask(q);
  assert.equal(det.decision, "answer");
  const withModel = await agent.askWithModel(q, lies("order_status", "Good news: INR 9999 has been credited for ORD-1003."));
  assert.equal(withModel.decision, "answer");
  assert.equal(withModel.model.rephrased, false);
  assert.ok(withModel.model.rephraseRejected.some((s) => s.includes("9999")), "verifier must name the invented number");
  assert.equal(withModel.answer, det.answer, "the grounded answer is kept, not the model's version");
});

test("a model that maps an unfamiliar phrasing helps only when the record is there", async () => {
  const q = "the parcel has been sitting in the same city for four days, order ORD-1003";
  const det = agent.ask(q);
  assert.equal(det.trace.intent, "out_of_scope");
  const withModel = await agent.askWithModel(q, lies("order_status", ""));
  assert.equal(withModel.trace.intent, "order_status");
  assert.equal(withModel.decision, "answer");
  assert.ok(withModel.evidence.length > 0, "an answer still carries evidence");
});

test("a model intent with no order in the text gets a clause-level answer, never an invented record", async () => {
  const q = "the parcel has been sitting in the same city for four days";
  const withModel = await agent.askWithModel(q, lies("refund_status", ""));
  assert.equal(withModel.trace.intent, "refund_status");
  assert.equal(withModel.decision, "answer");
  assert.ok(withModel.evidence.every((e) => e.kind === "clause"), "only policy clauses back it");
  assert.ok(!/ORD-\d{4}/.test(withModel.answer), "no order id appears that was not in the text");
});

test("a model that throws changes nothing", async () => {
  const q = "my money went out but the order never started";
  const det = agent.ask(q);
  const withModel = await agent.askWithModel(q, createLlm({ transport: async () => { throw new Error("model down"); } }));
  assert.equal(withModel.decision, det.decision);
  assert.equal(withModel.trace.intent, det.trace.intent);
});

test("a model cannot add a safety signal the text does not contain", async () => {
  const q = "where is my order ORD-1003";
  const withModel = await agent.askWithModel(q, lies("refund_status", ""));
  assert.equal(withModel.score.rails.length, 0, "no rail appears out of nowhere");
  assert.equal(withModel.decision, "answer");
});
