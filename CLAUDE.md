# CLAUDE.md — PromptWars x NIAT Aurora (binding rules for every session)

Put this file in the repo root before starting.

## Event facts (from the official briefing deck)

- An AI scores the repo on 7 parameters: **Code Quality, Security, Efficiency, Testing, Accessibility, Alignment with the problem statement, Google Services**. The leaderboard is code-assessment scores only, updated live.
- Top 10 = top scores AND a working deployment link. Then winner + two runners-up.
- **2 attempts maximum. The LATEST score counts, not the best.** Attempt 1 returns an instant score plus what to fix. A rushed Attempt 2 can only hurt: resubmit only when verifiably better.
- A submission is exactly 3 links. One missing or wrong link invalidates the entry:
  1. **GitHub**: public repo, **ONE branch only**, **under 10 MB**, link **must end in `.git`** (`https://github.com/<user>/<repo>.git`).
  2. **Deployment URL (Vercel)**: public, no login, kept live until winners are announced. The organisers confirmed in person that a Vercel link is accepted for the deployment field, so **Vercel is the deployment target** (this replaces the deck's Cloud Run requirement). A broken link in the Top 10 means disqualification.
  3. **LinkedIn post**: public, names the problem statement, explains how the solution solves it, says what it was built with.

## What this means for the build

- The AI reads the code and the live app. **Engineering quality wins; visuals do not score directly.** Visual flair is allowed only when it is cheap, lightweight, accessible, and helps the product explain itself. No heavy 3D or animation libraries (they cost Efficiency and Accessibility). CSS and SVG animation, honouring `prefers-reduced-motion`, is the ceiling.
- The app must work for a stranger with zero setup: seeded demo data, no login, graceful fallbacks when a model call fails.

## Standards per parameter

**Alignment.** Extract every explicit requirement of the problem statement into REQUIREMENTS.md as a checklist; each one must map to a visible feature and to a named file. Use the statement's own words in UI copy and README.

**Code quality.** TypeScript strict, ESLint + Prettier, no `any`, functions under ~50 lines, clear folders (`src/app`, `src/components`, `src/lib`, `src/server`, `tests`), no dead code, no TODOs, no placeholder text, no unused files or dependencies.

**Security.** Never commit secrets. The Gemini API key lives only in an encrypted Vercel environment variable, never in the repo. Reach Google Cloud (Firestore) keylessly through Workload Identity Federation with Vercel OIDC, never with a service-account key file. Provide `.env.example`. Validate every input with zod (types, length caps). Validate uploads (type allow-list, size cap, magic bytes) and strip EXIF/GPS metadata. Rate-limit routes and cap daily model spend. Treat all user text and image content as untrusted: delimit it, never let it change system instructions, validate model output against a schema. Set security headers (CSP, nosniff, Referrer-Policy, frame protection). Short SECURITY.md.

**Efficiency.** One model call per user action where possible; cache repeat results; stream long output; lazy-load heavy parts; small dependency list; production builds that work offline (fonts bundled); compressed, right-sized images. Keep the repo under 10 MB (tiny seed images only).

**Testing.** Real tests: Vitest unit tests for matching, scoring, validation and verification-grading logic, plus API-route tests with the model mocked. `npm test` passes. GitHub Actions workflow runs lint, typecheck, test, build.

**Accessibility.** Semantic HTML, labelled controls, visible focus, full keyboard use, skip link, ARIA live regions for async status, WCAG AA contrast, alt text on every image, `prefers-reduced-motion` respected, responsive from 360px. Run an automated check (axe or Lighthouse) and fix findings.

**Google services.** Genuinely use: Gemini via the official `@google/genai` SDK (vision, structured JSON output, embeddings, function calling) on the Developer API (Vertex AI optional); Firestore for persistence (behind a repository interface with an in-memory fallback), reached through Workload Identity Federation; Cloud Logging JSON logs; Google Fonts through `next/font`. Add Maps or other services only if they add real value and need no extra billing. Never guess model IDs from memory: look up the current names in the official docs and keep them in env vars (`GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL`).

## Deployment rules (Vercel)

- Vercel is the deployment target. Deploy with `npx vercel deploy --prod` from `main`. Production URL: https://promptwars-lost-found-two.vercel.app
- Secrets (`GEMINI_API_KEY`) are set only in the Vercel dashboard or CLI by Rishi; non-secret config lives in Vercel production env vars, documented in `.env.example`.
- Keep the production deployment stable and live until winners are announced. Only deploy changes that pass lint, typecheck, tests and build, and smoke-test the live URL after every deploy.
- The live production deployment must always match repo `main`.

## Git rules

- **Only branch `main`.** NEVER create, push, or leave other branches (including from sub-agent worktrees; delete local ones before finishing). Verify with `git branch -a`.
- Small, meaningful commits. No force-push. No secrets in history.
- Before submission print the exact link in the required form (`.git` suffix) and the repo size.

## Working rules

- After each milestone print one line: `✅ done | next | time left`.
- Use sub-agents for independent work (tests, accessibility audit, security review) and a final read-only reviewer that scores the repo against the 7 parameters.
- Do not add features beyond the requirement checklist unless they directly raise a scored parameter. No big refactors in the last 30 minutes.

## Stop and ask Rishi before

- Anything needing a paid upgrade, a new billing account, or a credit card.
- Deleting files you did not create, force-pushing, or changing repo visibility.
- Any step still failing after 3 genuine attempts: summarise what you tried and stop.
- Submitting anything: only Rishi submits to the dashboard and posts on LinkedIn.
