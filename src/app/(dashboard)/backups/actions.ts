"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createSnapshot } from "@/lib/backup";

export type BackupState = { key: string; error: string };

export async function createBackupAction(_state: BackupState): Promise<BackupState> {
  await requireAdmin();
  const result = await createSnapshot();
  if (!result.ok) {
    return { key: "", error: result.message };
  }
  revalidatePath("/backups");
  return { key: result.key, error: "" };
}
