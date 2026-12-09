# Case File: The Lost & Found Detective

An AI-powered Lost & Found platform that **intelligently matches lost and found items using images, descriptions, timestamps and locations**. It **autonomously identifies potential matches**, **verifies ownership through relevant questions**, **notifies users** and **facilitates item recovery through an agentic workflow**.

Every report is a case. Every match is evidence. A team of Gemini agents works each case until the item is back with its owner.

- **Live app:** _Cloud Run URL added at deployment_
- **Stack:** Next.js 16 (App Router, TypeScript strict), Gemini via `@google/genai` on Vertex AI, Firestore, Cloud Run, Cloud Logging
- **Zero setup:** no login, seeded demo cases covering every stage, deterministic fallbacks if a model call fails

## How it works

1. **Intake Agent.** Gemini vision turns a photo and a description into structured public attributes (category, colours, brand, marks, condition) and writes alt text. The finder also records a **private detail** that only the true owner would know. It never leaves the server.
2. **Detective Agent.** A bounded Gemini function-calling loop (at most 8 steps) calls `search_candidates`, then `open_verification` for strong matches, then `finish`. Every tool call is persisted and streamed live to the user as an **agent trace**.
3. **Explainable matching.** One score from four signals, each shown to the user: semantic similarity (Gemini embeddings), attribute overlap, timestamp plausibility and location distance.
4. **Interrogator Agent.** It writes ownership questions from the finder's private details without revealing them. It grades the answers with a schema-validated Gemini verdict plus deterministic rules (injection and guess-spraying detection, keyword recall, 3 attempts).
5. **Notify & recover.** Both parties get in-app notifications. Contacts unlock only after verification, and a **safe, staffed public handover point** with a daylight time window is suggested. The status timeline runs Reported → Candidate found → Verifying → Verified → Handover arranged → Returned.

### Try the demo

- Open **Black leather wallet** on the case board and answer its ownership questions (a demo hint is shown).
- **Report a found item:** use "Fill with a demo example" (a Samsung phone at Gachibowli Stadium) and watch the Detective Agent link it to the open lost report live.
- **Report a lost item:** the demo example is a silver Titan watch, which the agent links to the found watch at Secunderabad station.

## Architecture

```mermaid
flowchart LR
  U[Browser] -->|multipart form| R[/api/reports/]
  R --> V{zod + magic bytes}
  V --> S[sharp: resize, strip EXIF/GPS]
  S --> I[Intake Agent<br/>Gemini vision + JSON schema]
  I --> E[Gemini embeddings]
  E --> D[Detective Agent<br/>Gemini function calling, max 8 steps]
  D -->|search_candidates| M[Deterministic matcher<br/>semantic, attributes, time, location]
  D -->|open_verification| Q[Interrogator: questions]
  Q --> N[Notifications]
  D -. NDJSON stream .-> U
  U -->|answers| G[Interrogator: rules + Gemini grade]
  G --> H[Handover suggestion + contact unlock]
  subgraph Google Cloud
    CR[Cloud Run] --- FS[(Firestore)]
    CR --- VX[Vertex AI Gemini]
    CR --- CL[Cloud Logging]
  end
```

```
src/
  app/          pages (board, report, case file) and API route handlers
  components/   UI: case board, report form, agent trace, verification
  lib/          pure logic: matching, verification rules, validation, recovery
  server/       agents, Gemini client, repositories (Firestore + memory), services
tests/
  unit/         matching, scoring, validation, grading, recovery, accessibility (axe)
  api/          route tests with the Gemini SDK mocked
```

## Evaluation alignment

| Parameter           | What we did                                                                                                                                                                                                                                                                                                                                 | Where                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Alignment**       | Every phrase of the problem statement maps to a visible feature and a file, and the statement's own wording is used in the UI                                                                                                                                                                                                               | `REQUIREMENTS.md`, `src/app/page.tsx`                                                                                      |
| **Google Services** | Gemini through the official `@google/genai` SDK for vision, structured JSON output, embeddings and function calling on Vertex AI (ADC, no key). Firestore persistence behind a repository interface. Cloud Run. Cloud Logging structured JSON logs. Google Fonts via `next/font`                                                            | `src/server/gemini/*`, `src/server/agents/*`, `src/server/repo/firestore.ts`, `src/server/logger.ts`, `src/app/layout.tsx` |
| **Security**        | zod on every input. Upload allow-list by magic bytes, size and pixel caps. EXIF/GPS stripped. Prompt-injection delimiting plus rule veto. Schema-validated model output. Server-side tool guardrails. Secrets never sent to the client. Rate limits and a daily model-call cap. Nonce CSP and security headers. Non-root container          | `SECURITY.md`, `src/lib/validation.ts`, `src/lib/upload.ts`, `src/lib/verification/grade.ts`, `src/proxy.ts`               |
| **Testing**         | 47 Vitest tests: matching signals and scoring, ranking, verification rules and verdicts, validation and uploads, recovery, NDJSON, rate limits, axe accessibility checks, and API route tests with Gemini mocked (agent loop, guardrails, fallback, injection, secret leakage, full recovery). CI runs lint, typecheck, format, test, build | `tests/`, `.github/workflows/ci.yml`                                                                                       |
| **Efficiency**      | One multimodal call for intake. Embeddings cached and persisted. Live streaming (NDJSON) instead of polling. Images re-encoded to at most 640px WebP. SVG seed art (under 1 KB each). Standalone output. Seven runtime dependencies. CSS/SVG-only animation                                                                                 | `src/server/gemini/embed.ts`, `src/app/api/reports/route.ts`, `next.config.ts`                                             |
| **Accessibility**   | Semantic landmarks, skip link, labelled controls with hints, visible focus, live regions for agent progress and verification results, AI-written alt text for photos, all visuals duplicated as text, `prefers-reduced-motion` respected, responsive from 360px, axe-core tests                                                             | `src/app/layout.tsx`, `src/components/*`, `tests/unit/a11y.test.tsx`                                                       |
| **Code Quality**    | TypeScript strict, no `any` (lint error), ESLint + Prettier, pure logic separated from I/O, small functions, documented modules                                                                                                                                                                                                             | `eslint.config.mjs`, `src/lib/*`                                                                                           |

## Run locally

```bash
npm ci
cp .env.example .env.local   # optional: add GOOGLE_CLOUD_PROJECT or GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

Without credentials the app still works end to end: the agents switch to their deterministic fallbacks and the case file shows "deterministic fallback" as the planner.

## Test

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

## Deploy (Cloud Run)

```bash
gcloud run deploy case-file --source . --region asia-south1 --allow-unauthenticated \
  --max-instances 3 --set-env-vars GOOGLE_GENAI_USE_VERTEXAI=true,GOOGLE_CLOUD_PROJECT=<project>,GOOGLE_CLOUD_LOCATION=global,DATA_BACKEND=firestore,GEMINI_MODEL=<model>,GEMINI_EMBEDDING_MODEL=<model>
```

The service account needs `roles/aiplatform.user` and `roles/datastore.user`.

See also: [`SECURITY.md`](SECURITY.md), [`PROMPTS.md`](PROMPTS.md), [`REQUIREMENTS.md`](REQUIREMENTS.md).
