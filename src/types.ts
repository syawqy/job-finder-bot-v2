// ─── Shared Types ──────────────────────────────────────────

export interface Job {
  title: string;
  company: string;
  location: string;
  description: string;
  salary: string | null;
  url: string;
  posted: string | null;
  source: string;
}

export interface SearchResult {
  jobs: Job[];
  total: number;
  keyword: string;
  location: string;
  timestamp: number;
}

export type Intent =
  | 'JOB_SEARCH'
  | 'GREETING'
  | 'HELP'
  | 'NEXT'
  | 'HISTORY'
  | 'RESET'
  | 'REJECT';

export interface ClassifyResult {
  intent: Intent;
  jobType: string | null;
  location: string | null;
  reply: string | null;
}

export interface UserSession {
  chatId: number;
  state: 'idle' | 'awaiting_location' | 'results';
  lastKeyword: string | null;
  lastLocation: string | null;
  results: Job[];
  page: number;
}

export interface SearchRecord {
  id: number;
  chatId: number;
  keyword: string;
  location: string;
  resultCount: number;
  createdAt: string;
}
