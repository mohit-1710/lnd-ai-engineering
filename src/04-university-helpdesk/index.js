import { z } from "zod";
import { chatInput, loggedTool, makeAgent } from "../agent.js";

export const path = "/helpdesk/chat";
export const input = chatInput;

const policies = new Map([
  ["attendance", "Students must maintain a minimum attendance of 75%."],
  ["examination", "End-term examinations begin on December 15."],
  ["fees", "The semester fee payment deadline is December 5."],
  ["library", "The library is open from 8 AM to 10 PM."],
  ["assignments", "Late submissions carry a penalty of 10% per day."],
  ["scholarship", "Students with a CGPA above 9 are eligible to apply for a merit scholarship."],
]);

export function makeHandler(model, log) {
  const lookup = loggedTool(
    "get_university_information",
    `Retrieve official fictional campus policy for one topic: ${[...policies.keys()].join(", ")}.`,
    z.object({ topic: z.string().trim().min(1).describe("Canonical campus policy topic") }),
    ({ topic }) => {
      const normalized = topic.toLowerCase();
      const information = policies.get(normalized);
      return information ? { topic: normalized, information } : { topic: normalized, found: false };
    },
    log,
  );
  const run = makeAgent(model, [lookup], [
    "Answer campus questions from get_university_information only.",
    "Map paraphrases to canonical topics and make one call per relevant topic, including multi-topic questions.",
    "If the facts needed are unavailable, say so. Never infer sanctions or guarantee scholarships.",
  ].join("\n"));
  return async ({ prompt }) => (await run(prompt)).answer;
}
