import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createSessionToken, isSecureCookie, SESSION_TTL_SECONDS, verifySessionToken } from "./session-token";

const secret = "s".repeat(32);
const now = Date.parse("2026-12-03T00:00:00Z");
const admin = { role: "admin" as const, sub: "admin@example.com" };

describe("session tokens", () => {
  it("round-trips a signed session", () => {
    const token = createSessionToken(secret, admin, now);
    const session = verifySessionToken(token, secret, now);
    expect(session?.exp).toBe(now + SESSION_TTL_SECONDS * 1000);
    expect(session?.role).toBe("admin");
    expect(session?.sub).toBe("admin@example.com");
  });

  it("round-trips a sub-user session", () => {
    const token = createSessionToken(secret, { role: "user", sub: "a@example.com", uid: "user-1", prefix: "clients/a/" }, now);
    const session = verifySessionToken(token, secret, now);
    expect(session?.prefix).toBe("clients/a/");
    expect(session?.uid).toBe("user-1");
  });

  it("rejects a session that has no role", () => {
    const body = Buffer.from(JSON.stringify({ exp: now + 60_000 })).toString("base64url");
    const signature = createHmac("sha256", secret).update(body).digest("base64url");
    expect(verifySessionToken(`${body}.${signature}`, secret, now)).toBeNull();
  });

  it("rejects a tampered signature", () => {
    const token = createSessionToken(secret, admin, now);
    const [body, signature] = token.split(".");
    const flipped = signature.endsWith("a") ? `${signature.slice(0, -1)}b` : `${signature.slice(0, -1)}a`;
    expect(verifySessionToken(`${body}.${flipped}`, secret, now)).toBeNull();
  });

  it("rejects an expired session", () => {
    const token = createSessionToken(secret, admin, now);
    expect(verifySessionToken(token, secret, now + SESSION_TTL_SECONDS * 1000)).toBeNull();
  });

  it("marks the cookie secure only for https", () => {
    expect(isSecureCookie("https://files.example.com")).toBe(true);
    expect(isSecureCookie("http://127.0.0.1:3477")).toBe(false);
  });

  it("rejects a malformed token", () => {
    expect(verifySessionToken("not-a-token", secret, now)).toBeNull();
    expect(verifySessionToken("a.b.c", secret, now)).toBeNull();
  });
});
