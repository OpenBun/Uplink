import { getEnv } from "@/lib/config/env";
import { getDatabase } from "@/lib/database";
import { checkBucket, createS3Client } from "@/lib/storage/s3";

export async function GET() {
  try {
    getDatabase();
  } catch {
    return Response.json(
      {
        success: false,
        error: {
          code: "DATABASE_ERROR",
          message: "Application is not ready.",
        },
      },
      { status: 503 },
    );
  }

  let storage: "ok" | "error" = "error";
  try {
    const env = getEnv();
    const result = await checkBucket(createS3Client(env), env.s3Bucket);
    storage = result.ok ? "ok" : "error";
  } catch {
    storage = "error";
  }

  return Response.json({
    success: true,
    data: {
      database: "ok",
      s3: storage,
    },
  });
}
