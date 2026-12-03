"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { SecretBox } from "@/components/dashboard/secret-box";
import { deleteFile, shareFile } from "@/app/(dashboard)/files/actions";
import { copyText } from "@/lib/copy-text";

export function CopyKey({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => {
        void copyText(value).then(
          () => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1200);
          },
          () => setCopied(false),
        );
      }}
    >
      {copied ? "Copied" : "Copy key"}
    </Button>
  );
}

export function ShareFile({ objectKey }: { objectKey: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(shareFile, { url: "", error: "" });
  return (
    <>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Share
      </Button>
      {open ? (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/40 px-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-2xl bg-background p-5 ring-1 ring-foreground/10">
            <h2 className="text-base font-medium">Share a download link</h2>
            <p className="mt-1 text-sm text-muted-foreground">It expires in 24 hours and opens a short-lived file URL.</p>
            <form action={action} className="mt-4">
              <input type="hidden" name="key" value={objectKey} />
              <Button type="submit" disabled={pending}>
                {pending ? "Creating…" : "Create link"}
              </Button>
            </form>
            {state.error ? <p className="mt-3 text-sm text-destructive">{state.error}</p> : null}
            {state.url ? (
              <div className="mt-3">
                <SecretBox label="Shown once. Copy the link now." value={state.url} />
              </div>
            ) : null}
            <Button type="button" variant="ghost" size="sm" className="mt-3" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function DeleteFileButton({ objectKey, name, prefix, query }: { objectKey: string; name: string; prefix: string; query: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Delete
      </Button>
      {open ? (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/40 px-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-xl bg-background p-5 ring-1 ring-foreground/10">
            <h2 className="text-base font-medium">Delete this file?</h2>
            <p className="mt-3 text-sm">{name}</p>
            <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{objectKey}</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <form action={deleteFile}>
                <input type="hidden" name="key" value={objectKey} />
                <input type="hidden" name="prefix" value={prefix} />
                <input type="hidden" name="q" value={query} />
                <Button type="submit" variant="destructive">
                  Delete
                </Button>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
