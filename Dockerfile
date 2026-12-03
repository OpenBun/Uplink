FROM node:26-bookworm-slim AS base
RUN npm install -g pnpm@10.26.0

FROM base AS deps
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 \
    NODE_OPTIONS=--max-old-space-size=768 \
    APP_NAME="Uplink" \
    APP_URL=http://127.0.0.1:3477 \
    NODE_ENV=production \
    ADMIN_EMAIL=build@example.com \
    ADMIN_PASSWORD=build-only-password \
    MASTER_API_KEY=build-only-master-key-not-used-0001 \
    DATABASE_PATH=/tmp/build.sqlite \
    S3_ENDPOINT=http://127.0.0.1:9 \
    S3_REGION=us-east-1 \
    S3_BUCKET=build-bucket \
    S3_ACCESS_KEY_ID=build \
    S3_SECRET_ACCESS_KEY=build \
    S3_FORCE_PATH_STYLE=true \
    S3_BACKUP_PREFIX=.uplink/backups/ \
    BACKUP_INTERVAL_MINUTES=15 \
    BACKUP_RETENTION_DAYS=7 \
    BACKUP_DAILY_LIMIT=8 \
    BACKUP_RETENTION_COUNT=30 \
    MAX_UPLOAD_SIZE_MB=500 \
    SESSION_SECRET=build-only-session-secret-not-used-01
RUN pnpm build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
  && apt-get install -y --no-install-recommends util-linux \
  && rm -rf /var/lib/apt/lists/* \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 --ingroup nodejs nextjs
COPY --from=build /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/drizzle ./drizzle
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh && mkdir -p /app/data && chown nextjs:nodejs /app/data
EXPOSE 3000
ENTRYPOINT ["/entrypoint.sh"]
