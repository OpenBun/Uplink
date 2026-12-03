import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getEnv } from "@/lib/config/env";
import { findUserById } from "@/lib/users";
import {
  createSessionToken,
  isSecureCookie,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  verifySessionToken,
  type SessionActor,
} from "./session-token";

export type Actor = {
  role: "admin" | "user";
  email: string;
  prefix: string;
  userId: string | null;
};

export async function getSession() {
  await connection();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }
  return verifySessionToken(token, getEnv().sessionSecret, Date.now());
}

export async function getActor(): Promise<Actor | null> {
  const session = await getSession();
  if (!session) {
    return null;
  }
  const core = getEnv().s3CoreFolder;
  if (session.role === "admin") {
    return { role: "admin", email: session.sub, prefix: core, userId: null };
  }
  if (!session.uid) {
    return null;
  }
  const user = findUserById(session.uid);
  if (!user || user.email !== session.sub) {
    return null;
  }
  if (core && user.folderPrefix !== core && !user.folderPrefix.startsWith(core)) {
    return null;
  }
  return { role: "user", email: user.email, prefix: user.folderPrefix, userId: user.id };
}

export async function requireSession() {
  const actor = await getActor();
  if (!actor) {
    redirect("/login");
  }
  return actor;
}

export async function requireAdmin() {
  const actor = await requireSession();
  if (actor.role !== "admin") {
    redirect("/files");
  }
  return actor;
}

export async function setSessionCookie(actor: SessionActor) {
  const env = getEnv();
  (await cookies()).set(SESSION_COOKIE, createSessionToken(env.sessionSecret, actor), {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(env.appUrl),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const env = getEnv();
  (await cookies()).set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(env.appUrl),
    path: "/",
    maxAge: 0,
  });
}
