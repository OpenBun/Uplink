import { Suspense } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CopyKey, DeleteFileButton, ShareFile } from "@/components/files/file-actions";
import { listDownloadLinks } from "@/lib/access";
import { requireSession } from "@/lib/auth/session";
import { listFolder } from "@/lib/storage/files";
import { breadcrumb, folderHref, formatBytes, resolveFolder } from "@/lib/storage/keys";
import { revokeDownloadAction } from "./actions";
import { FolderUpload } from "./upload-form";

export const instant = false;

export default function FilesPage({
  searchParams,
}: {
  searchParams: Promise<{ prefix?: string; q?: string; cursor?: string; notice?: string; p?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted-foreground">Loading files…</p>}>
      <FilesBrowser searchParams={searchParams} />
    </Suspense>
  );
}

async function FilesBrowser({
  searchParams,
}: {
  searchParams: Promise<{ prefix?: string; q?: string; cursor?: string; notice?: string; p?: string | string[] }>;
}) {
  const actor = await requireSession();
  const params = await searchParams;
  const requested = typeof params.prefix === "string" ? params.prefix : "";
  const prefix = resolveFolder(actor.prefix, requested);
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 200) : "";
  const cursor = typeof params.cursor === "string" ? params.cursor : "";
  const stack = Array.isArray(params.p) ? params.p : typeof params.p === "string" ? [params.p] : [];
  const notice = params.notice === "deleted" || params.notice === "delete-failed" ? params.notice : "";

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Files</h1>
          <Breadcrumbs prefix={prefix ?? actor.prefix} root={actor.prefix} />
        </div>
        <div className="flex w-full flex-col gap-2 sm:max-w-xl sm:flex-row sm:items-center">
          <Link className={buttonVariants({ variant: "outline" })} href={`/upload-links?prefix=${encodeURIComponent(prefix ?? actor.prefix)}`}>
            Upload link
          </Link>
        <form action="/files" className="flex w-full gap-2">
          <input type="hidden" name="prefix" value={prefix ?? ""} />
          <Input name="q" defaultValue={query} placeholder="Search this folder" aria-label="Search this folder" />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
        </div>
      </div>
      {notice === "deleted" ? <p className="text-sm text-muted-foreground">File deleted.</p> : null}
      {notice === "delete-failed" ? <p className="text-sm text-destructive">Could not delete that file.</p> : null}
      {prefix === null ? (
        <p className="text-sm text-muted-foreground">That folder is not available.</p>
      ) : (
        <>
          <FolderUpload prefix={prefix} />
          <Listing prefix={prefix} query={query} cursor={cursor} stack={stack} />
        </>
      )}
      <SharedLinks root={actor.prefix} />
    </main>
  );
}

function Breadcrumbs({ prefix, root }: { prefix: string; root: string }) {
  const crumbs = breadcrumb(prefix);
  const visible = root ? crumbs.filter((crumb) => crumb.prefix.length >= root.length) : crumbs;
  const home = root ? (visible[0]?.name ?? "Folder") : "Bucket";
  const rest = root ? visible.slice(1) : visible;
  return (
    <p className="mt-1 text-sm text-muted-foreground">
      <Link href={root ? folderHref({ prefix: root }) : "/files"} className="hover:text-foreground">
        {home}
      </Link>
      {rest.map((crumb) => (
        <span key={crumb.prefix}>
          <span className="px-1.5">/</span>
          <Link href={folderHref({ prefix: crumb.prefix })} className="hover:text-foreground">
            {crumb.name}
          </Link>
        </span>
      ))}
    </p>
  );
}

async function Listing({ prefix, query, cursor, stack }: { prefix: string; query: string; cursor: string; stack: string[] }) {
  const result = await listFolder({ prefix, query, cursor });
  if (!result.ok) {
    return <p className="text-sm text-destructive">{result.message}</p>;
  }
  const empty = result.folders.length === 0 && result.files.length === 0;
  return (
    <div className="panel">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Name</th>
            <th className="px-4 py-3 font-medium">Size</th>
            <th className="hidden px-4 py-3 font-medium md:table-cell">Modified</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {result.folders.map((folder) => (
            <tr key={folder.prefix} className="border-b last:border-0">
              <td className="px-4 py-3">
                <Link href={folderHref({ prefix: folder.prefix })} className="font-medium hover:underline">
                  {folder.name}
                </Link>
              </td>
              <td className="px-4 py-3 text-muted-foreground">Folder</td>
              <td className="hidden px-4 py-3 md:table-cell" />
              <td />
            </tr>
          ))}
          {result.files.map((file) => (
            <tr key={file.key} className="border-b last:border-0">
              <td className="px-4 py-3">
                <p>{file.name}</p>
                <p className="mt-0.5 break-all font-mono text-xs text-muted-foreground">{file.key}</p>
              </td>
              <td className="px-4 py-3 text-muted-foreground">{formatBytes(file.size)}</td>
              <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{formatWhen(file.modified)}</td>
              <td className="px-4 py-3">
                <div className="flex justify-end">
                  <a className={buttonVariants({ variant: "ghost", size: "sm" })} href={`/api/files/download?key=${encodeURIComponent(file.key)}`}>
                    Download
                  </a>
                  <ShareFile objectKey={file.key} />
                  <CopyKey value={file.key} />
                  <DeleteFileButton objectKey={file.key} name={file.name} prefix={prefix} query={query} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {empty ? (
        <p className="px-4 py-8 text-sm text-muted-foreground">
          {query ? (result.nextCursor || cursor ? "Nothing on this page matches." : "Nothing in this folder matches.") : "This folder is empty."}
        </p>
      ) : null}
      {cursor || result.nextCursor ? (
        <div className="flex items-center justify-between border-t px-4 py-3 text-sm">
          {cursor ? (
            <Link href={folderHref({ prefix, query, cursor: stack.at(-1), stack: stack.slice(0, -1) })} className="rounded-md px-2 py-1 hover:bg-muted">
              Previous
            </Link>
          ) : (
            <span className="px-2 py-1 text-muted-foreground">Previous</span>
          )}
          <span className="text-muted-foreground">20 per page</span>
          {result.nextCursor ? (
            <Link
              href={folderHref({ prefix, query, cursor: result.nextCursor, stack: cursor ? [...stack, cursor] : stack })}
              className="rounded-md px-2 py-1 hover:bg-muted"
            >
              Next
            </Link>
          ) : (
            <span className="px-2 py-1 text-muted-foreground">Next</span>
          )}
        </div>
      ) : null}
    </div>
  );
}

function SharedLinks({ root }: { root: string }) {
  const links = listDownloadLinks(root);
  if (links.length === 0) {
    return null;
  }
  return (
    <section className="panel">
      <h2 className="border-b px-4 py-3 text-sm font-medium">Download links</h2>
      <table className="w-full text-sm">
        <tbody>
          {links.map((link) => (
            <tr key={link.id} className="border-b last:border-0">
              <td className="px-4 py-3">
                <p className="break-all font-mono text-xs">{link.objectKey}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Expires {new Date(link.expiresAt).toISOString().replace("T", " ").slice(0, 16)} UTC</p>
              </td>
              <td className="px-4 py-3 text-right">
                <form action={revokeDownloadAction}>
                  <input type="hidden" name="id" value={link.id} />
                  <Button type="submit" variant="ghost" size="sm">
                    Revoke
                  </Button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function formatWhen(value: string | null) {
  if (!value) {
    return "";
  }
  return value.replace("T", " ").slice(0, 16) + " UTC";
}
