import { generateRegistrationOptions } from "@simplewebauthn/server";
import { getActor } from "@/lib/auth/session";
import { credentialDescriptors, passkeyRelyingParty, passkeyUserBytes, setPasskeyChallenge } from "@/lib/auth/passkeys";
import { isSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ success: false, error: { code: "PERMISSION_DENIED", message: "Cross-origin passkey setup is not allowed." } }, { status: 403 });
  }
  const actor = await getActor();
  if (!actor) {
    return Response.json({ success: false, error: { code: "UNAUTHENTICATED", message: "Sign in before creating a passkey." } }, { status: 401 });
  }
  const party = passkeyRelyingParty();
  const options = await generateRegistrationOptions({
    rpName: party.rpName,
    rpID: party.rpID,
    userName: actor.email,
    userDisplayName: actor.email,
    userID: passkeyUserBytes(actor),
    attestationType: "none",
    excludeCredentials: credentialDescriptors(actor),
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  });
  await setPasskeyChallenge(options.challenge);
  return Response.json({ success: true, data: options });
}
