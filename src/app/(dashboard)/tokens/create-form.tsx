"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SecretBox } from "@/components/dashboard/secret-box";
import { createTokenAction } from "./actions";

export function CreateTokenForm({ appUrl, prefix }: { appUrl: string; prefix: string }) {
  const [state, action, pending] = useActionState(createTokenAction, { token: "", error: "" });
  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" placeholder="Laptop agent" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="prefix">Folder</Label>
        <Input id="prefix" name="prefix" defaultValue={prefix} placeholder="notes/" required />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="days">Days until expiry</Label>
        <Input id="days" name="days" placeholder="30" />
      </div>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.token ? <SecretBox label="Shown once. Store this token now." value={state.token} /> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create token"}
      </Button>
      <p className="text-xs leading-5 text-muted-foreground">
        {`API: POST ${appUrl}/api/v1/files/upload with Authorization: Bearer and a file field. MCP uses the same token at ${appUrl}/api/mcp.`}
      </p>
    </form>
  );
}
