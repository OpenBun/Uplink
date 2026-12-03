import "server-only";
import { recordAudit } from "@/lib/database/audit";
import { getDatabase } from "@/lib/database";
import { deleteStoredObject, deleteStoredPrefix, putObject } from "@/lib/storage/files";
import { agentFilePath, agentSubfolder } from "@/lib/storage/keys";

const outside = "That path is outside this token's folder, or it is the token folder itself.";

type Token = { id: string; prefix: string };

export async function createAgentFolder(token: Token, requested: string) {
  const folder = agentSubfolder(token.prefix, requested);
  if (!folder) {
    return { ok: false as const, message: outside };
  }
  const saved = await putObject({ key: folder, body: Buffer.alloc(0), contentType: "application/x-directory" });
  if (!saved.ok) {
    const message = saved.code === "OBJECT_EXISTS" ? "That folder already exists." : saved.message;
    return { ok: false as const, message };
  }
  audit(token, "folder.create", folder);
  return { ok: true as const, folder };
}

export async function deleteAgentFile(token: Token, requested: string) {
  const key = agentFilePath(token.prefix, requested);
  if (!key) {
    return { ok: false as const, message: outside };
  }
  return deleteStoredObject(key, { actorType: "token", actorId: token.id });
}

export async function deleteAgentFolder(token: Token, requested: string) {
  const folder = agentSubfolder(token.prefix, requested);
  if (!folder) {
    return { ok: false as const, message: outside };
  }
  const removed = await deleteStoredPrefix(folder);
  if (removed.ok) {
    audit(token, "folder.delete", folder);
  }
  return removed;
}

function audit(token: Token, eventType: string, objectKey: string) {
  try {
    recordAudit(getDatabase().db, { eventType, actorType: "token", actorId: token.id, objectKey });
  } catch {
    // The bucket change already happened.
  }
}
