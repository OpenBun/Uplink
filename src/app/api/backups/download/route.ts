import { readSnapshot } from "@/lib/backup";
import { getActor } from "@/lib/auth/session";
import { getEnv } from "@/lib/config/env";

export async function GET(request: Request) {
  const actor = await getActor();
  if (!actor) {
    return Response.redirect(new URL("/login", getEnv().appUrl));
  }
  if (actor.role !== "admin") {
    return new Response("Not available.", { status: 403 });
  }
  const key = new URL(request.url).searchParams.get("key") ?? "";
  const file = await readSnapshot(key);
  if (!file) {
    return new Response("Not available.", { status: 404 });
  }
  return new Response(new Uint8Array(file.body), {
    headers: {
      "Content-Type": "application/vnd.sqlite3",
      "Content-Disposition": `attachment; filename="${file.name}"`,
    },
  });
}
