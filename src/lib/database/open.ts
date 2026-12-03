import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export function openDatabase(databasePath: string, migrationsFolder = defaultMigrationsFolder()) {
  const absolutePath = path.resolve(databasePath);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });

  const sqlite = new Database(absolutePath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");

  const integrity = sqlite.pragma("integrity_check", { simple: true });
  if (integrity !== "ok") {
    sqlite.close();
    throw new Error("SQLite integrity check failed");
  }

  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder });

  const journalMode = sqlite.pragma("journal_mode", { simple: true });
  const foreignKeys = sqlite.pragma("foreign_keys", { simple: true });
  if (journalMode !== "wal" || foreignKeys !== 1) {
    sqlite.close();
    throw new Error("SQLite failed to enable WAL mode and foreign keys");
  }

  return {
    sqlite,
    db,
    close() {
      sqlite.close();
    },
  };
}

export type OpenedDatabase = ReturnType<typeof openDatabase>;

function defaultMigrationsFolder() {
  return path.join(process.cwd(), "drizzle", "migrations");
}
