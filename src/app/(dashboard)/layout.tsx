import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TopNav } from "@/components/dashboard/top-nav";
import { requireSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/config/env";
import { logoutAction } from "../(auth)/login/actions";

export const instant = false;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}

async function DashboardShell({ children }: { children: React.ReactNode }) {
  const actor = await requireSession();
  const { appName } = getEnv();

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/90 shadow-[0_1px_0_oklch(0.3_0.04_265/0.04)] backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex h-14 items-center gap-3">
            <Link href="/files" className="flex shrink-0 items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
                {appName.slice(0, 1)}
              </span>
              <span className="text-sm font-semibold tracking-tight">{appName}</span>
            </Link>
            <div className="ml-auto flex min-w-0 items-center gap-3">
              <span className="hidden truncate text-sm text-muted-foreground sm:block">{actor.email}</span>
              <form action={logoutAction}>
                <Button type="submit" variant="outline" size="sm">
                  Log out
                </Button>
              </form>
            </div>
          </div>
          <TopNav admin={actor.role === "admin"} />
        </div>
      </header>
      {children}
    </div>
  );
}
