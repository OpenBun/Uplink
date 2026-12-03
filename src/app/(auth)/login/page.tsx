import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getEnv } from "@/lib/config/env";
import { getActor } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const instant = false;

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_top,oklch(0.9_0.05_255),transparent_55%),var(--background)] px-4 py-16">
      <Suspense fallback={<LoginCard appName="Uplink" />}>
        <LoginGate />
      </Suspense>
    </main>
  );
}

async function LoginGate() {
  if (await getActor()) {
    redirect("/files");
  }

  return <LoginCard appName={getEnv().appName} />;
}

function LoginCard({ appName }: { appName: string }) {
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-lg">{appName}</CardTitle>
        <CardDescription>Sign in. Accounts are created by the administrator.</CardDescription>
      </CardHeader>
      <CardContent>
        <LoginForm />
      </CardContent>
    </Card>
  );
}
