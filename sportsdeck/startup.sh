#!/bin/bash

# Exit on error
set -e

echo "--- Starting SportsDeck initialization ---"

# 1. Install dependencies
echo "Installing npm packages..."
npm install

# 2. Database Setup
# We use db push for initial setup to ensure the schema matches schema.prisma exactly
echo "Setting up database schema..."
npx prisma generate
npx prisma db push

# 3. Seed basic data
# Creates System user, Superadmin, and mandatory tags/megathreads
echo "Seeding initial system data..."
npm run seed

# 4. Fetch sports API data
# Populates leagues, teams, and matches from the external API (Premier League)
echo "Fetching sports data from external API..."
npm run sync

# 5. Initialize match threads
# Creates discussion threads for all matches imported in the previous step
echo "Creating match threads..."
npm run sync-threads

# 6. Generate initial digest
# Creates the first AI-generated daily digest based on current data
echo "Generating initial AI digest..."
npm run sync-digest

echo "--- Initialization complete! ---"
echo "You can now start the application with 'npm run dev' or start the background services with 'npm run cron', 'npm run threads', and 'npm run digest'."
