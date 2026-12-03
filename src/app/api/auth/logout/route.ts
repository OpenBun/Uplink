import { logoutAdmin } from "@/lib/auth/login";
import { isSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json(
      {
        success: false,
        error: {
          code: "PERMISSION_DENIED",
          message: "Cross-origin logout is not allowed.",
        },
      },
      { status: 403 },
    );
  }

  await logoutAdmin();
  return Response.json({ success: true, data: {} });
}
