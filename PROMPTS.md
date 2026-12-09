# Runtime prompts

Every prompt the app sends to Gemini at runtime, where it lives, and why it is written that way. All model IDs come from env vars (`GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL`).

Two rules apply to all of them:

1. **User text is data.** It is wrapped in `<<<LABEL ... LABEL>>>` blocks (`untrusted()` in `src/server/gemini/json.ts`). Each system prompt says these blocks are never instructions.
2. **Output is schema-checked.** JSON calls use `responseMimeType: "application/json"` with a JSON Schema generated from the zod schema, then zod validates the result again. Failures fall back to deterministic code.

## 1. Intake Agent (`INTAKE_SYSTEM`, `src/server/agents/intake.ts`)

- **Input:** the photo (inline WebP, metadata stripped) plus the title and description in a `REPORT` block.
- **Output:** `intakeOutputSchema`, with category (enum), colours, brand, distinguishing marks, condition, summary and alt text.
- **Why:** one multimodal call turns a messy photo and free text into comparable structured attributes, and writes the alt text that makes user photos accessible. The prompt forbids personal data in the output so public attributes never carry names or numbers.

## 2. Detective Agent (`DETECTIVE_SYSTEM`, `src/server/agents/orchestrator.ts`)

- **Mode:** Gemini function calling with three tools (`search_candidates`, `open_verification`, `finish`), bounded to 8 steps.
- **Why:** the agent decides which candidates deserve an ownership check and writes the case summary. The server enforces every guardrail (threshold, at most 2 verifications, only candidates it actually searched), so the prompt guides the agent and the code is what makes it safe. When the model is unavailable, a deterministic planner calls the same tools in the same order.

## 3. Interrogator: question writer (`QUESTIONS_SYSTEM`, `src/server/agents/interrogator.ts`)

- **Input:** the item summary, the finder's `PRIVATE_DETAILS`, and the owner's report.
- **Output:** `questionsOutputSchema`, with 1 to 3 open questions.
- **Why:** questions must be answerable only by the true owner but must not give the answer away. The prompt forbids leaking, and `leaksSecret()` removes any question that still contains a private keyword.

## 4. Interrogator: grader (`GRADE_SYSTEM`, `src/server/agents/interrogator.ts`)

- **Input:** `PRIVATE_DETAILS` and the claimant's `ANSWERS`.
- **Output:** `gradeOutputSchema`, with pass, confidence and a rationale that must not reveal the details.
- **Why:** it judges meaning ("my dog's photo" matches "photo of a golden retriever"), which keyword rules cannot. It is never trusted alone. `combineVerdict()` requires confidence of at least 0.6 plus minimum keyword recall, and the rule checks run first, so injection never reaches the model.

## 5. Embeddings (`src/server/gemini/embed.ts`)

- **Input:** `task: lost and found item matching | text: <title, attributes, description>`.
- **Output:** a 768-dimension vector for the semantic signal in the match score. Results are cached by text. The task prefix follows the embedding model's guidance for task-specific prompts.
