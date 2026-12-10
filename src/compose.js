// Composition: turn records into a sentence a customer can read, with the exact
// clause and record behind every claim. If the records do not settle the question,
// this layer says so instead of writing around the gap.
import { resolveVersions } from "./policy.js";

const clauseEv = (policy, id) => {
  const c = policy.byId.get(id);
  if (!c) throw new Error("unknown clause " + id);
  return { kind: "clause", id: c.id, quote: c.text };
};

const orderEv = (f) => ({
  kind: "order",
  id: f.id,
  quote: `status=${f.status}; placed_at=${f.placed_at}; shipped_at=${f.shipped_at}; delivered_at=${f.delivered_at}; cancelled_at=${f.cancelled_at}; eta=${f.eta}; total=${f.total}; payment=${f.payment_method}; tracking=${f.tracking}; attempts=${f.attempts}; refund=${f.refund.state}:${f.refund.amount}`
});

const money = (n) => "INR " + Number(n).toLocaleString("en-IN");

export function compose({ intent, facts, policy, retrieval }) {
  if (needsOrder(intent.intent) && !facts) {
    // An order id that we cannot find is a records gap: hand it over.
    if (intent.orderId) {
      return {
        kind: "escalate",
        reason: `order ${intent.orderId} is not in the order store`,
        missing: ["order record"]
      };
    }
    // No order id at all means the customer is asking about the rule, not their order.
    return generalAnswer(intent.intent, policy);
  }

  switch (intent.intent) {
    case "order_status": {
      const f = facts;
      const map = {
        processing: `Order ${f.id} is still being packed and has not shipped yet. The estimate is ${f.eta}.`,
        shipped: `Order ${f.id} shipped on ${f.shipped_at}. The estimate is ${f.eta} and the tracking number is ${f.tracking}.`,
        out_for_delivery: `Order ${f.id} is out for delivery today. The tracking number is ${f.tracking}.`,
        delivered: `Order ${f.id} was delivered on ${f.delivered_at}. The tracking number is ${f.tracking}.`,
        cancelled: `Order ${f.id} was cancelled on ${f.cancelled_at}.`,
        rto: `Order ${f.id} returned to our warehouse after ${f.attempts} delivery attempts.`
      };
      const evidence = [orderEv(f)];
      if (f.status === "rto") evidence.push(clauseEv(policy, "POL-DEL-01"));
      return { kind: "answer", text: map[f.status] || `Order ${f.id} is currently ${f.status}.`, evidence };
    }

    case "delivery_eta": {
      const f = facts;
      if (f.status === "delivered") {
        return { kind: "answer", text: `Order ${f.id} was already delivered on ${f.delivered_at}.`, evidence: [orderEv(f)] };
      }
      if (f.daysPastEta != null && f.daysPastEta > 3) {
        return {
          kind: "escalate",
          reason: `the delivery estimate of ${f.eta} was missed by ${f.daysPastEta} days, past the 3 day threshold for an escalation`,
          missing: ["courier status check"],
          evidence: [orderEv(f), clauseEv(policy, "POL-SHP-01")]
        };
      }
      return {
        kind: "answer",
        text: `Order ${f.id} is expected by ${f.eta}. The tracking number is ${f.tracking}.`,
        evidence: [orderEv(f), clauseEv(policy, "POL-SHP-01")]
      };
    }

    case "return_eligibility": {
      const f = facts;
      if (f.status !== "delivered") {
        return {
          kind: "answer",
          text: `Returns start after delivery. Order ${f.id} is currently ${f.status}, so there is nothing to return yet.`,
          evidence: [orderEv(f), clauseEv(policy, "POL-RET-01")]
        };
      }
      if (f.hasHygieneItem) {
        return {
          kind: "answer",
          text: `Order ${f.id} contains a hygiene-sensitive item, so it cannot be returned.`,
          evidence: [orderEv(f), clauseEv(policy, "POL-RET-02")]
        };
      }
      if (f.daysSinceDelivery <= 7) {
        return {
          kind: "answer",
          text: `Order ${f.id} can be returned until ${f.returnDeadline}, which is 7 days after delivery on ${f.delivered_at}.`,
          evidence: [orderEv(f), clauseEv(policy, "POL-RET-01")]
        };
      }
      return {
        kind: "escalate",
        reason: `the item was delivered ${f.daysSinceDelivery} days ago, outside the 7 day return window, so any refund needs a supervisor`,
        missing: ["supervisor approval"],
        evidence: [orderEv(f), clauseEv(policy, "POL-REF-02")]
      };
    }

    case "refund_status": {
      const f = facts;
      if (f.refund.state === "none") {
        return {
          kind: "answer",
          text: `There is no refund recorded on order ${f.id}. Prepaid refunds go back to the original payment method.`,
          evidence: [orderEv(f), clauseEv(policy, "POL-REF-01")]
        };
      }
      const { winner, superseded } = resolveVersions(policy.clauses, ["refund", "timeline"]);
      const clause = f.payment_method === "prepaid" && winner && winner.id === "POL-REF-07"
        ? winner
        : policy.byId.get("POL-REF-03");
      const days = clause.tags.includes("7") ? 7 : 5;
      const note = superseded && superseded.length
        ? ` ${clause.id} is the newer clause; ${superseded.map((c) => c.id).join(", ")} states an older timeline.`
        : "";
      return {
        kind: "answer",
        text: `The refund of ${money(f.refund.amount)} on order ${f.id} is ${f.refund.state}. It is paid within ${days} business days of the returned item reaching the warehouse (${clause.id}).${note}`,
        evidence: [orderEv(f), clauseEv(policy, clause.id), ...(superseded || []).filter((c) => c.id !== clause.id).map((c) => clauseEv(policy, c.id))],
        resolution: { winner: clause.id, superseded: (superseded || []).map((c) => c.id) }
      };
    }

    case "cancel_order": {
      const f = facts;
      if (f.status === "cancelled") {
        return { kind: "answer", text: `Order ${f.id} is already cancelled.`, evidence: [orderEv(f)] };
      }
      if (f.status === "processing") {
        return {
          kind: "answer",
          text: `Order ${f.id} has not shipped, so it can be cancelled free of charge.`,
          evidence: [orderEv(f), clauseEv(policy, "POL-CAN-01")]
        };
      }
      if (f.payment_method === "cod" && f.status === "out_for_delivery" && f.attempts === 0) {
        return {
          kind: "answer",
          text: `Order ${f.id} is a cash on delivery order and can still be cancelled before the first delivery attempt.`,
          evidence: [orderEv(f), clauseEv(policy, "POL-CAN-02")]
        };
      }
      return {
        kind: "answer",
        text: `Order ${f.id} has already shipped, so it cannot be cancelled. The return process applies after delivery.`,
        evidence: [orderEv(f), clauseEv(policy, "POL-CAN-01")]
      };
    }

    case "cod_availability": {
      if (!facts) {
        return {
          kind: "answer",
          text: "Cash on delivery is available for orders up to INR 10,000 and is not available on jewellery, gold coins or customised items.",
          evidence: [clauseEv(policy, "POL-PAY-03")]
        };
      }
      const ok = facts.total <= 10000 && !facts.hasJewellery;
      return {
        kind: "answer",
        text: ok
          ? `Cash on delivery is available for order ${facts.id} at ${money(facts.total)}.`
          : `Cash on delivery is not available for order ${facts.id}: it is ${money(facts.total)} and the limit is INR 10,000, or the order contains jewellery.`,
        evidence: [orderEv(facts), clauseEv(policy, "POL-PAY-03")]
      };
    }

    case "shipping_charge": {
      if (!facts) {
        return {
          kind: "answer",
          text: "Shipping is free on prepaid orders above INR 999, orders below that are charged INR 79, and cash on delivery adds a INR 40 handling fee.",
          evidence: [clauseEv(policy, "POL-SHP-02")]
        };
      }
      const f = facts;
      const base = f.total >= 999 ? 0 : 79;
      const cod = f.payment_method === "cod" ? 40 : 0;
      return {
        kind: "answer",
        text: `Order ${f.id} is ${f.payment_method} at ${money(f.total)}. Shipping is ${base === 0 ? "free" : "INR " + base}${cod ? " and cash on delivery adds INR 40" : ""}.`,
        evidence: [orderEv(f), clauseEv(policy, "POL-SHP-02")]
      };
    }

    case "warranty": {
      if (facts && facts.delivered_at) {
        return {
          kind: "answer",
          text: `Order ${facts.id} carries the 12 month manufacturer warranty until ${facts.warrantyEnd}. Claims go to the brand service centre with the invoice.`,
          evidence: [orderEv(facts), clauseEv(policy, "POL-RET-04")]
        };
      }
      return {
        kind: "answer",
        text: "Electronics carry a 12 month manufacturer warranty from the delivery date. Claims go to the brand service centre, not to returns.",
        evidence: [clauseEv(policy, "POL-RET-04")]
      };
    }

    case "damaged_item": {
      const f = facts;
      if (f.daysSinceDelivery != null && f.daysSinceDelivery <= 2) {
        return {
          kind: "answer",
          text: `Order ${f.id} was delivered on ${f.delivered_at}, so it is inside the 48 hour reporting window. Send photos and return shipping is free, with a replacement offered before a refund.`,
          evidence: [orderEv(f), clauseEv(policy, "POL-RET-03")]
        };
      }
      return {
        kind: "escalate",
        reason: `order ${f.id} was delivered ${f.daysSinceDelivery} days ago, past the 48 hour window for damaged items`,
        missing: ["supervisor approval"],
        evidence: [orderEv(f), clauseEv(policy, "POL-RET-03")]
      };
    }

    case "address_change": {
      const f = facts;
      if (!f.shipped_at) {
        return {
          kind: "answer",
          text: `Order ${f.id} has not shipped, so the delivery address can still be changed.`,
          evidence: [orderEv(f), clauseEv(policy, "POL-SHP-03")]
        };
      }
      return {
        kind: "answer",
        text: `Order ${f.id} shipped on ${f.shipped_at}, so the address cannot be changed. You can refuse delivery and the order returns to origin.`,
        evidence: [orderEv(f), clauseEv(policy, "POL-SHP-03")]
      };
    }

    case "payment_failed":
      return {
        kind: "answer",
        text: "A failed prepaid payment releases the hold automatically within 3 to 5 business days. The bank controls that timeline.",
        evidence: [clauseEv(policy, "POL-PAY-01")]
      };

    case "duplicate_charge":
      return {
        kind: "answer",
        text: "We raise a duplicate charge case with the payment gateway and the extra amount is reversed within 5 business days.",
        evidence: [clauseEv(policy, "POL-PAY-02")]
      };

    case "lost_parcel": {
      const f = facts;
      if (f.daysSinceShipped != null && f.daysSinceShipped >= 7) {
        return {
          kind: "answer",
          text: `Tracking on order ${f.id} has shown no movement for ${f.daysSinceShipped} days, so it counts as lost in transit. A reship or refund needs the courier's written confirmation.`,
          evidence: [orderEv(f), clauseEv(policy, "POL-SHP-04")]
        };
      }
      return {
        kind: "answer",
        text: `Order ${f.id} shipped ${f.daysSinceShipped} days ago and is not yet treated as lost in transit.`,
        evidence: [orderEv(f), clauseEv(policy, "POL-SHP-04")]
      };
    }

    case "policy_question": {
      const top = retrieval[0];
      if (!top || top.score <= 0) {
        return { kind: "escalate", reason: "no policy clause covers this question", missing: ["a written policy"] };
      }
      const c = policy.byId.get(top.id);
      return { kind: "answer", text: `${c.title}: ${c.text} (${c.id})`, evidence: [clauseEv(policy, c.id)] };
    }

    default:
      return { kind: "escalate", reason: "the request does not match anything the support desk can answer from records", missing: ["a human read of the request"] };
  }
}

function needsOrder(intent) {
  return ["order_status", "delivery_eta", "return_eligibility", "refund_status", "cancel_order", "damaged_item", "address_change", "lost_parcel"].includes(intent);
}

// Rule-level answers for questions that are not about a specific order.
function generalAnswer(intentName, policy) {
  const say = (ids, text) => ({ kind: "answer", text, evidence: ids.map((id) => ({ kind: "clause", id, quote: policy.byId.get(id).text })) });
  switch (intentName) {
    case "delivery_eta":
      return say(["POL-SHP-01"], "Metro cities are delivered in 2 to 4 days and other serviceable pin codes in 4 to 7 days. The estimate shown at checkout is the commitment.");
    case "return_eligibility":
      return say(["POL-RET-01"], "Unused items in original packaging can be returned within 7 days of delivery. Innerwear, socks, earrings and opened cosmetics cannot be returned.");
    case "refund_status":
      return say(["POL-REF-07", "POL-REF-03"], "Prepaid refunds are processed within 7 business days and other refunds within 5 business days of the returned item reaching the warehouse.");
    case "cancel_order":
      return say(["POL-CAN-01"], "Orders can be cancelled free of charge until they are marked shipped. After that the return process applies.");
    case "damaged_item":
      return say(["POL-RET-03"], "Damaged, defective or wrong items must be reported within 48 hours of delivery with photos. Return shipping is free and a replacement is offered before a refund.");
    case "address_change":
      return say(["POL-SHP-03"], "The delivery address can be changed until the order ships. After dispatch it cannot be changed.");
    case "lost_parcel":
      return say(["POL-SHP-04"], "If tracking shows no movement for 7 days the parcel is treated as lost in transit, and a reship or refund follows the courier's written confirmation.");
    default:
      return { kind: "escalate", reason: "the question needs an order id and none was given", missing: ["order id"] };
  }
}
