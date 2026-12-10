// BM25 over policy clauses. Pure JS, no dependencies, same code in Node and the browser.
import { tokenize } from "./text.js";

export class BM25 {
  constructor(docs, { k1 = 1.5, b = 0.75 } = {}) {
    this.k1 = k1;
    this.b = b;
    this.docs = docs.map((d) => ({ ...d, tokens: tokenize(d.text) }));
    this.df = new Map();
    this.tf = this.docs.map((d) => {
      const m = new Map();
      for (const t of d.tokens) m.set(t, (m.get(t) || 0) + 1);
      for (const t of m.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
      return m;
    });
    this.avgdl = this.docs.reduce((s, d) => s + d.tokens.length, 0) / Math.max(1, this.docs.length);
    this.N = this.docs.length;
  }

  idf(term) {
    const df = this.df.get(term) || 0;
    return Math.log(1 + (this.N - df + 0.5) / (df + 0.5));
  }

  score(queryTokens, i) {
    const tf = this.tf[i];
    const dl = this.docs[i].tokens.length;
    let s = 0;
    for (const t of queryTokens) {
      const f = tf.get(t) || 0;
      if (!f) continue;
      s += this.idf(t) * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + this.b * (dl / this.avgdl))));
    }
    return s;
  }

  search(query, k = 5) {
    const q = tokenize(query);
    if (!q.length) return [];
    const scored = this.docs.map((d, i) => ({ id: d.id, doc: d, score: this.score(q, i) }));
    scored.sort((a, b) => b.score - a.score);
    const top = scored[0]?.score || 0;
    return scored.slice(0, k).map((r) => ({ ...r, norm: top > 0 ? r.score / top : 0 }));
  }

  // Fraction of query terms the given doc actually contains: a cheap coverage signal.
  coverage(query, docId) {
    const q = tokenize(query);
    if (!q.length) return 0;
    const i = this.docs.findIndex((d) => d.id === docId);
    if (i < 0) return 0;
    const tf = this.tf[i];
    const hit = q.filter((t) => (tf.get(t) || 0) > 0).length;
    return hit / q.length;
  }
}
