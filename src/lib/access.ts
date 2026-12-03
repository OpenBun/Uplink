import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { getEnv } from "@/lib/config/env";
import { recordAudit } from "@/lib/database/audit";
import { getDatabase } from "@/lib/database";
import { apiTokens, downloadTokens, uploadLinks, uploadReservations } from "@/lib/database/schema";
import { signApiToken, verifyApiToken } from "@/lib/auth/api-token";
import { presignUpload, statObject } from "@/lib/storage/files";
import { cleanContentType } from "@/lib/content-type";
import { normalizeObjectKey, resolveFolder, safeFilename, withinPrefix } from "@/lib/storage/keys";

const DAY = 24 * 60 * 60 * 1000;
const RESERVATION_MS = 15 * 60 * 1000;

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function database() {
  return getDatabase().db;
}

function audit(eventType: string, objectKey?: string) {
  try {
    recordAudit(database(), {
      eventType,
      actorType: "admin",
      actorId: getEnv().adminEmail,
      objectKey,
    });
  } catch {
    // The change already happened.
  }
}

function ownsFolder(folder: string, root: string) {
  return !root || folder === root || folder.startsWith(root);
}

export function listUploadLinks(root = "") {
  return database()
    .select()
    .from(uploadLinks)
    .orderBy(desc(uploadLinks.createdAt))
    .all()
    .filter((link) => ownsFolder(link.destinationPrefix, root));
}

export function createUploadLink(input: {
  name: string;
  prefix: string;
  hours: number;
  maxUploads: number;
  maxMb: number;
  root?: string;
}): { error: string } | { url: string } {
  const root = input.root ?? "";
  const prefix = resolveFolder(root, input.prefix.trim() ? input.prefix : root);
  if (prefix === null) {
    return { error: "That folder is not available." };
  }
  const env = getEnv();
  const maxMb = Math.min(Math.max(input.maxMb, 1), env.maxUploadSizeMb);
  const token = randomBytes(32).toString("base64url");
  database()
    .insert(uploadLinks)
    .values({
      id: randomUUID(),
      tokenHash: sha256(token),
      name: input.name.trim().slice(0, 80) || "Upload link",
      destinationPrefix: prefix,
      filename: null,
      expiresAt: Date.now() + input.hours * 60 * 60 * 1000,
      maxUploads: input.maxUploads,
      uploadCount: 0,
      maxFileSize: maxMb * 1024 * 1024,
      maxTotalSize: null,
      allowedExtensions: null,
      passwordHash: null,
      status: "active",
      createdAt: Date.now(),
    })
    .run();
  audit("upload_link.create", prefix);
  return { url: `${env.appUrl}/u/${token}` };
}

export function revokeUploadLink(id: string, root = "") {
  const link = database().select().from(uploadLinks).where(eq(uploadLinks.id, id)).all()[0];
  if (!link || !ownsFolder(link.destinationPrefix, root)) {
    return;
  }
  database().update(uploadLinks).set({ status: "revoked" }).where(eq(uploadLinks.id, id)).run();
  audit("upload_link.revoke");
}

export function deleteUploadLink(id: string, root = "") {
  const link = database().select().from(uploadLinks).where(eq(uploadLinks.id, id)).all()[0];
  if (!link || !ownsFolder(link.destinationPrefix, root)) {
    return;
  }
  database().delete(uploadReservations).where(eq(uploadReservations.uploadLinkId, id)).run();
  database().delete(uploadLinks).where(eq(uploadLinks.id, id)).run();
  audit("upload_link.delete");
}

export function listDownloadLinks(root = "") {
  return database()
    .select()
    .from(downloadTokens)
    .orderBy(desc(downloadTokens.createdAt))
    .all()
    .filter((link) => !link.revokedAt && link.expiresAt > Date.now() && (!root || withinPrefix(link.objectKey, root)));
}

export function createDownloadLink(objectKey: string, root = ""): { error: string } | { url: string } {
  const key = normalizeObjectKey(objectKey);
  if (!key || (root && !withinPrefix(key, root))) {
    return { error: "That file is not available." };
  }
  const token = randomBytes(32).toString("base64url");
  database()
    .insert(downloadTokens)
    .values({
      id: randomUUID(),
      tokenHash: sha256(token),
      objectKey: key,
      expiresAt: Date.now() + DAY,
      revokedAt: null,
      createdAt: Date.now(),
    })
    .run();
  audit("download_link.create", key);
  return { url: `${getEnv().appUrl}/d/${token}` };
}

export function revokeDownloadLink(id: string, root = "") {
  const link = database().select().from(downloadTokens).where(eq(downloadTokens.id, id)).all()[0];
  if (!link || (root && !withinPrefix(link.objectKey, root))) {
    return;
  }
  database().update(downloadTokens).set({ revokedAt: Date.now() }).where(eq(downloadTokens.id, id)).run();
  audit("download_link.revoke");
}

export function findDownload(token: string) {
  const row = database().select().from(downloadTokens).where(eq(downloadTokens.tokenHash, sha256(token))).all()[0];
  if (!row || row.revokedAt || row.expiresAt < Date.now()) {
    return null;
  }
  return row;
}

export function listApiTokens(root = "") {
  return database()
    .select()
    .from(apiTokens)
    .orderBy(desc(apiTokens.createdAt))
    .all()
    .filter((token) => ownsFolder(token.folderPrefix ?? "", root));
}

export function createApiToken(input: { name: string; prefix: string; days: number | null; root?: string }): { error: string } | { token: string } {
  const root = input.root ?? "";
  const prefix = resolveFolder(root, input.prefix.trim() ? input.prefix : root);
  if (!prefix) {
    return { error: "Choose a folder for this token." };
  }
  const name = input.name.trim().slice(0, 80);
  if (!name) {
    return { error: "Name the token." };
  }
  const id = randomUUID();
  const exp = input.days ? Date.now() + input.days * DAY : null;
  const token = signApiToken({ id, prefix, permissions: ["upload"], exp }, getEnv().masterApiKey);
  database()
    .insert(apiTokens)
    .values({
      id,
      name,
      tokenHash: sha256(token),
      permissions: JSON.stringify(["upload"]),
      folderPrefix: prefix,
      expiresAt: exp,
      revokedAt: null,
      lastUsedAt: null,
      createdAt: Date.now(),
    })
    .run();
  audit("token.create", prefix);
  return { token };
}

export function revokeApiToken(id: string, root = "") {
  const token = database().select().from(apiTokens).where(eq(apiTokens.id, id)).all()[0];
  if (!token || !ownsFolder(token.folderPrefix ?? "", root)) {
    return;
  }
  database().update(apiTokens).set({ revokedAt: Date.now() }).where(eq(apiTokens.id, id)).run();
  audit("token.revoke");
}

export function deleteApiToken(id: string, root = "") {
  const token = database().select().from(apiTokens).where(eq(apiTokens.id, id)).all()[0];
  if (!token || !ownsFolder(token.folderPrefix ?? "", root)) {
    return;
  }
  database().delete(apiTokens).where(eq(apiTokens.id, id)).run();
  audit("token.delete", token.folderPrefix ?? undefined);
}

export function authenticateApiToken(raw: string) {
  const claims = verifyApiToken(raw, getEnv().masterApiKey);
  if (!claims || !claims.permissions.includes("upload")) {
    return null;
  }
  const row = database().select().from(apiTokens).where(eq(apiTokens.tokenHash, sha256(raw))).all()[0];
  if (!row || row.revokedAt || row.id !== claims.id) {
    return null;
  }
  if (row.expiresAt && row.expiresAt < Date.now()) {
    return null;
  }
  try {
    database().update(apiTokens).set({ lastUsedAt: Date.now() }).where(eq(apiTokens.id, row.id)).run();
  } catch {
    // A failed timestamp does not reject a valid token.
  }
  const prefix = row.folderPrefix ?? "";
  const core = getEnv().s3CoreFolder;
  if (core && prefix !== core && !prefix.startsWith(core)) {
    return null;
  }
  return { id: row.id, prefix, permissions: claims.permissions };
}

type LinkFailure = { ok: false; status: number; code: string; message: string };

function activeUploadLink(token: string): { ok: true; link: ReturnType<typeof listUploadLinks>[number] } | LinkFailure {
  const link = database().select().from(uploadLinks).where(eq(uploadLinks.tokenHash, sha256(token))).all()[0];
  if (!link || link.status === "revoked") {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "This upload link is not available." };
  }
  if (link.expiresAt < Date.now()) {
    return { ok: false, status: 410, code: "LINK_EXPIRED", message: "This upload link has expired." };
  }
  if (link.status === "exhausted" || link.uploadCount >= link.maxUploads) {
    return { ok: false, status: 410, code: "LINK_EXHAUSTED", message: "This upload link has already been used." };
  }
  return { ok: true, link };
}

export function describeUploadLink(token: string) {
  const result = activeUploadLink(token);
  if (!result.ok) {
    return result;
  }
  return {
    ok: true as const,
    name: result.link.name || "Upload",
    destination: result.link.destinationPrefix || "the bucket root",
    remaining: result.link.maxUploads - result.link.uploadCount,
  };
}

export async function reserveUpload(token: string, filename: string, size: number, contentType: string) {
  const result = activeUploadLink(token);
  if (!result.ok) {
    return result;
  }
  const link = result.link;
  const safe = safeFilename(filename);
  if (!safe) {
    return { ok: false as const, status: 400, code: "VALIDATION_ERROR", message: "That file name is not allowed." };
  }
  if (!Number.isFinite(size) || size < 1 || size > link.maxFileSize) {
    return { ok: false as const, status: 400, code: "VALIDATION_ERROR", message: "That file is too large for this link." };
  }
  const key = normalizeObjectKey(`${link.destinationPrefix}${safe}`);
  if (!key || !withinPrefix(key, link.destinationPrefix)) {
    return { ok: false as const, status: 403, code: "PERMISSION_DENIED", message: "That file is outside the link folder." };
  }
  const existing = await statObject(key);
  if (existing.ok) {
    return { ok: false as const, status: 409, code: "OBJECT_EXISTS", message: "A file with that name already exists." };
  }
  if (!existing.missing) {
    return { ok: false as const, status: 502, code: "UPLOAD_FAILED", message: existing.message };
  }
  const signed = await presignUpload({ key, contentType: cleanContentType(contentType) });
  if (!signed.ok) {
    return { ok: false as const, status: 502, code: "UPLOAD_FAILED", message: signed.message };
  }
  const reservationId = randomUUID();
  database()
    .insert(uploadReservations)
    .values({
      id: reservationId,
      uploadLinkId: link.id,
      objectKey: key,
      filename: safe,
      fileSize: size,
      status: "pending",
      expiresAt: Date.now() + RESERVATION_MS,
      createdAt: Date.now(),
      completedAt: null,
    })
    .run();
  return {
    ok: true as const,
    reservationId,
    url: signed.url,
    headers: { "content-type": signed.contentType },
  };
}

export async function completeUpload(token: string, reservationId: string) {
  const result = activeUploadLink(token);
  if (!result.ok) {
    return result;
  }
  const reservation = database()
    .select()
    .from(uploadReservations)
    .where(eq(uploadReservations.id, reservationId))
    .all()[0];
  if (!reservation || reservation.uploadLinkId !== result.link.id || reservation.status !== "pending" || reservation.expiresAt < Date.now()) {
    return { ok: false as const, status: 400, code: "VALIDATION_ERROR", message: "That upload is no longer waiting." };
  }
  const stored = await statObject(reservation.objectKey);
  if (!stored.ok || stored.size !== reservation.fileSize) {
    return { ok: false as const, status: 400, code: "UPLOAD_FAILED", message: "The file did not arrive." };
  }
  const nextCount = result.link.uploadCount + 1;
  database()
    .update(uploadReservations)
    .set({ status: "complete", completedAt: Date.now() })
    .where(eq(uploadReservations.id, reservation.id))
    .run();
  database()
    .update(uploadLinks)
    .set({ uploadCount: nextCount, status: nextCount >= result.link.maxUploads ? "exhausted" : "active" })
    .where(eq(uploadLinks.id, result.link.id))
    .run();
  return { ok: true as const, key: reservation.objectKey };
}
