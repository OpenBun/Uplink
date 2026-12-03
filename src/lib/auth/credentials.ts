import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function credentialsMatch(
  input: { email: string; password: string },
  expected: { email: string; password: string },
): boolean {
  const emailMatches = safeEqual(normalizeEmail(input.email), normalizeEmail(expected.email));
  const passwordMatches = safeEqual(input.password, expected.password);
  return emailMatches && passwordMatches;
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash || stored.split(":").length !== 2) {
    return false;
  }
  const actual = scryptSync(password, salt, 32);
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== actual.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

function safeEqual(left: string, right: string) {
  const leftDigest = createHash("sha256").update(left).digest();
  const rightDigest = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftDigest, rightDigest);
}
