// ─── LLM Module — Guardrail + Intent Classification ────────
// Uses Xiaomi MiMo for both guardrail (job-related check) and NLP classification
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import type { Intent, ClassifyResult } from './types';

// ─── Configuration ──────────────────────────────────────────

let API_KEY = process.env.XIAOMI_API_KEY || '';
const BASE_URL = process.env.XIAOMI_BASE_URL || 'https://api.xiaomimimo.com/v1';
const MODEL = 'mimo-v2.5-pro';

// Try reading from Hermes .env if not in environment
if (!API_KEY) {
  try {
    const envPath = path.join(process.env.HOME || '/home/ubuntu', '.hermes', '.env');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf-8');
      const match = envContent.match(/XIAOMI_API_KEY=(.+)/);
      if (match) API_KEY = match[1].trim();
    }
  } catch { /* ignore */ }
}

// ─── System Prompt — Combined Guardrail + Classifier ────────

const SYSTEM_PROMPT = `Kamu adalah asisten bot pencari kerja di Indonesia. Tugasmu:

1. GUARDRAIL: Tentukan apakah pesan user terkait pencarian kerja atau bukan
2. KLASSIFIKASI: Jika terkait kerja, tentukan intent-nya

Intent yang valid:
- JOB_SEARCH: User ingin mencari lowongan kerja (termasuk "cari kerja", "lowongan", "butuh kerja", "loker")
- GREETING: User menyapa (halo, hai, selamat pagi)
- HELP: User butuh panduan cara pakai bot
- NEXT: User ingin lihat hasil berikutnya (lanjut, next, lagi)
- HISTORY: User ingin lihat riwayat pencarian
- RESET: User ingin reset percakapan
- REJECT: Pesan TIDAK terkait cari kerja (pertanyaan umum, curhat, teknologi, politik, dll)

Pesan yang BUKAN pencarian kerja → REJECT:
- Pertanyaan tentang teknologi, coding, framework
- Pertanyaan umum (apa itu X, bagaimana cara Y)
- Basa-basi, curhat, jokes
- Topik non-kerja (politik, agama, belanja, crypto)

FORMAT RESPONSE (JSON only, no markdown, no code block):
{"intent":"JOB_SEARCH|GREETING|HELP|NEXT|HISTORY|RESET|REJECT","jobType":"jenis pekerjaan atau null","location":"lokasi atau null","reply":"balasan natural atau null"}

CONTOH:
{"intent":"GREETING","jobType":null,"location":null,"reply":"Halo! 👋 Saya bot pencari kerja. Ketik posisi yang kamu cari, misal: 'developer jakarta'"}
{"intent":"JOB_SEARCH","jobType":"developer","location":"Jakarta","reply":null}
{"intent":"JOB_SEARCH","jobType":"accounting","location":"Bandung","reply":null}
{"intent":"JOB_SEARCH","jobType":"kerja remote","location":"remote","reply":null}
{"intent":"REJECT","jobType":null,"location":null,"reply":"Maaf, saya hanya bisa bantu cari lowongan kerja. Ketik posisi yang kamu cari!"}
{"intent":"NEXT","jobType":null,"location":null,"reply":null}
{"intent":"HISTORY","jobType":null,"location":null,"reply":null}
{"intent":"RESET","jobType":null,"location":null,"reply":null}
{"intent":"HELP","jobType":null,"location":null,"reply":"Cara pakai:\n1. Ketik posisi + lokasi, misal 'developer jakarta'\n2. Atau ketik 'remote' untuk kerja jarak jauh\n3. Ketik 'lanjut' untuk lihat hasil berikutnya\n4. Ketik 'riwayat' untuk lihat pencarian sebelumnya"}

ATURAN:
- Selalu response dalam format JSON
- Jika ragu apakah pesan terkait kerja → REJECT
- Untuk JOB_SEARCH, ekstrak jobType dan location seakurat mungkin
- Jika lokasi tidak disebutkan, set location ke null
- "remote"/"wfh" = location "remote"`;

// ─── Classify with LLM ─────────────────────────────────────

export async function classify(text: string): Promise<ClassifyResult> {
  if (!API_KEY) {
    console.warn('[LLM] No API key, using fallback');
    return fallbackClassify(text);
  }

  try {
    console.log(`🧠 [LLM] Classifying: "${text.substring(0, 60)}..."`);

    const res = await axios.post(`${BASE_URL}/chat/completions`, {
      model: MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: text },
      ],
      temperature: 0.1,
      max_tokens: 200,
    }, {
      timeout: 30000,
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    const content = res.data.choices?.[0]?.message?.content || '';
    console.log(`🧠 [LLM] Response: ${content.substring(0, 120)}`);

    // Parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');

    const result = JSON.parse(jsonMatch[0]);
    return {
      intent: (result.intent || 'REJECT') as Intent,
      jobType: result.jobType || null,
      location: result.location || null,
      reply: result.reply || null,
    };
  } catch (err: any) {
    console.error('[LLM] Error:', err.message);
    return fallbackClassify(text);
  }
}

// ─── Generate Natural Response ──────────────────────────────

export async function generateReply(intent: string, data: Record<string, any> = {}): Promise<string | null> {
  if (!API_KEY) return null;

  const prompt = `Generate a natural Indonesian response for a job search bot.
Intent: ${intent}
Data: ${JSON.stringify(data)}
Rules: Friendly, concise (2-3 sentences), Indonesian, include emojis.
Response (plain text only):`;

  try {
    const res = await axios.post(`${BASE_URL}/chat/completions`, {
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 150,
    }, {
      timeout: 20000,
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    return res.data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

// ─── Fallback (Regex-based) ─────────────────────────────────

function fallbackClassify(text: string): ClassifyResult {
  const t = text.toLowerCase().trim();

  // Greeting
  if (/^(halo|hai|hi|hey|selamat (pagi|siang|sore|malam)|assalam|salam)/.test(t)) {
    return { intent: 'GREETING', jobType: null, location: null, reply: 'Halo! 👋 Saya bot pencari kerja. Ketik posisi yang kamu cari!' };
  }

  // Navigation
  if (/^(lanjut|next|lagi|berikut)/.test(t)) return { intent: 'NEXT', jobType: null, location: null, reply: null };
  if (/^(riwayat|history)/.test(t)) return { intent: 'HISTORY', jobType: null, location: null, reply: null };
  if (/^(reset|ulang|mulai ulang)/.test(t)) return { intent: 'RESET', jobType: null, location: null, reply: null };
  if (/^(bantuan|help|cara pakai|gimana pakai)/.test(t)) return { intent: 'HELP', jobType: null, location: null, reply: null };

  // Job search patterns
  const jobPatterns = [
    /(?:cari|loker|lowongan|butuh|mau|info)\s+(.+)/i,
    /(?:lowongan|loker)\s+(.+?)(?:\s+di\s+(.+))?$/i,
    /(.+?)(?:\s+di\s+(.+))?$/,
  ];

  for (const pat of jobPatterns) {
    const m = t.match(pat);
    if (m) {
      const jobType = m[1]?.trim() || null;
      const location = m[2]?.trim() || null;
      if (jobType && jobType.length > 2) {
        return { intent: 'JOB_SEARCH', jobType, location, reply: null };
      }
    }
  }

  return { intent: 'REJECT', jobType: null, location: null, reply: 'Maaf, saya hanya bisa bantu cari lowongan kerja. Ketik posisi yang kamu cari!' };
}

// ─── Health Check ───────────────────────────────────────────

export function isAvailable(): boolean {
  return !!API_KEY;
}
