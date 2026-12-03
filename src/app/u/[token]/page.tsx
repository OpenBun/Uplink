import { Suspense } from "react";
import { describeUploadLink } from "@/lib/access";
import { Uploader } from "./uploader";

export const instant = false;

export default function PublicUploadPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<main className="grid min-h-dvh place-items-center text-sm text-muted-foreground">Loading…</main>}>
      <PublicUpload params={params} />
    </Suspense>
  );
}

async function PublicUpload({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = describeUploadLink(token);
  return (
    <main className="grid min-h-dvh place-items-center bg-muted/40 px-4 py-16">
      <section className="w-full max-w-md rounded-2xl bg-background p-6 ring-1 ring-foreground/10">
        <p className="text-sm font-semibold tracking-tight">Uplink</p>
        {link.ok ? (
          <>
            <h1 className="mt-4 text-xl font-semibold tracking-tight">{link.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Files go into {link.destination}. {link.remaining} upload{link.remaining === 1 ? "" : "s"} left.
            </p>
            <Uploader token={token} />
          </>
        ) : (
          <>
            <h1 className="mt-4 text-xl font-semibold tracking-tight">Link unavailable</h1>
            <p className="mt-2 text-sm text-muted-foreground">{link.message}</p>
          </>
        )}
      </section>
    </main>
  );
}
