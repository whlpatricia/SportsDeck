# SportsDeck

SportsDeck is a sports fan hub for following football matches, league standings, and community discussion in one place. The app combines match data, team pages, discussion threads, polls, moderation tools, and AI-assisted digests to create a single-page experience for sports fans. It currently follows the Premier League.

## Features

- Match center with fixtures, results, scores, venues, and match-specific pages.
- League standings and team data synced from the football data API.
- Discussion threads with tags, filtering, comments, post history, and match-linked threads.
- User accounts with email/password login, Google login support, profile pages, follows, followers, and favorite teams.
- Polls on posts with one vote per user per poll.
- AI-generated daily digests and sentiment data for discussions.
- Admin moderation flows for reports, hidden content, bans, unbans, and appeals.

## Tech Stack

- Next.js 16 with React 19 and TypeScript
- Material UI and Tailwind CSS
- Prisma ORM with PostgreSQL
- JWT authentication and Google OAuth
- Gemini API for AI-generated summaries and moderation support
- Docker Compose for the production stack
- Caddy as the reverse proxy

## Setup

Install dependencies:

```bash
npm install
```

Create an environment file:

```bash
cp .env.example .env
```

Update `.env` with local values for:

- `DATABASE_URL`
- `JWT_SECRET`
- `GOOGLE_CLIENT_ID`
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID`
- `GEMINI_API_KEY`
- `FOOTBALL_DATA_API_KEY`

For local development without Docker, point `DATABASE_URL` at a reachable PostgreSQL database, then run:

```bash
npx prisma generate
npx prisma db push
npm run seed
npm run dev
```

Open `http://localhost:3000`.

## Docker

The production stack is defined in `docker-compose.yml` and includes:

- `db`: PostgreSQL 15
- `web`: production Next.js app built from the `runner` Dockerfile target
- `seed`: one-off data import and sync job
- `caddy`: reverse proxy for HTTP/HTTPS traffic

Start the app:

```bash
./start.sh
```

Import seed and synced sports data:

```bash
./import-data.sh
```

Stop the app:

```bash
./stop.sh
```

For development with Docker, use:

```bash
docker compose -f docker-compose.dev.yml up --build
```

The development stack exposes the app on `http://localhost:3000` and PostgreSQL on port `5432`.

## Database

SportsDeck uses PostgreSQL through Prisma. The schema is in `prisma/schema.prisma` and models users, follows, teams, leagues, matches, discussion threads, posts, post history, polls, votes, reports, and appeals.

Initial data is loaded by `scripts/seed.ts`, which creates the system/admin users, required tags, and the daily digest thread. `import-data.sh` also runs the sync scripts for league data, match threads, and daily digests.
