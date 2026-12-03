import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { clearPasskeyChallenge, findPasskey, passkeyCredential, passkeyRelyingParty, passkeySession, readPasskeyChallenge, touchPasskeyCounter } from "@/lib/auth/passkeys";
import { setSessionCookie } from "@/lib/auth/session";
import { recordAudit } from "@/lib/database/audit";
import { getDatabase } from "@/lib/database";
import { isSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ success: false, error: { code: "PERMISSION_DENIED", message: "Cross-origin passkey login is not allowed." } }, { status: 403 });
  }
  const challenge = await readPasskeyChallenge();
  await clearPasskeyChallenge();
  if (!challenge) {
    return Response.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Start passkey sign-in again." } }, { status: 400 });
  }
  let body: AuthenticationResponseJSON;
  try {
    body = (await request.json()) as AuthenticationResponseJSON;
  } catch {
    return Response.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Request body must be JSON." } }, { status: 400 });
  }
  const credentialId = typeof body?.id === "string" ? body.id : "";
  const row = credentialId ? findPasskey(credentialId) : null;
  if (!row) {
    return Response.json({ success: false, error: { code: "INVALID_CREDENTIALS", message: "This passkey is not registered." } }, { status: 401 });
  }
  const party = passkeyRelyingParty();
  try {
    const verification = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge: challenge,
      expectedOrigin: party.origin,
      expectedRPID: party.rpID,
      credential: passkeyCredential(row),
    });
    if (!verification.verified) {
      return Response.json({ success: false, error: { code: "INVALID_CREDENTIALS", message: "That passkey could not be verified." } }, { status: 401 });
    }
    touchPasskeyCounter(row.id, verification.authenticationInfo.newCounter);
  } catch {
    return Response.json({ success: false, error: { code: "INVALID_CREDENTIALS", message: "That passkey could not be verified." } }, { status: 401 });
  }
  const actor = passkeySession(row);
  if (!actor) {
    return Response.json({ success: false, error: { code: "INVALID_CREDENTIALS", message: "This passkey is no longer linked to an account." } }, { status: 401 });
  }
  await setSessionCookie(actor);
  try {
    recordAudit(getDatabase().db, { eventType: "auth.passkey_login", actorType: actor.role, actorId: actor.sub });
  } catch {
    // The session is already set.
  }
  return Response.json({ success: true, data: {} });
}
