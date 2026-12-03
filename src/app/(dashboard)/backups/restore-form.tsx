"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function RestoreForm() {
  return (
    <form
      action="/api/backups/restore"
      method="POST"
      encType="multipart/form-data"
      className="grid gap-3"
      onSubmit={(event) => {
        const file = new FormData(event.currentTarget).get("file");
        if (!(file instanceof File) || file.size === 0) {
          event.preventDefault();
          return;
        }
        if (!window.confirm("Replace the app database with this SQLite file? The current database is snapshotted first.")) {
          event.preventDefault();
        }
      }}
    >
      <Label htmlFor="sqlite">Restore from a SQLite file</Label>
      <input id="sqlite" name="file" type="file" accept=".sqlite,application/vnd.sqlite3" required className="text-sm" />
      <Button type="submit" variant="outline">
        Restore
      </Button>
    </form>
  );
}
