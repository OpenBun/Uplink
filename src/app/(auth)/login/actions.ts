"use server";

import { redirect } from "next/navigation";
import { loginAdmin, logoutAdmin } from "@/lib/auth/login";

export type LoginState = {
  error: string;
};

export async function loginAction(_state: LoginState, formData: FormData): Promise<LoginState> {
  const email = formData.get("email");
  const password = formData.get("password");
  const result = await loginAdmin(typeof email === "string" ? email : "", typeof password === "string" ? password : "");
  if (!result.ok) {
    return { error: "Invalid email or password." };
  }
  redirect("/files");
}

export async function logoutAction() {
  await logoutAdmin();
  redirect("/login");
}
