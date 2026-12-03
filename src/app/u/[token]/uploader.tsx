"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Uploader({ token }: { token: string }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("file");
    if (!(file instanceof File) || file.size < 1) {
      setMessage("Choose a file.");
      return;
    }
    setPending(true);
    setMessage("Preparing the upload…");
    const reserved = await fetch(`/api/u/${token}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ filename: file.name, size: file.size, contentType: file.type || "application/octet-stream" }),
    });
    const reservation = await reserved.json();
    if (!reservation.success) {
      setPending(false);
      setMessage(reservation.error?.message ?? "Could not start the upload.");
      return;
    }
    setMessage("Uploading…");
    const sent = await fetch(reservation.data.url, {
      method: "PUT",
      headers: reservation.data.headers,
      body: file,
    });
    if (!sent.ok) {
      setPending(false);
      setMessage("The bucket rejected the upload.");
      return;
    }
    const finished = await fetch(`/api/u/${token}/complete`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reservationId: reservation.data.reservationId }),
    });
    const result = await finished.json();
    setPending(false);
    setMessage(result.success ? "Uploaded." : (result.error?.message ?? "The upload did not finish."));
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 grid gap-3">
      <Input name="file" type="file" accept="*/*" required aria-label="Choose any file" />
      <p className="text-sm text-muted-foreground">Any file type, including zip, video, audio, PDF, and images.</p>
      <Button type="submit" disabled={pending}>
        {pending ? "Uploading…" : "Upload"}
      </Button>
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
    </form>
  );
}
