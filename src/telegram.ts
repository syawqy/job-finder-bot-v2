// ─── Telegram Bot (grammy) ──────────────────────────────────
import { Bot } from 'grammy';
import { handleMessage, handleLocationReply } from './conversation';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
let bot: Bot;

export function initTelegram(): void {
  if (!TOKEN) {
    console.error('❌ TELEGRAM_BOT_TOKEN not set');
    return;
  }

  bot = new Bot(TOKEN);

  // /start command
  bot.command('start', (ctx) => {
    ctx.reply(
      `👋 Halo! Saya *Job Finder Bot*.\n\n` +
      `Ketik posisi + lokasi yang kamu cari, misal:\n` +
      `• *developer jakarta*\n` +
      `• *accounting bandung*\n` +
      `• *remote engineer*\n\n` +
      `Ketik *bantuan* untuk info lebih lanjut.`,
      { parse_mode: 'Markdown' }
    );
  });

  // /cari command
  bot.command('cari', async (ctx) => {
    const query = ctx.match?.trim();
    if (!query) {
      return ctx.reply('Ketik posisi yang dicari, contoh:\n/cari developer jakarta');
    }
    const parts = query.split(/\s+di\s+/i);
    const keyword = parts[0]?.trim() || query;
    const location = parts[1]?.trim() || '';
    const text = location ? `cari ${keyword} di ${location}` : `cari ${keyword}`;
    const response = await handleMessage(ctx.chat.id, text);
    await ctx.reply(response.text, { parse_mode: 'Markdown' });
  });

  // /lanjut command
  bot.command('lanjut', async (ctx) => {
    const response = await handleMessage(ctx.chat.id, 'lanjut');
    await ctx.reply(response.text, { parse_mode: 'Markdown' });
  });

  // /riwayat command
  bot.command('riwayat', async (ctx) => {
    const response = await handleMessage(ctx.chat.id, 'riwayat');
    await ctx.reply(response.text, { parse_mode: 'Markdown' });
  });

  // /reset command
  bot.command('reset', async (ctx) => {
    const response = await handleMessage(ctx.chat.id, 'reset');
    await ctx.reply(response.text, { parse_mode: 'Markdown' });
  });

  // /stats command (admin)
  bot.command('stats', async (ctx) => {
    const { getStats } = await import('./database');
    const stats = getStats();
    let msg = `📊 *Bot Statistics*\n\n`;
    msg += `Total pencarian: ${stats.totalSearches}\n`;
    msg += `Total user: ${stats.totalUsers}\n`;
    if (stats.topKeywords.length > 0) {
      msg += `\n🔥 *Top Keywords:*\n`;
      stats.topKeywords.slice(0, 5).forEach((k, i) => {
        msg += `${i + 1}. ${k.keyword} (${k.count}x)\n`;
      });
    }
    await ctx.reply(msg, { parse_mode: 'Markdown' });
  });

  // Handle all text messages
  bot.on('message:text', async (ctx) => {
    const chatId = ctx.chat.id;
    const text = ctx.message.text;

    try {
      // Check if user is in "awaiting location" state
      const locationReply = await handleLocationReply(chatId, text);
      if (locationReply) {
        await ctx.reply(locationReply.text, { parse_mode: 'Markdown' });
        return;
      }

      // Normal message handling
      const response = await handleMessage(chatId, text);
      await ctx.reply(response.text, { parse_mode: 'Markdown' });
    } catch (err: any) {
      console.error('[Telegram] Error:', err.message);
      await ctx.reply('⚠️ Terjadi error. Coba lagi nanti.');
    }
  });

  // Start bot
  bot.start({
    onStart: () => console.log('✅ Telegram bot started'),
  });
}

export function getBot(): Bot | undefined {
  return bot;
}
