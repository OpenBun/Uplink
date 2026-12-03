import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { passkeyRelyingParty, setPasskeyChallenge } from "@/lib/auth/passkeys";
import { isSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ success: false, error: { code: "PERMISSION_DENIED", message: "Cross-origin passkey login is not allowed." } }, { status: 403 });
  }
  const party = passkeyRelyingParty();
  const options = await generateAuthenticationOptions({
    rpID: party.rpID,
    userVerification: "preferred",
  });
  await setPasskeyChallenge(options.challenge);
  return Response.json({ success: true, data: options });
}
