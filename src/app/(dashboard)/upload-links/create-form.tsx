"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SecretBox } from "@/components/dashboard/secret-box";
import { createUploadLinkAction } from "./actions";

export function CreateUploadLinkForm({ prefix }: { prefix: string }) {
  const [state, action, pending] = useActionState(createUploadLinkAction, { url: "", error: "" });
  return (
    <form action={action} className="grid gap-4">
      <Field label="Name" name="name" placeholder="Client photos" />
      <Field label="Folder" name="prefix" defaultValue={prefix} placeholder="notes/" />
      <div className="grid grid-cols-3 gap-2">
        <Field label="Hours" name="hours" defaultValue="24" />
        <Field label="Uploads" name="maxUploads" defaultValue="1" />
        <Field label="MB" name="maxMb" defaultValue="100" />
      </div>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.url ? <SecretBox label="Shown once. Copy the link now." value={state.url} /> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create upload link"}
      </Button>
    </form>
  );
}

function Field({ label, name, defaultValue, placeholder }: { label: string; name: string; defaultValue?: string; placeholder?: string }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} defaultValue={defaultValue} placeholder={placeholder} />
    </div>
  );
}
