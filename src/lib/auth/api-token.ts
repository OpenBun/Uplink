import { createHmac, timingSafeEqual } from "node:crypto";

export type TokenClaims = {
  id: string;
  prefix: string;
  permissions: string[];
  exp: number | null;
};

export function signApiToken(claims: TokenClaims, secret: string) {
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function verifyApiToken(token: string, secret: string): TokenClaims | null {
  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [body, signature] = parts;
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
    return null;
  }
  try {
    const claims = JSON.parse(Buffer.from(body, "base64url").toString()) as TokenClaims;
    if (!claims || typeof claims.id !== "string" || typeof claims.prefix !== "string" || !Array.isArray(claims.permissions)) {
      return null;
    }
    if (claims.exp !== null && (typeof claims.exp !== "number" || claims.exp < Date.now())) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}
