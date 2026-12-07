import express from "express";
import * as support from "./01-customer-support/index.js";
import * as interview from "./02-interview-evaluator/index.js";
import * as career from "./03-career-research/index.js";
import * as helpdesk from "./04-university-helpdesk/index.js";
import * as expenses from "./05-expense-assistant/index.js";
import * as shopping from "./06-shopping-advisor/index.js";

export function createApp({ gemini, modelName, model, search, log = console.log }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  const routes = [
    [support, support.makeHandler(gemini, modelName)],
    [interview, interview.makeHandler(model)],
    [career, search && career.makeHandler(model, search, log)],
    [helpdesk, helpdesk.makeHandler(model, log)],
    [expenses, expenses.makeHandler(model, log)],
    [shopping, shopping.makeHandler(model, search, log)],
  ];
  for (const [assignment, handle] of routes) {
    app.post(assignment.path, async (req, res) => {
      const parsed = assignment.input.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid request",
          fields: parsed.error.issues.map(({ path, message }) => ({ field: path.join("."), message })),
        });
      }
      if (!handle) return res.status(502).json({ error: "Career search is unavailable. Configure Tavily." });
      try {
        const response = await handle(parsed.data);
        if (typeof response !== "string" || !response.trim()) throw new Error("Empty answer");
        return res.json({ response: response.trim() });
      } catch {
        return res.status(502).json({ error: assignment === career
          ? "Unable to complete career research. No verified market evidence is available."
          : "Unable to generate an answer. Please try again." });
      }
    });
  }
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed" || err.type === "entity.too.large") {
      return res.status(400).json({ error: "Invalid JSON body or body exceeds 32 KB" });
    }
    return next(err);
  });
  return app;
}
