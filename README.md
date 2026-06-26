# 🔍 Job Finder Bot

Telegram bot pencari kerja Indonesia dengan LLM-powered intent classification.

## Stack

| Component | Technology |
|-----------|-----------|
| Runtime | [Bun](https://bun.sh) 1.3+ |
| Language | TypeScript |
| Framework | [Hono](https://hono.dev) (HTTP server) |
| Bot | [grammy](https://grammy.dev) (Telegram) |
| Database | bun:sqlite (built-in) |
| LLM | Xiaomi MiMo (mimo-v2.5-pro) |
| Job API | [JSearch](https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch) (RapidAPI) |

## Features

- **LLM Guardrail + Classification** — satu prompt handle guardrail (filter non-job messages) + intent detection + parameter extraction
- **JSearch Integration** — data lowongan Indonesia dari Indeed, LinkedIn, Glassdoor, dll
- **Smart Location Filtering** — lokasi spesifik pakai JSearch only, remote jobs tambah Remotive/Arbeitnow/Jobicy
- **Conversation State Machine** — multi-turn: cari → pagination → history → reset
- **Dashboard** — web UI untuk monitoring stats & top keywords
- **SQLite Storage** — search history, user sessions, statistics

## Setup

```bash
# Install Bun
curl -fsSL https://bun.sh/install | bash

# Clone & install
git clone https://github.com/syawqy/job-finder-bot.git
cd job-finder-bot
bun install

# Configure
cp .env.example .env
# Edit .env with your tokens

# Run
bun run src/index.ts
```

## Environment Variables

```env
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
RAPIDAPI_KEY=your_rapidapi_key
PORT=3004
```

## Telegram Commands

| Command | Description |
|---------|-------------|
| `/start` | Mulai bot |
| `/cari <posisi> <lokasi>` | Cari lowongan |
| `/lanjut` | Lihat hasil berikutnya |
| `/riwayat` | Riwayat pencarian |
| `/reset` | Reset percakapan |
| `/stats` | Statistik bot |

## Natural Language

Bot memahami bahasa Indonesia natural:

```
"cari developer di jakarta"
"lowongan accounting bandung"
"kerja remote"
"lanjut"
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /` | Health check + status |
| `GET /dashboard` | Web dashboard |
| `GET /api/stats` | Statistics (JSON) |
| `GET /api/history/:chatId` | User search history |

## Architecture

```
User Message (Telegram)
       │
       ▼
┌──────────────┐
│  LLM Classify │ ← Xiaomi MiMo (guardrail + intent + params)
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Conversation  │ ← State machine (idle → search → results)
│  State Machine│
└──────┬───────┘
       │ JOB_SEARCH
       ▼
┌──────────────┐
│  JSearch API  │ ← RapidAPI (data Indonesia)
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ Format & Send │ → Telegram reply
└──────────────┘
```

## License

MIT
