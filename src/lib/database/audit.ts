import { randomUUID } from "node:crypto";
import type { OpenedDatabase } from "./open";
import { auditLogs } from "./schema";

type AuditEntry = {
  eventType: string;
  actorType: string;
  actorId?: string | null;
  objectKey?: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
};

export function recordAudit(db: OpenedDatabase["db"], entry: AuditEntry) {
  db.insert(auditLogs)
    .values({
      id: randomUUID(),
      eventType: entry.eventType,
      actorType: entry.actorType,
      actorId: entry.actorId ?? null,
      objectKey: entry.objectKey ?? null,
      ipAddress: entry.ipAddress ?? null,
      metadata: entry.metadata ? JSON.stringify(entry.metadata) : null,
      createdAt: Date.now(),
    })
    .run();
}
