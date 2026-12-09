import { z } from "zod";
import { PLACE_IDS } from "@/lib/places";
import { DAY_MS } from "@/lib/time";
import { ITEM_CATEGORIES } from "@/lib/types";

const MAX_REPORT_AGE_DAYS = 60;

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);

/** Fields of the "report an item" form (the photo is validated separately). */
export const reportInputSchema = z
  .object({
    kind: z.enum(["lost", "found"]),
    title: trimmed(3, 80),
    description: trimmed(10, 600),
    placeId: z.enum(PLACE_IDS),
    occurredAt: z.iso.datetime({ offset: true, local: true }),
    hiddenDetails: z.string().trim().max(300).default(""),
    contact: trimmed(3, 120),
  })
  .refine((v) => v.kind === "lost" || v.hiddenDetails.length >= 5, {
    error: "Finders must record at least one private detail only the owner would know.",
    path: ["hiddenDetails"],
  })
  .refine(
    (v) => {
      const t = Date.parse(v.occurredAt);
      return t <= Date.now() + DAY_MS && t >= Date.now() - MAX_REPORT_AGE_DAYS * DAY_MS;
    },
    { error: "Date must be within the last 60 days.", path: ["occurredAt"] },
  );
export type ReportInput = z.infer<typeof reportInputSchema>;

export const answersInputSchema = z.object({
  answers: z.array(z.string().trim().max(200)).min(1).max(5),
});

export const idSchema = z.string().regex(/^[a-z0-9-]{3,64}$/);

/** Case or claim keys presented to prove participation (base64url, 32 chars). */
export const returnInputSchema = z.object({
  keys: z
    .array(z.string().regex(/^[A-Za-z0-9_-]{20,64}$/))
    .min(1)
    .max(3),
});

/** Schema the Intake Agent's JSON output must satisfy. */
export const intakeOutputSchema = z.object({
  category: z.enum(ITEM_CATEGORIES),
  colours: z.array(z.string().max(30)).max(5),
  brand: z.string().max(40).nullable(),
  distinguishingMarks: z.array(z.string().max(160)).max(5),
  condition: z.string().max(120),
  summary: z.string().max(400),
  altText: z.string().max(300),
});

export const questionsOutputSchema = z.object({
  questions: z.array(z.string().min(8).max(240)).min(1).max(3),
});

export const gradeOutputSchema = z.object({
  pass: z.boolean(),
  confidence: z.number().min(0).max(1),
  rationale: z.string().max(1000),
});
