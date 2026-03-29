# Deployment Guide

## 1. Local Development (Docker)
To run the application locally with hot-reloading:

1.  Make sure you have Docker and Docker Compose installed.
2.  Copy `.env.example` to `.env` (if not already done) and update values.
3.  Run the development setup:
    ```bash
    docker compose -f docker-compose.dev.yml up --build
    ```
4.  The app will be available at `http://localhost:3000`.

## 2. Production (Self-Hosted with HTTPS)
To deploy on a VPS using Docker and Caddy:

1.  Update `DOMAIN` and `CADDY_EMAIL` in your `.env`.
2.  Run the production setup:
    ```bash
    docker compose up -d --build
    ```
3.  Caddy will automatically provision SSL certificates for your domain.

## 3. Vercel Deployment
Vercel is a serverless platform and does not run Docker containers. Follow these steps:

### Database Setup
1.  Create a PostgreSQL database (e.g., using **Vercel Postgres**, **Supabase**, or **Neon**).
2.  Get the Connection String (DATABASE_URL).

### Vercel Project Config
1.  Push your code to GitHub/GitLab/Bitbucket.
2.  Import the project into Vercel.
3.  Add all environment variables from `.env` to the Vercel dashboard.
    - **Note:** For Vercel, `DATABASE_URL` must be the external connection string for your Postgres provider.
4.  Vercel will automatically detect Next.js and build the project.
5.  HTTPS is handled automatically by Vercel.

### Database Migrations on Vercel
Add a `postinstall` script to `package.json` or run it via Vercel's build command to ensure the database schema is up to date:
```bash
npx prisma generate && npx prisma db push
```
(Note: `db push` is recommended for prototypes; for production with existing data, use `prisma migrate deploy`).
