# BranFi

BranFi is an AI-powered information filtering product built around a Telegram bot. It collects content from RSS, RSSHub and Reddit sources, filters it against user-defined prompts, generates summaries with LLMs, and delivers updates on demand or on a schedule.

This repository is a monorepo with the bot backend and the public website.

## What's Inside

- `apps/backend` — NestJS backend, Telegram bot, jobs, parsing pipeline, Prisma schema
- `apps/frontend` — Vite/React marketing site and legal pages
- `docker-compose.yml` — local PostgreSQL, Redis, RSSHub and monitoring services

## Features

- Custom information streams configured in natural language
- Source ingestion from RSS, RSSHub-supported sites and Reddit
- AI summaries, relevance scoring and follow-up chat flows
- Scheduled and on-demand digests in Telegram
- Subscription and payment flow via NOWPayments
- Multilingual landing pages and product copy

## Tech Stack

- Backend: NestJS 11, Telegraf, BullMQ, Prisma
- Frontend: React 18, Vite, Tailwind CSS, i18next
- Data: PostgreSQL 16 with pgvector, Redis
- AI: OpenAI SDK, optional Perplexity integration

## Quick Start

1. Install dependencies:

```bash
pnpm install
```

2. Create environment files from the examples:

- `cp .env.example .env`
- `cp apps/backend/.env.example apps/backend/.env`

3. Start infrastructure:

```bash
docker compose up -d postgres redis rsshub
```

4. Run database migrations:

```bash
pnpm --filter backend exec prisma migrate deploy
```

5. Start the backend:

```bash
pnpm --filter backend dev
```

6. Start the frontend:

```bash
pnpm --filter frontend dev
```

## Backend Environment Variables

Required for startup:

- `DATABASE_URL`
- `TELEGRAM_BOT_TOKEN`
- `WEBHOOK_DOMAIN`
- `OPENAI_API_KEY`
- `NOWPAYMENTS_API_KEY`
- `REDIS_HOST`
- `REDIS_PORT`

Optional but used by specific features:

- `ADMIN_CHAT_ID`
- `BOT_BASE_LINK`
- `BRANFI_PORT`
- `NODE_ENV`
- `PERPLEXITY_KEY`
- `RSSHUB_URL`
- `REDDIT_CLIENT_ID`
- `REDDIT_CLIENT_SECRET`
- `REDDIT_USER_AGENT`

## Docker Compose Variables

The root `docker-compose.yml` expects these values in the root `.env`:

- `POSTGRES_DB`
- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_PORT`
- `REDIS_PORT`
- `RSSHUB_PORT`
- `GITHUB_ACCESS_TOKEN`
- `TWITTER_AUTH_TOKEN`

## Useful Commands

```bash
pnpm build
pnpm --filter backend test
pnpm --filter backend test:e2e
pnpm --filter frontend build
```

## Open Source Notes

- Do not commit `.env`, debug dumps, or webhook payload captures.
- The backend currently requires a public `WEBHOOK_DOMAIN` because the Telegram bot is configured through webhooks.
- If you plan to publish the repository, rotate any tokens that may have appeared in git history before making it public.
