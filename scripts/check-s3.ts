import { ConfigError, getEnv } from "../src/lib/config/env";
import { checkBucket, createS3Client } from "../src/lib/storage/s3";

async function main() {
  const env = getEnv();
  const result = await checkBucket(createS3Client(env), env.s3Bucket);

  if (!result.ok) {
    console.error(result.message);
    process.exit(1);
  }

  console.log(`Connected to bucket ${env.s3Bucket}.`);
}

main().catch((error: unknown) => {
  if (error instanceof ConfigError) {
    console.error(error.message);
  } else {
    const name = error instanceof Error ? error.name : "Error";
    console.error(`Could not reach the bucket (${name}).`);
  }
  process.exit(1);
});
