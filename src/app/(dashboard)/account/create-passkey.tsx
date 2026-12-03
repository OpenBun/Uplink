"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import { Button } from "@/components/ui/button";

export function CreatePasskeyButton() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function create() {
    setError("");
    setPending(true);
    try {
      const optionsResponse = await fetch("/api/auth/passkey/register", { method: "POST" });
      const options = (await optionsResponse.json()) as { success?: boolean; data?: unknown; error?: { message?: string } };
      if (!optionsResponse.ok || !options.success || !options.data) {
        setError(options.error?.message || "Could not start passkey setup.");
        return;
      }
      const attestation = await startRegistration({ optionsJSON: options.data as Parameters<typeof startRegistration>[0]["optionsJSON"] });
      const verifyResponse = await fetch("/api/auth/passkey/register/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(attestation),
      });
      const verify = (await verifyResponse.json()) as { success?: boolean; error?: { message?: string } };
      if (!verifyResponse.ok || !verify.success) {
        setError(verify.error?.message || "Could not save the passkey.");
        return;
      }
      router.refresh();
    } catch (caught) {
      setError(passkeyError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      <Button type="button" onClick={create} disabled={pending}>
        {pending ? "Waiting for the passkey…" : "Create passkey"}
      </Button>
      {error ? <p className="max-w-sm text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

function passkeyError(error: unknown) {
  if (!(error instanceof Error)) {
    return "Could not create the passkey.";
  }
  if (error.name === "NotAllowedError") {
    return "The passkey prompt was cancelled.";
  }
  if (error.name === "SecurityError" || /secure context|https/i.test(error.message)) {
    return "The browser refused. Open this site over HTTPS, then create the passkey again.";
  }
  return error.message || "Could not create the passkey.";
}
