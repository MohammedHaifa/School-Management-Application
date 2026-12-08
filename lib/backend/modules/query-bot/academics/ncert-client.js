/**
 * HTTP client for hatchedland/ncert-mcp REST — retrieval only.
 * Generation stays in EduX (DeepSeek). Do not call /explain or /question.
 */

import logger from '../../../utils/logger.js';

const TIMEOUT_MS = 45_000;

function baseUrl() {
  const raw = process.env.NCERT_MCP_URL || process.env.NCERT_MCP_BASE_URL || '';
  return String(raw).trim().replace(/\/$/, '');
}

export function isNcertConfigured() {
  return Boolean(baseUrl());
}

export function ncertBaseUrl() {
  return baseUrl();
}

async function request(path, { method = 'GET', query, timeoutMs = TIMEOUT_MS } = {}) {
  const root = baseUrl();
  if (!root) {
    const err = new Error('NCERT_MCP_URL is not configured.');
    err.code = 'NCERT_NOT_CONFIGURED';
    throw err;
  }

  const url = new URL(root + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v != null && v !== '') url.searchParams.set(k, String(v));
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const err = new Error(json?.detail || json?.message || `NCERT HTTP ${res.status}`);
      err.code = 'NCERT_UPSTREAM';
      throw err;
    }
    return json;
  } catch (error) {
    if (error.code === 'NCERT_NOT_CONFIGURED' || error.code === 'NCERT_UPSTREAM') {
      throw error;
    }
    logger.warn('ncert-mcp request failed', { path, message: error?.message });
    const err = new Error(
      error?.name === 'AbortError'
        ? 'The Learn server timed out. Is ncert-mcp running on NCERT_MCP_URL?'
        : 'Could not reach the Learn content server. Start ncert-mcp locally or check NCERT_MCP_URL.',
    );
    err.code = 'NCERT_UPSTREAM';
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function healthcheck() {
  try {
    const json = await request('/health', { timeoutMs: 4000 });
    return json?.status === 'ok' || json?.ok === true || Boolean(json);
  } catch {
    return false;
  }
}

export async function searchChapters({ query, grade, subject, topK = 5 }) {
  return request('/search/chapters', {
    query: {
      query,
      grade,
      subject,
      top_k: topK,
    },
  });
}

export async function searchContent({ query, grade, subject, topK = 5 }) {
  try {
    const semantic = await request('/search/content', {
      query: {
        query,
        grade,
        subject,
        top_k: topK,
      },
    });
    const hits = normalizeHits(semantic);
    if (hits.length) return semantic;
  } catch (error) {
    logger.warn('ncert semantic search unavailable, trying chapter keyword search', {
      message: error?.message,
    });
  }
  return searchChapters({ query, grade, subject, topK });
}

export async function getChapter({ grade, subject, chapter }) {
  const sub = encodeURIComponent(subject)
  return request(`/books/${grade}/${sub}/chapters/${chapter}`, {
    timeoutMs: 60_000,
  })
}

export async function getLearningPath({ grade, subject, topic }) {
  return request('/graph/learning-path', {
    query: { grade, subject, topic },
  });
}

export function normalizeHits(payload) {
  const list = Array.isArray(payload)
    ? payload
    : payload?.results || payload?.hits || payload?.items || [];
  return list.slice(0, 8).map((h) => ({
    topic: h.topic || h.title || null,
    text: h.text || h.chunk || h.content || h.snippet || '',
    grade: h.grade ?? null,
    subject: h.subject ?? null,
    chapter: h.chapter ?? h.chapter_number ?? null,
    bloom_level: h.bloom_level || h.bloomLevel || null,
    score: h.score ?? null,
    highlight: h.highlight || null,
  }));
}
