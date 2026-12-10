// Order store plus the derived facts an answer is allowed to quote.
import { now, daysBetween } from "./clock.js";

export function buildOrders(orders) {
  const byId = new Map(orders.map((o) => [o.id, o]));
  return {
    all: orders,
    get(id) { return byId.get(String(id || "").toUpperCase()) || null; }
  };
}

export function deriveFacts(order) {
  if (!order) return null;
  const today = now().toISOString().slice(0, 10);
  const daysSinceDelivery = order.delivered_at ? daysBetween(order.delivered_at, today) : null;
  const daysPastEta = order.eta && order.status !== "delivered" ? daysBetween(order.eta, today) : null;
  const daysSinceShipped = order.shipped_at ? daysBetween(order.shipped_at, today) : null;
  const kinds = new Set(order.items.map((i) => kindOf(i.sku)));
  return {
    id: order.id, status: order.status, customer: order.customer, city: order.city,
    total: order.total, payment_method: order.payment_method,
    placed_at: order.placed_at, shipped_at: order.shipped_at, delivered_at: order.delivered_at,
    eta: order.eta, tracking: order.tracking, attempts: order.attempts, refund: order.refund,
    cancelled_at: order.cancelled_at,
    items: order.items, kinds: [...kinds],
    hasHygieneItem: kinds.has("hygiene") || kinds.has("cosmetics"),
    hasJewellery: kinds.has("jewellery"),
    daysSinceDelivery, daysPastEta, daysSinceShipped,
    returnDeadline: order.delivered_at ? addDays(order.delivered_at, 7) : null,
    warrantyEnd: order.delivered_at ? addMonths(order.delivered_at, 12) : null
  };
}

function kindOf(sku) {
  const s = String(sku).toUpperCase();
  if (s.startsWith("APP-SOK") || s.startsWith("APP-INR")) return "hygiene";
  if (s.startsWith("COS")) return "cosmetics";
  if (s.startsWith("JWL")) return "jewellery";
  if (s.startsWith("ELE")) return "electronics";
  if (s.startsWith("APP")) return "apparel";
  return "home";
}

export function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function addMonths(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}
