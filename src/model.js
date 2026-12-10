// The learned part: a small logistic-regression scorer over evidence features.
// It answers one question only - how likely is it that this case should go to a
// human - and it never overrides the hard safety rails in agent.js.
export const FEATURE_NAMES = [
  "retrievalTop",     // how well the best clause matches the question
  "retrievalMargin",  // how clearly the best clause beats the runner-up
  "clauseCoverage",   // share of question terms the cited clause actually contains
  "slotComplete",     // did the customer give the record we need
  "orderFound",       // is the order in the store
  "conflict",         // do two clauses disagree
  "riskTier",         // how much money or liability is at stake
  "intentConfidence", // how sure the parser is about what was asked
  "amountRatio",      // amount at stake relative to the support approval limit
  "daysOutsideWindow" // how far outside a stated window the request sits
];

export function sigmoid(z) { return 1 / (1 + Math.exp(-z)); }

export function predict(weights, vector) {
  let z = weights.bias;
  for (let i = 0; i < vector.length; i++) z += weights.w[i] * vector[i];
  return sigmoid(z);
}

// Plain batch gradient descent. Small data, small model, fully reproducible.
export function train(samples, { epochs = 4000, lr = 0.6, l2 = 0.01 } = {}) {
  const d = samples[0].vector.length;
  const w = new Array(d).fill(0);
  let bias = 0;
  const n = samples.length;
  for (let e = 0; e < epochs; e++) {
    const gw = new Array(d).fill(0);
    let gb = 0;
    for (const s of samples) {
      const p = sigmoid(bias + w.reduce((acc, wi, i) => acc + wi * s.vector[i], 0));
      const err = p - s.label;
      for (let i = 0; i < d; i++) gw[i] += err * s.vector[i];
      gb += err;
    }
    for (let i = 0; i < d; i++) w[i] -= lr * (gw[i] / n + l2 * w[i]);
    bias -= lr * (gb / n);
  }
  return { bias, w, featureNames: FEATURE_NAMES };
}
