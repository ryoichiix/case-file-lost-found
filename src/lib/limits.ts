/**
 * Input limits shared by server-side validation (zod) and the form controls, so the
 * browser's hints and the API's rules can never drift apart. No zod import here, which
 * keeps the client bundle small.
 */
export const LIMITS = {
  title: { min: 3, max: 80 },
  description: { min: 10, max: 600 },
  hiddenDetails: { min: 5, max: 300 },
  contact: { min: 3, max: 120 },
  answer: { max: 200 },
  answersPerClaim: { max: 5 },
  reportAgeDays: 60,
  uploadMegabytes: 4,
} as const;

export const MAX_UPLOAD_BYTES = LIMITS.uploadMegabytes * 1024 * 1024;
