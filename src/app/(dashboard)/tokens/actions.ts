"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/session";
import { createApiToken, deleteApiToken, revokeApiToken } from "@/lib/access";

export type TokenState = { token: string; error: string };

export async function createTokenAction(_state: TokenState, formData: FormData): Promise<TokenState> {
  const actor = await requireSession();
  const daysText = String(formData.get("days") ?? "").trim();
  const days = daysText ? Number(daysText) : null;
  if (days !== null && (!Number.isInteger(days) || days < 1 || days > 365)) {
    return { token: "", error: "Expiry must be empty or between 1 and 365 days." };
  }
  const result = createApiToken({
    name: String(formData.get("name") ?? ""),
    prefix: String(formData.get("prefix") ?? ""),
    days,
    root: actor.prefix,
  });
  if ("error" in result) {
    return { token: "", error: result.error };
  }
  revalidatePath("/tokens");
  return { token: result.token, error: "" };
}

export async function revokeTokenAction(formData: FormData) {
  const actor = await requireSession();
  revokeApiToken(String(formData.get("id") ?? ""), actor.prefix);
  revalidatePath("/tokens");
}

export async function deleteTokenAction(formData: FormData) {
  const actor = await requireSession();
  deleteApiToken(String(formData.get("id") ?? ""), actor.prefix);
  revalidatePath("/tokens");
}
