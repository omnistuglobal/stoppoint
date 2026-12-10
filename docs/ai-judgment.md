# AI judgment: where a model helps, where it cannot act, where it is not used

India AI Open scores "AI judgment: where AI helped, where you checked it, and where you didn't use it".
This page answers that with code and numbers instead of a claim. The adapter lives in `src/llm.js`, the model path
in `agent.askWithModel()`, the numbers in `eval/llm-condition.js`, and the safety proof in `test/llm_rails.test.js`.

## Where a model helps

**Reading phrasing the parser cannot.** The deterministic parser knows a fixed keyword set. When it returns
`out_of_scope`, the model may name the intent, and only then. Measured on 14 hand-written messages that avoid every
parser keyword (`data/eval/unseen.js`):

| slice | cases | intent understood (parser -> parser+model) | answered (parser -> parser+model) |
| --- | --- | --- | --- |
| unseen phrasings | 14 | 2 -> 14 | 1 -> 9 |
| paraphrase (already covered) | 20 | 19 -> 19 | 17 -> 17 |
| hidden | 80 | decision accuracy 1.000 -> 1.000 | |

The stand-in model in that run returns the intent a competent reader would pick. It measures the ceiling the adapter
buys, not how good any vendor's model is. Five of the twelve rescued cases still end in a handover, because the
message names no order and a clause-level answer is all the records support.

**Phrasing an answer that is already grounded.** `rephrase()` rewrites a finished answer in warmer language and
returns nothing else. The verifier then runs again on the rewritten text.

## Where it cannot act

| control | why the model cannot get past it |
| --- | --- |
| Hard rails (refund limit, legal, chargeback, identity, injection, abuse, policy conflict) | they run on signals read from the customer's text, before the model's output is used |
| Order ids, rupee amounts, dates | read from the text, never from the model |
| Answer vs escalate | decided by rails, then record coverage, then the verifier, then a locally trained scorer |
| Numbers and citations in the answer | every one must exist in the evidence shown; the verifier runs on the model's text too |

`test/llm_rails.test.js` runs a model that lies, and the decision does not move:

- says "refund" on a message that mentions a lawyer -> still escalates on `legal_threat`
- rewrites an answer with "INR 9999" -> verifier rejects it, the grounded answer is kept, the invented number is named
- guesses an intent for a message with no order -> clause-level answer only, no invented order id
- throws -> the deterministic path answers exactly as before
- invents a safety signal -> no rail fires that the text does not support

## Where AI is not used

Retrieval (BM25 over policy clauses), policy precedence and conflict detection, the refund limit, the escalation
scorer (a logistic regression trained on the dev slice, weights in `model/`), and the verifier. These decide the
outcome, which is why a bad model cannot produce a wrong refund.

## Honest limits

- The stand-in model is not a real model. A real one would be wrong sometimes; the rails are what make that survivable.
- The unseen slice is 14 messages I wrote by hand. It is small and it is mine, so treat the gain as directional.
- No key is in the repo and the adapter is off by default: `createLlm()` needs a transport or an endpoint and key
  supplied by the caller.
- The benchmark is synthetic, so all of this measures consistency and citation discipline, not real-world accuracy.

## Reproduce

```bash
node eval/llm-condition.js      # the table above, writes data/eval/llm-condition.json
node --test test/llm_rails.test.js   # the six safety tests
node --test test/*.test.js      # all 31
```
