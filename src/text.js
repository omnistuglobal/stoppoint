// Small, dependency-free text utilities shared by the retriever and the intent parser.
const STOP = new Set(("a an the is are was were be been being of to in on for with and or if then than that this these those " +
  "i me my we our you your it its do does did can could would should will shall may might must have has had not no " +
  "please thanks thank hi hello hey sir madam kindly want need get got give tell know about from at as by so just also " +
  "what when where which who how why there here any some").split(" "));

export function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !STOP.has(t))
    .map(stem);
}

function stem(t) {
  if (t.length <= 3) return t;
  if (t.endsWith("ies")) return t.slice(0, -3) + "y";
  if (t.endsWith("sses")) return t.slice(0, -2);
  if (t.endsWith("s") && !t.endsWith("ss")) return t.slice(0, -1);
  if (t.endsWith("ing") && t.length > 5) return t.slice(0, -3);
  return t;
}

export function numbersIn(text) {
  return (String(text || "").match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(/,/g, ""));
}

// An order id always has the word "order" or "ord" in front of it. A bare four
// digit number is usually money ("refund 8000"), and reading it as an order id
// sends the case to the wrong record.
export function orderIdsIn(text) {
  const out = [];
  const re = /\b(?:order|ord)\s*[-#]?\s*(\d{4})\b/gi;
  let m;
  while ((m = re.exec(String(text || ""))) !== null) out.push("ORD-" + m[1]);
  return out;
}

export function round(n, d = 2) {
  const f = Math.pow(10, d);
  return Math.round(n * f) / f;
}
