import "server-only";
import { readFile, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { snapshotObjectKey } from "@/lib/backup-key";
import { chooseSnapshots } from "@/lib/backup-policy";
import { connection } from "next/server";
import { getDatabase } from "@/lib/database";
import { recordAudit } from "@/lib/database/audit";
import { getEnv } from "@/lib/config/env";
import { putObjectReplace } from "@/lib/storage/files";
import { createS3Client, safeS3Message } from "@/lib/storage/s3";

function backupLocation(env: ReturnType<typeof getEnv>) {
  const backup = env.s3BackupPrefix.endsWith("/") ? env.s3BackupPrefix : `${env.s3BackupPrefix}/`;
  if (!env.s3CoreFolder || backup.startsWith(env.s3CoreFolder)) {
    return backup;
  }
  return `${env.s3CoreFolder}${backup}`;
}

export async function createSnapshot() {
  const env = getEnv();
  const prefix = backupLocation(env);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const snapshotKey = `${prefix}snapshots/${stamp}.sqlite`;
  const latestKey = `${prefix}latest.sqlite`;
  const tmp = path.join(os.tmpdir(), `uplink-${stamp}.sqlite`);
  try {
    await getDatabase().sqlite.backup(tmp);
    const body = await readFile(tmp);
    const snapshot = await putObjectReplace({ key: snapshotKey, body, contentType: "application/octet-stream" });
    if (!snapshot.ok) {
      return snapshot;
    }
    const latest = await putObjectReplace({ key: latestKey, body, contentType: "application/octet-stream" });
    if (!latest.ok) {
      return { ok: false as const, message: `Saved ${snapshotKey}, but the latest copy failed. ${latest.message}` };
    }
  } catch (error) {
    return { ok: false as const, message: error instanceof Error ? "Could not write the SQLite snapshot." : "Could not write the SQLite snapshot." };
  } finally {
    await unlink(tmp).catch(() => undefined);
  }
  try {
    recordAudit(getDatabase().db, {
      eventType: "backup.create",
      actorType: "admin",
      actorId: env.adminEmail,
      objectKey: snapshotKey,
    });
  } catch {
    // The snapshot is already in the bucket.
  }
  await listSnapshots().catch(() => undefined);
  return { ok: true as const, key: snapshotKey };
}

export async function readSnapshot(key: string) {
  const env = getEnv();
  const objectKey = snapshotObjectKey(backupLocation(env), key);
  if (!objectKey) {
    return null;
  }
  try {
    const response = await createS3Client(env).send(
      new GetObjectCommand({ Bucket: env.s3Bucket, Key: objectKey }),
      { abortSignal: AbortSignal.timeout(20000) },
    );
    if (!response.Body) {
      return null;
    }
    return {
      name: objectKey.split("/").pop() ?? "backup.sqlite",
      body: Buffer.from(await response.Body.transformToByteArray()),
    };
  } catch {
    return null;
  }
}

export async function listSnapshots() {
  await connection();
  const env = getEnv();
  const prefix = backupLocation(env);
  const policy = {
    days: env.backupRetentionDays,
    daily: env.backupDailyLimit,
    total: env.backupRetentionCount,
  };
  try {
    const client = createS3Client(env);
    const snapshots: { key: string; size: number; modified: string | null }[] = [];
    let token: string | undefined;
    do {
      const response = await client.send(
        new ListObjectsV2Command({
          Bucket: env.s3Bucket,
          Prefix: `${prefix}snapshots/`,
          MaxKeys: 100,
          ContinuationToken: token,
        }),
        { abortSignal: AbortSignal.timeout(8000) },
      );
      for (const item of response.Contents ?? []) {
        if (item.Key && snapshotObjectKey(prefix, item.Key)) {
          snapshots.push({
            key: item.Key,
            size: item.Size ?? 0,
            modified: item.LastModified ? item.LastModified.toISOString() : null,
          });
        }
      }
      token = response.IsTruncated ? response.NextContinuationToken : undefined;
    } while (token && snapshots.length < 1000);
    const choice = chooseSnapshots(snapshots, {
      retentionDays: policy.days,
      dailyLimit: policy.daily,
      totalLimit: policy.total,
    }, Date.now());
    await Promise.all(
      choice.drop.map(async (item) => {
        try {
          await client.send(new DeleteObjectCommand({ Bucket: env.s3Bucket, Key: item.key }), {
            abortSignal: AbortSignal.timeout(8000),
          });
        } catch {
          choice.keep.push(item);
        }
      }),
    );
    choice.keep.sort((left, right) => right.key.localeCompare(left.key));
    return { ok: true as const, snapshots: choice.keep, policy };
  } catch (error) {
    return { ok: false as const, message: safeS3Message(error), policy };
  }
}
