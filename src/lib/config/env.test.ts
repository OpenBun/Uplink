import { describe, expect, it } from "vitest";
import { ConfigError, parseEnv } from "./env";

const validEnv = {
  APP_NAME: "Private File Gateway",
  APP_URL: "http://localhost:3000",
  NODE_ENV: "test",
  ADMIN_EMAIL: "admin@example.com",
  ADMIN_PASSWORD: "change-this-password",
  MASTER_API_KEY: "m".repeat(32),
  DATABASE_PATH: "./data/database.sqlite",
  S3_ENDPOINT: "http://127.0.0.1:9000",
  S3_REGION: "us-east-1",
  S3_BUCKET: "gateway-bucket",
  S3_ACCESS_KEY_ID: "access-key",
  S3_SECRET_ACCESS_KEY: "secret-key",
  S3_FORCE_PATH_STYLE: "true",
  S3_BACKUP_PREFIX: ".uplink/backups/",
  BACKUP_INTERVAL_MINUTES: "15",
  BACKUP_RETENTION_DAYS: "7",
  BACKUP_DAILY_LIMIT: "8",
  BACKUP_RETENTION_COUNT: "30",
  MAX_UPLOAD_SIZE_MB: "500",
  SESSION_SECRET: "s".repeat(32),
};

describe("parseEnv", () => {
  it("accepts a complete configuration", () => {
    const env = parseEnv(validEnv);
    expect(env.appName).toBe("Private File Gateway");
    expect(env.s3ForcePathStyle).toBe(true);
    expect(env.backupIntervalMinutes).toBe(15);
    expect(env.maxUploadSizeMb).toBe(500);
    expect(env.s3CoreFolder).toBe("");
  });

  it("keeps the app inside one bucket folder", () => {
    expect(parseEnv({ ...validEnv, S3_CORE_FOLDER: "files" }).s3CoreFolder).toBe("files/");
    expect(() => parseEnv({ ...validEnv, S3_CORE_FOLDER: ".uplink" })).toThrow(/S3_CORE_FOLDER/);
  });

  it("names missing variables and omits secret values", () => {
    const source = { ...validEnv, SESSION_SECRET: "short", S3_SECRET_ACCESS_KEY: undefined };
    expect(() => parseEnv(source)).toThrow(ConfigError);
    try {
      parseEnv(source);
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      const message = error instanceof Error ? error.message : "";
      expect(message).toContain("SESSION_SECRET");
      expect(message).toContain("S3_SECRET_ACCESS_KEY");
      expect(message).not.toContain("secret-key");
      expect(message).not.toContain("short");
    }
  });

  it("rejects a backup prefix outside the reserved namespace", () => {
    expect(() => parseEnv({ ...validEnv, S3_BACKUP_PREFIX: "uploads/" })).toThrow(
      /S3_BACKUP_PREFIX must stay under \.uplink\//,
    );
  });

  it("rejects a bucket name taken from a path", () => {
    expect(() => parseEnv({ ...validEnv, S3_BUCKET: "/rootbucket" })).toThrow(/S3_BUCKET/);
  });
});
