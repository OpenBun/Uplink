import fs from "node:fs";
import Database from "better-sqlite3";

export function sqliteSnapshotError(filePath: string) {
  let sqlite: Database.Database | null = null;
  try {
    const header = Buffer.alloc(16);
    const fd = fs.openSync(filePath, "r");
    fs.readSync(fd, header, 0, 16, 0);
    fs.closeSync(fd);
    if (!header.equals(Buffer.from("SQLite format 3\0"))) {
      return "That file is not a SQLite database.";
    }
    sqlite = new Database(filePath, { readonly: true, fileMustExist: true });
    const integrity = sqlite.pragma("integrity_check", { simple: true });
    if (integrity !== "ok") {
      return "That SQLite file failed its integrity check.";
    }
    const row = sqlite.prepare("SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = 'settings'").get();
    if (!row) {
      return "That SQLite file is not an Uplink backup.";
    }
    return null;
  } catch {
    return "That file is not a SQLite database.";
  } finally {
    sqlite?.close();
  }
}
