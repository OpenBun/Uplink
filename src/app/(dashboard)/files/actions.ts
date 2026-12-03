"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createDownloadLink, revokeDownloadLink } from "@/lib/access";
import { requireSession } from "@/lib/auth/session";
import { deleteStoredObject } from "@/lib/storage/files";
import { folderHref, resolveFolder, resolveObjectKey } from "@/lib/storage/keys";

export async function deleteFile(formData: FormData) {
  const actor = await requireSession();
  const prefix = resolveFolder(actor.prefix, String(formData.get("prefix") ?? "")) ?? actor.prefix;
  const query = String(formData.get("q") ?? "").slice(0, 200);
  const key = resolveObjectKey(actor.prefix, String(formData.get("key") ?? ""));
  const result = key ? await deleteStoredObject(key) : { ok: false as const };
  redirect(folderHref({ prefix, query, notice: result.ok ? "deleted" : "delete-failed" }));
}

export type ShareState = { url: string; error: string };

export async function shareFile(_state: ShareState, formData: FormData): Promise<ShareState> {
  const actor = await requireSession();
  const result = createDownloadLink(String(formData.get("key") ?? ""), actor.prefix);
  if ("error" in result) {
    return { url: "", error: result.error };
  }
  revalidatePath("/files");
  return { url: result.url, error: "" };
}

export async function revokeDownloadAction(formData: FormData) {
  const actor = await requireSession();
  revokeDownloadLink(String(formData.get("id") ?? ""), actor.prefix);
  revalidatePath("/files");
}
