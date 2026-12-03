"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { createBackupAction } from "./actions";

export function BackupButton() {
  const [state, action, pending] = useActionState(createBackupAction, { key: "", error: "" });
  return (
    <form action={action} className="grid gap-3">
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Back up now"}
      </Button>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      {state.key ? <p className="break-all font-mono text-xs text-muted-foreground">{state.key}</p> : null}
    </form>
  );
}
