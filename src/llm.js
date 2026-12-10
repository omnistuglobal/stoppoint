// Optional language layer. Off by default, and deliberately not on the decision path.
//
// What it may do: read an unfamiliar phrasing into one of the known intents, and
// phrase an answer that has already been assembled from facts.
// What it may never do: decide whether to answer or escalate, add a fact, or state
// a number that is not in the evidence. Its output goes through the same verifier
// as a template answer, so a hallucinated amount cannot reach a customer.
//
// The transport is injected so the adapter can be tested without a network call and
// so a caller can choose any OpenAI-compatible endpoint. No key is bundled.

export const ALLOWED_INTENTS = [
  "order_status", "delivery_eta", "return_eligibility", "refund_status", "cancel_order",
  "cod_availability", "shipping_charge", "warranty", "damaged_item", "address_change",
  "payment_failed", "duplicate_charge", "lost_parcel", "policy_question", "out_of_scope"
];

export function createLlm({ transport, endpoint, apiKey, model = "gpt-4o-mini", timeoutMs = 8000 } = {}) {
  const enabled = Boolean(transport || (endpoint && apiKey));

  async function call(messages, { json = false } = {}) {
    if (!enabled) throw new Error("llm adapter is not configured");
    const body = { model, messages, temperature: 0 };
    if (json) body.response_format = { type: "json_object" };
    if (transport) return transport(body);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer " + apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!res.ok) throw new Error("llm http " + res.status);
    return res.json();
  }

  // Returns one of ALLOWED_INTENTS, or null. Never throws: an unparseable answer
  // from the model means the deterministic parser keeps the case.
  async function parseIntents(question) {
    if (!enabled) return null;
    try {
      const out = await call([
        { role: "system", content: "Map the customer message to exactly one intent from this list: " + ALLOWED_INTENTS.join(", ") + ". Reply as JSON {\"intent\": \"...\", \"confidence\": 0..1}. If none fits, use out_of_scope." },
        { role: "user", content: String(question).slice(0, 1000) }
      ], { json: true });
      const text = out?.choices?.[0]?.message?.content ?? out?.content ?? "";
      const parsed = typeof text === "string" ? JSON.parse(text) : text;
      if (!parsed || !ALLOWED_INTENTS.includes(parsed.intent)) return null;
      return { intent: parsed.intent, confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0.5)), source: "llm" };
    } catch {
      return null;
    }
  }

  // Rewrites an already-grounded answer in warmer language. The verifier runs after.
  async function rephrase({ question, answer, evidence }) {
    if (!enabled) return null;
    try {
      const facts = (evidence || []).map((e) => `${e.id}: ${e.quote}`).join("\n");
      const out = await call([
        { role: "system", content: "Rewrite the answer for a customer. Keep every number, date and id exactly as given. Do not add facts, promises or apologies. Two sentences at most." },
        { role: "user", content: `Question: ${question}\nAnswer: ${answer}\nEvidence:\n${facts}` }
      ]);
      const text = out?.choices?.[0]?.message?.content ?? out?.content ?? null;
      return typeof text === "string" && text.trim() ? text.trim() : null;
    } catch {
      return null;
    }
  }

  return { enabled, parseIntents, rephrase };
}
