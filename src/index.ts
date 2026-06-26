// ─── Entry Point — Job Finder Bot v2.0 ─────────────────────
// Runtime: Bun | Framework: Hono | Bot: Grammy (Telegram)
import { initDB } from './database';
import { initTelegram } from './telegram';
import { createServer } from './server';

const PORT = parseInt(process.env.PORT || '3003');

async function main() {
  console.log('🚀 Starting Job Finder Bot v2.0...');
  console.log(`   Runtime: Bun ${Bun.version}`);
  console.log(`   Framework: Hono`);

  // 1. Initialize database
  initDB();

  // 2. Start Hono server
  const app = createServer();
  Bun.serve({
    port: PORT,
    fetch: app.fetch,
  });
  console.log(`✅ Dashboard: http://localhost:${PORT}/dashboard`);

  // 3. Start Telegram bot
  initTelegram();
}

main().catch((err) => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
