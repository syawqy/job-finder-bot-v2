# 🔍 Job Finder Bot

Bot Telegram untuk mencari lowongan kerja di Indonesia. Menggunakan LLM untuk memahami pesan natural dalam bahasa Indonesia dan JSearch API untuk data lowongan dari berbagai job board.

## Fitur

- **Pemahaman Bahasa Natural** — cukup ketik seperti bicara: "cari developer di jakarta"
- **LLM Guardrail** — otomatis tolak pesan yang tidak terkait pencarian kerja
- **Multi-Provider LLM** — mendukung OpenAI, Groq, Together, Mistral, Ollama, Xiaomi MiMo, dan provider OpenAI-compatible lainnya
- **Data Indonesia** — lowongan dari Indeed, LinkedIn, Glassdoor, dan lainnya via JSearch
- **Pagination** — hasil pencarian ditampilkan per halaman, ketik "lanjut" untuk halaman berikutnya
- **Riwayat Pencarian** — simpan dan lihat kembali pencarian sebelumnya
- **Dashboard Web** — monitor statistik dan keyword populer

## Stack

| Komponen | Teknologi |
|----------|-----------|
| Runtime | [Bun](https://bun.sh) |
| Bahasa | TypeScript |
| HTTP Server | [Hono](https://hono.dev) |
| Bot Telegram | [grammy](https://grammy.dev) |
| Database | bun:sqlite (built-in) |
| LLM | OpenAI-compatible API (configurable) |
| Job API | [JSearch](https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch) (RapidAPI) |

## Instalasi

```bash
# 1. Install Bun (jika belum)
curl -fsSL https://bun.sh/install | bash

# 2. Clone repository
git clone https://github.com/syawqy/job-finder-bot-v2.git
cd job-finder-bot-v2

# 3. Install dependencies
bun install

# 4. Konfigurasi environment
cp .env.example .env
# Edit .env — isi TELEGRAM_BOT_TOKEN, LLM_API_KEY, RAPIDAPI_KEY

# 5. Jalankan
bun run src/index.ts
```

## Konfigurasi

Semua konfigurasi via environment variables di `.env`:

### Telegram Bot

```env
TELEGRAM_BOT_TOKEN=token_dari_botfather
```

Dapatkan token dari [@BotFather](https://t.me/BotFather) di Telegram.

### LLM Provider

Bot menggunakan API OpenAI-compatible. Kamu bisa pakai provider apa saja:

```env
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=sk-xxx
LLM_MODEL=gpt-4o-mini
LLM_TIMEOUT=30000
```

**Contoh konfigurasi beberapa provider:**

| Provider | `LLM_BASE_URL` | `LLM_MODEL` |
|----------|----------------|-------------|
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| Groq | `https://api.groq.com/openai/v1` | `llama-3.1-8b-instant` |
| Together | `https://api.together.xyz/v1` | `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo` |
| Mistral | `https://api.mistral.ai/v1` | `mistral-small-latest` |
| Xiaomi MiMo | `https://api.xiaomimimo.com/v1` | `mimo-v2.5-pro` |
| Ollama | `http://localhost:11434/v1` | `llama3` |
| LM Studio | `http://localhost:1234/v1` | `local-model` |

> Jika `LLM_API_KEY` tidak diisi, bot akan fallback ke regex pattern matching (tidak perlu LLM, tapi kurang akurat).

### JSearch API

```env
RAPIDAPI_KEY=api_key_dari_rapidapi
```

Daftar gratis di [RapidAPI](https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch) (500 request/bulan).

## Perintah Telegram

| Perintah | Fungsi |
|----------|--------|
| `/start` | Mulai bot |
| `/cari <posisi> <lokasi>` | Cari lowongan |
| `/lanjut` | Halaman berikutnya |
| `/riwayat` | Riwayat pencarian |
| `/reset` | Reset percakapan |
| `/stats` | Statistik bot |

## Penggunaan Natural Language

Bot memahami bahasa Indonesia natural:

```
"cari developer di jakarta"     → JOB_SEARCH (developer, Jakarta)
"lowongan accounting bandung"   → JOB_SEARCH (accounting, Bandung)
"kerja remote"                  → JOB_SEARCH (kerja remote, remote)
"ada loker di depok?"           → JOB_SEARCH (loker, Depok)
"lanjut"                        → NEXT (halaman berikutnya)
"halo"                          → GREETING
"bagaimana cara pakai bot"      → HELP
```

Pesan yang **bukan** pencarian kerja akan ditolak:

```
"apa itu python?"               → REJECT
"jelaskan arsitektur app"       → REJECT
"beli bitcoin"                  → REJECT
```

## Arsitektur

```
Pesan User (Telegram)
       │
       ▼
┌─────────────────┐
│  LLM Classify   │  ← Guardrail + Intent + Parameter Extraction
│  (OpenAI-compat)│     Fallback: regex pattern matching
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Conversation   │  ← State machine per user
│  State Machine  │     States: idle → awaiting_location → results
└────────┬────────┘
         │ JOB_SEARCH
         ▼
┌─────────────────┐
│  JSearch API    │  ← Data lowongan Indonesia
│  (RapidAPI)     │     Sumber: Indeed, LinkedIn, Glassdoor, dll
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Format & Kirim │  ← Pagination 3/halaman
│  ke Telegram    │     Emoji + clean text + link
└─────────────────┘
```

## API Endpoints

| Endpoint | Deskripsi |
|----------|-----------|
| `GET /` | Status bot + konfigurasi LLM |
| `GET /health` | Health check |
| `GET /dashboard` | Dashboard web (HTML) |
| `GET /api/stats` | Statistik (JSON) |
| `GET /api/history/:chatId` | Riwayat pencarian user |

## Struktur File

```
src/
├── index.ts        # Entry point — Bun.serve + Telegram bot
├── types.ts        # TypeScript type definitions
├── database.ts     # bun:sqlite — sessions, history, stats
├── llm.ts          # Universal LLM client + regex fallback
├── job-api.ts      # JSearch API + formatting
├── conversation.ts # State machine + message routing
├── telegram.ts     # Grammy bot — commands + message handler
└── server.ts       # Hono routes + dashboard
```

## Development

```bash
# Jalankan dengan auto-reload
bun run dev

# Jalankan tanpa LLM (regex fallback)
LLM_API_KEY= bun run src/index.ts
```

## License

MIT
