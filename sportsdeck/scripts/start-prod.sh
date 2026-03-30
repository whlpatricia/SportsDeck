#!/bin/sh
set -e

# Ensure we are in the app directory
cd /app

echo "--- STARTING PRODUCTION INITIALIZATION ---"

# 1. Generate Prisma Client
echo "Generating Prisma Client..."
npx prisma generate

# 2. Sync database schema (schema-only; data is imported separately via import-data.sh)
echo "Pushing database schema..."
npx prisma db push --accept-data-loss

# 3. Start the background cron jobs
echo "Starting background cron jobs..."
(npm run cron &)
(npm run digest &)
(npm run threads &)

# 4. Start the production server
echo "Starting Next.js server on port ${PORT:-3000}..."
node server.js
