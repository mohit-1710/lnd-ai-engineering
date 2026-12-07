import { z } from "zod";
import { chatInput, loggedTool, makeAgent } from "../agent.js";

export const path = "/expenses/chat";
export const input = chatInput;

const expenses = [
  ["food", 450], ["travel", 1200], ["shopping", 2500], ["food", 800],
  ["entertainment", 1500], ["travel", 600], ["food", 950], ["shopping", 3000],
  ["utilities", 1800], ["entertainment", 700],
];
const monthlyBudget = 20_000;

export function summarize(entries = expenses, budget = monthlyBudget) {
  const categories = new Map();
  let spent = 0;
  for (const [category, amount] of entries) {
    categories.set(category, (categories.get(category) ?? 0) + amount);
    spent += amount;
  }
  return { categories, spent, remaining: budget - spent };
}

export function makeHandler(model, log) {
  const { categories, spent, remaining } = summarize();
  const empty = z.object({});
  const tools = [
    loggedTool("get_total_expenses", "Get total spending in INR.", empty, () => ({ spent }), log),
    loggedTool("get_category_expenses", "Get spending in one recorded category in INR.",
      z.object({ category: z.string().trim().min(1) }),
      ({ category }) => {
        const name = category.toLowerCase();
        return { category: name, amount: categories.get(name) ?? null };
      }, log),
    loggedTool("get_expense_breakdown", "Get all category totals in INR, largest first.", empty,
      () => [...categories].sort((a, b) => b[1] - a[1]).map(([category, amount]) => ({ category, amount })), log),
    loggedTool("get_budget_status", "Get INR budget, remaining balance, and affordability for an optional proposed purchase.",
      z.object({ proposedAmount: z.number().nonnegative().max(1e9).optional() }),
      ({ proposedAmount }) => {
        const status = { budget: monthlyBudget, spent, remaining };
        if (proposedAmount === undefined) return status;
        const afterPurchase = Number((remaining - proposedAmount).toFixed(2));
        return { ...status, proposedAmount, afterPurchase, affordable: afterPurchase >= 0, shortfall: Math.max(0, -afterPurchase) };
      }, log),
  ];
  const run = makeAgent(model, tools, [
    "You explain a single fictional month's expenses in INR. Use tools for every spending or budget claim.",
    "Use the breakdown for highest-category questions and savings suggestions. Distinguish suggestions from facts.",
    "For affordability, pass the proposed amount to get_budget_status and report its computed shortfall or balance.",
    "For combined questions retrieve all needed facts. A null amount means the category is unrecorded.",
  ].join("\n"));
  return async ({ prompt }) => (await run(prompt)).answer;
}
