import { getActor } from "@/lib/auth/session";
import { getEnv } from "@/lib/config/env";
import { presignDownload } from "@/lib/storage/files";
import { resolveObjectKey } from "@/lib/storage/keys";

export async function GET(request: Request) {
  const actor = await getActor();
  if (!actor) {
    return Response.redirect(new URL("/login", getEnv().appUrl));
  }
  const key = resolveObjectKey(actor.prefix, new URL(request.url).searchParams.get("key") ?? "");
  if (!key) {
    return new Response("That file is not available.", { status: 404 });
  }
  const result = await presignDownload(key);
  if (!result.ok) {
    return new Response(result.message, { status: result.message === "File not found." ? 404 : 400 });
  }
  return Response.redirect(result.url);
}
