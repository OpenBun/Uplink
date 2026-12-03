import { Suspense } from "react";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { CreateDialog } from "@/components/dashboard/create-dialog";
import { requireAdmin } from "@/lib/auth/session";
import { listUsers } from "@/lib/users";
import { deleteUserAction } from "./actions";
import { CreateUserForm } from "./create-form";
import { EditUserForm } from "./edit-form";

export const instant = false;

export default function UsersPage() {
  return (
    <Suspense fallback={<p className="px-6 py-10 text-sm text-muted-foreground">Loading users…</p>}>
      <Users />
    </Suspense>
  );
}

async function Users() {
  await requireAdmin();
  const people = listUsers();
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Users</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            A sub-user signs in with email and password and only sees the base folder chosen here.
          </p>
        </div>
        <CreateDialog title="Create user" trigger="Create">
          <CreateUserForm />
        </CreateDialog>
      </div>
      <section className="panel">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Folder</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {people.map((person) => (
              <tr key={person.id} className="border-b last:border-0">
                <td className="px-4 py-3">{person.email}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{person.folderPrefix}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <CreateDialog title="Edit user" trigger="Edit" variant="ghost" size="sm">
                      <EditUserForm id={person.id} email={person.email} prefix={person.folderPrefix} />
                    </CreateDialog>
                    <form action={deleteUserAction}>
                      <input type="hidden" name="id" value={person.id} />
                      <ConfirmSubmit label="Delete" message="Remove this user? Files already in the folder stay in the bucket." />
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {people.length === 0 ? <p className="px-4 py-8 text-sm text-muted-foreground">No sub-users yet.</p> : null}
      </section>
    </main>
  );
}
