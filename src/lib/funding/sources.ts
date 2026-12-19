import type { FunderSource } from '../types';

export function isValidSourceUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const url = value.trim();
  if (!url || !/^https?:\/\/\S+$/i.test(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Normaliza una fuente: exige URL http(s) válida y título no vacío. */
export function normalizeSource(raw: Partial<FunderSource> | null | undefined): FunderSource | null {
  if (!raw || !isValidSourceUrl(raw.url)) return null;
  const url = raw.url.trim();
  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : hostnameOf(url);
  const accessedAt = typeof raw.accessedAt === 'string' ? raw.accessedAt.trim() : '';
  return { title, url, accessedAt };
}

/** Deduplica fuentes por URL, conservando la primera aparición. */
export function dedupeSources(sources: Array<Partial<FunderSource> | null | undefined>): FunderSource[] {
  const out: FunderSource[] = [];
  const seen = new Set<string>();
  for (const raw of sources) {
    const source = normalizeSource(raw);
    if (!source || seen.has(source.url)) continue;
    seen.add(source.url);
    out.push(source);
  }
  return out;
}

export function sourceFromUrl(url: string, title = '', accessedAt = ''): FunderSource | null {
  return normalizeSource({ url, title, accessedAt });
}
