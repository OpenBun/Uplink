import { Suspense } from "react";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { CreateDialog } from "@/components/dashboard/create-dialog";
import { Pager } from "@/components/dashboard/pager";
import { StatusPill } from "@/components/dashboard/status-pill";
import { listApiTokens } from "@/lib/access";
import { requireSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/config/env";
import { paginate, readPage } from "@/lib/paging";
import { CreateTokenForm } from "./create-form";
import { deleteTokenAction, revokeTokenAction } from "./actions";

export const instant = false;

export default function TokensPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-10 text-sm text-muted-foreground">Loading tokens…</p>}>
      <Tokens searchParams={searchParams} />
    </Suspense>
  );
}

async function Tokens({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await connection();
  const actor = await requireSession();
  const params = await searchParams;
  const history = paginate(listApiTokens(actor.prefix), readPage(params.page));
  const { appUrl } = getEnv();
  const now = Date.now();
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tokens</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            A token can search, upload, and delete files inside one folder. It can create and delete folders under that folder, and it cannot remove the folder itself. Changing the master key invalidates every token.
          </p>
        </div>
        <CreateDialog title="Create token" trigger="Create">
          <CreateTokenForm appUrl={appUrl} prefix={actor.prefix} />
        </CreateDialog>
      </div>
      <section className="panel">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Token</th>
              <th className="px-4 py-3 font-medium">Folder</th>
              <th className="px-4 py-3 font-medium">Expiry</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {history.items.map((token) => {
              const expired = token.expiresAt !== null && token.expiresAt < now;
              const status = token.revokedAt ? "revoked" : expired ? "expired" : "active";
              return (
                <tr key={token.id} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium">{token.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{token.folderPrefix}</td>
                  <td className="px-4 py-3 text-muted-foreground">{expiryLabel(token.expiresAt, now)}</td>
                  <td className="px-4 py-3">
                    <StatusPill value={status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {status === "active" ? (
                        <form action={revokeTokenAction}>
                          <input type="hidden" name="id" value={token.id} />
                          <Button type="submit" variant="ghost" size="sm">
                            Revoke
                          </Button>
                        </form>
                      ) : null}
                      <form action={deleteTokenAction}>
                        <input type="hidden" name="id" value={token.id} />
                        <ConfirmSubmit label="Delete" message="Delete this token? It stops working immediately." />
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {history.total === 0 ? <p className="px-4 py-8 text-sm text-muted-foreground">No tokens yet.</p> : null}
        <Pager page={history.page} pages={history.pages} href={(page) => `/tokens?page=${page}`} />
      </section>
    </main>
  );
}

function expiryLabel(expiresAt: number | null, now: number) {
  if (expiresAt === null) {
    return "Lifetime";
  }
  if (expiresAt <= now) {
    return "Expired";
  }
  const days = Math.ceil((expiresAt - now) / (24 * 60 * 60 * 1000));
  return days === 1 ? "1 day left" : `${days} days left`;
}
