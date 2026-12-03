import { getEnv } from "@/lib/config/env";
import { getDatabase } from "@/lib/database";
import { log } from "@/lib/log";

export function bootstrap() {
  const env = getEnv();
  log("info", "app.starting", { nodeEnv: env.nodeEnv });
  getDatabase();
  log("info", "app.ready");
}
