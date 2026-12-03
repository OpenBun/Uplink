import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { CreateDialog } from "@/components/dashboard/create-dialog";
import { Pager } from "@/components/dashboard/pager";
import { StatusPill } from "@/components/dashboard/status-pill";
import { listUploadLinks } from "@/lib/access";
import { requireSession } from "@/lib/auth/session";
import { paginate, readPage } from "@/lib/paging";
import { resolveFolder } from "@/lib/storage/keys";
import { CreateUploadLinkForm } from "./create-form";
import { deleteUploadLinkAction, revokeUploadLinkAction } from "./actions";

export const instant = false;

export default function UploadLinksPage({ searchParams }: { searchParams: Promise<{ prefix?: string; page?: string }> }) {
  return (
    <Suspense fallback={<p className="px-6 py-10 text-sm text-muted-foreground">Loading upload links…</p>}>
      <UploadLinks searchParams={searchParams} />
    </Suspense>
  );
}

async function UploadLinks({ searchParams }: { searchParams: Promise<{ prefix?: string; page?: string }> }) {
  const actor = await requireSession();
  const params = await searchParams;
  const requested = typeof params.prefix === "string" ? params.prefix : actor.prefix;
  const prefix = resolveFolder(actor.prefix, requested) ?? actor.prefix;
  const history = paginate(listUploadLinks(actor.prefix), readPage(params.page));
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Upload links</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            A link uploads into one folder and cannot replace a file that is already there.
          </p>
        </div>
        <CreateDialog title="Create upload link" trigger="Create" defaultOpen={typeof params.prefix === "string"}>
          <CreateUploadLinkForm prefix={prefix} />
        </CreateDialog>
      </div>
      <section className="panel">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Link</th>
              <th className="px-4 py-3 font-medium">Used</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {history.items.map((link) => (
              <tr key={link.id} className="border-b last:border-0">
                <td className="px-4 py-3">
                  <p className="font-medium">{link.name}</p>
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">{link.destinationPrefix || "/"}</p>
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {link.uploadCount}/{link.maxUploads}
                </td>
                <td className="px-4 py-3">
                  <StatusPill value={link.status} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    {link.status === "active" ? (
                      <form action={revokeUploadLinkAction}>
                        <input type="hidden" name="id" value={link.id} />
                        <Button type="submit" variant="ghost" size="sm">
                          Revoke
                        </Button>
                      </form>
                    ) : null}
                    <form action={deleteUploadLinkAction}>
                      <input type="hidden" name="id" value={link.id} />
                      <ConfirmSubmit label="Delete" message="Delete this upload link from the history?" />
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {history.total === 0 ? <p className="px-4 py-8 text-sm text-muted-foreground">No upload links yet.</p> : null}
        <Pager
          page={history.page}
          pages={history.pages}
          href={(page) => `/upload-links?page=${page}${prefix ? `&prefix=${encodeURIComponent(prefix)}` : ""}`}
        />
      </section>
    </main>
  );
}
