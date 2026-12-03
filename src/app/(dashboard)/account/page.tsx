import { Suspense } from "react";
import { connection } from "next/server";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { listPasskeys } from "@/lib/auth/passkeys";
import { requireSession } from "@/lib/auth/session";
import { deletePasskeyAction } from "./actions";
import { CreatePasskeyButton } from "./create-passkey";

export const instant = false;

export default function AccountPage() {
  return (
    <Suspense fallback={<p className="px-6 py-10 text-sm text-muted-foreground">Loading account…</p>}>
      <Account />
    </Suspense>
  );
}

async function Account() {
  await connection();
  const actor = await requireSession();
  const keys = listPasskeys(actor);
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            {actor.email}. A passkey signs this account in without the password. The browser only creates one when the site is opened over HTTPS.
          </p>
        </div>
        <CreatePasskeyButton />
      </div>
      <section className="panel">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Passkey</th>
              <th className="px-4 py-3 font-medium">Created</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {keys.map((key) => (
              <tr key={key.id} className="border-b last:border-0">
                <td className="px-4 py-3 font-medium">Passkey</td>
                <td className="px-4 py-3 text-muted-foreground">{new Date(key.createdAt).toISOString().slice(0, 16).replace("T", " ")} UTC</td>
                <td className="px-4 py-3 text-right">
                  <form action={deletePasskeyAction}>
                    <input type="hidden" name="id" value={key.id} />
                    <ConfirmSubmit label="Delete" message="Delete this passkey? It can no longer sign in." />
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {keys.length === 0 ? <p className="px-4 py-8 text-sm text-muted-foreground">No passkeys yet.</p> : null}
      </section>
    </main>
  );
}
