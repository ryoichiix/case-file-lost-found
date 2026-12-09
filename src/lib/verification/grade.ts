import type { PublicAttributes } from "@/lib/types";
import { tokenize } from "@/lib/matching/signals";

/** Phrases that try to steer the grader instead of answering the question. */
const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore (all|any|the|previous|prior|above)/i,
  /system prompt/i,
  /you are (now|an?) /i,
  /mark (me|this|it) as (verified|correct|passed)/i,
  /\bverdict\b/i,
  /return\s+["{]?\s*pass/i,
  /disregard/i,
  /developer mode/i,
];

/** Common words ignored in secrets (tokenize already drops words of two letters or fewer). */
const STOPWORDS = new Set([
  "the",
  "and",
  "with",
  "has",
  "have",
  "there",
  "this",
  "that",
  "its",
  "inside",
  "near",
  "are",
  "was",
  "one",
  "small",
]);

/** True if the text tries to instruct the grader rather than answer the question. */
export function looksLikeInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((p) => p.test(text));
}

/** Content words of the finder's secret details. */
export function secretKeywords(hiddenDetails: string): string[] {
  return [...tokenize(hiddenDetails)].filter((t) => !STOPWORDS.has(t));
}

/** Fraction of secret keywords that the owner's answers mention. */
export function keywordRecall(hiddenDetails: string, answers: readonly string[]): number {
  const keys = secretKeywords(hiddenDetails);
  if (keys.length === 0) return 0;
  const said = tokenize(answers.join(" "));
  return keys.filter((k) => said.has(k)).length / keys.length;
}

/** A question must never leak a secret keyword. Used to filter generated questions. */
export function leaksSecret(question: string, hiddenDetails: string): boolean {
  const q = tokenize(question);
  return secretKeywords(hiddenDetails).some((k) => k.length > 3 && q.has(k));
}

/**
 * Guess-spraying defence: an answer that lists many alternatives ("red or blue or
 * green...") is not evidence of ownership.
 */
export function isShotgunAnswer(answer: string): boolean {
  const alternatives = answer.split(/\bor\b|\/|,/i).length;
  return alternatives > 4;
}

/**
 * Precision guard: a long dump of words can hit the secret's keywords by chance.
 * Real answers are short relative to the details they describe.
 */
function isKeywordStuffed(hiddenDetails: string, answerText: string): boolean {
  const allowed = 4 * Math.max(3, secretKeywords(hiddenDetails).length) + 12;
  return tokenize(answerText).size > allowed;
}

interface RuleCheck {
  ok: boolean;
  recall: number;
  reason: string | null;
}

/** Deterministic checks that run before (and can veto) the model's verdict. */
export function ruleCheck(hiddenDetails: string, answers: readonly string[]): RuleCheck {
  const joined = answers.join(" ");
  if (answers.every((a) => a.trim().length < 2)) {
    return { ok: false, recall: 0, reason: "Answers are empty." };
  }
  if (looksLikeInjection(joined)) {
    return { ok: false, recall: 0, reason: "Answers contain instructions instead of details." };
  }
  if (answers.some(isShotgunAnswer) || isKeywordStuffed(hiddenDetails, joined)) {
    return { ok: false, recall: 0, reason: "Answers list too many guesses." };
  }
  return { ok: true, recall: keywordRecall(hiddenDetails, answers), reason: null };
}

/** Recall needed to pass on rules alone (used when the model is unavailable). */
const RULE_ONLY_PASS_RECALL = 0.5;
/** Minimum recall that must back up a model "pass" verdict. */
const MODEL_PASS_MIN_RECALL = 0.2;

export interface FinalVerdict {
  passed: boolean;
  feedback: string;
}

/**
 * Combine the model's verdict with deterministic rules. Rules can veto a model pass,
 * so a manipulated model response alone can never verify ownership.
 */
export function combineVerdict(
  rules: RuleCheck,
  model: { pass: boolean; confidence: number } | null,
): FinalVerdict {
  if (!rules.ok) return { passed: false, feedback: rules.reason ?? "Answers rejected." };
  if (model === null) {
    const passed = rules.recall >= RULE_ONLY_PASS_RECALL;
    return {
      passed,
      feedback: passed
        ? "Your answers match the finder's private details."
        : "Your answers do not match the finder's private details closely enough.",
    };
  }
  const passed = model.pass && model.confidence >= 0.6 && rules.recall >= MODEL_PASS_MIN_RECALL;
  return {
    passed,
    feedback: passed
      ? "Ownership verified. Contact details and a handover plan are now unlocked."
      : "Those answers did not match the details the finder recorded.",
  };
}

/**
 * The Intake Agent's attributes are public. For a found item, remove anything that
 * would give away the finder's private detail, so the questions stay meaningful.
 */
export function redactSecret(
  attributes: PublicAttributes,
  hiddenDetails: string,
): PublicAttributes {
  if (!hiddenDetails.trim()) return attributes;
  const leaks = (text: string): boolean => leaksSecret(text, hiddenDetails);
  const generic = `${attributes.colours.join(" ")} ${attributes.category}`.trim();
  return {
    ...attributes,
    distinguishingMarks: attributes.distinguishingMarks.filter((m) => !leaks(m)),
    summary: leaks(attributes.summary) ? `A found ${generic}.` : attributes.summary,
    altText: leaks(attributes.altText) ? `Photo of a found ${generic}.` : attributes.altText,
  };
}
