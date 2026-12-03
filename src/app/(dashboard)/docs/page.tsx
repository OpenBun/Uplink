import { Suspense } from "react";
import { connection } from "next/server";
import { getEnv } from "@/lib/config/env";

export const instant = false;

export default function DocsPage() {
  return (
    <Suspense fallback={<p className="px-6 py-10 text-sm text-muted-foreground">Loading docs…</p>}>
      <Docs />
    </Suspense>
  );
}

async function Docs() {
  await connection();
  const { appUrl, maxUploadSizeMb } = getEnv();
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <nav className="flex gap-2 overflow-x-auto text-sm">
        <a className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground" href="#api">
          API
        </a>
        <a className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground" href="#upload-links">
          Upload links
        </a>
        <a className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground" href="#mcp">
          MCP
        </a>
      </nav>
      <article className="grid gap-10">
        <header>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Reference</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Docs</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Tokens and upload links never receive bucket credentials. Every JSON response is <code>{"{ success, data }"}</code> or{" "}
            <code>{"{ success: false, error: { code, message } }"}</code>.
          </p>
        </header>

        <section id="api" className="grid gap-4">
          <h2 className="text-xl font-semibold tracking-tight">API</h2>
          <Endpoint method="POST" path="/api/v1/files/upload" text="Upload a file with a folder token. Send Authorization: Bearer and a multipart field named file." />
          <Example
            title="Upload"
            code={`curl -X POST ${appUrl}/api/v1/files/upload \\
  -H "Authorization: Bearer TOKEN" \\
  -F "file=@notes.txt"`}
          />
          <Example
            title="Success"
            code={`{
  "success": true,
  "data": { "key": "notes/notes.txt" }
}`}
          />
          <p className="text-sm text-muted-foreground">
            A second upload of the same name returns <code>OBJECT_EXISTS</code>. Files larger than {maxUploadSizeMb} MB are rejected. The token only writes inside its folder.
          </p>
          <Endpoint method="GET" path="/api/health" text="Public status. Returns database and bucket reachability, without the bucket name." />
          <Endpoint method="GET" path="/api/files/download?key=" text="Signed download for a signed-in user. The key must sit inside that user's folder." />
        </section>

        <section id="upload-links" className="grid gap-4">
          <h2 className="text-xl font-semibold tracking-tight">Upload links</h2>
          <Endpoint method="POST" path="/api/u/:token" text="Reserve a presigned upload. JSON body: filename, size, contentType." />
          <Example
            title="Reserve"
            code={`curl -X POST ${appUrl}/api/u/TOKEN \\
  -H "Content-Type: application/json" \\
  -d '{"filename":"photo.jpg","size":2048,"contentType":"image/jpeg"}'`}
          />
          <p className="text-sm text-muted-foreground">
            Put the file bytes to the returned URL, then call <code>POST /api/u/:token/complete</code> with <code>{"{ reservationId }"}</code>. The reservation lasts 15 minutes. The presigned URL lasts 5 minutes.
          </p>
          <Endpoint method="GET" path="/d/:token" text="Redirects to a short-lived presigned download for a share link." />
        </section>

        <section id="mcp" className="grid gap-4">
          <h2 className="text-xl font-semibold tracking-tight">MCP</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            <code>POST {appUrl}/api/mcp</code> speaks JSON-RPC 2.0 with the same bearer token. Protocol version 2024-11-05.
          </p>
          <div className="panel">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Method</th>
                  <th className="px-4 py-3 font-medium">What it does</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="px-4 py-3 font-mono text-xs">initialize</td>
                  <td className="px-4 py-3 text-muted-foreground">Returns the server name and tool capability.</td>
                </tr>
                <tr className="border-b">
                  <td className="px-4 py-3 font-mono text-xs">tools/list</td>
                  <td className="px-4 py-3 text-muted-foreground">Lists search_files, upload_file, create_folder, delete_file, and delete_folder.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs">tools/call</td>
                  <td className="px-4 py-3 text-muted-foreground">search_files lists the token folder. upload_file sends filename and content_base64, capped at 8 MB, with an optional folder. create_folder and delete_folder work only under the token folder. delete_file removes one file. The token folder itself cannot be deleted.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <Example
            title="Search through MCP"
            code={`curl -X POST ${appUrl}/api/mcp \\
  -H "Authorization: Bearer TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "search_files",
      "arguments": { "query": "notes" }
    }
  }'`}
          />
          <Example
            title="Upload through MCP"
            code={`curl -X POST ${appUrl}/api/mcp \\
  -H "Authorization: Bearer TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "upload_file",
      "arguments": { "filename": "invoices/notes.txt", "content_base64": "aGVsbG8=" }
    }
  }'`}
          />
          <Example
            title="Create a folder through MCP"
            code={`curl -X POST ${appUrl}/api/mcp \\
  -H "Authorization: Bearer TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "create_folder",
      "arguments": { "folder": "invoices" }
    }
  }'`}
          />
          <Example
            title="Delete a file or folder through MCP"
            code={`curl -X POST ${appUrl}/api/mcp \\
  -H "Authorization: Bearer TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "delete_file",
      "arguments": { "path": "invoices/notes.txt" }
    }
  }'

curl -X POST ${appUrl}/api/mcp \\
  -H "Authorization: Bearer TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/call",
    "params": {
      "name": "delete_folder",
      "arguments": { "folder": "invoices" }
    }
  }'`}
          />
        </section>
      </article>
    </main>
  );
}

function Endpoint({ method, path, text }: { method: string; path: string; text: string }) {
  return (
    <div className="panel flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:gap-4">
      <span className="w-fit rounded-md bg-primary px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary-foreground">{method}</span>
      <div>
        <p className="font-mono text-sm">{path}</p>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}

function Example({ title, code }: { title: string; code: string }) {
  return (
    <figure className="overflow-hidden rounded-2xl bg-sidebar text-sidebar-foreground shadow-[0_18px_40px_-28px_oklch(0.2_0.05_265/0.8)]">
      <figcaption className="border-b border-sidebar-border px-4 py-2 text-xs uppercase tracking-[0.14em] text-sidebar-foreground/60">{title}</figcaption>
      <pre className="overflow-x-auto p-4 text-[13px] leading-6">
        <code>{code}</code>
      </pre>
    </figure>
  );
}
