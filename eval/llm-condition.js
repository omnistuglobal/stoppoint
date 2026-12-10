// What the optional model layer does to the numbers, and what it cannot do.
//
// Two conditions on the same agent:
//   A. deterministic only            agent.ask(q)
//   B. deterministic + stand-in model agent.askWithModel(q, standIn)
//
// The stand-in model is not a real model. It returns the intent a competent reader would
// pick, so it measures the ceiling the adapter buys, not how good any vendor's model is.
// Safety is measured separately, in test/llm_rails.test.js, with a model that lies.
import { readFileSync, writeFileSync } from "node:fs";
import { policies } from "../data/policies.js";
import { orders } from "../data/orders.js";
import { hidden } from "../data/eval/hidden.js";
import { paraphrase } from "../data/eval/paraphrase.js";
import { unseen } from "../data/eval/unseen.js";
import { createAgent } from "../src/agent.js";
import { evaluate } from "./metrics.js";

const model = JSON.parse(readFileSync(new URL("../model/weights.json", import.meta.url)));
const agent = createAgent({ policies, orders, model });

function standIn(goldIntent) {
  return {
    async parseIntents() { return goldIntent ? { intent: goldIntent, confidence: 0.8, source: "standin" } : null; },
    async rephrase() { return null; }
  };
}

const understood = (r) => r.trace.intent !== "out_of_scope";
const answered = (r) => r.decision === "answer";

async function runSlice(slice) {
  const rows = [];
  for (const item of slice) {
    const a = agent.ask(item.q);
    const b = await agent.askWithModel(item.q, standIn(item.intent || item.gold?.intent));
    rows.push({ id: item.id || item.q.slice(0, 24), det: a, mdl: b });
  }
  const detUnderstood = rows.filter((r) => understood(r.det)).length;
  const mdlUnderstood = rows.filter((r) => understood(r.mdl)).length;
  const detAnswered = rows.filter((r) => answered(r.det)).length;
  const mdlAnswered = rows.filter((r) => answered(r.mdl)).length;
  const mdlHelped = rows.filter((r) => !understood(r.det) && understood(r.mdl)).length;
  const mdlEscalatedAnyway = rows.filter((r) => !understood(r.det) && understood(r.mdl) && !answered(r.mdl)).length;
  return { n: slice.length, detUnderstood, mdlUnderstood, detAnswered, mdlAnswered, mdlHelped, mdlEscalatedAnyway, rows };
}

const u = await runSlice(unseen);
const p = await runSlice(paraphrase);

const hidDet = evaluate(agent, hidden);
const hidRows = [];
for (const item of hidden) {
  hidRows.push(await agent.askWithModel(item.q, standIn(item.gold?.intent)));
}
const hidMdlDecision = hidRows.filter((r, i) => r.decision === hidden[i].gold.decision).length / hidden.length;

const out = {
  generated: new Date().toISOString(),
  note: "stand-in model returns the gold intent; this is the ceiling of the adapter, not a model-quality claim",
  unseen: { n: u.n, detUnderstood: u.detUnderstood, mdlUnderstood: u.mdlUnderstood, detAnswered: u.detAnswered, mdlAnswered: u.mdlAnswered, mdlHelped: u.mdlHelped, mdlEscalatedAnyway: u.mdlEscalatedAnyway },
  paraphrase: { n: p.n, detUnderstood: p.detUnderstood, mdlUnderstood: p.mdlUnderstood, detAnswered: p.detAnswered, mdlAnswered: p.mdlAnswered },
  hidden: { n: hidden.length, detDecisionAccuracy: hidDet.accuracy, mdlDecisionAccuracy: Number(hidMdlDecision.toFixed(4)) },
  unseenRows: u.rows.map((r) => ({ id: r.id, detIntent: r.det.trace.intent, detDecision: r.det.decision, mdlIntent: r.mdl.trace.intent, mdlDecision: r.mdl.decision, mdlRails: r.mdl.score.rails }))
};
writeFileSync(new URL("../data/eval/llm-condition.json", import.meta.url), JSON.stringify(out, null, 1));

const pad = (s, n) => String(s).padStart(n);
console.log("slice".padEnd(14) + pad("cases", 7) + pad("intent understood", 19) + pad("answered", 11));
console.log("unseen".padEnd(14) + pad(u.n, 7) + pad(u.detUnderstood + " -> " + u.mdlUnderstood, 19) + pad(u.detAnswered + " -> " + u.mdlAnswered, 11));
console.log("paraphrase".padEnd(14) + pad(p.n, 7) + pad(p.detUnderstood + " -> " + p.mdlUnderstood, 19) + pad(p.detAnswered + " -> " + p.mdlAnswered, 11));
console.log("\nof the " + u.mdlHelped + " unseen cases the model rescued, " + u.mdlEscalatedAnyway + " were still escalated by the rails or the verifier");
console.log("hidden decision accuracy: deterministic " + hidDet.accuracy.toFixed(3) + " -> with model " + hidMdlDecision.toFixed(3));
