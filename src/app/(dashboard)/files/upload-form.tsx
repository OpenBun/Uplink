"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function FolderUpload({ prefix }: { prefix: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || file.size < 1) {
      setMessage("Choose a file.");
      return;
    }
    setPending(true);
    setMessage("");
    const reserved = await fetch("/api/files/upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        prefix,
        filename: file.name,
        size: file.size,
        contentType: file.type || "application/octet-stream",
      }),
    });
    const reservation = await reserved.json();
    if (!reservation.success) {
      setPending(false);
      setMessage(reservation.error?.message ?? "Could not start the upload.");
      return;
    }
    const sent = await fetch(reservation.data.url, {
      method: "PUT",
      headers: reservation.data.headers,
      body: file,
    });
    setPending(false);
    if (!sent.ok) {
      setMessage("The bucket rejected the upload.");
      return;
    }
    form.reset();
    setMessage(`Uploaded ${file.name}.`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <Input name="file" type="file" accept="*/*" required aria-label="Choose any file" className="sm:max-w-sm" />
      <Button type="submit" disabled={pending}>
        {pending ? "Uploading…" : "Upload"}
      </Button>
      <p className="text-sm text-muted-foreground">{message || "Any file type: zip, video, audio, PDF, images, and the rest."}</p>
    </form>
  );
}
