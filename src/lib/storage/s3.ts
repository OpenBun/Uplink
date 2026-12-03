import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import type { Env } from "@/lib/config/env";

export function createS3Client(env: Env, options?: { browser?: boolean }) {
  const endpoint = options?.browser && env.s3PublicEndpoint ? env.s3PublicEndpoint : env.s3Endpoint;
  return new S3Client({
    region: env.s3Region,
    endpoint,
    forcePathStyle: env.s3ForcePathStyle,
    // Amazon S3 accepts the SDK's default checksum headers. DigitalOcean
    // Spaces, MinIO, and most other S3 stores reject them.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: env.s3AccessKeyId,
      secretAccessKey: env.s3SecretAccessKey,
    },
  });
}

export function safeS3Message(error: unknown) {
  const name = error instanceof Error && /^[A-Za-z][A-Za-z0-9_]*$/.test(error.name) ? error.name : "Error";
  return `Could not reach the bucket (${name}).`;
}

export async function checkBucket(client: S3Client, bucket: string) {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }), {
      abortSignal: AbortSignal.timeout(5000),
    });
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: safeS3Message(error) };
  }
}
