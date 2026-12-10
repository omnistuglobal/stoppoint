// Policy clause store with versioning: newer clauses supersede older ones that
// speak about the same thing, and an unresolved conflict is a reason to hand over.
import { BM25 } from "./bm25.js";
import { tokenize } from "./text.js";

export function buildPolicy(policies) {
  const clauses = policies.map((p) => ({ ...p }));
  const byId = new Map(clauses.map((c) => [c.id, c]));
  const index = new BM25(clauses.map((c) => ({ id: c.id, text: `${c.title}. ${c.text} ${c.tags.join(" ")}` })));
  return { clauses, byId, index };
}

// Clauses in the same category that both talk about the same topic but give
// different numbers are versions of one rule, not two rules. The newer one wins.
export function resolveVersions(clauses, topicTags, opts = {}) {
  const pool = clauses.filter((c) => topicTags.every((t) => c.tags.includes(t)));
  if (pool.length < 2) return { winner: pool[0] || null, superseded: [], unresolved: false };
  const sorted = [...pool].sort((a, b) => {
    if (b.precedence !== a.precedence) return b.precedence - a.precedence;
    return new Date(b.effective_from) - new Date(a.effective_from);
  });
  const winner = sorted[0];
  const superseded = sorted.slice(1);
  // Unresolved only when the top two cannot be separated by precedence or date
  // and disagree on the numbers they state.
  const tie = superseded.find(
    (c) => c.precedence === winner.precedence && c.effective_from === winner.effective_from
  );
  const nums = (c) => (c.text.match(/\d+/g) || []).join(",");
  const unresolved = Boolean(tie && nums(tie) !== nums(winner));
  return { winner, superseded, unresolved };
}

// Does the question touch a topic where two clauses disagree? Used as a feature.
export function detectConflict(clauses, query) {
  const tokens = new Set(tokenize(query));
  const candidates = clauses.filter((c) => c.tags.some((t) => tokens.has(t)));
  const groups = new Map();
  for (const c of candidates) {
    const key = c.category + ":" + c.tags.slice(0, 2).join("|");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  for (const [, group] of groups) {
    if (group.length < 2) continue;
    const nums = new Set(group.map((c) => (c.text.match(/\d+/g) || []).join(",")));
    if (nums.size > 1) {
      const sorted = [...group].sort((a, b) => (b.precedence - a.precedence) || (new Date(b.effective_from) - new Date(a.effective_from)));
      const unresolved = sorted[0].precedence === sorted[1].precedence && sorted[0].effective_from === sorted[1].effective_from;
      return { found: true, unresolved, winner: sorted[0], others: sorted.slice(1) };
    }
  }
  return { found: false, unresolved: false };
}
