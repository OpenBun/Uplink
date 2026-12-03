import { createAgentFolder, deleteAgentFile, deleteAgentFolder } from "@/lib/agent-files";
import { authenticateApiToken } from "@/lib/access";
import { bearer, fail } from "@/lib/http";
import { searchPrefix } from "@/lib/storage/files";
import { uploadWithBearer } from "@/lib/uploads";

const tools = [
  {
    name: "search_files",
    description: "List files and folders that already exist inside this token's folder. An optional query matches the name. Results never leave the token folder.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Part of a file or folder name. Omit it to list the folder." },
      },
    },
  },
  {
    name: "upload_file",
    description: "Upload a file into this token's folder, or into a folder under it. The token folder itself cannot be renamed.",
    inputSchema: {
      type: "object",
      properties: {
        filename: { type: "string", description: "File name. A relative path such as invoices/report.pdf uploads into that folder under the token folder." },
        content_base64: { type: "string" },
        folder: { type: "string", description: "Optional folder under the token folder, such as invoices or invoices/2026. Omit it to upload into the token folder." },
      },
      required: ["filename", "content_base64"],
    },
  },
  {
    name: "create_folder",
    description: "Create a folder under this token's folder. The token folder itself cannot be created or changed.",
    inputSchema: {
      type: "object",
      properties: {
        folder: { type: "string", description: "Folder under the token folder, such as invoices or invoices/2026." },
      },
      required: ["folder"],
    },
  },
  {
    name: "delete_file",
    description: "Delete one file inside this token's folder. This cannot delete a folder.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "File inside the token folder, such as report.pdf or invoices/report.pdf." },
      },
      required: ["path"],
    },
  },
  {
    name: "delete_folder",
    description: "Delete a folder under this token's folder, including the files inside it. The token folder itself cannot be deleted.",
    inputSchema: {
      type: "object",
      properties: {
        folder: { type: "string", description: "Folder under the token folder, such as invoices or invoices/2026." },
      },
      required: ["folder"],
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
  if (body.method === "tools/call") {
    const name = body.params?.name;
    const args = body.params?.arguments ?? {};
    const token = authenticateApiToken(bearer(request));
    if (!token) {
      return rpc(body.id, { content: [{ type: "text", text: "That token is not valid." }], isError: true });
    }
    if (!token.prefix.endsWith("/")) {
      return rpc(body.id, { content: [{ type: "text", text: "This token has no folder." }], isError: true });
    }
    if (name === "search_files") {
      const query = typeof args.query === "string" ? args.query : "";
      const found = await searchPrefix(token.prefix, query);
      if (!found.ok) {
        return rpc(body.id, { content: [{ type: "text", text: found.message }], isError: true });
      }
      const files = found.files.map((file) => ({ key: file.key, size: file.size }));
      return rpc(body.id, { content: [{ type: "text", text: JSON.stringify({ files, folders: found.folders }) }] });
    }
    if (name === "upload_file") {
      const filename = typeof args.filename === "string" ? args.filename : "";
      const encoded = typeof args.content_base64 === "string" ? args.content_base64 : "";
      const folder = typeof args.folder === "string" ? args.folder : "";
      const bytes = Buffer.from(encoded, "base64");
      if (bytes.length > 8 * 1024 * 1024) {
        return rpc(body.id, { content: [{ type: "text", text: "MCP uploads are limited to 8 MB. Use the HTTP upload API for larger files." }], isError: true });
      }
      const saved = await uploadWithBearer(request, filename, bytes, "application/octet-stream", folder);
      return rpc(body.id, {
        content: [{ type: "text", text: saved.ok ? `Uploaded ${saved.key}` : saved.message }],
        isError: !saved.ok,
      });
    }
    if (name === "create_folder") {
      const folder = typeof args.folder === "string" ? args.folder : "";
      const created = await createAgentFolder(token, folder);
      return rpc(body.id, {
        content: [{ type: "text", text: created.ok ? `Created ${created.folder}` : created.message }],
        isError: !created.ok,
      });
    }
    if (name === "delete_file") {
      const path = typeof args.path === "string" ? args.path : "";
      const removed = await deleteAgentFile(token, path);
      return rpc(body.id, {
        content: [{ type: "text", text: removed.ok ? `Deleted ${path}` : removed.message }],
        isError: !removed.ok,
      });
    }
    if (name === "delete_folder") {
      const folder = typeof args.folder === "string" ? args.folder : "";
      const removed = await deleteAgentFolder(token, folder);
      const text = !removed.ok
        ? removed.message
        : removed.pending
          ? `Deleted ${removed.removed} objects in ${folder}. Call delete_folder again to finish.`
          : `Deleted ${folder}`;
      return rpc(body.id, { content: [{ type: "text", text }], isError: !removed.ok });
    }
  }
  return rpc(body.id, { content: [{ type: "text", text: "Unknown method." }], isError: true });
}

function rpc(id: unknown, result: unknown) {
  return Response.json({ jsonrpc: "2.0", id: id ?? null, result });
}
