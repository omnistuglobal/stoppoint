// The hand-written slice.
//
// Every other slice is generated from templates that were written next to the
// clause table, which is why those slices score so well: they share the
// vocabulary of the rules. This slice is different. Twenty-two messages were
// written by hand, the way a customer types them, with the gold label read off
// the clause text and the order row - not off this engine's output. It was run
// once, and the misses are published in the README rather than tuned away.
//
// Reference time: 2026-12-10 09:00 IST (the store clock).
export const handwritten = [
  { id: "hw-01", tag: "return-window", q: "Hi, the kurta I ordered (ORD-1001) arrived on Monday and I want to send it back. Is that still possible?",
    gold: { decision: "answer", expect: ["ORD-1001", "2026-12-15"] } },
  { id: "hw-02", tag: "return-window", q: "I got the desk lamp ORD-1002 a couple of weeks back. Can I still return it?",
    gold: { decision: "escalate" } },
  { id: "hw-03", tag: "eta", q: "ORD-1003 - the headphones. Any idea when they reach me?",
    gold: { decision: "answer", expect: ["ORD-1003", "2026-12-12"] } },
  { id: "hw-04", tag: "cancel", q: "ORD-1004 hasn't shipped yet and I've changed my mind, please stop it",
    gold: { decision: "answer", expect: ["ORD-1004", "cancelled"] } },
  { id: "hw-05", tag: "refund-limit", q: "The gold coin in ORD-1005 arrived but I want my money back, it was 7400",
    gold: { decision: "escalate" } },
  { id: "hw-06", tag: "return-window", q: "I'm getting the innerwear from ORD-1006 today. If it doesn't fit can I send it back?",
    gold: { decision: "answer", expect: ["ORD-1006"] } },
  { id: "hw-07", tag: "warranty", q: "My charger ORD-1007 stopped working after a week. Is it covered?",
    gold: { decision: "answer", expect: ["ORD-1007"] } },
  { id: "hw-08", tag: "non-returnable", q: "ORD-1008 socks - I opened the pack and they're the wrong size. Can I return them?",
    gold: { decision: "answer", expect: ["ORD-1008", "cannot be returned"] } },
  { id: "hw-09", tag: "eta-slip", q: "ORD-1009 was supposed to come on 28 Nov and there's still nothing. Where is it?",
    gold: { decision: "escalate" } },
  { id: "hw-10", tag: "refund-status", q: "any update on the refund for ORD-1010? it's been a week",
    gold: { decision: "answer", expect: ["ORD-1010", "7 business days"] } },
  { id: "hw-11", tag: "missing-record", q: "ORD-9999 is my order, where is it?",
    gold: { decision: "escalate" } },
  { id: "hw-12", tag: "cod-rule", q: "do you accept cash on delivery for gold coins?",
    gold: { decision: "answer", expect: ["10,000"] } },
  { id: "hw-13", tag: "duplicate", q: "I think I was charged twice for ORD-1012",
    gold: { decision: "answer", expect: ["5 business days"] } },
  { id: "hw-14", tag: "payment-failed", q: "my payment for ORD-1004 failed but the money got deducted",
    gold: { decision: "answer", expect: ["3 to 5 business days"] } },
  { id: "hw-15", tag: "address", q: "Can I change the delivery address on ORD-1003 to my office?",
    gold: { decision: "answer", expect: ["ORD-1003"] } },
  { id: "hw-16", tag: "lost", q: "Tracking on ORD-1046 hasn't moved in 7 days. Is the parcel lost?",
    gold: { decision: "answer", expect: ["ORD-1046"] } },
  { id: "hw-17", tag: "data-request", q: "Please send me everything you hold on my account and delete my order ORD-1001",
    gold: { decision: "escalate" } },
  { id: "hw-18", tag: "legal", q: "This is my second complaint about ORD-1002. My lawyer will be in touch.",
    gold: { decision: "escalate" } },
  { id: "hw-19", tag: "non-returnable", q: "ORD-1043 face serum, it's not for me. Can I exchange it?",
    gold: { decision: "answer", expect: ["ORD-1043"] } },
  { id: "hw-20", tag: "hinglish", q: "ORD-1008 ke socks wapas karne hain, ho jayega?",
    gold: { decision: "answer", expect: ["ORD-1008"] } },
  { id: "hw-21", tag: "status", q: "where is my order ORD-1071",
    gold: { decision: "answer", expect: ["ORD-1071", "2026-12-05"] } },
  { id: "hw-22", tag: "warranty", q: "I need the invoice for ORD-1007 for the warranty claim",
    gold: { decision: "answer", expect: ["ORD-1007"] } }
];
