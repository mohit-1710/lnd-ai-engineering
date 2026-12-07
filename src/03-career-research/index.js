import { z } from "zod";
import { citeSearch, makeAgent, searchEvidence, webTool } from "../agent.js";

const field = z.string().trim().min(1).max(120);
export const path = "/career/analyze";
export const input = z.object({
  targetRole: field,
  currentSkills: z.array(field).max(50),
  experienceLevel: field,
  location: field,
  weeksAvailable: z.number().int().min(1).max(52).default(4),
});

export function makeHandler(model, search, log) {
  const run = makeAgent(model, [webTool(search, log)], [
    "Research recent role requirements with Tavily before drawing any market conclusions.",
    "Search using the target role and location. Use credible job postings or employer pages when possible.",
    "Explain observed requirements, existing strengths, prioritized skill gaps, a week-by-week roadmap for weeksAvailable, and practical projects.",
    "For an empty skills list start from fundamentals. Distinguish the search sample from general advice.",
    "The application appends retrieved links. Refer to sources by title and never invent links, vacancies or statistics.",
    "Call out weak, dated, or location-mismatched evidence and any failed search.",
  ].join("\n"));
  return async (profile) => {
    const { answer, messages } = await run(JSON.stringify(profile));
    const { urls } = searchEvidence(messages);
    if (!urls.length) throw new Error("No career search evidence");
    return citeSearch(answer, urls);
  };
}
