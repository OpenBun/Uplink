import "server-only";
import { recordAudit } from "@/lib/database/audit";
import { getDatabase } from "@/lib/database";
import { getEnv } from "@/lib/config/env";
import { authenticateApiToken } from "@/lib/access";
import { putObject, statObject } from "@/lib/storage/files";
import { cleanContentType } from "@/lib/content-type";
import { normalizeObjectKey, safeFilename, withinPrefix } from "@/lib/storage/keys";
import { bearer } from "@/lib/http";

export async function uploadWithBearer(request: Request, filename: string, body: Buffer, contentType: string) {
  const token = authenticateApiToken(bearer(request));
  if (!token) {
    return { ok: false as const, status: 401, code: "PERMISSION_DENIED", message: "That token is not valid." };
  }
  const env = getEnv();
  const limit = env.maxUploadSizeMb * 1024 * 1024;
  if (body.length < 1 || body.length > limit) {
    return { ok: false as const, status: 400, code: "VALIDATION_ERROR", message: "That file is empty or too large." };
  }
  const safe = safeFilename(filename);
  const key = safe ? normalizeObjectKey(`${token.prefix}${safe}`) : null;
  if (!safe || !key || !withinPrefix(key, token.prefix)) {
    return { ok: false as const, status: 403, code: "PERMISSION_DENIED", message: "That file is outside this token's folder." };
  }
  const existing = await statObject(key);
  if (existing.ok) {
    return { ok: false as const, status: 409, code: "OBJECT_EXISTS", message: "A file with that name already exists." };
  }
  if (!existing.missing) {
    return { ok: false as const, status: 502, code: "UPLOAD_FAILED", message: existing.message };
  }
  const saved = await putObject({ key, body, contentType: cleanContentType(contentType) });
  if (!saved.ok) {
    const status = saved.code === "OBJECT_EXISTS" ? 409 : 502;
    return { ok: false as const, status, code: saved.code, message: saved.message };
  }
  try {
    recordAudit(getDatabase().db, {
      eventType: "file.upload",
      actorType: "token",
      actorId: token.id,
      objectKey: saved.key,
    });
  } catch {
    // The object is already stored.
  }
  return { ok: true as const, key: saved.key };
}
