import { reserveUpload } from "@/lib/access";
import { fail, ok } from "@/lib/http";

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  let body: { filename?: unknown; size?: unknown; contentType?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail("VALIDATION_ERROR", "Request body must be JSON.", 400);
  }
  const filename = typeof body.filename === "string" ? body.filename : "";
  const size = typeof body.size === "number" ? body.size : Number.NaN;
  const contentType = typeof body.contentType === "string" ? body.contentType : "application/octet-stream";
  const result = await reserveUpload(token, filename, size, contentType);
  if (!result.ok) {
    return fail(result.code, result.message, result.status);
  }
  return ok({ reservationId: result.reservationId, url: result.url, headers: result.headers });
}
