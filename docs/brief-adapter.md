# Re-pointing StopPoint at a different brief

The engine takes three inputs: policy clauses, an order store, and a model. Nothing in `src/` knows what a kurta is. When the real Round 2 brief lands, this is the swap.

## 1. Policies

Replace `data/policies.js` with clauses that carry:

- `id`: a stable citable id, e.g. `POL-REF-02`
- `category`, `title`, `text`
- `effective_from` and `precedence`, so newer clauses can supersede older ones
- `tags`: the words a customer would use for this rule

If the brief ships a policy PDF, split it by clause and keep one clause per rule. Merged clauses cannot be cited precisely, and citation precision is what the verifier checks.

## 2. Records

Replace `data/orders.js`. Any shape works as long as `src/orders.js` can derive the facts an answer quotes: status, dates, amounts, payment method, tracking, attempts, refund state. That derivation lives in `deriveFacts` and is the only place to touch.

## 3. Intent lexicon

`src/intent.js` maps phrases to intents. Add the phrasings the brief's users actually type. The paraphrase slice is the test for this: it is the slice that punishes a thin lexicon.

## 4. Compose templates

`src/compose.js` holds one branch per intent. Each branch returns either an answer with evidence, or an escalation with a reason and what is missing. New intents need a branch; a missing branch escalates by default, which is the safe failure.

## 5. Retrain

```
node tools/gen-orders.js     # or drop in the real data
node tools/gen-eval.js       # or write the eval set by hand
node tools/train.js
node eval/run.js
```

The scorer retrains in under a second. If the brief's data makes the features useless, the rails and the verifier still hold the line; the scorer only decides how cautious to be.

## What to keep from this build

- The verifier. It is the cheapest defence against a confident wrong answer.
- The rails-before-model ordering.
- The three-slice evaluation, and the discipline of never tuning on the slice you report.
