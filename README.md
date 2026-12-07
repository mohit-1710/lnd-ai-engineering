# AI Engineering · Week 1

Six JavaScript and Express backends for the [Week 1 assignment brief][brief]. The applications share a server and an install. Each folder implements one assignment and its own request contract.

| Assignment | Endpoint | Request body | Evidence |
| --- | --- | --- | --- |
| [01 Customer Support](src/01-customer-support/) | `POST /support/reply` | `customerName`, `complaint`, `tone` | [Responses](evidence/01-customer-support.png) |
| [02 Interview Evaluator](src/02-interview-evaluator/) | `POST /interview/evaluate` | `topic`, `difficulty`, `question`, `candidateAnswer`, optional `referenceAnswer` | [Responses](evidence/02-interview-evaluator.png) |
| [03 Career Research](src/03-career-research/) | `POST /career/analyze` | `targetRole`, `currentSkills` (array), `experienceLevel`, `location`, optional `weeksAvailable` | [Responses](evidence/03-career-research.png) |
| [04 University Helpdesk](src/04-university-helpdesk/) | `POST /helpdesk/chat` | `prompt` | [Responses](evidence/04-university-helpdesk.png) |
| [05 Expense Assistant](src/05-expense-assistant/) | `POST /expenses/chat` | `prompt` | [Responses](evidence/05-expense-assistant.png) |
| [06 Shopping Advisor](src/06-shopping-advisor/) | `POST /shopping/chat` | `prompt` | [Responses](evidence/06-shopping-advisor.png) |

## Run locally

Requires Node.js 22 or newer and a [Gemini API key][gemini-key]. Add a [Tavily API key][tavily-key] for career research and online shopping comparisons. The other features run without Tavily. Set the Gemini model in `.env` to a model your key can access that supports function calling.

```sh
npm ci
cp .env.example .env
# Set GEMINI_API_KEY and, for web search, TAVILY_API_KEY in .env.
npm start
```

The server listens on `127.0.0.1:3000` by default. Requests use JSON. Success returns HTTP 200 and `{"response":"…"}`. Invalid JSON or inputs return 400. Upstream failure or an empty model answer returns 502. Career research also returns 502 when no usable search evidence is retrieved.

## Example requests

```sh
BASE=http://127.0.0.1:3000
post() { curl -sS -i -H 'Content-Type: application/json' -d "$2" "$BASE$1"; }

post /support/reply '{"customerName":"Avery","complaint":"My mixer arrived damaged.","tone":"professional"}'
post /interview/evaluate '{"topic":"JavaScript","difficulty":"beginner","question":"What is a closure?","candidateAnswer":"A function retains access to its outer lexical scope."}'
post /career/analyze '{"targetRole":"Backend Developer","currentSkills":["Node.js"],"experienceLevel":"Fresher","location":"India"}'
post /helpdesk/chat '{"prompt":"When do exams start and fees come due?"}'
post /expenses/chat '{"prompt":"Where am I spending the most and how much budget is left?"}'
post /shopping/chat '{"prompt":"Which in-stock laptop has 16GB RAM and costs at most INR 60,000?"}'
```

Support tones are `professional`, `friendly` and `apologetic`. Career research accepts an empty skills array and defaults to four weeks. The optional roadmap length accepts an integer from 1 to 52.

## Implementation

- Support requests use the native Gemini SDK with a fixed policy in the system instructions.
- Interview requests call a reusable LangChain Gemini model with a scoring rubric.
- Career and shopping register Tavily with their LangChain agents. The app derives source URLs from executed search results.
- Helpdesk retrieves fictional policy records with a Zod-validated tool.
- Expenses calculate totals and purchase shortfall in JavaScript. Shopping applies inclusive price and RAM filters in JavaScript and can quote a bundle with stock and budget checks.
- Store and campus data are fictional. Agents use per-request messages and expose only the final answer.

## Verification

```sh
npm test
```

The [acceptance suite](test/acceptance.test.js) makes 46 HTTP requests against Express and checks deterministic helpers. It covers validation before provider calls, upstream errors, multi-tool requests, tool outputs and citation filtering. The screenshots capture actual local HTTP responses with **scripted Gemini replies and fixture search results**. The [terminal log](evidence/tool-execution.log) shows actual LangChain tool executions from that run. Live model wording, tool selection and search results require provider keys and were not verified in this run.

The [reference repository][reference] informed the submission layout.

[brief]: https://github.com/mrinal1224/L-D_AI-Batch-2028-B/tree/master/assignments/week-1
[reference]: https://github.com/Jils31/LND-AI-Engineering
[gemini-key]: https://aistudio.google.com/apikey
[tavily-key]: https://app.tavily.com/
