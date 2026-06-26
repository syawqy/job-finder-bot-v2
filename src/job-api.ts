// ─── JSearch API (RapidAPI) — Indonesia Job Data ───────────
import axios from 'axios';
import type { Job } from './types';

const BASE_URL = 'https://jsearch.p.rapidapi.com';
const API_KEY = process.env.RAPIDAPI_KEY || '';

// ─── Indonesian City Mappings ────────────────────────────────

const REGION_MAP: Record<string, string> = {
  jakarta: 'Jakarta', jkt: 'Jakarta',
  bandung: 'Bandung', bdg: 'Bandung',
  surabaya: 'Surabaya', sby: 'Surabaya',
  yogyakarta: 'Yogyakarta', jogja: 'Yogyakarta', yogya: 'Yogyakarta',
  semarang: 'Semarang',
  medan: 'Medan',
  makassar: 'Makassar',
  bali: 'Bali', denpasar: 'Bali',
  malang: 'Malang',
  bekasi: 'Bekasi',
  tangerang: 'Tangerang',
  depok: 'Depok',
  bogor: 'Bogor',
  solo: 'Solo',
  palembang: 'Palembang',
  pekanbaru: 'Pekanbaru',
  padang: 'Padang',
  remote: 'Remote', wfh: 'Remote', daring: 'Remote',
};

export function normalizeLocation(loc: string): string {
  return REGION_MAP[loc.toLowerCase().trim()] || loc;
}

// ─── Clean Text Helper ──────────────────────────────────────

function cleanText(text: string): string {
  if (!text) return '';
  return text
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[([^\]]*)\]\(.*?\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/[#*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .substring(0, 200);
}

function formatDate(dateStr: string): string | null {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString('id', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return null;
  }
}

// ─── Search Jobs ────────────────────────────────────────────

export async function searchJobs(keyword: string, location: string): Promise<Job[]> {
  if (!API_KEY) {
    console.error('[JSearch] No API key configured');
    return [];
  }

  const loc = normalizeLocation(location);
  const query = `kerja ${keyword} ${loc}`;

  try {
    console.log(`🔍 [JSearch] Searching: "${query}"`);

    const res = await axios.get(`${BASE_URL}/search-v2`, {
      params: { query, num_pages: 1, date_posted: 'all' },
      headers: {
        'X-RapidAPI-Key': API_KEY,
        'X-RapidAPI-Host': 'jsearch.p.rapidapi.com',
      },
      timeout: 15000,
    });

    // v2 response: data is { jobs: [...], cursor: "..." }
    const data = res.data?.data || {};
    const rawJobs = Array.isArray(data) ? data : (data.jobs || []);

    const jobs: Job[] = rawJobs.slice(0, 10).map((j: any) => ({
      title: cleanText(j.job_title || 'Tanpa Judul'),
      company: cleanText(j.employer_name || 'Tidak diketahui'),
      location: cleanText(
        [j.job_city, j.job_state, j.job_country].filter(Boolean).join(', ') || loc
      ),
      description: cleanText((j.job_description || '').substring(0, 150)),
      salary: j.job_min_salary && j.job_max_salary
        ? `$${j.job_min_salary}-${j.job_max_salary}`
        : null,
      url: j.job_apply_link || j.job_google_link || '',
      posted: j.job_posted_at_datetime_utc ? formatDate(j.job_posted_at_datetime_utc) : null,
      source: 'JSearch',
    }));

    console.log(`✅ [JSearch] Found ${jobs.length} jobs`);
    return jobs;
  } catch (err: any) {
    console.error('[JSearch] Error:', err.message);
    return [];
  }
}

// ─── Format for Telegram ────────────────────────────────────

export function formatJob(job: Job, index: number): string {
  let msg = `*${index}. ${job.title}*\n`;
  msg += `🏢 ${job.company}\n`;
  msg += `📍 ${job.location}\n`;
  if (job.salary) msg += `💰 ${job.salary}\n`;
  if (job.description) {
    const desc = job.description.length > 100
      ? job.description.substring(0, 100) + '...'
      : job.description;
    msg += `📝 ${desc}\n`;
  }
  if (job.posted) msg += `📅 ${job.posted}\n`;
  if (job.url) msg += `🔗 ${job.url}`;
  return msg;
}

export function formatJobList(jobs: Job[], page = 0, perPage = 3): string {
  const start = page * perPage;
  const slice = jobs.slice(start, start + perPage);

  if (slice.length === 0) return 'Tidak ada lowongan ditemukan.';

  const totalPages = Math.ceil(jobs.length / perPage);
  let msg = `📋 *Lowongan ${start + 1}-${Math.min(start + perPage, jobs.length)} dari ${jobs.length}* (hal ${page + 1}/${totalPages})\n\n`;

  slice.forEach((job, i) => {
    msg += formatJob(job, start + i + 1) + '\n\n';
  });

  if (start + perPage < jobs.length) {
    msg += `Balas *lanjut* untuk lowongan berikutnya.`;
  }

  return msg;
}
