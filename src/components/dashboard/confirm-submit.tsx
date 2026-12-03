"use client";

import { Button } from "@/components/ui/button";

export function ConfirmSubmit({ label, message }: { label: string; message: string }) {
  return (
    <Button
      type="submit"
      variant="ghost"
      size="sm"
      onClick={(event) => {
        if (!window.confirm(message)) {
          event.preventDefault();
        }
      }}
    >
      {label}
    </Button>
  );
}
