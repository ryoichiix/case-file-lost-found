# Case File: The Lost & Found Detective

An AI-powered Lost & Found platform that **intelligently matches lost and found items using images, descriptions, timestamps and locations**. It **autonomously identifies potential matches**, **verifies ownership through relevant questions**, **notifies users** and **facilitates item recovery through an agentic workflow**.

Every report is a case. Every match is evidence. A team of Gemini agents works each case until the item is back with its owner.

- **Live app:** https://promptwars-lost-found-two.vercel.app
- **Stack:** Next.js 16 (App Router, TypeScript strict), Gemini via the official `@google/genai` SDK, Firestore (reached keylessly through Workload Identity Federation), deployed on Vercel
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
  subgraph Hosting
    VC[Vercel serverless] -- OIDC token --> WIF[Workload Identity Federation]
  end
  subgraph Google Cloud
    WIF -- short-lived SA token --> FS[(Firestore)]
    GM[Gemini API]
  end
  VC --> GM
```

```
src/
  app/                 pages (board, report, case file) and API route handlers
  components/
    board/             case board and item cards
    case/              evidence panel, verification form, return confirmation, private contacts
    report/            report form, fields, live progress panel, stream hook
    shared/            agent trace, participant keys, browser-value hook
  lib/                 pure, framework-free logic: matching, verification rules, validation,
                       recovery workflow, upload sniffing, progress stream contract
  server/
    agents/            Intake, Detective (function calling) and Interrogator agents
    gemini/            Gemini client, structured-output and embedding helpers
    repo/              Repository interface; Firestore and in-memory implementations
    services/          use cases: file a report, grade answers, confirm return, views
    demo/              seed data, builders and the demo self-restore policy
tests/
  unit/                logic, reducer, security, components and axe accessibility tests
  api/                 route tests per feature with the Gemini SDK mocked
  support/             shared fake model, request helpers and data factories
```

## Evaluation alignment

| Parameter           | What we did                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Where                                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Alignment**       | Every phrase of the problem statement maps to a visible feature and a file, and the statement's own wording is used in the UI                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `REQUIREMENTS.md`, `src/app/page.tsx`                                                                                                                     |
| **Google Services** | Gemini through the official `@google/genai` SDK for vision, structured JSON output, embeddings and function calling (Gemini API, or Vertex AI with ADC when `GOOGLE_GENAI_USE_VERTEXAI=true`). Firestore persistence behind a repository interface with an in-memory fallback, reached from Vercel with Workload Identity Federation (no service-account key). Structured JSON logs in the Cloud Logging format. Google Fonts (Inter, Special Elite) self-hosted via `next/font/local`, so builds work offline                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `src/server/gemini/*`, `src/server/agents/*`, `src/server/repo/firestore.ts`, `src/server/repo/gcp-auth.ts`, `src/server/logger.ts`, `src/app/layout.tsx` |
| **Security**        | zod on every input. Upload allow-list by magic bytes, size and pixel caps. EXIF/GPS stripped. Prompt-injection delimiting plus rule veto. Schema-validated model output. Server-side tool guardrails. Secrets and contacts never sent to other visitors. Participant keys for closing a case. Transactional, race-safe grading. 503 instead of silent data loss. Rate limits and a daily model-call cap. Nonce CSP and security headers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `SECURITY.md`, `src/lib/validation.ts`, `src/lib/upload.ts`, `src/lib/verification/grade.ts`, `src/proxy.ts`                                              |
| **Testing**         | 108 Vitest tests, with coverage thresholds enforced in CI (currently 94% lines, 94% functions, 79% branches). They cover: matching signals, scoring and ranking (including an old open case still matched after 200 newer reports); verification rules, verdicts, keyword stuffing, secret redaction and one-answer-per-question; validation and upload magic bytes; EXIF/GPS stripping on a real JPEG; CSP and untrusted-text delimiting; batched embeddings; the progress-stream reducer and runtime guard; recovery and demo restore (including after a rejected claim); a concurrent status change surviving the embedding write; rate limits; component tests (each case-panel state, the full case file, participant-only controls, return confirmation, answer submission, live report stream); runtime guards for untrusted JSON; axe accessibility checks; and API route tests per feature with Gemini mocked (agent loop, guardrails, fallback, injection, secret and contact leakage, participant-only return with idempotent retries and recovery after a partial write, one handover per physical item committed atomically with its reservations, recovery of an interrupted successful claim, a late passing answer beating an earlier failure, concurrent answers finishing in either order, 503 when storage is down, 429, image route, full recovery) | `tests/`, `.github/workflows/ci.yml`                                                                                                                      |
| **Efficiency**      | One multimodal call for intake. Embeddings batched into one call, cached and persisted. The agent hands over to a deterministic planner after 25 s. Live streaming (NDJSON) instead of polling. Images re-encoded to at most 640px WebP. SVG seed art (under 1 KB each). Nine runtime dependencies. CSS/SVG-only animation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `src/server/gemini/embed.ts`, `src/app/api/reports/route.ts`, `next.config.ts`                                                                            |
| **Accessibility**   | Semantic landmarks, skip link, labelled controls with hints, visible focus, live regions for agent progress and verification results, AI-written alt text for photos, all visuals duplicated as text, `prefers-reduced-motion` respected, responsive from 360px, axe-core tests. Lighthouse on the live site: Accessibility 100, Best Practices 100, Performance 99                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `src/app/layout.tsx`, `src/components/*`, `tests/unit/a11y.test.tsx`                                                                                      |
| **Code Quality**    | TypeScript `strict` plus `noUncheckedIndexedAccess`, `noUnusedLocals`/`Parameters`, `noImplicitReturns`, `noImplicitOverride`. ESLint with **typescript-eslint `strict-type-checked` + `stylistic-type-checked`**, zero findings. Enforced budgets: cyclomatic complexity ≤ 10, ≤ 60 lines per function, ≤ 250 lines per file, ≤ 4 parameters, `consistent-type-imports`, `no-console` outside the logger. Prettier and EditorConfig. Feature-folder modules, pure logic separated from I/O, a repository interface, a shared typed stream contract, and allow-list views. `npm run check` runs every gate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `eslint.config.mjs`, `tsconfig.json`, `src/lib/*`, `src/server/repo/types.ts`, `src/lib/progress.ts`                                                      |

## Run locally

```bash
npm ci
cp .env.example .env.local   # optional: GEMINI_API_KEY, or GOOGLE_GENAI_USE_VERTEXAI=true + GOOGLE_CLOUD_PROJECT
npm run dev                  # http://localhost:3000
```

Without credentials the app still works end to end: the agents switch to their deterministic fallbacks and the case file shows "deterministic fallback" as the planner.

## Test

```bash
npm run check   # lint, typecheck, format, tests with coverage thresholds, production build
```

## Deploy (Vercel)

Vercel is the deployment target. `npx vercel deploy --prod`. Production environment variables:

- `GEMINI_API_KEY`: a secret, set only in the Vercel dashboard.
- `GEMINI_MODEL` and `GEMINI_EMBEDDING_MODEL`.
- `DATA_BACKEND=firestore`.
- `GCP_PROJECT_ID`, `GCP_PROJECT_NUMBER`, `GCP_SERVICE_ACCOUNT_EMAIL`, `GCP_WORKLOAD_IDENTITY_POOL_ID` and `GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID`.

Firestore access works like this:

1. Vercel issues a short-lived OIDC token for each request.
2. Google's STS exchanges it for a service-account token.
3. The workload identity provider only accepts this project's **production** environment.
4. The service account holds only `roles/datastore.user`.

See also: [`SECURITY.md`](SECURITY.md), [`PROMPTS.md`](PROMPTS.md), [`REQUIREMENTS.md`](REQUIREMENTS.md), [`VERIFICATION.md`](VERIFICATION.md) (two-party end-to-end run on a staged deployment).
