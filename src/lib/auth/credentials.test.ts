import { describe, expect, it } from "vitest";
import { credentialsMatch, hashPassword, verifyPassword } from "./credentials";

const expected = {
  email: "admin@example.com",
  password: "change-this-password",
};

describe("credentialsMatch", () => {
  it("accepts the configured administrator", () => {
    expect(credentialsMatch(expected, expected)).toBe(true);
  });

  it("matches email regardless of case and surrounding space", () => {
    expect(
      credentialsMatch({ email: "  Admin@Example.com  ", password: expected.password }, expected),
    ).toBe(true);
  });

  it("rejects a wrong password", () => {
    expect(credentialsMatch({ email: expected.email, password: "wrong-password-1" }, expected)).toBe(false);
  });

  it("verifies a stored password", () => {
    const stored = hashPassword("correct-horse");
    expect(verifyPassword("correct-horse", stored)).toBe(true);
    expect(verifyPassword("wrong-password", stored)).toBe(false);
    expect(verifyPassword("correct-horse", "not-a-hash")).toBe(false);
  });

  it("rejects a different email", () => {
    expect(credentialsMatch({ email: "other@example.com", password: expected.password }, expected)).toBe(false);
  });
});
