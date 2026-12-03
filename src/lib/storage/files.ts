import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { recordAudit } from "@/lib/database/audit";
import { getDatabase } from "@/lib/database";
import { getEnv } from "@/lib/config/env";
import { childName, isReservedKey, normalizeObjectKey } from "./keys";
import { createS3Client, safeS3Message } from "./s3";

function hiddenKey(key: string) {
  return isReservedKey(key, getEnv().s3CoreFolder);
}

const PAGE_SIZE = 20;
const DOWNLOAD_SECONDS = 300;

export type ListedFolder = { name: string; prefix: string };
export type ListedFile = { name: string; key: string; size: number; modified: string | null };

export async function listFolder(input: { prefix: string; query: string; cursor?: string }) {
  const env = getEnv();
  const client = createS3Client(env);
  try {
    const response = await client.send(
      new ListObjectsV2Command({
        Bucket: env.s3Bucket,
        Prefix: input.prefix || undefined,
        Delimiter: "/",
        MaxKeys: PAGE_SIZE,
        ContinuationToken: input.cursor || undefined,
      }),
      { abortSignal: AbortSignal.timeout(8000) },
    );
    const needle = input.query.trim().toLowerCase();
    const folders: ListedFolder[] = [];
    for (const item of response.CommonPrefixes ?? []) {
      const prefix = item.Prefix ?? "";
      if (!prefix || hiddenKey(prefix) || !prefix.startsWith(input.prefix)) {
        continue;
      }
      const name = childName(input.prefix, prefix);
      if (!name || (needle && !name.toLowerCase().includes(needle))) {
        continue;
      }
      folders.push({ name, prefix });
    }
    const files: ListedFile[] = [];
    for (const item of response.Contents ?? []) {
      const key = item.Key ?? "";
      if (!key || key === input.prefix || key.endsWith("/") || hiddenKey(key) || !key.startsWith(input.prefix)) {
        continue;
      }
      const name = childName(input.prefix, key);
      if (!name || (needle && !name.toLowerCase().includes(needle))) {
        continue;
      }
      files.push({
        name,
        key,
        size: item.Size ?? 0,
        modified: item.LastModified ? item.LastModified.toISOString() : null,
      });
    }
    folders.sort((left, right) => left.name.localeCompare(right.name));
    files.sort((left, right) => left.name.localeCompare(right.name));
    return {
      ok: true as const,
      folders,
      files,
      nextCursor: response.IsTruncated ? (response.NextContinuationToken ?? null) : null,
    };
  } catch (error) {
    return { ok: false as const, message: safeS3Message(error) };
  }
}

export async function searchPrefix(prefix: string, query: string) {
  if (!prefix.endsWith("/")) {
    return { ok: false as const, message: "This token has no folder." };
  }
  const env = getEnv();
  const client = createS3Client(env);
  const needle = query.trim().toLowerCase().slice(0, 200);
  const files: ListedFile[] = [];
  const folders: string[] = [];
  let token: string | undefined;
  let pages = 0;
  try {
    do {
      const response = await client.send(
        new ListObjectsV2Command({
          Bucket: env.s3Bucket,
          Prefix: prefix,
          MaxKeys: 100,
          ContinuationToken: token,
        }),
        { abortSignal: AbortSignal.timeout(8000) },
      );
      for (const item of response.Contents ?? []) {
        const key = item.Key ?? "";
        if (!key || hiddenKey(key) || !key.startsWith(prefix) || key === prefix) {
          continue;
        }
        if (key.endsWith("/")) {
          const folderName = key.slice(prefix.length);
          if (folderName && (!needle || folderName.toLowerCase().includes(needle)) && folders.length < 50) {
            folders.push(key);
          }
          continue;
        }
        const name = key.slice(prefix.length);
        if (!name || (needle && !name.toLowerCase().includes(needle))) {
          continue;
        }
        files.push({
          name,
          key,
          size: item.Size ?? 0,
          modified: item.LastModified ? item.LastModified.toISOString() : null,
        });
        if (files.length >= 50) {
          break;
        }
      }
      token = response.IsTruncated ? response.NextContinuationToken : undefined;
      pages += 1;
    } while (token && files.length < 50 && pages < 10);
    return { ok: true as const, files, folders };
  } catch (error) {
    return { ok: false as const, message: safeS3Message(error) };
  }
}

export async function presignDownload(key: string) {
  const objectKey = normalizeObjectKey(key);
  if (!objectKey || hiddenKey(objectKey)) {
    return { ok: false as const, message: "That file is not available." };
  }
  const env = getEnv();
  try {
    await headObject(env, objectKey);
    const url = await getSignedUrl(
      createS3Client(env, { browser: true }),
      new GetObjectCommand({ Bucket: env.s3Bucket, Key: objectKey }),
      { expiresIn: DOWNLOAD_SECONDS },
    );
    return { ok: true as const, url };
  } catch (error) {
    if (statusOf(error) === 404 || errorName(error) === "NotFound" || errorName(error) === "NoSuchKey") {
      return { ok: false as const, message: "File not found." };
    }
    return { ok: false as const, message: safeS3Message(error) };
  }
}

export async function deleteStoredObject(key: string, actor?: { actorType: string; actorId: string }) {
  const objectKey = normalizeObjectKey(key);
  if (!objectKey || hiddenKey(objectKey)) {
    return { ok: false as const, message: "That file is not available." };
  }
  const env = getEnv();
  const client = createS3Client(env);
  try {
    await assertObject(client, env.s3Bucket, objectKey);
    await client.send(new DeleteObjectCommand({ Bucket: env.s3Bucket, Key: objectKey }), {
      abortSignal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    if (statusOf(error) === 404 || errorName(error) === "NotFound" || errorName(error) === "NoSuchKey") {
      return { ok: false as const, message: "File not found." };
    }
    return { ok: false as const, message: safeS3Message(error) };
  }
  try {
    recordAudit(getDatabase().db, {
      eventType: "file.delete",
      actorType: actor?.actorType ?? "admin",
      actorId: actor?.actorId ?? env.adminEmail,
      objectKey,
    });
  } catch {
    // The object is already gone. A failed audit row should not undo that.
  }
  return { ok: true as const };
}

export async function deleteStoredPrefix(prefix: string) {
  if (!prefix.endsWith("/") || hiddenKey(prefix)) {
    return { ok: false as const, message: "That folder is not available." };
  }
  const env = getEnv();
  const client = createS3Client(env);
  let removed = 0;
  let token: string | undefined;
  let pages = 0;
  let seen = false;
  try {
    do {
      const response = await client.send(
        new ListObjectsV2Command({
          Bucket: env.s3Bucket,
          Prefix: prefix,
          MaxKeys: 100,
          ContinuationToken: token,
        }),
        { abortSignal: AbortSignal.timeout(8000) },
      );
      for (const item of response.Contents ?? []) {
        const key = item.Key ?? "";
        if (!key.startsWith(prefix)) {
          continue;
        }
        seen = true;
        await client.send(new DeleteObjectCommand({ Bucket: env.s3Bucket, Key: key }), {
          abortSignal: AbortSignal.timeout(8000),
        });
        removed += 1;
      }
      token = response.IsTruncated ? response.NextContinuationToken : undefined;
      pages += 1;
    } while (token && pages < 10);
  } catch (error) {
    return { ok: false as const, message: safeS3Message(error), removed };
  }
  if (!seen) {
    return { ok: false as const, message: "Folder not found." };
  }
  return { ok: true as const, removed, pending: Boolean(token) };
}

export async function statObject(key: string) {
  const objectKey = normalizeObjectKey(key);
  if (!objectKey || hiddenKey(objectKey)) {
    return { ok: false as const, missing: false, message: "That file is not available." };
  }
  try {
    const response = await headObject(getEnv(), objectKey);
    return { ok: true as const, size: response.ContentLength ?? 0 };
  } catch (error) {
    if (isMissing(error)) {
      return { ok: false as const, missing: true, message: "File not found." };
    }
    return { ok: false as const, missing: false, message: safeS3Message(error) };
  }
}

export async function presignUpload(input: { key: string; contentType: string }) {
  const objectKey = normalizeObjectKey(input.key);
  if (!objectKey || hiddenKey(objectKey)) {
    return { ok: false as const, message: "That file is not available." };
  }
  const env = getEnv();
  const contentType = input.contentType || "application/octet-stream";
  try {
    const url = await getSignedUrl(
      createS3Client(env, { browser: true }),
      new PutObjectCommand({ Bucket: env.s3Bucket, Key: objectKey, ContentType: contentType }),
      { expiresIn: DOWNLOAD_SECONDS },
    );
    return { ok: true as const, url, contentType, key: objectKey };
  } catch (error) {
    return { ok: false as const, message: safeS3Message(error) };
  }
}

export async function putObject(input: { key: string; body: Buffer; contentType: string }) {
  const objectKey = normalizeObjectKey(input.key);
  if (!objectKey || hiddenKey(objectKey)) {
    return { ok: false as const, code: "VALIDATION_ERROR" as const, message: "That file is not available." };
  }
  const env = getEnv();
  try {
    await createS3Client(env).send(
      new PutObjectCommand({
        Bucket: env.s3Bucket,
        Key: objectKey,
        Body: input.body,
        ContentType: input.contentType || "application/octet-stream",
        IfNoneMatch: "*",
      }),
      { abortSignal: AbortSignal.timeout(20000) },
    );
    return { ok: true as const, key: objectKey };
  } catch (error) {
    if (isExists(error)) {
      return { ok: false as const, code: "OBJECT_EXISTS" as const, message: "A file with that name already exists." };
    }
    return { ok: false as const, code: "UPLOAD_FAILED" as const, message: safeS3Message(error) };
  }
}

export async function putObjectReplace(input: { key: string; body: Buffer; contentType: string }) {
  const env = getEnv();
  try {
    await createS3Client(env).send(
      new PutObjectCommand({
        Bucket: env.s3Bucket,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType || "application/octet-stream",
      }),
      { abortSignal: AbortSignal.timeout(20000) },
    );
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: safeS3Message(error) };
  }
}

async function headObject(env: ReturnType<typeof getEnv>, key: string) {
  return createS3Client(env).send(new HeadObjectCommand({ Bucket: env.s3Bucket, Key: key }), {
    abortSignal: AbortSignal.timeout(8000),
  });
}

async function assertObject(client: S3Client, bucket: string, key: string) {
  await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }), {
    abortSignal: AbortSignal.timeout(8000),
  });
}

function errorName(error: unknown) {
  return error instanceof Error ? error.name : "";
}

function isMissing(error: unknown) {
  return statusOf(error) === 404 || errorName(error) === "NotFound" || errorName(error) === "NoSuchKey";
}

function isExists(error: unknown) {
  return statusOf(error) === 412 || errorName(error) === "PreconditionFailed";
}

function statusOf(error: unknown) {
  if (typeof error === "object" && error && "$metadata" in error) {
    const metadata = (error as { $metadata?: { httpStatusCode?: number } }).$metadata;
    return metadata?.httpStatusCode;
  }
  return undefined;
}
