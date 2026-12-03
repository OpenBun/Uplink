import { z } from "zod";
import { normalizeFolderPrefix } from "@/lib/storage/keys";

const ENV_KEYS = {
  appName: "APP_NAME",
  appUrl: "APP_URL",
  nodeEnv: "NODE_ENV",
  adminEmail: "ADMIN_EMAIL",
  adminPassword: "ADMIN_PASSWORD",
  masterApiKey: "MASTER_API_KEY",
  databasePath: "DATABASE_PATH",
  s3Endpoint: "S3_ENDPOINT",
  s3Region: "S3_REGION",
  s3Bucket: "S3_BUCKET",
  s3CoreFolder: "S3_CORE_FOLDER",
  s3AccessKeyId: "S3_ACCESS_KEY_ID",
  s3SecretAccessKey: "S3_SECRET_ACCESS_KEY",
  s3ForcePathStyle: "S3_FORCE_PATH_STYLE",
  s3PublicEndpoint: "S3_PUBLIC_ENDPOINT",
  s3BackupPrefix: "S3_BACKUP_PREFIX",
  backupIntervalMinutes: "BACKUP_INTERVAL_MINUTES",
  backupRetentionDays: "BACKUP_RETENTION_DAYS",
  backupDailyLimit: "BACKUP_DAILY_LIMIT",
  backupRetentionCount: "BACKUP_RETENTION_COUNT",
  maxUploadSizeMb: "MAX_UPLOAD_SIZE_MB",
  sessionSecret: "SESSION_SECRET",
} as const;

function isHttpUrlOrEmpty(value: string) {
  if (!value) {
    return true;
  }
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function boundedInt(label: string, min: number, max: number) {
  return z
    .string()
    .regex(/^\d+$/, `${label} must be a whole number`)
    .transform((value) => Number(value))
    .refine((value) => value >= min && value <= max, {
      message: `${label} must be between ${min} and ${max}`,
    });
}

const envSchema = z.object({
  appName: z.string().trim().min(1).max(80),
  appUrl: z.url(),
  nodeEnv: z.enum(["development", "production", "test"]),
  adminEmail: z.email(),
  adminPassword: z.string().min(12),
  masterApiKey: z.string().min(32),
  databasePath: z.string().min(1),
  s3Endpoint: z.url(),
  s3Region: z.string().trim().min(1),
  s3Bucket: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/, "S3_BUCKET must be a bucket name"),
  s3CoreFolder: z
    .string()
    .trim()
    .refine((value) => value === "" || normalizeFolderPrefix(value) !== null, {
      message: "S3_CORE_FOLDER must be a folder path",
    })
    .transform((value) => (value ? (normalizeFolderPrefix(value) ?? "") : "")),
  s3AccessKeyId: z.string().min(1),
  s3SecretAccessKey: z.string().min(1),
  s3ForcePathStyle: z.enum(["true", "false"]).transform((value) => value === "true"),
  s3PublicEndpoint: z.string().trim().refine(isHttpUrlOrEmpty, {
    message: "S3_PUBLIC_ENDPOINT must be an http(s) URL",
  }),
  s3BackupPrefix: z
    .string()
    .min(1)
    .refine((value) => value.startsWith(".uplink/") && !value.includes("..") && !value.includes("\\"), {
      message: "S3_BACKUP_PREFIX must stay under .uplink/",
    }),
  backupIntervalMinutes: boundedInt("BACKUP_INTERVAL_MINUTES", 1, 1440),
  backupRetentionDays: boundedInt("BACKUP_RETENTION_DAYS", 1, 90),
  backupDailyLimit: boundedInt("BACKUP_DAILY_LIMIT", 1, 96),
  backupRetentionCount: boundedInt("BACKUP_RETENTION_COUNT", 1, 1000),
  maxUploadSizeMb: boundedInt("MAX_UPLOAD_SIZE_MB", 1, 5000),
  sessionSecret: z.string().min(32),
});

export type Env = z.infer<typeof envSchema>;

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = envSchema.safeParse({
    appName: source.APP_NAME,
    appUrl: source.APP_URL,
    nodeEnv: source.NODE_ENV,
    adminEmail: source.ADMIN_EMAIL,
    adminPassword: source.ADMIN_PASSWORD,
    masterApiKey: source.MASTER_API_KEY,
    databasePath: source.DATABASE_PATH,
    s3Endpoint: source.S3_ENDPOINT,
    s3Region: source.S3_REGION,
    s3Bucket: source.S3_BUCKET,
    s3CoreFolder: source.S3_CORE_FOLDER ?? "",
    s3AccessKeyId: source.S3_ACCESS_KEY_ID,
    s3SecretAccessKey: source.S3_SECRET_ACCESS_KEY,
    s3ForcePathStyle: source.S3_FORCE_PATH_STYLE,
    s3PublicEndpoint: source.S3_PUBLIC_ENDPOINT ?? "",
    s3BackupPrefix: source.S3_BACKUP_PREFIX,
    backupIntervalMinutes: source.BACKUP_INTERVAL_MINUTES,
    backupRetentionDays: source.BACKUP_RETENTION_DAYS,
    backupDailyLimit: source.BACKUP_DAILY_LIMIT,
    backupRetentionCount: source.BACKUP_RETENTION_COUNT,
    maxUploadSizeMb: source.MAX_UPLOAD_SIZE_MB,
    sessionSecret: source.SESSION_SECRET,
  });

  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => {
      const key = String(issue.path[0] ?? "environment");
      const label = key in ENV_KEYS ? ENV_KEYS[key as keyof typeof ENV_KEYS] : key;
      return `${label}: ${issue.message}`;
    });
    throw new ConfigError(`Invalid environment configuration. ${details.join("; ")}`);
  }

  return parsed.data;
}

let cached: Env | null = null;

export function getEnv(): Env {
  if (!cached) {
    cached = parseEnv(process.env);
  }
  return cached;
}
