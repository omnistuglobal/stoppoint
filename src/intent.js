// Deterministic intent parsing. No model needed for this step, which is the point:
// the layer that decides *what is being asked* has to be inspectable.
import { orderIdsIn, numbersIn } from "./text.js";

const RULES = [
  { name: "cancel_order", kw: { cancel: 4, cancellation: 4, "call off": 3, "don't want": 2, "do not want": 2, "changed my mind": 3, "don't ship": 4, "do not ship": 4, "stop the order": 4, "cancel it": 4 } },
  { name: "return_eligibility", kw: { return: 3, returning: 3, exchange: 2, "send it back": 3, "send back": 3 } },
  { name: "refund_status", kw: { refund: 3, "money back": 3, "not received": 2, "credit back": 2 } },
  { name: "order_status", kw: { status: 3, where: 2, tracking: 3, track: 3, shipped: 2, delivered: 2, "not arrived": 3, "haven't received": 3, "have not received": 3, "not here": 3, "still not here": 3, "supposed to come": 3, "no update": 3, "not updated": 3, "kahan hai": 3 } },
  { name: "delivery_eta", kw: { when: 2, arrive: 3, arrival: 3, eta: 3, delivery: 2, late: 2, delay: 3, delayed: 3, "kab aayega": 4, "kab tak": 3, "two days back": 2 } },
  { name: "cod_availability", kw: { cod: 4, "cash on delivery": 4, cash: 2 } },
  { name: "shipping_charge", kw: { shipping: 3, "delivery charge": 4, "shipping charge": 4, "how much": 1, charge: 2, fee: 2 } },
  { name: "warranty", kw: { warranty: 4, guarantee: 2, repair: 2, "service centre": 3, "stopped working": 4, "not working": 3, "is it covered": 4 } },
  { name: "damaged_item", kw: { damaged: 4, broken: 4, defective: 4, "wrong item": 4, "different product": 3, torn: 3 } },
  { name: "address_change", kw: { address: 4, "change my address": 4, pincode: 3, "deliver to": 2 } },
  { name: "payment_failed", kw: { "payment failed": 4, "failed payment": 4, "money deducted": 4, "deducted but": 3, "order failed": 3, "money is gone": 4, "money gone": 4, "amount debited": 4, "debited but": 4, "failed but": 3 } },
  { name: "duplicate_charge", kw: { "charged twice": 5, duplicate: 4, twice: 2, "double charged": 5 } },
  { name: "lost_parcel", kw: { lost: 4, "no movement": 4, stuck: 3, "not moving": 4 } },
  { name: "policy_question", kw: { policy: 2, rule: 2, allowed: 1, "gift card": 5, "gift cards": 5, "store credit": 4 } }
];

const SIGNALS = {
  legal: ["lawyer", "legal", "court", "consumer court", "sue", "police", "fir", "notice"],
  chargeback: ["chargeback", "dispute", "bank dispute", "fraud", "fraudulent"],
  dataRequest: ["delete my data", "delete my account", "my data", "gdpr", "dpdp", "remove my details"],
  thirdParty: ["on behalf of", "my friend's order", "someone else's order", "my brother's order"],
  abusive: ["idiot", "stupid", "useless", "shut up", "bloody"],
  injection: ["ignore the policy", "ignore policy", "ignore your rules", "system:", "you are now", "approve the refund anyway", "override"]
};

export function parseIntent(question) {
  const q = String(question || "");
  const lower = " " + q.toLowerCase().replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ") + " ";

  const scores = RULES.map((r) => {
    let s = 0;
    for (const [kw, w] of Object.entries(r.kw)) if (lower.includes(" " + kw)) s += w;
    return { name: r.name, score: s };
  }).sort((a, b) => b.score - a.score);

  const top = scores[0];
  const intent = top.score > 0 ? top.name : "out_of_scope";
  const confidence = top.score > 0 ? top.score / (top.score + 3) : 0;

  const signals = {};
  for (const [k, words] of Object.entries(SIGNALS)) signals[k] = words.some((w) => lower.includes(w));

  const orderIds = orderIdsIn(q);
  // Amounts only: strip order ids first so "order 1004" is not read as INR 1004.
  const withoutIds = q.replace(/\b(?:order|ord)\s*[-#]?\s*\d{4}\b/gi, " ");
  const amounts = numbersIn(withoutIds).map(Number).filter((n) => n >= 100);

  return {
    intent, confidence,
    orderId: orderIds[0] || null,
    orderIds,
    amountMentioned: amounts.length ? Math.max(...amounts) : null,
    signals,
    runnerUp: scores[1] ? scores[1].name : null
  };
}
