import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "fg_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 12;

export function isSecureCookie(appUrl: string) {
  return new URL(appUrl).protocol === "https:";
}

export type SessionActor = {
  role: "admin" | "user";
  sub: string;
  uid?: string | null;
  prefix?: string;
};

export type SessionPayload = {
  exp: number;
  role: "admin" | "user";
  sub: string;
  uid: string | null;
  prefix: string;
};

export function createSessionToken(secret: string, actor: SessionActor, now = Date.now()) {
  const payload: SessionPayload = {
    exp: now + SESSION_TTL_SECONDS * 1000,
    role: actor.role,
    sub: actor.sub,
    uid: actor.uid ?? null,
    prefix: actor.prefix ?? "",
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function verifySessionToken(token: string, secret: string, now: number): SessionPayload | null {
  const separator = token.indexOf(".");
  if (separator <= 0 || token.indexOf(".", separator + 1) !== -1) {
    return null;
  }

  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  const expected = createHmac("sha256", secret).update(body).digest("base64url");
  if (!signaturesMatch(signature, expected)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<SessionPayload>;
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp <= now) {
      return null;
    }
    if ((payload.role !== "admin" && payload.role !== "user") || typeof payload.sub !== "string" || !payload.sub) {
      return null;
    }
    const prefix = typeof payload.prefix === "string" ? payload.prefix : "";
    const uid = typeof payload.uid === "string" ? payload.uid : null;
    if (payload.role === "user" && (!uid || !prefix)) {
      return null;
    }
    return { exp: payload.exp, role: payload.role, sub: payload.sub, uid, prefix };
  } catch {
    return null;
  }
}

function signaturesMatch(actual: string, expected: string) {
  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }
  return timingSafeEqual(actualBuffer, expectedBuffer);
}
