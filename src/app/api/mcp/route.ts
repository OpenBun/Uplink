import { authenticateApiToken } from "@/lib/access";
import { bearer, fail } from "@/lib/http";
import { searchPrefix } from "@/lib/storage/files";
import { uploadWithBearer } from "@/lib/uploads";

const tools = [
  {
    name: "search_files",
    description: "List files that already exist inside this token's folder. An optional query matches the file name. Results never leave the token folder.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Part of the file name. Omit it to list the folder." },
      },
    },
  },
  {
    name: "upload_file",
    description: "Upload a file into the folder this token is allowed to use.",
    inputSchema: {
      type: "object",
      properties: {
        filename: { type: "string" },
        content_base64: { type: "string" },
      },
      required: ["filename", "content_base64"],
    },
  },
];

export async function POST(request: Request) {
  let body: { id?: unknown; method?: unknown; params?: { name?: unknown; arguments?: Record<string, unknown> } };
  try {
    body = await request.json();
  } catch {
    return fail("VALIDATION_ERROR", "Request body must be JSON.", 400);
  }
  if (body.method === "initialize") {
    return rpc(body.id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "uplink", version: "0.1.0" },
    });
  }
  if (body.method === "tools/list") {
    return rpc(body.id, { tools });
  }
  if (body.method === "tools/call" && body.params?.name === "search_files") {
    const token = authenticateApiToken(bearer(request));
    if (!token) {
      return rpc(body.id, { content: [{ type: "text", text: "That token is not valid." }], isError: true });
    }
    const query = typeof body.params.arguments?.query === "string" ? body.params.arguments.query : "";
    const found = await searchPrefix(token.prefix, query);
    if (!found.ok) {
      return rpc(body.id, { content: [{ type: "text", text: found.message }], isError: true });
    }
    const files = found.files.map((file) => ({ key: file.key, size: file.size }));
    return rpc(body.id, { content: [{ type: "text", text: JSON.stringify({ files }) }] });
  }
  if (body.method === "tools/call" && body.params?.name === "upload_file") {
    const filename = typeof body.params.arguments?.filename === "string" ? body.params.arguments.filename : "";
    const encoded = typeof body.params.arguments?.content_base64 === "string" ? body.params.arguments.content_base64 : "";
    const bytes = Buffer.from(encoded, "base64");
    if (bytes.length > 8 * 1024 * 1024) {
      return rpc(body.id, { content: [{ type: "text", text: "MCP uploads are limited to 8 MB. Use the HTTP upload API for larger files." }], isError: true });
    }
    const saved = await uploadWithBearer(request, filename, bytes, "application/octet-stream");
    return rpc(body.id, {
      content: [{ type: "text", text: saved.ok ? `Uploaded ${saved.key}` : saved.message }],
      isError: !saved.ok,
    });
  }
  return rpc(body.id, { content: [{ type: "text", text: "Unknown method." }], isError: true });
}

function rpc(id: unknown, result: unknown) {
  return Response.json({ jsonrpc: "2.0", id: id ?? null, result });
}
