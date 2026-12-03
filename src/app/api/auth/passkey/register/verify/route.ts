import { verifyRegistrationResponse } from "@simplewebauthn/server";
import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { clearPasskeyChallenge, passkeyRelyingParty, readPasskeyChallenge, savePasskey } from "@/lib/auth/passkeys";
import { getActor } from "@/lib/auth/session";
import { recordAudit } from "@/lib/database/audit";
import { getDatabase } from "@/lib/database";
import { isSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ success: false, error: { code: "PERMISSION_DENIED", message: "Cross-origin passkey setup is not allowed." } }, { status: 403 });
  }
  const actor = await getActor();
  const challenge = await readPasskeyChallenge();
  await clearPasskeyChallenge();
  if (!actor || !challenge) {
    return Response.json({ success: false, error: { code: "UNAUTHENTICATED", message: "Start passkey setup again." } }, { status: 401 });
  }
  let body: RegistrationResponseJSON;
  try {
    body = (await request.json()) as RegistrationResponseJSON;
  } catch {
    return Response.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Request body must be JSON." } }, { status: 400 });
  }
  const party = passkeyRelyingParty();
  try {
    const verification = await verifyRegistrationResponse({
      response: body,
      expectedChallenge: challenge,
      expectedOrigin: party.origin,
      expectedRPID: party.rpID,
    });
    if (!verification.verified) {
      return Response.json({ success: false, error: { code: "VALIDATION_ERROR", message: "That passkey could not be verified." } }, { status: 400 });
    }
    const credential = verification.registrationInfo.credential;
    savePasskey({
      actor,
      credentialId: credential.id,
      publicKey: credential.publicKey,
      counter: credential.counter,
      transports: credential.transports,
    });
  } catch {
    return Response.json({ success: false, error: { code: "VALIDATION_ERROR", message: "That passkey could not be saved." } }, { status: 400 });
  }
  try {
    recordAudit(getDatabase().db, { eventType: "passkey.create", actorType: actor.role, actorId: actor.email });
  } catch {
    // The passkey row is already saved.
  }
  return Response.json({ success: true, data: {} });
}
