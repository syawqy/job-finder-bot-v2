// ─── Hono Server — Dashboard + API ──────────────────────────
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getStats, getHistory } from './database';
import { isAvailable, getConfig } from './llm';

export function createServer(): Hono {
  const app = new Hono();

  app.use('/*', cors());

  // ─── Health Check ─────────────────────────────────────────
  app.get('/', (c) => {
    const llmConfig = getConfig();
    return c.json({
      name: 'Job Finder Bot',
      version: '2.0.0',
      status: 'running',
      llm: {
        available: isAvailable(),
        provider: llmConfig.provider,
        model: llmConfig.model,
      },
      runtime: 'Bun + Hono',
    });
  });

  app.get('/health', (c) => c.json({ status: 'ok' }));

  // ─── Stats API ────────────────────────────────────────────
  app.get('/api/stats', (c) => {
    const stats = getStats();
    return c.json(stats);
  });

  // ─── Search History ───────────────────────────────────────
  app.get('/api/history/:chatId', (c) => {
    const chatId = parseInt(c.req.param('chatId'));
    if (isNaN(chatId)) return c.json({ error: 'Invalid chat ID' }, 400);
    const limit = parseInt(c.req.query('limit') || '10');
    const history = getHistory(chatId, limit);
    return c.json({ chatId, history });
  });

  // ─── Dashboard HTML ───────────────────────────────────────
  app.get('/dashboard', (c) => {
    const stats = getStats();
    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Job Finder Bot — Dashboard</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; min-height: 100vh; }
    .container { max-width: 900px; margin: 0 auto; padding: 2rem; }
    h1 { font-size: 1.8rem; margin-bottom: 0.5rem; color: #f8fafc; }
    .subtitle { color: #94a3b8; margin-bottom: 2rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1.5rem; margin-bottom: 2rem; }
    .card { background: #1e293b; border-radius: 12px; padding: 1.5rem; border: 1px solid #334155; }
    .card-label { font-size: 0.85rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; }
    .card-value { font-size: 2.5rem; font-weight: 700; color: #38bdf8; margin-top: 0.25rem; }
    .card-value.green { color: #4ade80; }
    .card-value.purple { color: #c084fc; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 0.75rem 1rem; text-align: left; border-bottom: 1px solid #334155; }
    th { color: #94a3b8; font-size: 0.85rem; text-transform: uppercase; }
    td { color: #e2e8f0; }
    .badge { background: #1e3a5f; color: #38bdf8; padding: 0.25rem 0.75rem; border-radius: 9999px; font-size: 0.75rem; }
    .section-title { font-size: 1.2rem; margin: 2rem 0 1rem; color: #f8fafc; }
    .footer { margin-top: 3rem; text-align: center; color: #475569; font-size: 0.85rem; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🔍 Job Finder Bot</h1>
    <p class="subtitle">Dashboard v2.0 — Bun + Hono + TypeScript</p>

    <div class="grid">
      <div class="card">
        <div class="card-label">Total Pencarian</div>
        <div class="card-value">${stats.totalSearches}</div>
      </div>
      <div class="card">
        <div class="card-label">Total User</div>
        <div class="card-value green">${stats.totalUsers}</div>
      </div>
      <div class="card">
        <div class="card-label">LLM Status</div>
        <div class="card-value purple">${isAvailable() ? '✅ Online' : '❌ Offline'}</div>
      </div>
    </div>

    <h2 class="section-title">🔥 Top Keywords</h2>
    <div class="card">
      <table>
        <thead><tr><th>#</th><th>Keyword</th><th>Jumlah</th></tr></thead>
        <tbody>
          ${stats.topKeywords.length > 0
            ? stats.topKeywords.map((k, i) => `<tr><td>${i + 1}</td><td>${k.keyword}</td><td><span class="badge">${k.count}x</span></td></tr>`).join('')
            : '<tr><td colspan="3" style="color:#64748b">Belum ada data</td></tr>'}
        </tbody>
      </table>
    </div>

    <div class="footer">
      Job Finder Bot v2.0 • Powered by JSearch + Xiaomi MiMo • Built with ❤️
    </div>
  </div>
</body>
</html>`;

    return c.html(html);
  });

  return app;
}
