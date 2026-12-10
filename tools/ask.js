// CLI: node tools/ask.js "where is my order ORD-1003"
import { readFileSync } from "node:fs";
import { policies } from "../data/policies.js";
import { orders } from "../data/orders.js";
import { createAgent } from "../src/agent.js";

const model = JSON.parse(readFileSync(new URL("../model/weights.json", import.meta.url)));
const agent = createAgent({ policies, orders, model });
const q = process.argv.slice(2).join(" ") || "where is my order ORD-1003";
const r = agent.ask(q);
console.log(JSON.stringify(r, null, 2));
