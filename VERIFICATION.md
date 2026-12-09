# End-to-end verification

**When:** 9 Dec 2026.

**Where:** a staged Vercel production build that did not serve the live URL (`vercel deploy --prod --skip-domain`). Its test data was isolated with `FIRESTORE_COLLECTION_PREFIX=verify_`, then deleted afterwards. The live demo's collections were not touched.

**How:** two independent client sessions, the finder and the owner. Each held only the keys the server gave it and shared no cookies. A synthetic lost/found pair, a yellow backpack, was reported at Kondapur Public Library. The found report carried a JPEG with GPS EXIF metadata embedded on purpose.

No credentials, keys or contact details are recorded here.

**Re-run after the code-quality refactor** (same method, fresh isolated data): 11/11 passed, with Gemini doing intake and planning. The finder received exactly one match notification, because settled cases are no longer offered as candidates.

| #   | Step                                                                          | Result | Evidence                                                                                                       |
| --- | ----------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------- |
| 1   | Finder files the found report with a photo                                    | Passed | HTTP 200; intake: **Gemini**; planner: **Gemini**                                                              |
| 2   | Owner files the lost report; the agent runs                                   | Passed | intake: **Gemini**; planner: **Gemini**; tools: `search_candidates` → `open_verification` → `finish`           |
| 3   | Agent opens the correct match                                                 | Passed | 95% match to the synthetic found report; status `verifying`                                                    |
| 4   | Private clue, contacts and keys are hidden; photo metadata is stripped        | Passed | No private-clue terms, contacts or keys on either case page. The stored photo is WebP 640×640 with no EXIF/GPS |
| 5   | Both parties are notified of the match                                        | Passed | Notifications on both the owner's and the finder's case                                                        |
| 6   | A wrong answer withholds contacts                                             | Passed | Status stays `verifying`; no contacts or claim key; Gemini-graded feedback                                     |
| 7   | An unrelated visitor cannot close the case before the handover                | Passed | 403 with no key; 403 with a made-up key                                                                        |
| 8   | A correct answer unlocks the handover                                         | Passed | `handover-arranged` at Kondapur Public Library; contacts released only to the claimant                         |
| 9   | An unrelated visitor still cannot close after the handover                    | Passed | 403                                                                                                            |
| 10  | The finder (authorised by their case key) closes the case; a retry is a no-op | Passed | Close 200; retry 200; exactly one "closed" notification added                                                  |
| 11  | Reloading from a fresh session shows the persisted state                      | Passed | Both cases `returned` in Firestore; notifications present on both sides; the private clue is still hidden      |

## Automated coverage of the same guarantees

These run in `npm test` and in CI on every push:

- **Participant-only return confirmation and idempotent retries:** `tests/api/recovery.test.ts`.
- **Concurrent answers finishing in either order:** `tests/api/verification.test.ts`.
- **503 instead of silent memory writes, with retry:** `tests/api/storage.test.ts`.
- **An old open case still matched after 200 newer reports:** `tests/unit/matching.test.ts`.
- **EXIF/GPS stripping on a real JPEG:** `tests/unit/security.test.ts`.
- **Offline production build:** fonts are bundled in `src/app/fonts`. Verified with outbound network blocked (`sandbox-exec` deny `network-outbound`).

## Firestore transaction checks (isolated staged deployment)

| Case                                                   | Result | Evidence                                                                                                                                                                                                               |
| ------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two identical passing answers race on one match        | Passed | Both HTTP 200; exactly one winner received the claim result; both reports still reserved for the winning match                                                                                                         |
| Response interrupted after the decision commits        | Passed | The client gave up mid-request; recovery with the browser's claim key returned the handover and contacts; a wrong key got 403; exactly one "Ownership verified" notification per party; no contacts on the public page |
| Older match without `attemptsGraded`, one attempt left | Passed | A wrong final answer produced `rejected` with 3/3 attempts                                                                                                                                                             |

These cases are also covered by `tests/api/release.test.ts` and `tests/api/reviewer.test.ts`.
