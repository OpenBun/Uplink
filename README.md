# Uplink

Uplink is a self-hosted door in front of one private S3-compatible bucket. People and AI agents get a folder token. They never receive the bucket access key or secret.

Use it when you want an assistant, a client, or a small script to read and upload files in one folder, while the bucket credentials stay on the server.

## Give an AI a folder, not the bucket

1. Sign in as the administrator.
2. Open Tokens and create a token for one folder, for example `clients/acme/`.
3. Point the agent at `POST {APP_URL}/api/mcp` with `Authorization: Bearer` and that token.

The agent can then:

- `search_files` to list files and folders that already exist in that folder. A query matches part of the name. A token for `clients/acme/` cannot see any other folder, and `.uplink/` stays hidden.
- `upload_file` to add a file in that folder, or in a folder under it. Pass `folder` as `invoices` or `invoices/2026`. The body is base64 and capped at 8 MB. Larger files use `POST /api/v1/files/upload` with the same token.
- `create_folder` and `delete_folder` for folders under the token folder. `delete_folder` also removes the files inside that folder. The token folder itself cannot be created, renamed, or deleted.
- `delete_file` to remove one file inside the token folder, such as `report.pdf` or `invoices/report.pdf`.

Revoke or delete the token when the job is done. Changing `MASTER_API_KEY` invalidates every token. The full token is shown once, and only its hash is stored.

## What else it is for

- **File browser.** Folders, search, download, share, and delete. Uploads accept any file type, including zip, video, audio, PDF, and images. An existing name is rejected, so an upload cannot overwrite a file.
- **Upload links.** Send someone a link that uploads into one folder, with a time limit, a file-size limit, and a maximum number of uploads. No account is required.
- **Share links.** A download link redirects to a short-lived presigned URL. The link can be revoked.
- **Sub-users.** Each person signs in with email and password and stays inside the base folder you choose. Their files, links, and tokens cannot leave that folder.
- **Passkeys.** On an HTTPS address, an account can add a passkey and sign in with it.
- **Backups.** Save the SQLite database into `.uplink/backups/`, download a snapshot, or restore one. The bucket's own encryption protects the file. Retention keeps the last 7 days, at most 8 snapshots a day, and 30 in total.
- **Docs.** The signed-in Docs page has the HTTP and MCP examples for this server.

## Run it

```bash
docker compose up -d
```

This pulls `openbun/uplink:0.1.1`. Copy `.env.example` to `.env` first. Set `APP_URL` to the origin browsers use, including the scheme and port. Set a long `ADMIN_PASSWORD`, `MASTER_API_KEY`, and `SESSION_SECRET`. Point `S3_ENDPOINT` at an address the container can reach. Set `S3_CORE_FOLDER` when Uplink should stay inside one folder of a shared bucket, for example `files/`. Leave it empty to use the whole bucket. For DigitalOcean Spaces that is the regional host, such as `https://blr1.digitaloceanspaces.com`, with `S3_FORCE_PATH_STYLE=false`. Leave `S3_PUBLIC_ENDPOINT` empty unless the browser must use a different host than the container.

The example publishes host port 3000. Change the left-hand port in `docker-compose.yml` if that port is taken.

For a local checkout without Docker: `pnpm install`, copy `.env.example` to `.env`, then `pnpm dev`.

## Bucket CORS

Browser uploads send the file straight to the bucket. The bucket has to answer the browser's preflight. Allow the gateway origin and, when other sites upload, a wildcard origin such as `https://*.abc.com`.

`https://*.abc.com` matches `https://app.abc.com` and other subdomains. It does not match `https://abc.com`. Add the apex origin on its own line when that site uploads too. The gateway origin has to be listed exactly as `APP_URL`, including `http` or `https` and the port.

```json
{
  "CORSRules": [
    {
      "AllowedOrigins": [
        "https://files.example.com",
        "https://abc.com",
        "https://*.abc.com"
      ],
      "AllowedMethods": ["GET", "PUT", "HEAD"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag", "Content-Length", "Content-Type", "Content-Disposition"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

Replace `https://files.example.com` with the `APP_URL` origin. Keep `AllowedHeaders` as `*` so every file type can send its own `Content-Type`.

Apply it on Amazon S3:

```bash
aws s3api put-bucket-cors --bucket my-private-bucket --cors-configuration file://cors.json
```

DigitalOcean Spaces takes the same JSON in the bucket's CORS settings. Do not use `*` as the only allowed origin on a private bucket.

MinIO's `MINIO_API_CORS_ALLOW_ORIGIN` accepts one exact origin. It does not accept `*.abc.com`. Use the JSON above on Amazon S3 or Spaces when a wildcard domain should upload.

## Before you expose it

- Replace every placeholder in `.env`. Do not commit `.env`.
- Serve the app over HTTPS before using passkeys or putting it on the public internet.
- Create a token per agent and per folder. Revoke it when the work ends.
- Keep the bucket private. Uplink is the only thing that should hold the access key and secret.
