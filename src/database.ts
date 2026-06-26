// ─── Database Layer (bun:sqlite) ────────────────────────────
import { Database } from 'bun:sqlite';
import path from 'path';
import fs from 'fs';
import type { SearchRecord, UserSession } from './types';

const DB_DIR = path.join(import.meta.dir, '..', 'data');
const DB_PATH = path.join(DB_DIR, 'jobbot.db');

let db: Database;

export function initDB(): void {
  // Ensure data directory exists
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

  db = new Database(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS searches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      chat_id INTEGER NOT NULL,
      keyword TEXT NOT NULL,
      location TEXT NOT NULL,
      result_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      chat_id INTEGER PRIMARY KEY,
      state TEXT DEFAULT 'idle',
      last_keyword TEXT,
      last_location TEXT,
      results_json TEXT DEFAULT '[]',
      page INTEGER DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Create indexes
  db.exec('CREATE INDEX IF NOT EXISTS idx_searches_chat ON searches(chat_id)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_searches_date ON searches(created_at)');

  console.log('✅ Database initialized (bun:sqlite)');
}

// ─── Prepared Statements ────────────────────────────────────

const stmts = {
  insertSearch: () => db.prepare('INSERT INTO searches (chat_id, keyword, location, result_count) VALUES (?, ?, ?, ?)'),
  getHistory: () => db.prepare('SELECT id, chat_id as chatId, keyword, location, result_count as resultCount, created_at as createdAt FROM searches WHERE chat_id = ? ORDER BY id DESC LIMIT ?'),
  totalSearches: () => db.prepare('SELECT COUNT(*) as c FROM searches'),
  totalUsers: () => db.prepare('SELECT COUNT(DISTINCT chat_id) as c FROM searches'),
  topKeywords: () => db.prepare('SELECT keyword, COUNT(*) as count FROM searches GROUP BY keyword ORDER BY count DESC LIMIT 10'),
  getSession: () => db.prepare('SELECT * FROM sessions WHERE chat_id = ?'),
  insertSession: () => db.prepare('INSERT INTO sessions (chat_id) VALUES (?)'),
  upsertSession: () => db.prepare(
    `INSERT INTO sessions (chat_id, state, last_keyword, last_location, results_json, page, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(chat_id) DO UPDATE SET
       state=excluded.state, last_keyword=excluded.last_keyword,
       last_location=excluded.last_location, results_json=excluded.results_json,
       page=excluded.page, updated_at=CURRENT_TIMESTAMP`
  ),
  deleteSession: () => db.prepare('DELETE FROM sessions WHERE chat_id = ?'),
};

// Cache prepared statements
let _insertSearch: ReturnType<typeof stmts.insertSearch>;
let _getHistory: ReturnType<typeof stmts.getHistory>;
let _totalSearches: ReturnType<typeof stmts.totalSearches>;
let _totalUsers: ReturnType<typeof stmts.totalUsers>;
let _topKeywords: ReturnType<typeof stmts.topKeywords>;
let _getSession: ReturnType<typeof stmts.getSession>;
let _insertSession: ReturnType<typeof stmts.insertSession>;
let _upsertSession: ReturnType<typeof stmts.upsertSession>;
let _deleteSession: ReturnType<typeof stmts.deleteSession>;

function prepare() {
  _insertSearch = stmts.insertSearch();
  _getHistory = stmts.getHistory();
  _totalSearches = stmts.totalSearches();
  _totalUsers = stmts.totalUsers();
  _topKeywords = stmts.topKeywords();
  _getSession = stmts.getSession();
  _insertSession = stmts.insertSession();
  _upsertSession = stmts.upsertSession();
  _deleteSession = stmts.deleteSession();
}

// ─── Search History ─────────────────────────────────────────

export function saveSearch(chatId: number, keyword: string, location: string, resultCount: number): void {
  if (!_insertSearch) prepare();
  _insertSearch.run(chatId, keyword, location, resultCount);
}

export function getHistory(chatId: number, limit = 10): SearchRecord[] {
  if (!_getHistory) prepare();
  return _getHistory.all(chatId, limit) as SearchRecord[];
}

export function getStats(): { totalSearches: number; totalUsers: number; topKeywords: { keyword: string; count: number }[] } {
  if (!_totalSearches) prepare();
  const totalSearches = (_totalSearches.get() as any)?.c || 0;
  const totalUsers = (_totalUsers.get() as any)?.c || 0;
  const topKeywords = _topKeywords.all() as { keyword: string; count: number }[];
  return { totalSearches, totalUsers, topKeywords };
}

// ─── Session Management ────────────────────────────────────

export function getSession(chatId: number): UserSession {
  if (!_getSession) prepare();
  const row = _getSession.get(chatId) as any;
  if (!row) {
    _insertSession.run(chatId);
    return { chatId, state: 'idle', lastKeyword: null, lastLocation: null, results: [], page: 0 };
  }
  return {
    chatId,
    state: row.state || 'idle',
    lastKeyword: row.last_keyword,
    lastLocation: row.last_location,
    results: row.results_json ? JSON.parse(row.results_json) : [],
    page: row.page || 0,
  };
}

export function updateSession(session: UserSession): void {
  if (!_upsertSession) prepare();
  _upsertSession.run(
    session.chatId, session.state, session.lastKeyword,
    session.lastLocation, JSON.stringify(session.results), session.page
  );
}

export function resetSession(chatId: number): void {
  if (!_deleteSession) prepare();
  _deleteSession.run(chatId);
}
