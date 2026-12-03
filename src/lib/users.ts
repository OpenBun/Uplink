import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { hashPassword, normalizeEmail, verifyPassword } from "@/lib/auth/credentials";
import { getEnv } from "@/lib/config/env";
import { recordAudit } from "@/lib/database/audit";
import { getDatabase } from "@/lib/database";
import { users } from "@/lib/database/schema";
import { normalizeFolderPrefix } from "@/lib/storage/keys";

function database() {
  return getDatabase().db;
}

export function listUsers() {
  return database().select().from(users).orderBy(users.createdAt).all();
}

export function findUserById(id: string) {
  return database().select().from(users).where(eq(users.id, id)).all()[0] ?? null;
}

export function authenticateUser(email: string, password: string) {
  const row = database().select().from(users).where(eq(users.email, normalizeEmail(email))).all()[0];
  if (!row || !verifyPassword(password, row.passwordHash)) {
    return null;
  }
  return row;
}

export function createUser(input: { email: string; password: string; prefix: string }): { error: string } | { email: string } {
  const email = normalizeEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 320) {
    return { error: "Enter a valid email." };
  }
  if (email === normalizeEmail(getEnv().adminEmail)) {
    return { error: "That email belongs to the administrator." };
  }
  if (input.password.length < 8 || input.password.length > 200) {
    return { error: "Password must be between 8 and 200 characters." };
  }
  const prefix = normalizeFolderPrefix(input.prefix);
  if (!prefix) {
    return { error: "Choose a base folder for this user." };
  }
  try {
    database()
      .insert(users)
      .values({
        id: randomUUID(),
        email,
        passwordHash: hashPassword(input.password),
        folderPrefix: prefix,
        createdAt: Date.now(),
      })
      .run();
  } catch {
    return { error: "A user with that email already exists." };
  }
  try {
    recordAudit(database(), { eventType: "user.create", actorType: "admin", actorId: getEnv().adminEmail, objectKey: prefix });
  } catch {
    // The user row is already saved.
  }
  return { email };
}

export function updateUser(
  id: string,
  input: { email: string; password: string; prefix: string },
): { error: string } | { email: string } {
  const row = findUserById(id);
  if (!row) {
    return { error: "That user no longer exists." };
  }
  const email = normalizeEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 320) {
    return { error: "Enter a valid email." };
  }
  if (email === normalizeEmail(getEnv().adminEmail)) {
    return { error: "That email belongs to the administrator." };
  }
  const password = input.password;
  if (password && (password.length < 8 || password.length > 200)) {
    return { error: "Password must be between 8 and 200 characters." };
  }
  const prefix = normalizeFolderPrefix(input.prefix);
  if (!prefix) {
    return { error: "Choose a base folder for this user." };
  }
  try {
    database()
      .update(users)
      .set({
        email,
        folderPrefix: prefix,
        ...(password ? { passwordHash: hashPassword(password) } : {}),
      })
      .where(eq(users.id, id))
      .run();
  } catch {
    return { error: "A user with that email already exists." };
  }
  try {
    recordAudit(database(), { eventType: "user.update", actorType: "admin", actorId: getEnv().adminEmail, objectKey: prefix });
  } catch {
    // The user row is already saved.
  }
  return { email };
}

export function deleteUser(id: string) {
  const row = findUserById(id);
  if (!row) {
    return;
  }
  database().delete(users).where(eq(users.id, id)).run();
  try {
    recordAudit(database(), { eventType: "user.delete", actorType: "admin", actorId: getEnv().adminEmail, objectKey: row.folderPrefix });
  } catch {
    // The user row is already gone.
  }
}
