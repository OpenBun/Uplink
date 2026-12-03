"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";

export function CreateDialog({
  title,
  trigger,
  defaultOpen = false,
  variant = "default",
  size = "default",
  children,
}: {
  title: string;
  trigger: string;
  defaultOpen?: boolean;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm";
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (defaultOpen && dialog && !dialog.open) {
      dialog.showModal();
    }
  }, [defaultOpen]);

  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={() => dialogRef.current?.showModal()}>
        {trigger}
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-2xl border bg-background p-5 text-foreground shadow-xl backdrop:bg-black/40"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            {title}
          </h2>
          <Button type="button" variant="ghost" size="sm" onClick={() => dialogRef.current?.close()}>
            Close
          </Button>
        </div>
        {children}
      </dialog>
    </>
  );
}
