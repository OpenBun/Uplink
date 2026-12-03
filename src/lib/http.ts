export function ok(data: unknown, status = 200) {
  return Response.json({ success: true, data }, { status });
}

export function fail(code: string, message: string, status: number) {
  return Response.json({ success: false, error: { code, message } }, { status });
}

export function bearer(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1] ?? "";
}
