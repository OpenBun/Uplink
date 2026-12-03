import { completeUpload } from "@/lib/access";
import { fail, ok } from "@/lib/http";

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  let body: { reservationId?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail("VALIDATION_ERROR", "Request body must be JSON.", 400);
  }
  const reservationId = typeof body.reservationId === "string" ? body.reservationId : "";
  const result = await completeUpload(token, reservationId);
  if (!result.ok) {
    return fail(result.code, result.message, result.status);
  }
  return ok({ key: result.key });
}
