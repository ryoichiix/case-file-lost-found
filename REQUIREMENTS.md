# Requirements checklist — The Lost & Found Detective

Every explicit requirement from the problem statement and the event rules, mapped to the feature that delivers it and the file that implements it.

## Problem statement

> Develop an AI-powered Lost & Found platform that intelligently matches lost and found items using images, descriptions, timestamps, and locations. The system should autonomously identify potential matches, verify ownership through relevant questions, notify users, and facilitate item recovery through an agentic workflow.

| #   | Requirement (statement's own words)             | Feature                                                                                                                                     | File(s)                                                                                                             |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| R1  | AI-powered Lost & Found platform                | Gemini (`@google/genai`) for vision, structured JSON, embeddings, function calling                                                          | `src/server/gemini/client.ts`                                                                                       |
| R2  | Matches lost and found items using **images**   | Intake Agent: Gemini vision reads the photo into structured attributes + alt text                                                           | `src/server/agents/intake.ts`                                                                                       |
| R3  | ...using **descriptions**                       | Text embeddings + attribute overlap in the match score                                                                                      | `src/lib/matching/score.ts`, `src/server/gemini/embed.ts`                                                           |
| R4  | ...using **timestamps**                         | Time-plausibility signal (found must be after lost, decays with gap)                                                                        | `src/lib/matching/signals.ts`                                                                                       |
| R5  | ...using **locations**                          | Haversine distance signal with named campus/city landmarks                                                                                  | `src/lib/matching/signals.ts`, `src/lib/geo.ts`                                                                     |
| R6  | **Autonomously identify potential matches**     | Detective agent loop (Gemini function calling, bounded steps) runs on every new report                                                      | `src/server/agents/orchestrator.ts`                                                                                 |
| R7  | **Verify ownership through relevant questions** | Interrogator: questions generated from finder's hidden details, graded by schema-validated Gemini + rules, attempt limit                    | `src/server/agents/interrogator.ts`, `src/lib/verification/grade.ts`                                                |
| R8  | **Notify users**                                | In-app notification centre per case (ARIA live list) for owner and finder                                                                   | `src/components/case/CaseParts.tsx` (`NotificationList`), `src/server/services/matches.ts`                          |
| R9  | **Facilitate item recovery**                    | Status timeline, contacts released only to the verified claimant, safe public handover point + time, return confirmed only by a participant | `src/lib/recovery.ts`, `src/components/case/CaseParts.tsx` (`StatusTimeline`), `src/components/case/MatchPanel.tsx` |
| R10 | **Agentic workflow**                            | Persisted, visible agent trace of every tool call                                                                                           | `src/components/shared/AgentTrace.tsx`, `src/server/agents/orchestrator.ts`                                         |

## Event rules (CLAUDE.md)

- [x] Public GitHub repo, single branch `main`, under 10 MB, link ends in `.git`
- [x] Public Vercel URL (accepted by the organisers), no login, seeded demo data that restores itself, graceful fallback when a model call fails
- [x] LinkedIn post text (LINKEDIN.md) naming the challenge, the solution and the stack
- [x] Code quality: TypeScript strict, ESLint + Prettier, no `any`, small functions, clear folders
- [x] Security: no secrets, keyless Firestore via Workload Identity Federation, `.env.example`, zod on every input, upload allow-list + size cap + magic bytes + EXIF strip, rate limit, daily spend cap, prompt-injection delimiting, schema-validated model output, security headers, SECURITY.md
- [x] Efficiency: one model call per action where possible, batched and cached embeddings, streaming progress, small deps, tiny images
- [x] Testing: Vitest unit tests (matching, scoring, validation, grading) + API route tests with mocked model; component tests, coverage thresholds; CI runs lint, typecheck, format, tests with coverage, build
- [x] Accessibility: semantic HTML, labels, visible focus, keyboard, skip link, live regions, AA contrast, alt text, reduced motion, 360px responsive, automated axe check
- [x] Google services: Gemini via `@google/genai` (vision, JSON, embeddings, function calling), Firestore behind a repository interface with in-memory fallback, Workload Identity Federation, Cloud Logging JSON logs, Google Fonts (Inter, Special Elite) self-hosted via `next/font/local`
- [x] Model IDs in env vars (`GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL`)
- [x] README with Evaluation Alignment table, architecture diagram, run/test instructions; SECURITY.md; PROMPTS.md
