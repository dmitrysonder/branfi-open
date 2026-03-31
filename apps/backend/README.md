# Branfi

**Branfi** is an AI-powered personal news assistant delivered through Telegram.  
It collects articles from your favourite sources, summarizes them with OpenAI, and sends concise, relevant digests on a schedule that suits you.

## ✨ Key Features

• **Personalised topics** – create any number of topics and fine-tune them with your own instructions.  
• **Pluggable sources** – add RSS feeds, Reddit communities or direct article links; Branfi will parse, clean and store the content.  
• **AI summarisation & scoring** – articles are vector-embedded with pgvector and summarised by the OpenAI Chat API.  
• **Digest delivery** – receive daily or weekly digests, on-demand or on schedule, right in Telegram.  
• **Multi-language UI** – current Russian / English localisation.  
• **Chat with Branfi** – continue the conversation, ask follow-up questions or request a custom analysis.

## 🚀 Tech Stack

| Layer            | Technology |
|------------------|------------|
| Framework        | NestJS 11  |
| Bot              | Telegraf   |
| AI               | OpenAI Chat API, tiktoken |
| Database         | PostgreSQL 16 + pgvector (via Prisma) |
| Caching / queues | Redis 8 + BullMQ |
| Background jobs  | @nestjs/bullmq, @nestjs/schedule |

## 📁 Project Structure (simplified)

```
src/
  ai/          ↳ OpenAI integration & tools
  bot/         ↳ Telegram bot, menus, state machine
  parsing/     ↳ Content parsers (RSS, Reddit, raw HTML)
  content/     ↳ Article storage & summarisation
  sources/     ↳ Source management (CRUD)
  users/       ↳ User & topics management
  jobs/        ↳ Queue definitions and types
  db/          ↳ Prisma client & module
  redis/       ↳ Redis client & helpers
```

## 🏃‍♂️ Quick Start

1. **Clone & install**
   ```bash
   git clone https://github.com/<your-org>/branfi.git
   cd branfi
   npm i
   ```

2. **Create an environment file**  
   Copy `.env.example` (see variables below) and fill in your secrets.

3. **Spin up Postgres & Redis** (with pgvector extension)  
   ```bash
   docker compose up -d
   ```

4. **Run migrations & seed (optional)**
   ```bash
   npx prisma migrate deploy   # production
   # or
   npx prisma migrate dev      # local dev
   ```

5. **Start the bot**
   ```bash
   npm run start:dev
   ```
   Visit `https://t.me/<YOUR_BOT_USERNAME>` and send `/start`.

## ⚙️ Environment Variables

| Name | Description |
|------|-------------|
| `OPENAI_API_KEY`     | Your OpenAI secret key |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token from @BotFather |
| `WEBHOOK_DOMAIN`     | Public HTTPS domain used for Telegram webhooks |
| `POSTGRES_HOST` / `POSTGRES_PORT` / `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | PostgreSQL connection settings |
| `REDIS_HOST` / `REDIS_PORT` | Redis connection settings |
| `NODE_ENV` | `development` \| `production` |

## 🛠 Useful NPM Scripts

| Script | Purpose |
|--------|---------|
| `npm run start:dev` | Start Nest in watch mode |
| `npm run lint`      | ESLint + Prettier |
| `npm run test`      | Run unit tests with Jest |
| `npm run test:e2e`  | End-to-end tests |
| `npm run build`     | Compile TypeScript to `dist/` |


## 🧪 Tests

End-to-end tests live under `test/`. Use a separate database when running tests:
```bash
npm run test:e2e
```

## 📄 License

This project is licensed under the MIT License.  
© {{YEAR}} Branfi authors.

## 🤝 Contributing

PRs and issues are welcome! Please open a discussion first if you plan to introduce large changes.

1. Fork the repo & create a feature branch.
2. Run `npm run lint && npm run test`.
3. Submit a pull request describing your changes.

---

Made with ❤️ & ☕ using NestJS.
