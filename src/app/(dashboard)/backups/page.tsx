import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Pager } from "@/components/dashboard/pager";
import { listSnapshots } from "@/lib/backup";
import { requireAdmin } from "@/lib/auth/session";
import { paginate, readPage } from "@/lib/paging";
import { formatBytes } from "@/lib/storage/keys";
import { BackupButton } from "./backup-button";
import { RestoreForm } from "./restore-form";

export const instant = false;

export default function BackupsPage({ searchParams }: { searchParams: Promise<{ notice?: string; page?: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-10 text-sm text-muted-foreground">Loading backups…</p>}>
      <Backups searchParams={searchParams} />
    </Suspense>
  );
}

async function Backups({ searchParams }: { searchParams: Promise<{ notice?: string; page?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const result = await listSnapshots();
  const notice = noticeText(params.notice);
  const history = paginate(result.ok ? result.snapshots : [], readPage(params.page));
  return (
    <main className="mx-auto grid w-full max-w-6xl gap-6 px-6 py-10 lg:grid-cols-[340px_1fr]">
      <section className="panel h-fit p-5">
        <h1 className="text-xl font-semibold tracking-tight">Backups</h1>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Save a plain SQLite snapshot into .uplink/backups/. The bucket’s own encryption protects it. Uplink keeps the last {result.policy.days} days, at most {result.policy.daily} snapshots a day, and {result.policy.total} in total.
        </p>
        <div className="mt-5 grid gap-6">
          <BackupButton />
          <RestoreForm />
        </div>
      </section>
      <section className="panel">
        {notice ? <p className="border-b px-4 py-3 text-sm text-muted-foreground">{notice}</p> : null}
        {result.ok ? (
          <>
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Snapshot</th>
                  <th className="px-4 py-3 font-medium">Size</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {history.items.map((snapshot) => (
                  <tr key={snapshot.key} className="border-b last:border-0">
                    <td className="px-4 py-3 font-mono text-xs">{snapshot.key.split("/").pop()}</td>
                    <td className="px-4 py-3 text-muted-foreground">{formatBytes(snapshot.size)}</td>
                    <td className="px-4 py-3 text-right">
                      <a className={buttonVariants({ variant: "ghost", size: "sm" })} href={`/api/backups/download?key=${encodeURIComponent(snapshot.key)}`}>
                        Download
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {history.total === 0 ? <p className="px-4 py-8 text-sm text-muted-foreground">No snapshots yet.</p> : null}
            <Pager page={history.page} pages={history.pages} href={(page) => `/backups?page=${page}`} />
          </>
        ) : (
          <p className="px-4 py-8 text-sm text-destructive">{result.message}</p>
        )}
      </section>
    </main>
  );
}

function noticeText(notice: string | undefined) {
  if (notice === "restored") {
    return "Database restored from the uploaded SQLite file.";
  }
  if (notice === "invalid") {
    return "That file is not an Uplink SQLite backup.";
  }
  if (notice === "backup-failed") {
    return "Could not save a snapshot of the current database, so nothing was replaced.";
  }
  if (notice === "restore-failed") {
    return "Restore did not finish.";
  }
  return "";
}
