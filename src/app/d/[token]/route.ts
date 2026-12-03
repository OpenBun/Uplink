import { findDownload } from "@/lib/access";
import { presignDownload } from "@/lib/storage/files";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const link = findDownload(token);
  if (!link) {
    return new Response("This download link is not available.", { status: 404, headers: { "content-type": "text/plain" } });
  }
  const signed = await presignDownload(link.objectKey);
  if (!signed.ok) {
    return new Response(signed.message, { status: 404, headers: { "content-type": "text/plain" } });
  }
  return Response.redirect(signed.url);
}
