import { computeBudget, computeSchedule } from '../budget';
import type { Currency, FundingFilters, FunderType, Project } from '../types';

/**
 * Perfil saneado del proyecto para búsquedas y filtros del radar.
 * No incluye el brief ni textos sensibles: solo sector, geografía, temas de
 * impacto (etiquetas de una taxonomía cerrada), moneda, monto y duración.
 */
export interface FunderProfile {
  sector: string;
  location: string;
  country: string;
  currency: Currency;
  budgetTotal: number;
  durationMonths: number;
  focusAreas: string[];
  organizationType: string;
}

const TOPIC_RULES: Array<{ label: string; re: RegExp }> = [
  { label: 'seguridad alimentaria y nutrición', re: /nutri|aliment|desnutri|hambre|comida|alimento|dieta|cocina/i },
  { label: 'salud', re: /salud|médic|medic|enfermedad|anemia|vacun|epidemi|hospital|clínic|clinic/i },
  { label: 'primera infancia y niñez', re: /niñ|infanc|menor(es)? de cinco|primera infancia|child|gestante|lactan/i },
  { label: 'agricultura y desarrollo rural', re: /agricult|campesin|rural|agro|huerta|pesca|ganader|vereda|corregimiento/i },
  { label: 'cambio climático y medio ambiente', re: /clim|ambient|agua|biodivers|resilien|sequía|sequia|inundaci|residuo|ecosistema/i },
  { label: 'género y mujeres', re: /género|genero|mujer|femenin|madre/i },
  { label: 'juventud', re: /joven|juventud|adolescen/i },
  { label: 'educación', re: /educa|escuel|aprendiz|docente|alfabetiz|formaci/i },
  { label: 'empleo y emprendimiento', re: /empleo|emprend|ingreso|empres|economía|economia|productiv|negocio/i },
  { label: 'tecnología e innovación', re: /tecnolog|digital|innovaci|software|datos|conectividad|plataforma/i },
  { label: 'agua y saneamiento', re: /agua|saneamiento|alcantarill|higiene|acueducto/i },
  { label: 'paz y derechos humanos', re: /paz|derechos humanos|víctima|victima|reconciliaci|conflicto/i },
  { label: 'inclusión y discapacidad', re: /discapac|inclusi|diversidad|migra|refugi/i },
  { label: 'vivienda y hábitat', re: /vivienda|hábitat|habitat|asentamiento|hacinamiento/i },
];

const COUNTRIES = [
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
];

function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function countryFromLocation(location: string): string {
  const raw = (location || '').trim();
  if (!raw) return 'Colombia';
  const norm = normalizeText(raw);
  for (const country of COUNTRIES) {
    if (norm.includes(normalizeText(country))) return country;
  }
  const first = raw.split(',')[0]?.trim() ?? '';
  if (first.length > 0 && first.length <= 40) {
    // Sin país reconocible se asume Colombia como mercado base del módulo.
    const normFirst = normalizeText(first);
    const known = COUNTRIES.find((country) => normalizeText(country) === normFirst);
    if (known) return known;
  }
  return 'Colombia';
}

export function detectFocusAreas(text: string, fallback = 'desarrollo social'): string[] {
  const hits = TOPIC_RULES.filter((r) => r.re.test(text)).map((r) => r.label);
  return hits.length > 0 ? Array.from(new Set(hits)).slice(0, 6) : [fallback];
}

/** Construye el perfil saneado a partir del expediente, sin exponer el brief. */
export function buildFunderProfile(project: Project): FunderProfile {
  const alt =
    project.alternatives.find((a) => a.id === project.selectedAlternativeId) ?? project.alternatives[0] ?? null;
  const budget = computeBudget({
    activities: project.activities,
    components: project.logframe?.components ?? [],
    contingencyPct: project.budgetSettings.contingencyPct,
    startDate: project.meta.startDate,
  });
  const schedule = computeSchedule(project.activities, project.meta.startDate);
  const scanText = [
    project.meta.sector,
    project.meta.population,
    alt?.title,
    alt?.approach,
    alt?.summary,
    alt?.expectedChange,
    project.summary?.generalObjective,
  ]
    .filter(Boolean)
    .join(' \n ');
  const sector = project.meta.sector.trim() || 'desarrollo social';
  const focusAreas = detectFocusAreas(scanText, sector);
  const hasOrg = Boolean(project.meta.organization.trim());
  return {
    sector,
    location: project.meta.location.trim(),
    country: countryFromLocation(project.meta.location),
    currency: project.meta.currency,
    budgetTotal: budget.total,
    durationMonths: schedule.totalMonths,
    focusAreas,
    organizationType: hasOrg ? 'organización constituida' : 'por confirmar',
  };
}

/**
 * Consultas de búsqueda web construidas solo con el perfil saneado
 * (sector, país, etiquetas temáticas y tipo de fondo). Nunca usan el brief.
 */
export function buildSearchQueries(profile: FunderProfile, filters: FundingFilters): string[] {
  const country = profile.country;
  const topics = profile.focusAreas.slice(0, 2).join(' ');
  const sector = profile.sector.slice(0, 60);
  const allTypes: FunderType[] = [
    'Cooperación',
    'Multilateral',
    'Público',
    'Filantropía',
    'Banca de desarrollo',
    'VC impacto',
    'Aceleradora',
  ];
  const types = filters.types.length > 0 ? filters.types : allTypes;
  const byType: Record<FunderType, string[]> = {
    Cooperación: [`fondo cooperación internacional ${sector} ${country} convocatoria 2026`],
    Multilateral: [`fondo multilateral ${topics} ${country} subvenciones elegibilidad`],
    Público: [`convocatoria fondo público ${sector} ${country} contrapartida`],
    Filantropía: [`fundación filantrópica ${topics} ${country} donaciones proyectos sociales`],
    'Banca de desarrollo': [`banca de desarrollo ${sector} ${country} crédito asistencia técnica`],
    'VC impacto': [
      `impact VC América Latina ${topics} ticket seed tesis inversión`,
      `fondo inversión de impacto ${country} ${sector} etapa temprana`,
    ],
    Aceleradora: [`aceleradora ${sector} ${country} convocatoria etapa temprana`],
  };

  const queries: string[] = [];
  for (const type of types) {
    queries.push(...byType[type]);
  }
  if (filters.geography !== 'proyecto') {
    queries.push(`global fund ${topics} developing countries grants eligibility`);
    queries.push(`fondo climático multilateral ${topics} proyectos comunitarios ${country}`);
  }
  return Array.from(new Set(queries)).slice(0, 10);
}
