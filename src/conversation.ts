// ─── Conversation State Machine ─────────────────────────────
import type { Job, UserSession } from './types';
import { classify, generateReply } from './llm';
import { searchJobs, formatJobList } from './job-api';
import * as db from './database';

const PER_PAGE = 3;

export interface ConversationResponse {
  text: string;
  replyTo?: number;
}

// ─── Process Incoming Message ───────────────────────────────

export async function handleMessage(chatId: number, text: string): Promise<ConversationResponse> {
  const session = db.getSession(chatId);

  // 1. LLM classifies intent + guardrail (rejects non-job messages)
  const result = await classify(text);

  // 2. Handle each intent
  switch (result.intent) {
    case 'GREETING': {
      const reply = result.reply || 'Halo! 👋 Saya bot pencari kerja. Ketik posisi yang kamu cari, misal: *developer jakarta*';
      return { text: reply };
    }

    case 'HELP': {
      const reply = result.reply || `Cara pakai:
1️⃣ Ketik posisi + lokasi
   Contoh: *developer jakarta*, *accounting bandung*
2️⃣ Atau ketik *remote* untuk kerja jarak jauh
3️⃣ Ketik *lanjut* untuk lihat hasil berikutnya
4️⃣ Ketik *riwayat* untuk lihat pencarian sebelumnya`;
      return { text: reply };
    }

    case 'JOB_SEARCH': {
      const keyword = result.jobType || text;
      const location = result.location || '';

      // If no location, ask for it
      if (!location) {
        session.state = 'awaiting_location';
        session.lastKeyword = keyword;
        db.updateSession(session);
        return { text: `🔍 Oke, saya cari lowongan *${keyword}*.\nDi daerah mana? (atau ketik *remote* untuk kerja jarak jauh)` };
      }

      return await doSearch(session, keyword, location);
    }

    case 'NEXT': {
      if (session.results.length === 0) {
        return { text: 'Tidak ada hasil sebelumnya. Ketik posisi yang kamu cari!' };
      }
      session.page++;
      const totalPages = Math.ceil(session.results.length / PER_PAGE);
      if (session.page >= totalPages) {
        return { text: 'Sudah halaman terakhir! Ketik pencarian baru untuk cari lagi.' };
      }
      db.updateSession(session);
      return { text: formatJobList(session.results, session.page, PER_PAGE) };
    }

    case 'HISTORY': {
      const history = db.getHistory(chatId, 5);
      if (history.length === 0) {
        return { text: 'Belum ada riwayat pencarian.' };
      }
      let msg = '📜 *Riwayat Pencarian:*\n\n';
      history.forEach((h, i) => {
        msg += `${i + 1}. ${h.keyword} di ${h.location} (${h.resultCount} hasil)\n`;
      });
      return { text: msg };
    }

    case 'RESET': {
      db.resetSession(chatId);
      return { text: '🔄 Percakapan di-reset. Ketik posisi yang kamu cari!' };
    }

    case 'REJECT': {
      const reply = result.reply || 'Maaf, saya hanya bisa bantu cari lowongan kerja. Ketik posisi yang kamu cari!';
      return { text: reply };
    }

    default: {
      return { text: 'Ketik posisi yang kamu cari, misal: *developer jakarta*' };
    }
  }
}

// ─── Handle "awaiting location" state ───────────────────────

export async function handleLocationReply(chatId: number, text: string): Promise<ConversationResponse | null> {
  const session = db.getSession(chatId);
  if (session.state !== 'awaiting_location' || !session.lastKeyword) return null;

  const location = text.trim();
  const keyword = session.lastKeyword;
  session.state = 'idle';
  db.updateSession(session);

  return await doSearch(session, keyword, location);
}

// ─── Perform Search ─────────────────────────────────────────

async function doSearch(session: UserSession, keyword: string, location: string): Promise<ConversationResponse> {
  const searchingMsg = `🔍 Mencari lowongan *${keyword}* di *${location}*...\nMohon tunggu sebentar.`;

  const jobs = await searchJobs(keyword, location);

  if (jobs.length === 0) {
    return { text: `${searchingMsg}\n\n❌ Tidak ditemukan lowongan untuk *${keyword}* di *${location}*.\nCoba kata kunci lain atau lokasi berbeda.` };
  }

  // Save to session
  session.results = jobs;
  session.page = 0;
  session.lastKeyword = keyword;
  session.lastLocation = location;
  session.state = 'results';
  db.updateSession(session);

  // Save to history
  db.saveSearch(session.chatId, keyword, location, jobs.length);

  const resultText = formatJobList(jobs, 0, PER_PAGE);
  return { text: `${searchingMsg}\n\n📊 Ditemukan *${jobs.length}* lowongan!\n\n${resultText}` };
}
