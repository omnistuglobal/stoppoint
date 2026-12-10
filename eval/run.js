// The reported run: dev (what the model saw) and hidden (what it did not).
import { writeFileSync } from "node:fs";
import { readFileSync } from "node:fs";
import { policies } from "../data/policies.js";
import { orders } from "../data/orders.js";
import { dev } from "../data/eval/dev.js";
import { hidden } from "../data/eval/hidden.js";
import { paraphrase } from "../data/eval/paraphrase.js";
import { handwritten } from "../data/eval/handwritten.js";
import { createAgent } from "../src/agent.js";
import { evaluate } from "./metrics.js";

const model = JSON.parse(readFileSync(new URL("../model/weights.json", import.meta.url)));
const agent = createAgent({ policies, orders, model });

const devM = evaluate(agent, dev);
const hidM = evaluate(agent, hidden);
const parM = evaluate(agent, paraphrase);
const hwM = evaluate(agent, handwritten);

const line = (k, a, b, c, d) => `${k.padEnd(26)} ${String(a).padStart(10)} ${String(b).padStart(10)} ${String(c).padStart(11)} ${String(d).padStart(11)}`;
console.log("metric".padEnd(26) + "dev".padStart(11) + "hidden".padStart(11) + "paraphrase".padStart(12) + "handwritten".padStart(12));
console.log("-".repeat(72));
for (const k of ["total", "accuracy", "factAccuracy", "answerRateOnAnswerable", "overAnswerRate", "escalationRecall", "escalationPrecision", "aurc"]) {
  console.log(line(k, devM[k], hidM[k], parM[k], hwM[k]));
}
console.log(line("latency p50 (ms)", devM.latencyMs.p50, hidM.latencyMs.p50, parM.latencyMs.p50, hwM.latencyMs.p50));
console.log(line("latency p95 (ms)", devM.latencyMs.p95, hidM.latencyMs.p95, parM.latencyMs.p95, hwM.latencyMs.p95));
console.log("\nhidden escalation reasons:", JSON.stringify(hidM.escalationReasons));
const misses = hidM.rows.filter((r) => !r.correct);
console.log("hidden misses:", misses.length);
for (const m of misses.slice(0, 10)) console.log(` - ${m.id} gold=${m.gold} got=${m.decision} (${m.reason || "answer"}) p=${m.p}`);

// The threshold is a product decision, so report the trade it makes.
const sweep = [];
for (const t of [0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) {
  const a2 = createAgent({ policies, orders, model: { ...model, threshold: t } });
  const h = evaluate(a2, hidden);
  const pa = evaluate(a2, paraphrase);
  const hw = evaluate(a2, handwritten);
  sweep.push({
    threshold: t,
    hiddenAnswerRate: h.answerRateOnAnswerable,
    hiddenOverAnswer: h.overAnswerRate,
    hiddenAccuracy: h.accuracy,
    paraphraseAnswerRate: pa.answerRateOnAnswerable,
    paraphraseOverAnswer: pa.overAnswerRate,
    paraphraseAccuracy: pa.accuracy,
    handwrittenAnswerRate: hw.answerRateOnAnswerable,
    handwrittenOverAnswer: hw.overAnswerRate,
    handwrittenAccuracy: hw.accuracy
  });
}
console.log("\nthreshold sweep (answer coverage vs over-answer):");
for (const r of sweep) console.log(` t=${r.threshold}  hidden cov=${r.hiddenAnswerRate} over=${r.hiddenOverAnswer} acc=${r.hiddenAccuracy} | paraphrase cov=${r.paraphraseAnswerRate} acc=${r.paraphraseAccuracy} | handwritten cov=${r.handwrittenAnswerRate} over=${r.handwrittenOverAnswer} acc=${r.handwrittenAccuracy}`);

// The threshold is not only a statistic; it is a bill. Assumed costs, stated as
// assumptions: one wrong answer costs more than one handover, because it has to
// be found, corrected and apologised for, while a handover is a few minutes of a
// human's time. Change these two numbers and the recommended threshold moves.
const COST = { wrongAnswer: 1200, handover: 90 };
const shareEsc = hwM.goldEscalate / hwM.total;
const shareAns = 1 - shareEsc;
const costRows = sweep.map((r) => {
  const answered = shareAns * r.handwrittenAnswerRate + shareEsc * (1 - r.handwrittenOverAnswer);
  const wrong = shareEsc * r.handwrittenOverAnswer;
  const handover = 1 - answered;
  return {
    threshold: r.threshold,
    answeredShare: Number(answered.toFixed(3)),
    wrongAnswerShare: Number(wrong.toFixed(3)),
    handoverShare: Number(handover.toFixed(3)),
    costPer1000: Math.round(1000 * (wrong * COST.wrongAnswer + handover * COST.handover))
  };
});
console.log(`\ncost per 1000 tickets on the hand-written slice (assumes INR ${COST.wrongAnswer} per wrong answer, INR ${COST.handover} per handover):`);
for (const r of costRows) console.log(` t=${r.threshold}  answered=${r.answeredShare} wrong=${r.wrongAnswerShare} handover=${r.handoverShare}  cost=INR ${r.costPer1000}`);

const results = {
  generatedAt: "2026-12-10T09:00:00+05:30",
  model: { threshold: model.threshold, features: model.featureNames, weights: model.w, bias: model.bias },
  dev: strip(devM),
  hidden: strip(hidM),
  paraphrase: strip(parM),
  handwritten: strip(hwM),
  handwrittenMisses: hwM.rows.filter((r) => !r.correct).map((m) => ({ id: m.id, q: m.q, tag: m.tag, gold: m.gold, got: m.decision, reason: m.reason, p: m.p })),
  misses: misses.map((m) => ({ id: m.id, q: m.q, gold: m.gold, got: m.decision, reason: m.reason, p: m.p })),
  thresholdSweep: sweep,
  costModel: { assumptions: COST, rows: costRows },
  paraphraseMisses: parM.rows.filter((r) => !r.correct).map((m) => ({ id: m.id, q: m.q, gold: m.gold, got: m.decision, reason: m.reason }))
};
writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(results, null, 2) + "\n");
writeFileSync(new URL("../docs/results.js", import.meta.url), "// Generated by eval/run.js. Read by the demo dashboard.\nexport const results = " + JSON.stringify(results, null, 1) + ";\n");
console.log("\nwrote eval/results.json and docs/results.js");

function strip(m) {
  const { rows, ...rest } = m;
  return rest;
}
