import { describe, expect, it } from "vitest";
import type { Env } from "@/lib/config/env";
import { createS3Client, safeS3Message } from "./s3";

describe("safeS3Message", () => {
  it("keeps the error name and drops the message", () => {
    const secret = "bucket-secret-value";
    const error = new Error(`request failed for ${secret}`);
    error.name = "NotFound";
    const message = safeS3Message(error);
    expect(message).toBe("Could not reach the bucket (NotFound).");
    expect(message).not.toContain(secret);
  });

  it("uses a generic name when the error name is unsafe", () => {
    const error = new Error("boom");
    error.name = "Bad Name";
    expect(safeS3Message(error)).toBe("Could not reach the bucket (Error).");
  });
});

describe("createS3Client", () => {
  it("uses virtual-hosted addresses for Amazon S3 and Spaces", async () => {
    const client = createS3Client(storageEnv("https://nyc3.digitaloceanspaces.com", "nyc3", false));
    expect(await readSetting(client.config.forcePathStyle)).toBe(false);
    expect(await client.config.region()).toBe("nyc3");
    expect(await client.config.requestChecksumCalculation()).toBe("WHEN_REQUIRED");
    expect(await client.config.responseChecksumValidation()).toBe("WHEN_REQUIRED");
    client.destroy();
  });

  it("uses path-style addresses for a self-hosted endpoint", async () => {
    const client = createS3Client(storageEnv("http://127.0.0.1:9000", "us-east-1", true));
    expect(await readSetting(client.config.forcePathStyle)).toBe(true);
    expect(await client.config.region()).toBe("us-east-1");
    client.destroy();
  });
});

async function readSetting(value: unknown) {
  if (typeof value === "function") {
    return value();
  }
  return value;
}

function storageEnv(endpoint: string, region: string, pathStyle: boolean): Env {
  return {
    s3Endpoint: endpoint,
    s3Region: region,
    s3ForcePathStyle: pathStyle,
    s3AccessKeyId: "access-key",
    s3SecretAccessKey: "secret-key",
  } as Env;
}
