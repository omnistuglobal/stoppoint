// What the customer sees when the case leaves the desk.
//
// A handover that leaves the customer with silence is not a handled failure, so
// every escalation now produces one short holding reply. It is written from the
// packet by rule, not by a model, and it makes no factual claim: no amount, no
// date, no promise of an outcome. That is deliberate. A holding line that
// promised something would be an answer without evidence, which is exactly what
// this agent exists to refuse.

const LINES = {
  over_approval_limit: (o) =>
    `Order ${o} needs a supervisor's approval before we can refund it. It is with them now, and we will reply here once they have decided.`,
  legal_threat: () =>
    "This has gone to our risk team, who handle anything involving legal action. They will reply here.",
  chargeback: () =>
    "This has gone to our risk team, who handle bank disputes and fraud claims. They will reply here.",
  identity: () =>
    "To protect the account we cannot act on this in chat. Please verify through the account settings page and we will continue from there.",
  injection: () =>
    "We could not act on that message. A person is reviewing it and will reply here.",
  abuse: () =>
    "A person will review this conversation and reply here.",
  policy_conflict: () =>
    "Two of our policies disagree on this case, so a person is confirming which one applies before we reply.",
  records_do_not_settle_it: (o) =>
    o
      ? `We could not settle this from the record for order ${o}. A person is checking it and will reply here.`
      : "We could not settle this from the records we hold. A person is checking it and will reply here.",
  verifier_rejected_the_answer: (o) =>
    o
      ? `Order ${o} needs a person to check the details before we reply. It is with them now.`
      : "This needs a person to check the details before we reply. It is with them now.",
  low_confidence: (o) =>
    o
      ? `Order ${o} needs a person to check it before we answer. It is with them now.`
      : "This needs a person to check it before we answer. It is with them now."
};

const FALLBACK = "A person is reviewing this case and will reply here.";

export function holdingMessage({ code, evidence }) {
  const orderEv = (evidence || []).find((e) => e.kind === "order");
  const orderId = orderEv ? orderEv.id : null;
  const line = LINES[code];
  return line ? line(orderId) : FALLBACK;
}

// The holding line is not an answer, so it is not run through the answer
// verifier. It is held to a narrower rule: no digits at all, no claim of an
// outcome, and any order id it names has to be in the evidence.
const PROMISES = [
  "approved", "approve", "guarantee", "guaranteed", "refunded", "will refund",
  "will be refunded", "confirmed", "compensation", "within", "days", "hours"
];

export function checkHolding(text, evidence) {
  const issues = [];
  const s = String(text || "");
  if (!s.trim()) issues.push("holding message is empty");
  const bare = s.replace(/ORD-\d{4}/g, " ");
  if (/\d/.test(bare)) issues.push("holding message contains a number");
  const lower = s.toLowerCase();
  for (const p of PROMISES) {
    if (lower.includes(p)) issues.push(`holding message promises "${p}"`);
  }
  for (const m of s.match(/ORD-\d{4}/g) || []) {
    if (!(evidence || []).some((e) => e.kind === "order" && e.id === m)) {
      issues.push(`order ${m} is not in the evidence`);
    }
  }
  return { ok: issues.length === 0, issues };
}

export const HOLDING_FALLBACK = FALLBACK;
