import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createSnapshot } from "@/lib/backup";
import { getActor } from "@/lib/auth/session";
import { recordAudit } from "@/lib/database/audit";
import { getDatabase, replaceDatabaseFile } from "@/lib/database";
import { sqliteSnapshotError } from "@/lib/database/restore";
import { getEnv } from "@/lib/config/env";
import { isSameOrigin } from "@/lib/security/origin";

const MAX_BYTES = 32 * 1024 * 1024;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return redirectNotice(request, "invalid");
  }
  const actor = await getActor();
  if (!actor) {
    return appRedirect("/login");
  }
  if (actor.role !== "admin") {
    return appRedirect("/files");
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size < 16 || file.size > MAX_BYTES) {
    return redirectNotice(request, "invalid");
  }

  const directory = await mkdtemp(path.join(os.tmpdir(), "uplink-restore-"));
  const source = path.join(directory, "upload.sqlite");
  try {
    await writeFile(source, Buffer.from(await file.arrayBuffer()));
    if (sqliteSnapshotError(source)) {
      return redirectNotice(request, "invalid");
    }
    const snapshot = await createSnapshot();
    if (!snapshot.ok) {
      return redirectNotice(request, "backup-failed");
    }
    replaceDatabaseFile(source);
    try {
      recordAudit(getDatabase().db, {
        eventType: "backup.restore",
        actorType: "admin",
        actorId: getEnv().adminEmail,
      });
    } catch {
      // The database is already the uploaded file.
    }
    return redirectNotice(request, "restored");
  } catch {
    return redirectNotice(request, "restore-failed");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function redirectNotice(_request: Request, code: string) {
  return appRedirect(`/backups?notice=${code}`);
}

function appRedirect(path: string) {
  return Response.redirect(new URL(path, getEnv().appUrl), 303);
}
