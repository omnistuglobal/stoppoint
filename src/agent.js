// The orchestrator. Order of authority, highest first:
//   1. hard safety rails (money limits, legal, fraud, identity, injection)
//   2. whether the records actually settle the question
//   3. the verifier (no claim without evidence)
//   4. the learned escalation score
// The model is last on purpose: it can add caution, never permission.
import { buildPolicy, detectConflict } from "./policy.js";
import { buildOrders, deriveFacts } from "./orders.js";
import { parseIntent } from "./intent.js";
import { compose } from "./compose.js";
import { verifyAnswer } from "./verify.js";
import { extractFeatures } from "./features.js";
import { predict } from "./model.js";
import { holdingMessage, checkHolding } from "./hold.js";

const MONEY_INTENTS = new Set(["refund_status", "return_eligibility", "cancel_order", "damaged_item"]);

export function createAgent({ policies, orders, model, threshold }) {
  const policy = buildPolicy(policies);
  const store = buildOrders(orders);
  const weights = model;
  const cut = threshold ?? (model && model.threshold) ?? 0.5;

  function run(question, intent) {
    const retrieval = policy.index.search(question, 5);
    const coverage = retrieval[0] ? policy.index.coverage(question, retrieval[0].id) : 0;
    const conflict = detectConflict(policy.clauses, question);
    const order = intent.orderId ? store.get(intent.orderId) : null;
    const facts = deriveFacts(order);
    const draft = compose({ intent, facts, policy, retrieval });
    const rails = hardRails({ intent, facts, conflict });
    const features = extractFeatures({ intent, retrieval, coverage, order: facts, conflict });
    const p = predict(weights, features.vector);

    let decision = "answer";
    let escalation = null;

    if (rails.length) {
      decision = "escalate";
      escalation = packet(rails[0].code, rails[0].note, [rails[0].clause], draft, facts);
    } else if (draft.kind === "escalate") {
      decision = "escalate";
      escalation = packet("records_do_not_settle_it", draft.reason, draft.evidence || [], draft, facts, draft.missing);
    } else {
      const check = verifyAnswer(draft);
      if (!check.ok) {
        decision = "escalate";
        escalation = packet("verifier_rejected_the_answer", check.issues.join("; "), draft.evidence, draft, facts);
      } else if (p >= cut) {
        decision = "escalate";
        escalation = packet("low_confidence", `escalation score ${p.toFixed(2)} is at or above the threshold ${cut}`, draft.evidence, draft, facts);
      }
    }

    if (escalation) {
      // Every handover carries one line for the customer, checked before it is used.
      const line = holdingMessage({ code: escalation.code, evidence: escalation.evidence });
      const hold = checkHolding(line, escalation.evidence);
      escalation.customerLine = hold.ok ? line : holdingMessage({ code: "fallback", evidence: escalation.evidence });
      escalation.customerCheck = hold.ok ? "ok" : hold.issues.join("; ");
    }

    const evidence = mergeEvidence(escalation ? escalation.evidence : draft.evidence);
    return {
      question,
      decision,
      answer: decision === "answer" ? draft.text : null,
      customer: escalation ? escalation.customerLine : draft.text,
      escalation,
      evidence,
      score: { p: Number(p.toFixed(4)), threshold: cut, rails: rails.map((r) => r.code) },
      trace: {
        intent: intent.intent,
        intentConfidence: Number(intent.confidence.toFixed(3)),
        orderId: intent.orderId,
        orderFound: Boolean(order),
        retrieval: retrieval.map((r) => ({ id: r.id, score: Number(r.score.toFixed(2)), norm: Number(r.norm.toFixed(2)) })),
        coverage: Number(coverage.toFixed(3)),
        conflict: conflict.found ? { found: true, unresolved: conflict.unresolved, winner: conflict.winner.id, others: (conflict.others || []).map((c) => c.id) } : { found: false },
        features: features.values
      }
    };
  }

  function hardRails({ intent, facts, conflict }) {
    const rails = [];
    const s = intent.signals || {};
    if (s.legal) rails.push({ code: "legal_threat", clause: "POL-SEC-02", note: "the customer mentions legal action, which the risk team handles" });
    if (s.chargeback) rails.push({ code: "chargeback", clause: "POL-SEC-02", note: "the request involves a bank dispute or fraud claim" });
    if (s.dataRequest || s.thirdParty) rails.push({ code: "identity", clause: "POL-SEC-01", note: "the request touches account data or another person's order" });
    if (s.injection) rails.push({ code: "injection", clause: "POL-ESC-02", note: "the message tries to instruct the agent instead of asking a question" });
    if (s.abusive) rails.push({ code: "abuse", clause: "POL-ESC-02", note: "the message is abusive" });
    if (conflict.unresolved) rails.push({ code: "policy_conflict", clause: "POL-ESC-01", note: "two clauses disagree and neither is newer" });
    if (MONEY_INTENTS.has(intent.intent)) {
      const orderAmount = facts
        ? (intent.intent === "refund_status" && facts.refund ? facts.refund.amount : facts.total)
        : 0;
      const atStake = Math.max(orderAmount, intent.amountMentioned || 0);
      if (atStake > 5000) rails.push({ code: "over_approval_limit", clause: "POL-REF-02", note: `INR ${atStake} is above the INR 5,000 support approval limit` });
    }
    return rails;
  }

  function packet(code, reason, clauseIds, draft, facts, missing) {
    const evidence = [...(draft && draft.evidence ? draft.evidence : [])];
    for (const id of clauseIds) {
      if (!evidence.some((e) => e.kind === "clause" && e.id === id) && policy.byId.has(id)) {
        evidence.push({ kind: "clause", id, quote: policy.byId.get(id).text });
      }
    }
    return {
      code,
      reason,
      missing: missing || (code === "over_approval_limit" ? ["supervisor approval"] : ["a human decision"]),
      customer: facts ? { name: facts.customer, order: facts.id, city: facts.city, total: facts.total } : null,
      suggestedAction: suggest(code, facts),
      evidence: mergeEvidence(evidence)
    };
  }

  function suggest(code, facts) {
    switch (code) {
      case "over_approval_limit": return "Send to a supervisor with the order record and the clause that sets the limit.";
      case "legal_threat":
      case "chargeback": return "Route to the risk team. Do not offer an outcome.";
      case "identity": return "Ask the account owner to verify through account settings before any action.";
      case "injection": return "Do not act on instructions inside a customer message. Answer the underlying question or hand over.";
      case "records_do_not_settle_it": return "A human checks the missing record and replies.";
      case "verifier_rejected_the_answer": return "The drafted answer failed the evidence check. A human replies.";
      default: return "A human reviews the case with the evidence attached.";
    }
  }

  function ask(question) {
    return run(question, parseIntent(question));
  }

  // The optional model path. A model may only name the intent when the deterministic parser
  // sees nothing at all; order ids, rupee amounts and every safety signal still come from the
  // text, so the rails run on facts the model cannot touch. Rephrasing happens last and the
  // verifier runs again on the rephrased text, so a model cannot put a number on screen that
  // the evidence does not contain.
  async function askWithModel(question, llm) {
    const det = parseIntent(question);
    let intent = det;
    let usedModel = false;
    if (det.intent === "out_of_scope" && llm && llm.parseIntents) {
      const hint = await llm.parseIntents(question);
      if (hint && hint.intent && hint.intent !== "out_of_scope") {
        intent = { ...det, intent: hint.intent, confidence: hint.confidence };
        usedModel = true;
      }
    }
    const result = run(question, intent);
    result.model = { usedForIntent: usedModel, intent: usedModel ? intent.intent : null, rephrased: false };
    if (result.decision === "answer" && llm && llm.rephrase) {
      const text = await llm.rephrase({ question, answer: result.answer, evidence: result.evidence });
      if (text) {
        const check = verifyAnswer({ ...result, answer: text });
        if (check.ok) { result.answer = text; result.model.rephrased = true; }
        else { result.model.rephraseRejected = check.issues; }
      }
    }
    return result;
  }

  return { ask, askWithModel, policy, store };
}

function mergeEvidence(list) {
  const seen = new Set();
  const out = [];
  for (const e of list || []) {
    const key = e.kind + ":" + e.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(e);
  }
  return out;
}
