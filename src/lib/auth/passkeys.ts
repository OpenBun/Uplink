import "server-only";
import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { normalizeEmail } from "@/lib/auth/credentials";
import { isSecureCookie, type SessionActor } from "@/lib/auth/session-token";
import type { Actor } from "@/lib/auth/session";
import { getEnv } from "@/lib/config/env";
import { getDatabase } from "@/lib/database";
import { passkeys } from "@/lib/database/schema";
import { findUserById } from "@/lib/users";

const CHALLENGE_COOKIE = "fg_passkey";

function database() {
  return getDatabase().db;
}

export function passkeyRelyingParty() {
  const env = getEnv();
  const url = new URL(env.appUrl);
  return { rpID: url.hostname, origin: url.origin, rpName: env.appName };
}

export function passkeyUserBytes(actor: Actor) {
  return new TextEncoder().encode(actor.userId ?? "admin");
}

export async function setPasskeyChallenge(challenge: string) {
  const env = getEnv();
  (await cookies()).set(CHALLENGE_COOKIE, challenge, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(env.appUrl),
    path: "/",
    maxAge: 300,
  });
}

export async function readPasskeyChallenge() {
  return (await cookies()).get(CHALLENGE_COOKIE)?.value ?? "";
}

export async function clearPasskeyChallenge() {
  const env = getEnv();
  (await cookies()).set(CHALLENGE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(env.appUrl),
    path: "/",
    maxAge: 0,
  });
}

export function listPasskeys(actor: Actor) {
  return database()
    .select()
    .from(passkeys)
    .orderBy(desc(passkeys.createdAt))
    .all()
    .filter((row) => ownsPasskey(row, actor));
}

export function deletePasskey(id: string, actor: Actor) {
  const row = database().select().from(passkeys).where(eq(passkeys.id, id)).all()[0];
  if (!row || !ownsPasskey(row, actor)) {
    return;
  }
  database().delete(passkeys).where(eq(passkeys.id, id)).run();
}

export function findPasskey(credentialId: string) {
  return database().select().from(passkeys).where(eq(passkeys.credentialId, credentialId)).all()[0] ?? null;
}

export function savePasskey(input: {
  actor: Actor;
  credentialId: string;
  publicKey: Uint8Array;
  counter: number;
  transports?: string[];
}) {
  database()
    .insert(passkeys)
    .values({
      id: randomUUID(),
      credentialId: input.credentialId,
      publicKey: Buffer.from(input.publicKey).toString("base64url"),
      counter: input.counter,
      transports: input.transports?.length ? JSON.stringify(input.transports) : null,
      userId: input.actor.userId,
      email: normalizeEmail(input.actor.email),
      role: input.actor.role,
      createdAt: Date.now(),
    })
    .run();
}

export function touchPasskeyCounter(id: string, counter: number) {
  database().update(passkeys).set({ counter }).where(eq(passkeys.id, id)).run();
}

export function passkeyCredential(row: NonNullable<ReturnType<typeof findPasskey>>) {
  return {
    id: row.credentialId,
    publicKey: Buffer.from(row.publicKey, "base64url"),
    counter: row.counter,
    transports: readTransports(row.transports),
  };
}

export function passkeySession(row: NonNullable<ReturnType<typeof findPasskey>>): SessionActor | null {
  if (row.role === "admin") {
    const email = normalizeEmail(getEnv().adminEmail);
    if (row.email !== email) {
      return null;
    }
    return { role: "admin", sub: email };
  }
  if (!row.userId) {
    return null;
  }
  const user = findUserById(row.userId);
  if (!user) {
    return null;
  }
  return { role: "user", sub: user.email, uid: user.id, prefix: user.folderPrefix };
}

export function credentialDescriptors(actor: Actor) {
  return listPasskeys(actor).map((row) => ({
    id: row.credentialId,
    transports: readTransports(row.transports),
  }));
}

function ownsPasskey(row: { role: string; email: string; userId: string | null }, actor: Actor) {
  if (actor.role === "admin") {
    return row.role === "admin" && row.email === normalizeEmail(getEnv().adminEmail);
  }
  return row.userId === actor.userId;
}

function readTransports(value: string | null) {
  if (!value) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) {
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}
