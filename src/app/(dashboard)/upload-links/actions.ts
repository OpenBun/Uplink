"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { createUploadLink, deleteUploadLink, revokeUploadLink } from "@/lib/access";

export type UploadLinkState = { url: string; error: string };

export async function createUploadLinkAction(_state: UploadLinkState, formData: FormData): Promise<UploadLinkState> {
  const actor = await requireSession();
  const hours = Number(formData.get("hours"));
  const maxUploads = Number(formData.get("maxUploads"));
  const maxMb = Number(formData.get("maxMb"));
  if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
    return { url: "", error: "Expiry must be between 1 and 168 hours." };
  }
  if (!Number.isInteger(maxUploads) || maxUploads < 1 || maxUploads > 100) {
    return { url: "", error: "Uploads must be between 1 and 100." };
  }
  if (!Number.isInteger(maxMb) || maxMb < 1) {
    return { url: "", error: "Enter a maximum file size." };
  }
  const result = createUploadLink({
    name: String(formData.get("name") ?? ""),
    prefix: String(formData.get("prefix") ?? ""),
    hours,
    maxUploads,
    maxMb,
    root: actor.prefix,
  });
  if ("error" in result) {
    return { url: "", error: result.error };
  }
  revalidatePath("/upload-links");
  return { url: result.url, error: "" };
}

export async function revokeUploadLinkAction(formData: FormData) {
  const actor = await requireSession();
  revokeUploadLink(String(formData.get("id") ?? ""), actor.prefix);
  revalidatePath("/upload-links");
}

export async function deleteUploadLinkAction(formData: FormData) {
  const actor = await requireSession();
  deleteUploadLink(String(formData.get("id") ?? ""), actor.prefix);
  revalidatePath("/upload-links");
}
