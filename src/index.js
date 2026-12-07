import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { createApp } from "./app.js";

const apiKey = process.env.GEMINI_API_KEY?.trim();
const modelName = process.env.GEMINI_MODEL?.trim();
if (!apiKey || !modelName) {
  console.error("Set GEMINI_API_KEY and GEMINI_MODEL in .env before starting.");
  process.exit(1);
}

const gemini = new GoogleGenAI({ apiKey });
const model = new ChatGoogle({ apiKey, model: modelName, maxRetries: 1 });
const tavilyKey = process.env.TAVILY_API_KEY?.trim();
const search = tavilyKey && new TavilySearch({ tavilyApiKey: tavilyKey, maxResults: 4, searchDepth: "basic" });
const port = Number(process.env.PORT ?? 3000);
createApp({ gemini, modelName, model, search, log: (event) => console.log(JSON.stringify(event)) })
  .listen(port, "127.0.0.1", () => console.log(`Week 1 APIs listening at http://127.0.0.1:${port}`));
