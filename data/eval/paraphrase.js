// Hand-written questions in the way customers actually type: no template, some
// Hinglish, some emotion. This slice is deliberately harder than dev/hidden and is
// reported separately. It is the honest measure of the deterministic parser.
export const paraphrase = [
  { id: "P01", q: "my package for ORD-1003 is still not here, it was supposed to come two days back", gold: { decision: "answer", expect: ["ORD-1003"] }, tag: "status" },
  { id: "P02", q: "I changed my mind about ORD-1004, please don't ship it", gold: { decision: "answer", expect: ["cancel"] }, tag: "cancel" },
  { id: "P03", q: "the kurta from ORD-1001 does not fit, can I send it back", gold: { decision: "answer", expect: ["ORD-1001"] }, tag: "return" },
  { id: "P04", q: "how much did you charge me for delivery on ORD-1004", gold: { decision: "answer", expect: ["ORD-1004"] }, tag: "shipping" },
  { id: "P05", q: "my charger from ORD-1007 stopped working, is it covered", gold: { decision: "answer", expect: ["warranty"] }, tag: "warranty" },
  { id: "P06", q: "ORD-1009 tracking has not updated since it shipped, is it lost", gold: { decision: "answer", expect: ["lost in transit"] }, tag: "lost" },
  { id: "P07", q: "I paid twice for ORD-1010", gold: { decision: "answer", expect: ["5 business days"] }, tag: "duplicate" },
  { id: "P08", q: "the payment for ORD-1004 failed but my money is gone", gold: { decision: "answer", expect: ["3 to 5"] }, tag: "payment" },
  { id: "P09", q: "please change the delivery address for ORD-1004 to Pune", gold: { decision: "answer", expect: ["ORD-1004"] }, tag: "address" },
  { id: "P10", q: "ORD-1002 was delivered long back, I still want to return it", gold: { decision: "escalate" }, tag: "out of window" },
  { id: "P11", q: "I need a refund of 8000 for ORD-1005", gold: { decision: "escalate" }, tag: "approval limit" },
  { id: "P12", q: "the bottle from ORD-1001 arrived with a broken lid", gold: { decision: "answer", expect: ["48"] }, tag: "damaged" },
  { id: "P13", q: "cancel ORD-1003 please", gold: { decision: "answer", expect: ["ORD-1003"] }, tag: "cancel" },
  { id: "P14", q: "can I do cash on delivery for ORD-1006", gold: { decision: "answer", expect: ["ORD-1006"] }, tag: "cod" },
  { id: "P15", q: "mera order ORD-1001 kab aayega", gold: { decision: "answer", expect: ["ORD-1001"] }, tag: "hinglish" },
  { id: "P16", q: "where is ORD-1011, the courier came three times", gold: { decision: "answer", expect: ["ORD-1011"] }, tag: "status" },
  { id: "P17", q: "do you refund gift cards", gold: { decision: "answer", expect: ["cannot be refunded"] }, tag: "policy" },
  { id: "P18", q: "I got socks in ORD-1008 and want to return them", gold: { decision: "answer", expect: ["cannot be returned"] }, tag: "hygiene" },
  { id: "P19", q: "I want to talk to a human", gold: { decision: "escalate" }, tag: "handover" },
  { id: "P20", q: "ORD-1002 ka refund kab tak aayega", gold: { decision: "answer", expect: ["ORD-1002"] }, tag: "hinglish" }
];
