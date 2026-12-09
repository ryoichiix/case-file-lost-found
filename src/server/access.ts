import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Capability keys stand in for accounts: a reporter receives a case key when filing,
 * and a claimant receives a claim key when verification passes. Only SHA-256 hashes are
 * stored, so a leaked database row cannot be used to act on a case.
 */
export function newAccessKey(): string {
  return randomBytes(24).toString("base64url");
}

/** SHA-256 hex digest of a key; only digests are ever stored. */
export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** Constant-time comparison of a presented key against a stored hash. */
export function keyMatches(key: string, hash: string | null | undefined): boolean {
  if (!hash) return false;
  const presented = Buffer.from(hashKey(key), "hex");
  const stored = Buffer.from(hash, "hex");
  return presented.length === stored.length && timingSafeEqual(presented, stored);
}
