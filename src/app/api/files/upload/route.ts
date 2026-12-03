import { getActor } from "@/lib/auth/session";
import { cleanContentType } from "@/lib/content-type";
import { getEnv } from "@/lib/config/env";
import { fail, ok } from "@/lib/http";
import { isSameOrigin } from "@/lib/security/origin";
import { presignUpload, statObject } from "@/lib/storage/files";
import { normalizeObjectKey, resolveFolder, safeFilename, withinPrefix } from "@/lib/storage/keys";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return fail("PERMISSION_DENIED", "Cross-origin upload is not allowed.", 403);
  }
  const actor = await getActor();
  if (!actor) {
    return fail("UNAUTHENTICATED", "Sign in to upload.", 401);
  }
  let body: { filename?: unknown; size?: unknown; contentType?: unknown; prefix?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail("VALIDATION_ERROR", "Request body must be JSON.", 400);
  }
  const filename = typeof body.filename === "string" ? body.filename : "";
  const size = typeof body.size === "number" ? body.size : Number.NaN;
  const requested = typeof body.prefix === "string" ? body.prefix : actor.prefix;
  const folder = resolveFolder(actor.prefix, requested);
  const safe = safeFilename(filename);
  const key = folder !== null && safe ? normalizeObjectKey(`${folder}${safe}`) : null;
  if (folder === null || !safe || !key || !withinPrefix(key, folder)) {
    return fail("VALIDATION_ERROR", "That file name is not allowed.", 400);
  }
  const limit = getEnv().maxUploadSizeMb * 1024 * 1024;
  if (!Number.isFinite(size) || size < 1 || size > limit) {
    return fail("VALIDATION_ERROR", "That file is empty or too large.", 400);
  }
  const existing = await statObject(key);
  if (existing.ok) {
    return fail("OBJECT_EXISTS", "A file with that name already exists.", 409);
  }
  if (!existing.missing) {
    return fail("UPLOAD_FAILED", existing.message, 502);
  }
  const contentType = cleanContentType(typeof body.contentType === "string" ? body.contentType : "");
  const signed = await presignUpload({ key, contentType });
  if (!signed.ok) {
    return fail("UPLOAD_FAILED", signed.message, 502);
  }
  return ok({ url: signed.url, headers: { "content-type": signed.contentType }, key: signed.key });
}
