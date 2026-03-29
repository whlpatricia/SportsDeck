#!/bin/sh
set -e

# Ensure we are in the app directory
cd /app

echo "--- STARTING PRODUCTION INITIALIZATION ---"

# 1. Generate Prisma Client
echo "Generating Prisma Client..."
npx prisma generate

# 2. Sync database schema
# If this fails because the DB isn't ready, the script exits and Railway restarts.
echo "Pushing database schema..."
npx prisma db push --accept-data-loss

# 3. Seed and Sync (only if not already done)
echo "Running seed and sync..."
npm run seed || echo "Seed skipped or already exists."
npm run sync || echo "Sync skipped or already exists."
npm run sync-threads || echo "Threads sync skipped."
npm run sync-digest || echo "Digest sync skipped."

# 4. Start the background cron jobs
echo "Starting background cron jobs..."
(npm run cron &)
(npm run digest &)
(npm run threads &)

# 5. Start the production server
echo "Starting Next.js server on port ${PORT:-3000}..."
node server.js
