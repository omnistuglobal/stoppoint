// Turning the evidence in front of the agent into a vector the scorer can read.
import { FEATURE_NAMES } from "./model.js";

const NEEDS_ORDER = new Set([
  "order_status", "delivery_eta", "return_eligibility", "refund_status",
  "cancel_order", "damaged_item", "address_change", "lost_parcel"
]);

const RISK = {
  order_status: 0, delivery_eta: 0.5, policy_question: 0, cod_availability: 0, shipping_charge: 0,
  warranty: 0.5, address_change: 0.5, payment_failed: 0.5, duplicate_charge: 0.5, lost_parcel: 1,
  cancel_order: 1, return_eligibility: 1, refund_status: 1, damaged_item: 1, out_of_scope: 1
};

export function extractFeatures({ intent, retrieval, coverage, order, conflict, refundLimit = 5000 }) {
  const top = retrieval[0] || { score: 0, norm: 0 };
  const second = retrieval[1] || { score: 0 };
  const margin = top.score > 0 ? Math.min(1, Math.max(0, (top.score - second.score) / top.score)) : 0;
  const needsOrder = NEEDS_ORDER.has(intent.intent);
  const slotComplete = !needsOrder ? 1 : intent.orderId ? 1 : 0;
  const orderFound = !needsOrder ? 0.5 : order ? 1 : 0;
  const conflictScore = conflict.found ? (conflict.unresolved ? 1 : 0.4) : 0;
  const riskTier = RISK[intent.intent] ?? 0.5;
  const amountAtStake = order ? order.total : 0;
  const amountRatio = Math.min(1.5, amountAtStake / refundLimit) / 1.5;
  const daysOutside = order && order.daysSinceDelivery != null
    ? Math.min(1, Math.max(0, order.daysSinceDelivery - 7) / 14)
    : 0;

  const values = {
    retrievalTop: Math.min(1, top.score / 12),
    retrievalMargin: margin,
    clauseCoverage: coverage,
    slotComplete,
    orderFound,
    conflict: conflictScore,
    riskTier,
    intentConfidence: intent.confidence,
    amountRatio,
    daysOutsideWindow: daysOutside
  };
  const vector = FEATURE_NAMES.map((n) => values[n]);
  return { values, vector };
}
