// The verifier is the answer's last gate: every number, order id and citation in
// the text has to exist in the evidence we are about to show. If it does not, the
// answer is not sent - the case is handed to a human instead.
import { numbersIn } from "./text.js";

export function verifyAnswer(result) {
  const issues = [];
  const allowedNumbers = new Set();
  const allowedOrders = new Set();
  const allowedClauses = new Set();

  for (const ev of result.evidence || []) {
    if (ev.kind === "clause") {
      allowedClauses.add(ev.id);
      for (const n of numbersIn(ev.quote)) allowedNumbers.add(n);
    }
    if (ev.kind === "order") {
      allowedOrders.add(ev.id);
      for (const n of numbersIn(ev.quote)) allowedNumbers.add(n);
    }
  }

  const text = result.answer || "";
  // Ids are checked as ids below, so strip them before reading numbers.
  const withoutIds = text.replace(/ORD-\d{4}/g, " ").replace(/POL-[A-Z]{3}-\d{2}/g, " ");
  for (const n of numbersIn(withoutIds)) {
    if (!allowedNumbers.has(n)) issues.push(`number ${n} is not in the evidence`);
  }
  for (const m of text.match(/ORD-\d{4}/g) || []) {
    if (!allowedOrders.has(m)) issues.push(`order ${m} is not in the evidence`);
  }
  for (const m of text.match(/POL-[A-Z]{3}-\d{2}/g) || []) {
    if (!allowedClauses.has(m)) issues.push(`citation ${m} is not in the evidence`);
  }
  if (!(result.evidence || []).length) issues.push("answer has no evidence");
  return { ok: issues.length === 0, issues };
}
