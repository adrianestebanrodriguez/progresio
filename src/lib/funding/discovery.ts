import type { CatalogFunder } from './catalog';
import type { FundingFilters } from '../types';
import type { FunderProfile } from './profile';

const LATAM = new Set([
  'Colombia',
  'México',
  'Perú',
  'Chile',
  'Argentina',
  'Ecuador',
  'Bolivia',
  'Brasil',
  'Guatemala',
  'Honduras',
  'El Salvador',
  'Nicaragua',
  'Costa Rica',
  'Panamá',
  'Paraguay',
  'Uruguay',
  'Venezuela',
  'República Dominicana',
  'Cuba',
  'Haití',
]);

function fold(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function matchesGeography(
  funder: Pick<CatalogFunder, 'country' | 'region'>,
  profile: FunderProfile,
  filters: FundingFilters,
): boolean {
  if (filters.geography === 'global') return true;
  const local = funder.country === profile.country || funder.region === profile.country;
  const regional = funder.region === 'Latinoamérica';
  const global = funder.region === 'Global';
  if (filters.geography === 'proyecto') return local || regional || global;
  // latam: fondos locales, regionales, globales y de otros países latinoamericanos.
  const latamCountry = LATAM.has(funder.country) || LATAM.has(funder.region);
  return local || regional || global || latamCountry;
}

/** Candidatos del catálogo curado que cumplen filtros, ordenados por afinidad con el perfil. */
export function selectCatalogCandidates(
  catalog: CatalogFunder[],
  profile: FunderProfile,
  filters: FundingFilters,
  max = 8,
): CatalogFunder[] {
  const profileAreas = new Set(profile.focusAreas.map(fold));
  const scored: Array<{ funder: CatalogFunder; score: number; index: number }> = [];
  catalog.forEach((funder, index) => {
    if (filters.types.length > 0 && !filters.types.includes(funder.type)) return;
    if (!matchesGeography(funder, profile, filters)) return;
    let score = 0;
    for (const area of funder.focusAreas) {
      if (profileAreas.has(fold(area))) score += 10;
    }
    if (funder.country === profile.country) score += 8;
    if (funder.region === profile.country) score += 6;
    if (funder.region === 'Latinoamérica') score += 3;
    if (funder.region === 'Global') score += 1;
    if (filters.types.length > 0 && filters.types.includes(funder.type)) score += 2;
    scored.push({ funder, score, index });
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, Math.max(1, max)).map((s) => s.funder);
}

/** Clave laxa para evitar duplicados por nombre o dominio. */
export function funderDedupeKey(name: string, website: string): string {
  const folded = fold(name).replace(/[^a-z0-9]+/g, ' ').trim();
  if (folded) return folded;
  try {
    return new URL(website).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return fold(website);
  }
}
