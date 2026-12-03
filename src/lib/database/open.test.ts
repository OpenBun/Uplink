import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { recordAudit } from "./audit";
import { openDatabase, type OpenedDatabase } from "./open";

const opened: OpenedDatabase[] = [];

afterEach(() => {
  for (const database of opened.splice(0)) {
    database.close();
  }
});

describe("openDatabase", () => {
  it("creates a migrated database with WAL and foreign keys", () => {
    const database = openTempDatabase();
    const journalMode = database.sqlite.pragma("journal_mode", { simple: true });
    const foreignKeys = database.sqlite.pragma("foreign_keys", { simple: true });
    const tables = database.sqlite
      .prepare("select name from sqlite_master where type = 'table'")
      .all() as { name: string }[];
    const names = tables.map((table) => table.name);

    expect(journalMode).toBe("wal");
    expect(foreignKeys).toBe(1);
    expect(names).toEqual(
      expect.arrayContaining([
        "api_tokens",
        "upload_links",
        "upload_reservations",
        "download_tokens",
        "audit_logs",
        "settings",
      ]),
    );
  });

  it("rejects a reservation for an unknown upload link", () => {
    const database = openTempDatabase();
    const insert = database.sqlite.prepare(
      `insert into upload_reservations
        (id, upload_link_id, object_key, filename, status, expires_at, created_at)
       values (?, ?, ?, ?, ?, ?, ?)`,
    );
    expect(() => insert.run("res-1", "missing-link", "docs/a.txt", "a.txt", "reserved", 1, 1)).toThrow();
  });

  it("records an audit event without storing a secret", () => {
    const database = openTempDatabase();
    recordAudit(database.db, {
      eventType: "auth.login",
      actorType: "admin",
    });
    const row = database.sqlite.prepare("select event_type, metadata from audit_logs").get() as {
      event_type: string;
      metadata: string | null;
    };
    expect(row.event_type).toBe("auth.login");
    expect(row.metadata).toBeNull();
  });
});

function openTempDatabase() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "gateway-"));
  const database = openDatabase(path.join(directory, "database.sqlite"));
  opened.push(database);
  return database;
}
