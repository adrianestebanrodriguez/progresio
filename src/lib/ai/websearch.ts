import { AiError } from './gemini';
import { isValidSourceUrl } from '../funding/sources';

/**
 * Búsqueda web real para el radar de financiadores vía Tavily
 * (https://api.tavily.com/search). Los modelos de NVIDIA no tienen buscador
 * integrado, así que las fuentes citables y sus extractos los aporta Tavily
 * y la extracción estructurada la hace el modelo (ver nvidia.ts).
 *
 * Clave: TAVILY_API_KEY (solo servidor, sin prefijo público).
 */

export interface WebSearchHit {
  title: string;
  url: string;
  snippet: string;
  score?: number;
}

export interface FundingWebSearchResult {
  /** Fuentes deduplicadas por URL, en el orden en que se usarán al citar. */
  sources: WebSearchHit[];
  /** Consultas efectivamente ejecutadas. */
  queries: string[];
  /** Digest numerado con extractos, listo para el prompt de extracción. */
  digest: string;
}

const SEARCH_TIMEOUT_MS = 30_000;
const MAX_RESULTS_PER_QUERY = 5;
const MAX_SOURCES = 24;
const SNIPPET_MAX_CHARS = 650;
const CONCURRENCY = 4;

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

/** Convierte la respuesta de Tavily en hits válidos (URL http(s) obligatoria). */
export function parseTavilyResults(payload: unknown): WebSearchHit[] {
  if (!payload || typeof payload !== 'object') return [];
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];
  const hits: WebSearchHit[] = [];
  for (const raw of results) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as { title?: unknown; url?: unknown; content?: unknown; score?: unknown };
    const url = typeof r.url === 'string' ? r.url.trim() : '';
    if (!isValidSourceUrl(url)) continue;
    const title = cleanText(r.title) || hostnameOf(url);
    const snippet = cleanText(r.content);
    const score = typeof r.score === 'number' && Number.isFinite(r.score) ? r.score : undefined;
    hits.push({ title, url, snippet, score });
  }
  return hits;
}

/** Digest numerado `[n] Título — URL` + extracto, alineado con las fuentes citables. */
export function buildSearchDigest(sources: WebSearchHit[]): string {
  return sources
    .map((s, i) => {
      const snippet = s.snippet.length > SNIPPET_MAX_CHARS ? `${s.snippet.slice(0, SNIPPET_MAX_CHARS)}…` : s.snippet;
      return `[${i + 1}] ${s.title} — ${s.url}${snippet ? `\nExtracto: ${snippet}` : ''}`;
    })
    .join('\n\n');
}

class TavilyHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'TavilyHttpError';
    this.status = status;
  }
}

async function searchOne(query: string, apiKey: string, timeoutMs: number): Promise<WebSearchHit[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1, timeoutMs));
  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query,
        topic: 'general',
        search_depth: 'basic',
        max_results: MAX_RESULTS_PER_QUERY,
        include_answer: false,
        include_raw_content: false,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      let detail = '';
      try {
        detail = (await response.text()).slice(0, 300);
      } catch {
        detail = '';
      }
      throw new TavilyHttpError(response.status, `HTTP ${response.status} ${detail}`.trim());
    }
    return parseTavilyResults(await response.json());
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ejecuta las consultas del radar en Tavily (por lotes) y devuelve fuentes
 * reales deduplicadas con sus extractos. Falla con un AiError claro si falta
 * la clave, si la clave es inválida o si ninguna consulta devuelve resultados.
 */
export async function searchFundingWeb(
  queries: string[],
  opts?: { deadlineMs?: number },
): Promise<FundingWebSearchResult> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    throw new AiError('Falta configurar TAVILY_API_KEY en el servidor para la búsqueda web del radar.', 500);
  }
  const cleanQueries = Array.from(new Set(queries.map((q) => q.trim()).filter(Boolean))).slice(0, 10);
  if (cleanQueries.length === 0) {
    throw new AiError('No hay consultas de búsqueda para el radar de financiadores.', 400);
  }

  const collected: WebSearchHit[] = [];
  const executed: string[] = [];
  let authFailures = 0;
  let failures = 0;

  for (let start = 0; start < cleanQueries.length; start += CONCURRENCY) {
    const batch = cleanQueries.slice(start, start + CONCURRENCY);
    const remaining = opts?.deadlineMs ? opts.deadlineMs - Date.now() : Number.POSITIVE_INFINITY;
    if (remaining < 3_000) break;
    const timeout = Math.min(SEARCH_TIMEOUT_MS, remaining);
    const settled = await Promise.allSettled(
      batch.map(async (query) => {
        const hits = await searchOne(query, apiKey, timeout);
        return { query, hits };
      }),
    );
    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        executed.push(outcome.value.query);
        collected.push(...outcome.value.hits);
      } else {
        failures += 1;
        const err = outcome.reason;
        const status = err instanceof TavilyHttpError ? err.status : null;
        if (status === 401 || status === 403) authFailures += 1;
        console.warn(
          '[ai/tavily] consulta falló:',
          err instanceof Error ? err.message.slice(0, 300) : String(err).slice(0, 300),
        );
      }
    }
    if (collected.length > 0 && authFailures > 0 && executed.length === 0) break;
  }

  const seen = new Set<string>();
  const sources: WebSearchHit[] = [];
  for (const hit of collected) {
    if (seen.has(hit.url)) continue;
    seen.add(hit.url);
    sources.push(hit);
    if (sources.length >= MAX_SOURCES) break;
  }

  if (sources.length === 0) {
    if (authFailures > 0 && executed.length === 0) {
      throw new AiError('La clave de Tavily no es válida o no tiene permisos. Revisa TAVILY_API_KEY.', 502);
    }
    throw new AiError(
      'La búsqueda web no devolvió fuentes citables. Inténtalo de nuevo o usa el catálogo curado.',
      502,
    );
  }
  if (failures > 0) {
    console.warn(`[ai/tavily] ${failures} consulta(s) fallaron; se continúa con ${sources.length} fuentes.`);
  }
  console.log(
    `[ai/tavily] consultas=${executed.length}/${cleanQueries.length} fuentes=${sources.length}`,
  );
  return { sources, queries: executed.length > 0 ? executed : cleanQueries, digest: buildSearchDigest(sources) };
}
