"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateUserAction, type UserState } from "./actions";

export function EditUserForm({ id, email, prefix }: { id: string; email: string; prefix: string }) {
  const [state, action, pending] = useActionState(updateUserAction, { email: "", error: "" } satisfies UserState);
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-email`}>Email</Label>
        <Input id={`${id}-email`} name="email" type="email" autoComplete="off" defaultValue={email} required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-password`}>Password</Label>
        <Input id={`${id}-password`} name="password" type="password" autoComplete="new-password" placeholder="Leave blank to keep the current password" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-prefix`}>Base folder</Label>
        <Input id={`${id}-prefix`} name="prefix" defaultValue={prefix} required />
      </div>
      <p className="text-sm text-muted-foreground">
        Leave the password blank to keep it. A new email signs this user out until they log in again. Files already in the bucket stay put.
      </p>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.email ? <p className="text-sm text-muted-foreground">Saved. {state.email} uses this folder from the next request.</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
