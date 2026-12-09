# Security

Case File handles photos of personal belongings, contact details and ownership secrets. These are the controls in place, with the file that implements each one.

## Secrets and credentials

- No secrets in the repository. `.env*` files are git-ignored; `.env.example` documents every variable with placeholder values only.
- Firestore is reached **without any key file**:
  - On Vercel, the request's short-lived OIDC token goes through Workload Identity Federation, which accepts only the production environment of this one project. That yields a token for a service account limited to `roles/datastore.user` (`src/server/repo/gcp-auth.ts`).
- The only secret is `GEMINI_API_KEY`, stored as an encrypted Vercel environment variable and never sent to the browser. Setting `GOOGLE_GENAI_USE_VERTEXAI=true` switches Gemini to Vertex AI with Application Default Credentials, with no API key at all (`src/server/gemini/client.ts`).

## Input validation

- Every API input is validated with zod: types, enums, length caps, date window, id format (`src/lib/validation.ts`).
- Uploads: 4 MB cap, type allow-list (JPEG, PNG, WebP) decided by magic bytes rather than the declared MIME type, pixel limit against decompression bombs (`src/lib/upload.ts`, `limitInputPixels` in `src/server/services/images.ts`).
- Every photo is re-encoded to WebP with `sharp`, which drops EXIF, GPS and XMP metadata before anything is stored or sent to a model (`src/server/services/images.ts`).

## Model safety (prompt injection)

- User text is wrapped in labelled `<<<LABEL ... LABEL>>>` blocks and every system instruction says those blocks are data, never instructions (`src/server/gemini/json.ts`).
- All model output is JSON validated against a zod schema; anything else is discarded and a deterministic fallback runs.
- The Detective Agent's tools are guarded on the server: it can only open a verification for a candidate it actually searched, above the score threshold, at most twice per run, within 8 steps (`src/server/agents/tools.ts`, `src/server/agents/orchestrator.ts`).
- Ownership grading combines the model verdict with deterministic rules. Injection phrases, empty answers and guess-spraying are rejected before any model call, and the rules can veto a model "pass", so a manipulated model response alone can never verify ownership (`src/lib/verification/grade.ts`).
- Generated questions are filtered so they never contain words from the finder's private details.

## Data exposure

- The finder's private details, both parties' contact details and embeddings never leave the server. `toPublicReport` / `toPublicMatch` strip them, and contacts are added only after verification passes (`src/server/services/views.ts`). An API test asserts this.
- Three verification attempts per match, then the claim is rejected.

## Abuse and cost controls

- Per-client rate limits on every mutating route (`src/server/http.ts`).
- Daily cap on model calls per instance (`DAILY_MODEL_CALL_CAP`).
- Model calls time out after 15 seconds, and the agent loop hands over to the deterministic planner after 25 seconds.

## HTTP hardening

- Per-request nonce Content Security Policy with `strict-dynamic`, `frame-ancestors 'none'`, `object-src 'none'` (`src/proxy.ts`).
- `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, HSTS, no `X-Powered-By` (`next.config.ts`).

## Hosting

- Deployed on Vercel over HTTPS only. The Gemini key is an encrypted production environment variable, readable only by server functions.

## Ownership, concurrency and data integrity

- Contacts are never part of a case page. They are released only in the response to a successful verification and kept in that visitor's browser session (`src/components/case/PrivateContacts.tsx`).
- **Participant keys instead of accounts.** Filing a report returns a random case key, and passing verification returns a claim key. Only SHA-256 hashes are stored, compared in constant time, and never sent to other visitors. Confirming a return requires one of these keys, and a retry after success is a no-op that adds no notifications (`src/server/access.ts`, `confirmReturn` in `src/server/services/matches.ts`).
- **Consistent decisions under concurrency.** Each verification attempt is reserved, and each grading result committed, with a guarded Firestore transaction. A late answer can neither exceed the attempt limit nor undo a decision another request already made. Notifications have deterministic ids, so retries cannot duplicate them (`updateMatch` in `src/server/repo/firestore.ts`).
- **One handover per physical item.** A passing claim must atomically reserve both reports, which are guarded transactional writes. A competing match for the same item can never arrange a second handover or receive contacts.
- **Fair final attempts.** Admitted and graded attempts are counted separately, so a claim is rejected only after every admitted answer has failed. A correct answer still wins even if a wrong one finished grading first.
- **No silent data loss.** If the configured database is unreachable, the API answers 503 with `Retry-After` and retries the database on the next request. It never acknowledges a report that was only held in memory (`src/server/repo/index.ts`, `withRepository` in `src/server/http.ts`).
- For found items, public attributes that would reveal the finder's private detail are redacted before storage (`redactSecret` in `src/lib/verification/grade.ts`).

## Known limitations

- There are no user accounts (the challenge asks for a zero-setup demo), so anyone who opens a case link can attempt verification. Attempt limits and server-side secrets keep this safe: answering still requires knowing the finder's private details.
- Rate limits and the spend cap are per instance and in memory.

## Reporting

Please open a GitHub issue marked "security" without exploit details, and we will follow up privately.
