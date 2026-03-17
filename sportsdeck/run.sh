#!/bin/bash

echo "--- Starting SportsDeck Services ---"

# Function to kill all background processes on exit
cleanup() {
    echo "Stopping all services..."
    kill $(jobs -p)
    exit
}

# Trap SIGINT (Ctrl+C) and SIGTERM
trap cleanup SIGINT SIGTERM

# 1. Start the main cron job (Sports API sync)
echo "Starting background cron: API Sync..."
npm run cron &

# 2. Start the match threads cron job
echo "Starting background cron: Match Threads..."
npm run threads &

# 3. Start the AI digest cron job
echo "Starting background cron: AI Digest..."
npm run digest &

# 4. Start the backend server (development mode)
echo "Starting Next.js development server..."
npm run dev

# Wait for all processes to finish (though npm run dev is blocking)
wait
