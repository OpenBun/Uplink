"use client";

import { useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";
import { Button } from "@/components/ui/button";

export function PasskeyLoginButton() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function signIn() {
    setError("");
    setPending(true);
    try {
      const optionsResponse = await fetch("/api/auth/passkey/login", { method: "POST" });
      const options = (await optionsResponse.json()) as { success?: boolean; data?: unknown; error?: { message?: string } };
      if (!optionsResponse.ok || !options.success || !options.data) {
        setError(options.error?.message || "Could not start passkey sign-in.");
        return;
      }
      const assertion = await startAuthentication({ optionsJSON: options.data as Parameters<typeof startAuthentication>[0]["optionsJSON"] });
      const verifyResponse = await fetch("/api/auth/passkey/login/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(assertion),
      });
      const verify = (await verifyResponse.json()) as { success?: boolean; error?: { message?: string } };
      if (!verifyResponse.ok || !verify.success) {
        setError(verify.error?.message || "Could not sign in with that passkey.");
        return;
      }
      window.location.assign("/files");
    } catch (caught) {
      setError(passkeyError(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-2">
      <Button type="button" variant="outline" size="lg" className="w-full" onClick={signIn} disabled={pending}>
        {pending ? "Waiting for the passkey…" : "Sign in with a passkey"}
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

function passkeyError(error: unknown) {
  if (!(error instanceof Error)) {
    return "Could not sign in with a passkey.";
  }
  if (error.name === "NotAllowedError") {
    return "The passkey prompt was cancelled.";
  }
  if (error.name === "SecurityError" || /secure context|https/i.test(error.message)) {
    return "The browser refused. Passkey sign-in needs this site on HTTPS.";
  }
  return error.message || "Could not sign in with a passkey.";
}
