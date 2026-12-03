import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth/session";

export const instant = false;

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeRedirect />
    </Suspense>
  );
}

async function HomeRedirect() {
  const actor = await getActor();
  redirect(actor ? "/files" : "/login");
  return null;
}
