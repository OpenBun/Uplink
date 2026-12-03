#!/bin/sh
set -e
mkdir -p /app/data
chown nextjs:nodejs /app/data
exec runuser -u nextjs -- node server.js
