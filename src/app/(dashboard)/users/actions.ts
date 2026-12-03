"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createUser, deleteUser, updateUser } from "@/lib/users";

export type UserState = { email: string; error: string };

export async function createUserAction(_state: UserState, formData: FormData): Promise<UserState> {
  await requireAdmin();
  const result = createUser({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    prefix: String(formData.get("prefix") ?? ""),
  });
  if ("error" in result) {
    return { email: "", error: result.error };
  }
  revalidatePath("/users");
  return { email: result.email, error: "" };
}

export async function updateUserAction(_state: UserState, formData: FormData): Promise<UserState> {
  await requireAdmin();
  const result = updateUser(String(formData.get("id") ?? ""), {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    prefix: String(formData.get("prefix") ?? ""),
  });
  if ("error" in result) {
    return { email: "", error: result.error };
  }
  revalidatePath("/users");
  return { email: result.email, error: "" };
}

export async function deleteUserAction(formData: FormData) {
  await requireAdmin();
  deleteUser(String(formData.get("id") ?? ""));
  revalidatePath("/users");
}
