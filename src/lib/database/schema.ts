import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const apiTokens = sqliteTable(
  "api_tokens",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    permissions: text("permissions").notNull(),
    folderPrefix: text("folder_prefix"),
    expiresAt: integer("expires_at"),
    revokedAt: integer("revoked_at"),
    lastUsedAt: integer("last_used_at"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("api_tokens_expires_at_idx").on(table.expiresAt)],
);

export const uploadLinks = sqliteTable(
  "upload_links",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    name: text("name"),
    destinationPrefix: text("destination_prefix").notNull(),
    filename: text("filename"),
    expiresAt: integer("expires_at").notNull(),
    maxUploads: integer("max_uploads").notNull(),
    uploadCount: integer("upload_count").notNull().default(0),
    maxFileSize: integer("max_file_size").notNull(),
    maxTotalSize: integer("max_total_size"),
    allowedExtensions: text("allowed_extensions"),
    passwordHash: text("password_hash"),
    status: text("status").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("upload_links_status_idx").on(table.status)],
);

export const uploadReservations = sqliteTable(
  "upload_reservations",
  {
    id: text("id").primaryKey(),
    uploadLinkId: text("upload_link_id")
      .notNull()
      .references(() => uploadLinks.id),
    objectKey: text("object_key").notNull(),
    filename: text("filename").notNull(),
    fileSize: integer("file_size"),
    status: text("status").notNull(),
    expiresAt: integer("expires_at").notNull(),
    createdAt: integer("created_at").notNull(),
    completedAt: integer("completed_at"),
  },
  (table) => [
    index("upload_reservations_link_idx").on(table.uploadLinkId),
    index("upload_reservations_status_idx").on(table.status),
  ],
);

export const downloadTokens = sqliteTable("download_tokens", {
  id: text("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  objectKey: text("object_key").notNull(),
  expiresAt: integer("expires_at").notNull(),
  revokedAt: integer("revoked_at"),
  createdAt: integer("created_at").notNull(),
});

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    eventType: text("event_type").notNull(),
    actorType: text("actor_type").notNull(),
    actorId: text("actor_id"),
    objectKey: text("object_key"),
    ipAddress: text("ip_address"),
    metadata: text("metadata"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("audit_logs_created_at_idx").on(table.createdAt),
    index("audit_logs_event_type_idx").on(table.eventType),
  ],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const passkeys = sqliteTable("passkeys", {
  id: text("id").primaryKey(),
  credentialId: text("credential_id").notNull().unique(),
  publicKey: text("public_key").notNull(),
  counter: integer("counter").notNull(),
  transports: text("transports"),
  userId: text("user_id"),
  email: text("email").notNull(),
  role: text("role").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  folderPrefix: text("folder_prefix").notNull(),
  createdAt: integer("created_at").notNull(),
});
