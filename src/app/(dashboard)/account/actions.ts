"use server";

import { revalidatePath } from "next/cache";
import { deletePasskey } from "@/lib/auth/passkeys";
import { requireSession } from "@/lib/auth/session";

export async function deletePasskeyAction(formData: FormData) {
  const actor = await requireSession();
  deletePasskey(String(formData.get("id") ?? ""), actor);
  revalidatePath("/account");
}
