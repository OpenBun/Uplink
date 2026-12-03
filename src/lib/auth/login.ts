import "server-only";
import { getEnv } from "@/lib/config/env";
import { recordAudit } from "@/lib/database/audit";
import { getDatabase } from "@/lib/database";
import { log } from "@/lib/log";
import { credentialsMatch, normalizeEmail } from "./credentials";
import { clearSessionCookie, setSessionCookie } from "./session";
import { authenticateUser } from "@/lib/users";

const MAX_EMAIL_LENGTH = 320;
const MAX_PASSWORD_LENGTH = 200;

export async function loginAdmin(email: string, password: string) {
  if (!withinLimits(email, password)) {
    return { ok: false as const };
  }

  const env = getEnv();
  const matched = credentialsMatch(
    { email, password },
    { email: env.adminEmail, password: env.adminPassword },
  );

  if (!matched) {
    const user = authenticateUser(email, password);
    if (!user) {
      safeAudit("auth.login_failed");
      log("info", "auth.login_failed");
      return { ok: false as const };
    }
    await setSessionCookie({ role: "user", sub: user.email, uid: user.id, prefix: user.folderPrefix });
    safeAudit("auth.login");
    log("info", "auth.login");
    return { ok: true as const };
  }

  await setSessionCookie({ role: "admin", sub: normalizeEmail(env.adminEmail) });
  safeAudit("auth.login");
  log("info", "auth.login");
  return { ok: true as const };
}

export async function logoutAdmin() {
  await clearSessionCookie();
  safeAudit("auth.logout");
  log("info", "auth.logout");
}

function withinLimits(email: string, password: string) {
  return (
    email.length > 0 &&
    password.length > 0 &&
    email.length <= MAX_EMAIL_LENGTH &&
    password.length <= MAX_PASSWORD_LENGTH
  );
}

function safeAudit(eventType: string) {
  try {
    recordAudit(getDatabase().db, {
      eventType,
      actorType: "admin",
    });
  } catch (error) {
    log("error", "audit.failed", {
      eventType,
      error: error instanceof Error ? error.name : "Error",
    });
  }
}
