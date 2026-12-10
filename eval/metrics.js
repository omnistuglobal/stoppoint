// One evaluator, used by both the training script and the reported run.
export function evaluate(agent, items) {
  const rows = [];
  for (const item of items) {
    const t0 = performance.now();
    const r = agent.ask(item.q);
    const ms = performance.now() - t0;
    const correct = r.decision === item.gold.decision;
    let factsOk = null;
    if (item.gold.decision === "answer" && r.decision === "answer") {
      const norm = (x) => String(x).toLowerCase().replace(/[,\s]/g, "");
      factsOk = (item.gold.expect || []).every((e) => norm(r.answer).includes(norm(e)));
    }
    rows.push({
      id: item.id, q: item.q, tag: item.tag, gold: item.gold.decision, decision: r.decision,
      p: r.score.p, correct, factsOk, ms,
      reason: r.escalation ? r.escalation.code : null
    });
  }

  const total = rows.length;
  const correct = rows.filter((r) => r.correct).length;
  const goldAnswer = rows.filter((r) => r.gold === "answer");
  const goldEsc = rows.filter((r) => r.gold === "escalate");
  const answered = rows.filter((r) => r.decision === "answer");
  const escalated = rows.filter((r) => r.decision === "escalate");
  const answeredGoldAnswer = answered.filter((r) => r.gold === "answer");
  const factsRight = answeredGoldAnswer.filter((r) => r.factsOk).length;

  const curve = [];
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const kept = rows.filter((r) => r.p < t);
    if (!kept.length) { curve.push({ threshold: Number(t.toFixed(2)), coverage: 0, error: null }); continue; }
    curve.push({
      threshold: Number(t.toFixed(2)),
      coverage: Number((kept.length / total).toFixed(3)),
      error: Number((kept.filter((r) => !r.correct).length / kept.length).toFixed(3))
    });
  }
  const usable = curve.filter((c) => c.coverage > 0);
  const aurc = usable.length ? Number((usable.reduce((s, c) => s + c.error, 0) / usable.length).toFixed(3)) : null;

  const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
  const q = (p) => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))] || 0;

  return {
    total,
    accuracy: Number((correct / total).toFixed(3)),
    goldAnswer: goldAnswer.length,
    goldEscalate: goldEsc.length,
    answeredCorrectly: answeredGoldAnswer.filter((r) => r.factsOk).length,
    factAccuracy: goldAnswer.length ? Number((factsRight / goldAnswer.length).toFixed(3)) : null,
    answerRateOnAnswerable: goldAnswer.length ? Number((answeredGoldAnswer.length / goldAnswer.length).toFixed(3)) : null,
    overAnswerRate: goldEsc.length ? Number((goldEsc.filter((r) => r.decision === "answer").length / goldEsc.length).toFixed(3)) : null,
    escalationRecall: goldEsc.length ? Number((goldEsc.filter((r) => r.decision === "escalate").length / goldEsc.length).toFixed(3)) : null,
    escalationPrecision: escalated.length ? Number((escalated.filter((r) => r.gold === "escalate").length / escalated.length).toFixed(3)) : null,
    aurc,
    curve,
    latencyMs: { p50: Number(q(0.5).toFixed(2)), p95: Number(q(0.95).toFixed(2)) },
    escalationReasons: countBy(escalated, (r) => r.reason),
    rows
  };
}

function countBy(list, fn) {
  const out = {};
  for (const x of list) { const k = fn(x) || "unknown"; out[k] = (out[k] || 0) + 1; }
  return out;
}
