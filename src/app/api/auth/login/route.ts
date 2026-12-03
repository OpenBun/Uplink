import { loginAdmin } from "@/lib/auth/login";
import { isSameOrigin } from "@/lib/security/origin";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json(
      {
        success: false,
        error: {
          code: "PERMISSION_DENIED",
          message: "Cross-origin login is not allowed.",
        },
      },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request body must be JSON.",
        },
      },
      { status: 400 },
    );
  }

  const email = readString(body, "email");
  const password = readString(body, "password");
  const result = await loginAdmin(email, password);
  if (!result.ok) {
    return Response.json(
      {
        success: false,
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password.",
        },
      },
      { status: 401 },
    );
  }

  return Response.json({ success: true, data: {} });
}

function readString(body: unknown, key: string) {
  if (!body || typeof body !== "object" || !(key in body)) {
    return "";
  }
  const value = (body as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}
