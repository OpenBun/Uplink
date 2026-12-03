import "server-only";
import fs from "node:fs";
import path from "node:path";
import { getEnv } from "@/lib/config/env";
import { log } from "@/lib/log";
import { openDatabase, type OpenedDatabase } from "./open";

let opened: OpenedDatabase | null = null;

export function getDatabase() {
  if (!opened) {
    opened = openDatabase(getEnv().databasePath);
    log("info", "database.ready");
  }
  return opened;
}

export function replaceDatabaseFile(sourcePath: string) {
  const dest = path.resolve(getEnv().databasePath);
  if (opened) {
    opened.sqlite.pragma("wal_checkpoint(TRUNCATE)");
  }
  const staging = `${dest}.restore`;
  fs.copyFileSync(sourcePath, staging);
  if (opened) {
    opened.close();
    opened = null;
  }
  fs.rmSync(`${dest}-wal`, { force: true });
  fs.rmSync(`${dest}-shm`, { force: true });
  fs.renameSync(staging, dest);
  getDatabase();
}
