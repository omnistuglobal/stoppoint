// Deterministic order-store generator. Seeded so the committed data never drifts.
import { writeFileSync } from "node:fs";

const NOW = new Date("2026-12-10T09:00:00+05:30");
let seed = 20261226;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const day = (offset) => new Date(NOW.getTime() + offset * 86400000).toISOString().slice(0, 10);

const customers = [
  ["Ritika Sharma", "ritika.s@example.com", "Bengaluru", "560034"],
  ["Aman Verma", "aman.verma@example.com", "Delhi", "110024"],
  ["Neha Iyer", "neha.iyer@example.com", "Chennai", "600042"],
  ["Rahul Bose", "rahul.bose@example.com", "Kolkata", "700019"],
  ["Sneha Patil", "sneha.patil@example.com", "Pune", "411004"],
  ["Imran Qureshi", "imran.q@example.com", "Hyderabad", "500081"],
  ["Divya Nair", "divya.nair@example.com", "Kochi", "682016"],
  ["Karan Singh", "karan.singh@example.com", "Jaipur", "302004"],
  ["Priya Menon", "priya.menon@example.com", "Bengaluru", "560095"],
  ["Arjun Rao", "arjun.rao@example.com", "Mumbai", "400050"]
];

const catalogue = [
  { sku: "APP-KRT-01", name: "Cotton Kurta (Indigo)", price: 1299, kind: "apparel" },
  { sku: "APP-TSH-04", name: "Everyday T-Shirt (Pack of 2)", price: 899, kind: "apparel" },
  { sku: "APP-SOK-02", name: "Ankle Socks (Pack of 3)", price: 349, kind: "hygiene" },
  { sku: "APP-INR-01", name: "Cotton Innerwear (Pack of 2)", price: 549, kind: "hygiene" },
  { sku: "ELE-HDP-07", name: "Wireless Headphones H7", price: 3499, kind: "electronics" },
  { sku: "ELE-CHG-12", name: "65W GaN Charger", price: 1799, kind: "electronics" },
  { sku: "ELE-BND-03", name: "Fitness Band B3", price: 2299, kind: "electronics" },
  { sku: "HOM-BTL-01", name: "Insulated Bottle 750ml", price: 749, kind: "home" },
  { sku: "HOM-LMP-05", name: "Desk Lamp (Warm)", price: 1099, kind: "home" },
  { sku: "JWL-EAR-02", name: "Silver Earrings", price: 1599, kind: "jewellery" },
  { sku: "JWL-COI-01", name: "24K Gold Coin 1g", price: 7400, kind: "jewellery" },
  { sku: "COS-FAC-01", name: "Face Serum 30ml", price: 649, kind: "cosmetics" }
];

const metroCities = new Set(["Bengaluru", "Delhi", "Mumbai", "Chennai", "Kolkata", "Hyderabad", "Pune"]);

function makeOrder(id, opts) {
  const [customer, email, city, pincode] = opts.customer || pick(customers);
  const items = opts.items || [{ ...pick(catalogue), qty: 1 }];
  const total = items.reduce((s, i) => s + i.price * (i.qty || 1), 0);
  return {
    id, customer, email, city, pincode,
    items: items.map((i) => ({ sku: i.sku, name: i.name, qty: i.qty || 1, price: i.price })),
    total,
    payment_method: opts.payment_method || "prepaid",
    placed_at: opts.placed_at || day(-5),
    status: opts.status || "processing",
    shipped_at: opts.shipped_at || null,
    delivered_at: opts.delivered_at || null,
    eta: opts.eta || null,
    tracking: opts.tracking || null,
    attempts: opts.attempts || 0,
    cancelled_at: opts.cancelled_at || null,
    refund: opts.refund || { state: "none", amount: 0, requested_at: null },
    note: opts.note || null
  };
}

const orders = [];
orders.push(makeOrder("ORD-1001", { customer: customers[0], items: [{ ...catalogue[0], qty: 1 }], placed_at: day(-9), status: "delivered", shipped_at: day(-7), delivered_at: day(-2), eta: day(-3), tracking: "DELH-8821440", note: "Delivered 2 days ago, inside the return window." }));
orders.push(makeOrder("ORD-1002", { customer: customers[1], items: [{ ...catalogue[8], qty: 1 }], placed_at: day(-20), status: "delivered", shipped_at: day(-18), delivered_at: day(-13), eta: day(-14), tracking: "BLRT-7712009", note: "Delivered 13 days ago, outside the 7 day return window." }));
orders.push(makeOrder("ORD-1003", { customer: customers[2], items: [{ ...catalogue[4], qty: 1 }], placed_at: day(-3), status: "shipped", shipped_at: day(-1), eta: day(2), tracking: "SFEX-3341902", note: "Already shipped, cancellation no longer possible." }));
orders.push(makeOrder("ORD-1004", { customer: customers[3], items: [{ ...catalogue[7], qty: 2 }], placed_at: day(-1), status: "processing", eta: day(4), note: "Not shipped yet, cancellation is still free." }));
orders.push(makeOrder("ORD-1005", { customer: customers[4], items: [{ ...catalogue[10], qty: 1 }], placed_at: day(-12), status: "delivered", shipped_at: day(-10), delivered_at: day(-4), eta: day(-5), tracking: "DELH-9902113", note: "High value delivered order, refund above the support limit." }));
orders.push(makeOrder("ORD-1006", { customer: customers[5], items: [{ ...catalogue[3], qty: 1 }], payment_method: "cod", placed_at: day(-6), status: "out_for_delivery", eta: day(0), tracking: "EKRT-5520138", note: "COD order out for delivery today." }));
orders.push(makeOrder("ORD-1007", { customer: customers[6], items: [{ ...catalogue[5], qty: 1 }], placed_at: day(-16), status: "delivered", shipped_at: day(-14), delivered_at: day(-9), eta: day(-10), tracking: "BLRT-1188220", note: "Electronics delivered 9 days ago, warranty applies." }));
orders.push(makeOrder("ORD-1008", { customer: customers[7], items: [{ ...catalogue[2], qty: 1 }], placed_at: day(-6), status: "delivered", shipped_at: day(-4), delivered_at: day(-1), eta: day(-2), tracking: "SFEX-6650911", note: "Hygiene item delivered yesterday, non-returnable." }));
orders.push(makeOrder("ORD-1009", { customer: customers[8], items: [{ ...catalogue[1], qty: 1 }], placed_at: day(-22), status: "shipped", shipped_at: day(-20), eta: day(-12), tracking: "EKRT-2201987", note: "Shipped 20 days ago, ETA missed by 12 days." }));
orders.push(makeOrder("ORD-1010", { customer: customers[9], items: [{ ...catalogue[6], qty: 1 }], placed_at: day(-18), status: "delivered", shipped_at: day(-16), delivered_at: day(-6), eta: day(-7), tracking: "DELH-4410987", refund: { state: "processing", amount: 2299, requested_at: day(-3) }, note: "Refund approved and in processing." }));
orders.push(makeOrder("ORD-1011", { customer: customers[0], items: [{ ...catalogue[9], qty: 1 }], payment_method: "cod", placed_at: day(-14), status: "rto", shipped_at: day(-12), eta: day(-6), attempts: 3, tracking: "EKRT-9912877", note: "Returned to origin after three failed COD attempts." }));
orders.push(makeOrder("ORD-1012", { customer: customers[1], items: [{ ...catalogue[4], qty: 1 }], placed_at: day(-4), status: "cancelled", cancelled_at: day(-3), refund: { state: "processing", amount: 3499, requested_at: day(-3) }, note: "Cancelled before shipping, refund in processing." }));

const statuses = ["processing", "shipped", "out_for_delivery", "delivered", "cancelled", "rto"];
for (let n = 1013; n <= 1072; n++) {
  const customer = pick(customers);
  const items = [];
  const itemCount = int(1, 2);
  for (let k = 0; k < itemCount; k++) items.push({ ...pick(catalogue), qty: int(1, 2) });
  const status = pick(statuses);
  const placedAgo = int(1, 26);
  const shipped = ["shipped", "out_for_delivery", "delivered", "rto"].includes(status);
  const delivered = status === "delivered";
  const deliveredAgo = delivered ? int(1, 20) : null;
  const prepaid = rnd() > 0.35;
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const etaOffset = -placedAgo + (metroCities.has(customer[2]) ? int(2, 4) : int(4, 7));
  orders.push(makeOrder("ORD-" + n, {
    customer, items,
    payment_method: prepaid ? "prepaid" : "cod",
    placed_at: day(-placedAgo), status,
    shipped_at: shipped ? day(-placedAgo + 1) : null,
    delivered_at: delivered ? day(-deliveredAgo) : null,
    eta: day(etaOffset),
    tracking: shipped ? pick(["DELH", "BLRT", "SFEX", "EKRT"]) + "-" + int(1000000, 9999999) : null,
    attempts: status === "rto" ? 3 : delivered ? int(1, 2) : int(0, 1),
    cancelled_at: status === "cancelled" ? day(-placedAgo + 1) : null,
    refund: status === "cancelled" ? { state: "processing", amount: total, requested_at: day(-placedAgo + 1) } : { state: "none", amount: 0, requested_at: null }
  }));
}

const header = "// Generated by tools/gen-orders.js (seeded, deterministic). Do not edit by hand.\n// 72 orders for the demo store; swap this file for the real dataset (docs/brief-adapter.md).\n";
writeFileSync(new URL("../data/orders.js", import.meta.url), header + "export const orders = " + JSON.stringify(orders, null, 1) + ";\nexport default orders;\n");
console.log("orders:", orders.length);
