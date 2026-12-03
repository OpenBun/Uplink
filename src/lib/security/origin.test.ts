import { describe, expect, it } from "vitest";
import { isSameOrigin } from "./origin";

function request(headers: Record<string, string>) {
  return new Request("http://localhost:3000/api/auth/login", { headers });
}

describe("isSameOrigin", () => {
  it("allows a request with no origin header", () => {
    expect(isSameOrigin(request({ host: "localhost:3000" }))).toBe(true);
  });

  it("allows the same host", () => {
    expect(
      isSameOrigin(request({ host: "localhost:3000", origin: "http://localhost:3000" })),
    ).toBe(true);
  });

  it("rejects a different host", () => {
    expect(isSameOrigin(request({ host: "localhost:3000", origin: "https://evil.example" }))).toBe(false);
  });

  it("rejects an unparseable origin", () => {
    expect(isSameOrigin(request({ host: "localhost:3000", origin: "not a url" }))).toBe(false);
  });
});
