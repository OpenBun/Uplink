import { describe, expect, it } from "vitest";
import { signApiToken, verifyApiToken } from "./api-token";

const secret = "m".repeat(32);

describe("api tokens", () => {
  it("accepts a token signed with the master key", () => {
    const token = signApiToken({ id: "1", prefix: "notes/", permissions: ["upload"], exp: null }, secret);
    expect(verifyApiToken(token, secret)?.prefix).toBe("notes/");
  });

  it("rejects a token when the master key changes", () => {
    const token = signApiToken({ id: "1", prefix: "notes/", permissions: ["upload"], exp: null }, secret);
    expect(verifyApiToken(token, "x".repeat(32))).toBeNull();
  });

  it("rejects an expired token", () => {
    const token = signApiToken({ id: "1", prefix: "notes/", permissions: ["upload"], exp: Date.now() - 1000 }, secret);
    expect(verifyApiToken(token, secret)).toBeNull();
  });
});
