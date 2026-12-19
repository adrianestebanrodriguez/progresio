import type {
  FunderCriterion,
  FunderSource,
  FunderTicket,
  FunderType,
} from '../types';

/** Ficha semilla del catálogo curado (sin encaje ni estado calculados). */
export type CatalogFunder = {
  id: string;
  name: string;
  type: FunderType;
  country: string;
  region: string;
  website: string;
  thesis: string;
  thesisBasis: 'declarada' | 'inferida';
  focusAreas: string[];
  instruments: string[];
  ticket: FunderTicket;
  deadline: string | null;
  eligibility: string[];
  criteria: FunderCriterion[];
  documents: string[];
  sources: FunderSource[];
};

interface CriteriaContext {
  name: string;
  focusAreas: string[];
  country: string;
}

function ticket(min: number | null, max: number | null, currency: string): FunderTicket {
  return { min, max, currency };
}

function focusText(ctx: CriteriaContext): string {
  return ctx.focusAreas.length > 0 ? ctx.focusAreas.join(', ') : 'desarrollo social';
}

function criteriaForType(type: FunderType, ctx: CriteriaContext): FunderCriterion[] {
  const focus = focusText(ctx);
  switch (type) {
    case 'Cooperación':
    case 'Multilateral':
      return [
        {
          id: 'thesis',
          label: 'Alineación temática',
          weight: 0.22,
          requirement: `Prioridades de ${ctx.name} en ${focus} y enfoque de derechos.`,
          evidenceRequired: 'Justificación y marco lógico con población y territorio.',
        },
        {
          id: 'legal',
          label: 'Elegibilidad legal',
          weight: 0.18,
          requirement: `Organización legalmente constituida en ${ctx.country} o país elegible, con al menos 2 años de operación.`,
          evidenceRequired: 'Certificado de existencia y representación legal, RUT y estatutos.',
        },
        {
          id: 'cofinancing',
          label: 'Contrapartida',
          weight: 0.15,
          requirement: 'Aporte local, en especie o de aliados (habitualmente 10–25 % del costo total).',
          evidenceRequired: 'Cartas de cofinanciamiento y presupuesto con fuentes por partida.',
        },
        {
          id: 'safeguards',
          label: 'Salvaguardas',
          weight: 0.15,
          requirement: 'Política ambiental, social, de género y protección de la niñez aplicable al proyecto.',
          evidenceRequired: 'Protocolo de salvaguardas y matriz de riesgos con medidas.',
        },
        {
          id: 'logframe',
          label: 'Marco lógico verificable',
          weight: 0.15,
          requirement: 'Indicadores con línea base y meta, medios de verificación y enfoque territorial.',
          evidenceRequired: 'Matriz de marco lógico completa y fuentes de datos.',
        },
        {
          id: 'capacity',
          label: 'Capacidad de ejecución',
          weight: 0.15,
          requirement: 'Equipo, administración y plan de adquisiciones proporcionales al monto y la duración.',
          evidenceRequired: 'Cronograma, organigrama y plan de compras.',
        },
      ];
    case 'Público':
      return [
        {
          id: 'legal',
          label: 'Elegibilidad legal',
          weight: 0.2,
          requirement: `Entidad elegible para convocatoria pública en ${ctx.country} (entidad territorial, organización sin ánimo de lucro o JAC según bases).`,
          evidenceRequired: 'Certificado de existencia legal y formato de inscripción de la convocatoria.',
        },
        {
          id: 'cofinancing',
          label: 'Contrapartida',
          weight: 0.2,
          requirement: 'Contrapartida municipal, departamental o comunitaria en dinero o en especie.',
          evidenceRequired: 'Certificado de disponibilidad presupuestal o acta de compromiso.',
        },
        {
          id: 'thesis',
          label: 'Alineación con prioridades públicas',
          weight: 0.2,
          requirement: `Coherencia con planes de desarrollo y prioridades sectoriales en ${focus}.`,
          evidenceRequired: 'Justificación que cite el plan de desarrollo y la política pública aplicable.',
        },
        {
          id: 'viability',
          label: 'Viabilidad técnica y presupuestal',
          weight: 0.2,
          requirement: 'Presupuesto detallado, actividades programadas y estudios básicos cuando aplique.',
          evidenceRequired: 'Presupuesto por partidas, cronograma y soportes técnicos.',
        },
        {
          id: 'territorial',
          label: 'Impacto territorial',
          weight: 0.2,
          requirement: `Población priorizada y resultados medibles en el territorio de ${ctx.country}.`,
          evidenceRequired: 'Línea base, metas territoriales y medios de verificación.',
        },
      ];
    case 'Filantropía':
      return [
        {
          id: 'thesis',
          label: 'Alineación con la misión',
          weight: 0.25,
          requirement: `Misión y prioridades de ${ctx.name} en ${focus}.`,
          evidenceRequired: 'Resumen ejecutivo y justificación del enfoque.',
        },
        {
          id: 'innovation',
          label: 'Innovación y evidencia',
          weight: 0.2,
          requirement: 'Propuesta novedosa con evidencia de pertinencia o resultados preliminares.',
          evidenceRequired: 'Diagnóstico, antecedentes y evidencia de demanda.',
        },
        {
          id: 'scalability',
          label: 'Escalamiento y replicabilidad',
          weight: 0.2,
          requirement: 'Potencial de crecer, replicarse o influir en política pública.',
          evidenceRequired: 'Estrategia de escalamiento y socios identificados.',
        },
        {
          id: 'capacity',
          label: 'Capacidad organizativa',
          weight: 0.2,
          requirement: 'Gobernanza, equipo y trayectoria de la organización ejecutora.',
          evidenceRequired: 'Equipo, gobernanza y resultados previos.',
        },
        {
          id: 'impact',
          label: 'Medición de impacto',
          weight: 0.15,
          requirement: 'Indicadores de cambio observables y sistema de seguimiento.',
          evidenceRequired: 'Marco lógico y tablero de indicadores.',
        },
      ];
    case 'Banca de desarrollo':
      return [
        {
          id: 'legal',
          label: 'Elegibilidad legal y crediticia',
          weight: 0.2,
          requirement: 'Personería jurídica vigente y capacidad de endeudamiento.',
          evidenceRequired: 'Estados financieros, certificado legal y referencias.',
        },
        {
          id: 'sustainability',
          label: 'Viabilidad financiera',
          weight: 0.2,
          requirement: 'Flujo de caja o modelo de ingresos que permita pagar la operación.',
          evidenceRequired: 'Proyección financiera y fuentes de repago.',
        },
        {
          id: 'ticket',
          label: 'Monto dentro del rango',
          weight: 0.2,
          requirement: 'Monto solicitado compatible con el portafolio y el destino del crédito.',
          evidenceRequired: 'Presupuesto y plan de inversiones.',
        },
        {
          id: 'impact',
          label: 'Impacto medible',
          weight: 0.2,
          requirement: 'Resultados sociales o ambientales verificables del uso del recurso.',
          evidenceRequired: 'Indicadores de impacto y línea base.',
        },
        {
          id: 'cofinancing',
          label: 'Garantías o contrapartida',
          weight: 0.2,
          requirement: 'Garantías, aval o aporte propio según el instrumento.',
          evidenceRequired: 'Soportes patrimoniales o cartas de garantía.',
        },
      ];
    case 'VC impacto':
      return [
        {
          id: 'thesis',
          label: 'Tesis sectorial',
          weight: 0.2,
          requirement: `Inversión en ${focus} con intención de impacto.`,
          evidenceRequired: 'Tesis del proyecto y problema que resuelve.',
        },
        {
          id: 'stage',
          label: 'Etapa de inversión',
          weight: 0.2,
          requirement: 'Etapa temprana (pre-semilla, semilla o Serie A) con ruta de crecimiento.',
          evidenceRequired: 'Hitos alcanzados y uso de fondos.',
        },
        {
          id: 'ticket',
          label: 'Ticket y modelo de negocio',
          weight: 0.15,
          requirement: 'Monto solicitado dentro del ticket del fondo y modelo escalable.',
          evidenceRequired: 'Modelo de ingresos, costos y proyección de crecimiento.',
        },
        {
          id: 'instrument',
          label: 'Instrumento',
          weight: 0.15,
          requirement: 'Equity, deuda convertible u otro instrumento compatible con la figura legal.',
          evidenceRequired: 'Estructura de propiedad y vehículo de inversión.',
        },
        {
          id: 'impact',
          label: 'Tracción e impacto',
          weight: 0.15,
          requirement: 'Evidencia de demanda o tracción y métricas de impacto medibles.',
          evidenceRequired: 'Datos de usuarios/ventas y sistema de medición de impacto.',
        },
        {
          id: 'capacity',
          label: 'Equipo',
          weight: 0.15,
          requirement: 'Equipo fundador con capacidades complementarias y dedicación.',
          evidenceRequired: 'Perfiles del equipo y reparto de roles.',
        },
      ];
    case 'Aceleradora':
      return [
        {
          id: 'thesis',
          label: 'Alineación con el programa',
          weight: 0.25,
          requirement: `Foco de ${ctx.name} en ${focus} y en etapa temprana.`,
          evidenceRequired: 'Descripción del proyecto y problema.',
        },
        {
          id: 'stage',
          label: 'Etapa temprana',
          weight: 0.2,
          requirement: 'Soluciones en validación o piloto con apertura a mentoría.',
          evidenceRequired: 'Evidencia del piloto o prototipo.',
        },
        {
          id: 'capacity',
          label: 'Equipo',
          weight: 0.2,
          requirement: 'Equipo comprometido y con capacidades para ejecutar el programa.',
          evidenceRequired: 'Perfiles y disponibilidad del equipo.',
        },
        {
          id: 'instrument',
          label: 'Modelo y modelo de intervención',
          weight: 0.2,
          requirement: 'Modelo de intervención claro y posibilidad de operar con aliados.',
          evidenceRequired: 'Teoría de cambio y plan operativo.',
        },
        {
          id: 'impact',
          label: 'Impacto esperado',
          weight: 0.15,
          requirement: 'Cambio social medible en la población objetivo.',
          evidenceRequired: 'Indicadores y línea base.',
        },
      ];
  }
}

function docsForType(type: FunderType): string[] {
  switch (type) {
    case 'Cooperación':
    case 'Multilateral':
      return ['Formulario de propuesta', 'Marco lógico', 'Presupuesto detallado', 'Certificado legal', 'Cartas de aliados'];
    case 'Público':
      return ['Formato de inscripción', 'Presupuesto y cronograma', 'Certificado legal', 'Certificado de contrapartida'];
    case 'Filantropía':
      return ['Carta de intención', 'Resumen ejecutivo', 'Presupuesto', 'Indicadores de impacto'];
    case 'Banca de desarrollo':
      return ['Estados financieros', 'Plan de inversiones', 'Proyección de flujo de caja', 'Garantías'];
    case 'VC impacto':
      return ['Pitch deck', 'Modelo financiero', 'Métricas de tracción', 'Estructura de propiedad'];
    case 'Aceleradora':
      return ['Formulario de postulación', 'Video o pitch breve', 'Equipo y hoja de ruta'];
  }
}

interface Seed {
  id: string;
  name: string;
  type: FunderType;
  country: string;
  region: string;
  website: string;
  thesis: string;
  focusAreas: string[];
  instruments: string[];
  ticket: FunderTicket;
  eligibility: string[];
  thesisBasis?: 'declarada' | 'inferida';
}

function seed(s: Seed): CatalogFunder {
  const website = s.website.replace(/\/$/, '');
  return {
    id: s.id,
    name: s.name,
    type: s.type,
    country: s.country,
    region: s.region,
    website,
    thesis: s.thesis,
    thesisBasis: s.thesisBasis ?? 'inferida',
    focusAreas: s.focusAreas,
    instruments: s.instruments,
    ticket: s.ticket,
    deadline: null,
    eligibility: s.eligibility,
    criteria: criteriaForType(s.type, { name: s.name, focusAreas: s.focusAreas, country: s.country }),
    documents: docsForType(s.type),
    sources: [{ title: `Sitio oficial — ${s.name}`, url: website, accessedAt: '' }],
  };
}

/**
 * Catálogo semilla curado (no exhaustivo). Sirve como base estable sin búsqueda web,
 * como respaldo si la búsqueda no devuelve fuentes y como punto de partida del radar.
 * Montos orientativos: verificar convocatoria y ticket vigentes en el sitio oficial.
 */
export const FUNDER_CATALOG: CatalogFunder[] = [
  /* ------------------------------ Cooperación ------------------------------ */
  seed({
    id: 'cat-aecid-co',
    name: 'AECID — Cooperación Española en Colombia',
    type: 'Cooperación',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.aecid.es',
    thesis: 'Cooperación técnica y financiera para derechos humanos, género, gobernanza democrática, desarrollo rural y acción climática.',
    focusAreas: ['género y mujeres', 'paz y derechos humanos', 'agricultura y desarrollo rural', 'cambio climático y medio ambiente'],
    instruments: ['Subvención', 'Cooperación técnica'],
    ticket: ticket(50_000, 1_000_000, 'EUR'),
    eligibility: ['Organizaciones sin ánimo de lucro y entidades públicas en Colombia', 'Experiencia mínima de 2 años en proyectos de cooperación'],
  }),
  seed({
    id: 'cat-giz-co',
    name: 'GIZ — Cooperación Técnica Alemana en Colombia',
    type: 'Cooperación',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.giz.de',
    thesis: 'Fortalece capacidades institucionales y comunitarias en paz, clima, biodiversidad, energía y desarrollo rural inclusivo.',
    focusAreas: ['cambio climático y medio ambiente', 'agricultura y desarrollo rural', 'paz y derechos humanos', 'empleo y emprendimiento'],
    instruments: ['Cooperación técnica', 'Fondos de cofinanciación'],
    ticket: ticket(30_000, 500_000, 'EUR'),
    eligibility: ['Organizaciones con trayectoria y capacidad de gestión', 'Ejecución mediante convenios con socios locales'],
  }),
  seed({
    id: 'cat-canada-co',
    name: 'Fondo Canadá para Iniciativas Locales — Colombia',
    type: 'Cooperación',
    country: 'Canadá',
    region: 'Colombia',
    website: 'https://www.canadainternational.gc.ca/colombia/',
    thesis: 'Apoya pequeñas iniciativas locales de derechos humanos, género, gobernanza inclusiva y acción climática.',
    focusAreas: ['género y mujeres', 'paz y derechos humanos', 'cambio climático y medio ambiente', 'inclusión y discapacidad'],
    instruments: ['Subvención'],
    ticket: ticket(5_000, 50_000, 'CAD'),
    eligibility: ['Organizaciones de la sociedad civil legalmente constituidas en Colombia', 'Propuestas de hasta 18 meses'],
  }),
  seed({
    id: 'cat-usaid-co',
    name: 'USAID — Colombia',
    type: 'Cooperación',
    country: 'Estados Unidos',
    region: 'Colombia',
    website: 'https://www.usaid.gov/colombia',
    thesis: 'Programas de desarrollo inclusivo, medio ambiente, gobernanza y medios de vida en territorios afectados por el conflicto.',
    focusAreas: ['paz y derechos humanos', 'agricultura y desarrollo rural', 'cambio climático y medio ambiente', 'empleo y emprendimiento'],
    instruments: ['Subvención', 'Contrato de cooperación'],
    ticket: ticket(100_000, 5_000_000, 'USD'),
    eligibility: ['Organizaciones con capacidad administrativa y financiera comprobada', 'Registro en portales del Gobierno de Estados Unidos'],
  }),
  seed({
    id: 'cat-jica-co',
    name: 'JICA — Agencia de Cooperación del Japón en Colombia',
    type: 'Cooperación',
    country: 'Japón',
    region: 'Colombia',
    website: 'https://www.jica.go.jp',
    thesis: 'Cooperación técnica y financiera para desarrollo rural, salud, educación y reducción de desigualdades.',
    focusAreas: ['salud', 'educación', 'agricultura y desarrollo rural', 'agua y saneamiento'],
    instruments: ['Cooperación técnica', 'Crédito concesional'],
    ticket: ticket(100_000, 3_000_000, 'USD'),
    eligibility: ['Entidades públicas y organizaciones con experiencia demostrada', 'Alineación con prioridades del Gobierno de Colombia'],
  }),

  /* ------------------------------ Multilateral ----------------------------- */
  seed({
    id: 'cat-unfpa-co',
    name: 'UNFPA — Fondo de Población de las Naciones Unidas en Colombia',
    type: 'Multilateral',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://colombia.unfpa.org',
    thesis: 'Salud sexual y reproductiva, igualdad de género, juventud y prevención de violencias basadas en género.',
    focusAreas: ['género y mujeres', 'salud', 'juventud', 'paz y derechos humanos'],
    instruments: ['Subvención', 'Contrato de servicios'],
    ticket: ticket(20_000, 400_000, 'USD'),
    eligibility: ['Organizaciones sin ánimo de lucro con experiencia en salud o género', 'Protección de niñez y salvaguardas vigentes'],
  }),
  seed({
    id: 'cat-unicef-co',
    name: 'UNICEF — Colombia',
    type: 'Multilateral',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.unicef.org/colombia',
    thesis: 'Derechos de la niñez y adolescencia: nutrición, primera infancia, educación, protección y participación.',
    focusAreas: ['primera infancia y niñez', 'seguridad alimentaria y nutrición', 'salud', 'educación'],
    instruments: ['Subvención', 'Acuerdo de cooperación'],
    ticket: ticket(30_000, 800_000, 'USD'),
    eligibility: ['Organizaciones con experiencia en niñez y protección infantil', 'Política de salvaguarda y conducta ética'],
  }),
  seed({
    id: 'cat-wfp-co',
    name: 'Programa Mundial de Alimentos — WFP Colombia',
    type: 'Multilateral',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.wfp.org/countries/colombia',
    thesis: 'Seguridad alimentaria, nutrición y medios de vida resilientes en comunidades vulnerables.',
    focusAreas: ['seguridad alimentaria y nutrición', 'agricultura y desarrollo rural', 'paz y derechos humanos'],
    instruments: ['Subvención', 'Asistencia técnica'],
    ticket: ticket(50_000, 1_000_000, 'USD'),
    eligibility: ['Socios con experiencia en seguridad alimentaria y logística', 'Capacidad de gestión de compras y distribución'],
  }),
  seed({
    id: 'cat-fao-co',
    name: 'FAO — Organización de las Naciones Unidas para la Alimentación y la Agricultura en Colombia',
    type: 'Multilateral',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.fao.org/colombia',
    thesis: 'Sistemas alimentarios sostenibles, agricultura familiar, nutrición y gestión sostenible de recursos naturales.',
    focusAreas: ['seguridad alimentaria y nutrición', 'agricultura y desarrollo rural', 'cambio climático y medio ambiente'],
    instruments: ['Subvención', 'Asistencia técnica'],
    ticket: ticket(40_000, 800_000, 'USD'),
    eligibility: ['Organizaciones con experiencia en agricultura o seguridad alimentaria', 'Enfoque territorial y de género'],
  }),
  seed({
    id: 'cat-pnud-co',
    name: 'PNUD Colombia — Fondo para la Consolidación de la Paz',
    type: 'Multilateral',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.undp.org/es/colombia',
    thesis: 'Construcción de paz, gobernanza local, reconciliación y desarrollo territorial sostenible.',
    focusAreas: ['paz y derechos humanos', 'empleo y emprendimiento', 'agricultura y desarrollo rural'],
    instruments: ['Subvención', 'Cooperación técnica'],
    ticket: ticket(20_000, 500_000, 'USD'),
    eligibility: ['Organizaciones sociales y comunitarias en territorios priorizados', 'Enfoque de derechos y género'],
  }),
  seed({
    id: 'cat-gcf',
    name: 'Green Climate Fund (Fondo Verde para el Clima)',
    type: 'Multilateral',
    country: 'Global',
    region: 'Global',
    website: 'https://www.greenclimate.fund',
    thesis: 'Financiamiento climático para mitigación y adaptación con impacto transformador en países en desarrollo.',
    focusAreas: ['cambio climático y medio ambiente', 'agricultura y desarrollo rural', 'agua y saneamiento'],
    instruments: ['Subvención', 'Crédito concesional', 'Garantías'],
    ticket: ticket(500_000, 50_000_000, 'USD'),
    eligibility: ['Acceso mediante entidades acreditadas', 'Alineación con planes nacionales de clima y salvaguardas ambientales y sociales'],
  }),
  seed({
    id: 'cat-gef',
    name: 'GEF — Fondo para el Medio Ambiente Mundial',
    type: 'Multilateral',
    country: 'Global',
    region: 'Global',
    website: 'https://www.thegef.org',
    thesis: 'Biodiversidad, cambio climático, tierras degradadas, aguas internacionales y productos químicos.',
    focusAreas: ['cambio climático y medio ambiente', 'agua y saneamiento', 'agricultura y desarrollo rural'],
    instruments: ['Subvención', 'Cofinanciamiento'],
    ticket: ticket(100_000, 5_000_000, 'USD'),
    eligibility: ['Ejecución a través de agencias miembros o del mecanismo de pequeñas donaciones', 'Impacto ambiental global demostrable'],
  }),

  /* -------------------------- Público (Colombia) -------------------------- */
  seed({
    id: 'cat-minciencias',
    name: 'Minciencias — Convocatorias de ciencia, tecnología e innovación',
    type: 'Público',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://minciencias.gov.co',
    thesis: 'Financia investigación, innovación social y apropiación del conocimiento en alianza con territorios y organizaciones.',
    focusAreas: ['tecnología e innovación', 'educación', 'salud', 'cambio climático y medio ambiente'],
    instruments: ['Subvención', 'Fondo de cofinanciación'],
    ticket: ticket(100_000_000, 1_500_000_000, 'COP'),
    eligibility: ['Organizaciones o alianzas con grupo de investigación o innovación registrado', 'Cumplir bases de cada convocatoria'],
  }),
  seed({
    id: 'cat-prosperidad',
    name: 'Prosperidad Social — Programas y convocatorias de inclusión social',
    type: 'Público',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://prosperidadsocial.gov.co',
    thesis: 'Superación de la pobreza, inclusión productiva, primera infancia y fortalecimiento comunitario territorial.',
    focusAreas: ['empleo y emprendimiento', 'primera infancia y niñez', 'seguridad alimentaria y nutrición', 'paz y derechos humanos'],
    instruments: ['Subvención', 'Contrato interadministrativo'],
    ticket: ticket(100_000_000, 1_000_000_000, 'COP'),
    eligibility: ['Entidades territoriales, organizaciones comunitarias y sociales', 'Población en situación de pobreza o vulnerabilidad'],
  }),
  seed({
    id: 'cat-minagricultura',
    name: 'MinAgricultura — Direcciones de Mujer Rural, Juventud y Desarrollo Rural',
    type: 'Público',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.minagricultura.gov.co',
    thesis: 'Desarrollo rural territorial, agricultura campesina, mujer rural, juventud y asociatividad.',
    focusAreas: ['agricultura y desarrollo rural', 'género y mujeres', 'juventud', 'seguridad alimentaria y nutrición'],
    instruments: ['Subvención', 'Cofinanciación'],
    ticket: ticket(50_000_000, 800_000_000, 'COP'),
    eligibility: ['Organizaciones campesinas, asociaciones y entidades territoriales', 'Contrapartida municipal o en especie'],
  }),
  seed({
    id: 'cat-icbf',
    name: 'ICBF — Instituto Colombiano de Bienestar Familiar',
    type: 'Público',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.icbf.gov.co',
    thesis: 'Prevención de la vulneración de derechos de la niñez, primera infancia, nutrición y fortalecimiento familiar.',
    focusAreas: ['primera infancia y niñez', 'seguridad alimentaria y nutrición', 'salud'],
    instruments: ['Contrato de aportes', 'Convenio'],
    ticket: ticket(50_000_000, 1_500_000_000, 'COP'),
    eligibility: ['Organizaciones sin ánimo de lucro con experiencia en atención a la niñez', 'Estándares de protección y talento humano idóneo'],
  }),
  seed({
    id: 'cat-minsalud',
    name: 'Ministerio de Salud y Protección Social — Programas de salud pública',
    type: 'Público',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.minsalud.gov.co',
    thesis: 'Promoción de la salud, seguridad alimentaria y nutricional, salud comunitaria y determinantes sociales.',
    focusAreas: ['salud', 'seguridad alimentaria y nutrición', 'agua y saneamiento', 'primera infancia y niñez'],
    instruments: ['Convenio', 'Subvención'],
    ticket: ticket(100_000_000, 2_000_000_000, 'COP'),
    eligibility: ['Entidades territoriales, ESE y organizaciones con experiencia en salud pública', 'Alineación con el Plan Decenal de Salud Pública'],
  }),

  /* ------------------------------ Filantropía ----------------------------- */
  seed({
    id: 'cat-kellogg',
    name: 'Fundación W.K. Kellogg',
    type: 'Filantropía',
    country: 'Estados Unidos',
    region: 'Latinoamérica',
    website: 'https://www.wkkf.org',
    thesis: 'Sistemas alimentarios justos, bienestar infantil y liderazgo comunitario en América Latina y África.',
    focusAreas: ['seguridad alimentaria y nutrición', 'primera infancia y niñez', 'agricultura y desarrollo rural'],
    instruments: ['Subvención'],
    ticket: ticket(25_000, 500_000, 'USD'),
    eligibility: ['Organizaciones de la sociedad civil con trabajo territorial', 'Enfoque de justicia racial y de género'],
  }),
  seed({
    id: 'cat-ford',
    name: 'Fundación Ford',
    type: 'Filantropía',
    country: 'Estados Unidos',
    region: 'Global',
    website: 'https://www.fordfoundation.org',
    thesis: 'Justicia social, derechos humanos, igualdad de género, juventud y acción climática.',
    focusAreas: ['paz y derechos humanos', 'género y mujeres', 'juventud', 'cambio climático y medio ambiente'],
    instruments: ['Subvención', 'Fondo flexible'],
    ticket: ticket(50_000, 500_000, 'USD'),
    eligibility: ['Organizaciones y movimientos sociales con enfoque de derechos', 'Propuestas con estrategia de incidencia'],
  }),
  seed({
    id: 'cat-osf',
    name: 'Open Society Foundations',
    type: 'Filantropía',
    country: 'Estados Unidos',
    region: 'Global',
    website: 'https://www.opensocietyfoundations.org',
    thesis: 'Sociedades abiertas, derechos humanos, democracia, justicia climática y equidad.',
    focusAreas: ['paz y derechos humanos', 'género y mujeres', 'cambio climático y medio ambiente', 'inclusión y discapacidad'],
    instruments: ['Subvención'],
    ticket: ticket(25_000, 400_000, 'USD'),
    eligibility: ['Organizaciones de la sociedad civil con trabajo en derechos', 'Registro legal vigente'],
  }),
  seed({
    id: 'cat-mastercard',
    name: 'Fundación Mastercard',
    type: 'Filantropía',
    country: 'Canadá',
    region: 'Global',
    website: 'https://mastercardfdn.org',
    thesis: 'Inclusión financiera, empleo digno para jóvenes y mujeres, y acceso a educación.',
    focusAreas: ['juventud', 'género y mujeres', 'empleo y emprendimiento', 'educación'],
    instruments: ['Subvención', 'Alianza programática'],
    ticket: ticket(100_000, 2_000_000, 'USD'),
    eligibility: ['Organizaciones con capacidad de ejecución a gran escala', 'Enfoque en jóvenes y mujeres vulnerables'],
  }),
  seed({
    id: 'cat-rockefeller',
    name: 'Fundación Rockefeller',
    type: 'Filantropía',
    country: 'Estados Unidos',
    region: 'Global',
    website: 'https://www.rockefellerfoundation.org',
    thesis: 'Sistemas alimentarios resilientes, energía limpia y equidad en salud.',
    focusAreas: ['seguridad alimentaria y nutrición', 'cambio climático y medio ambiente', 'salud'],
    instruments: ['Subvención', 'Inversión de impacto'],
    ticket: ticket(50_000, 1_000_000, 'USD'),
    eligibility: ['Organizaciones con propuestas de innovación sistémica', 'Evidencia de alianzas multisectoriales'],
  }),
  seed({
    id: 'cat-fondo-accion',
    name: 'Fondo Acción',
    type: 'Filantropía',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://fondoaccion.org',
    thesis: 'Conservación, cambio climático, medios de vida sostenibles y fortalecimiento de organizaciones locales en Colombia.',
    focusAreas: ['cambio climático y medio ambiente', 'agricultura y desarrollo rural', 'paz y derechos humanos'],
    instruments: ['Subvención', 'Fondo de cofinanciación'],
    ticket: ticket(20_000, 300_000, 'USD'),
    eligibility: ['Organizaciones comunitarias y ambientales en Colombia', 'Enfoque territorial y de género'],
  }),
  seed({
    id: 'cat-bolivar-davivienda',
    name: 'Fundación Bolívar Davivienda',
    type: 'Filantropía',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.fundacionbolivardavivienda.org',
    thesis: 'Educación, primera infancia, emprendimiento social y desarrollo territorial en Colombia.',
    focusAreas: ['primera infancia y niñez', 'educación', 'empleo y emprendimiento'],
    instruments: ['Subvención', 'Acompañamiento técnico'],
    ticket: ticket(30_000_000, 500_000_000, 'COP'),
    eligibility: ['Organizaciones sin ánimo de lucro en Colombia', 'Proyectos con resultados medibles y sostenibilidad'],
  }),

  /* -------------------------- Banca de desarrollo ------------------------- */
  seed({
    id: 'cat-findeter',
    name: 'Findeter — Financiera de Desarrollo Territorial',
    type: 'Banca de desarrollo',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.findeter.gov.co',
    thesis: 'Crédito y asistencia técnica para infraestructura social, sostenibilidad y desarrollo territorial.',
    focusAreas: ['agua y saneamiento', 'cambio climático y medio ambiente', 'salud', 'educación'],
    instruments: ['Crédito', 'Asistencia técnica'],
    ticket: ticket(500_000_000, 20_000_000_000, 'COP'),
    eligibility: ['Entidades territoriales y empresas de servicios públicos', 'Capacidad de pago y proyecto de inversión viable'],
  }),
  seed({
    id: 'cat-bancoldex',
    name: 'Bancóldex — Banco de Desarrollo Empresarial',
    type: 'Banca de desarrollo',
    country: 'Colombia',
    region: 'Colombia',
    website: 'https://www.bancoldex.com',
    thesis: 'Financiamiento y acompañamiento a mipymes, emprendimiento social y encadenamientos productivos.',
    focusAreas: ['empleo y emprendimiento', 'agricultura y desarrollo rural', 'tecnología e innovación'],
    instruments: ['Crédito', 'Garantías', 'Asistencia técnica'],
    ticket: ticket(50_000_000, 5_000_000_000, 'COP'),
    eligibility: ['Empresas y organizaciones con actividad económica registrada', 'Viabilidad financiera y garantías según línea'],
  }),

  /* ------------------------------- VC impacto ------------------------------ */
  seed({
    id: 'cat-acumen',
    name: 'Acumen — Latinoamérica',
    type: 'VC impacto',
    country: 'Estados Unidos',
    region: 'Latinoamérica',
    website: 'https://acumen.org',
    thesis: 'Inversiones de impacto en energía, agricultura, agua, salud y educación para poblaciones de bajos ingresos.',
    focusAreas: ['agricultura y desarrollo rural', 'salud', 'agua y saneamiento', 'educación'],
    instruments: ['Equity', 'Deuda', 'Deuda convertible'],
    ticket: ticket(250_000, 3_000_000, 'USD'),
    eligibility: ['Empresas u organizaciones con modelo de negocio y tracción demostrable', 'Enfoque en población de bajos ingresos'],
  }),
  seed({
    id: 'cat-bidlab',
    name: 'BID Lab — Laboratorio de Innovación del Grupo BID',
    type: 'VC impacto',
    country: 'Estados Unidos',
    region: 'Latinoamérica',
    website: 'https://bidlab.org',
    thesis: 'Innovación para la inclusión social y económica en América Latina: startups, tecnología y modelos disruptivos.',
    focusAreas: ['tecnología e innovación', 'empleo y emprendimiento', 'inclusión y discapacidad', 'seguridad alimentaria y nutrición'],
    instruments: ['Subvención', 'Equity', 'Deuda convertible'],
    ticket: ticket(50_000, 1_500_000, 'USD'),
    eligibility: ['Startups y organizaciones innovadoras con presencia en Latinoamérica', 'Evidencia de modelo y equipo'],
  }),
  seed({
    id: 'cat-pomona',
    name: 'Pomona Impact',
    type: 'VC impacto',
    country: 'Guatemala',
    region: 'Latinoamérica',
    website: 'https://pomonaimpact.com',
    thesis: 'Inversión en empresas que mejoran medios de vida, alimentación y acceso a servicios en Centroamérica y la región andina.',
    focusAreas: ['agricultura y desarrollo rural', 'seguridad alimentaria y nutrición', 'salud'],
    instruments: ['Equity', 'Deuda'],
    ticket: ticket(100_000, 1_500_000, 'USD'),
    eligibility: ['Empresas con tracción temprana y modelo escalable', 'Impacto social verificable'],
  }),
  seed({
    id: 'cat-yunus',
    name: 'Yunus Social Business Andes',
    type: 'VC impacto',
    country: 'Colombia',
    region: 'Latinoamérica',
    website: 'https://www.yunussb.com',
    thesis: 'Negocios sociales que resuelven problemas sociales con sostenibilidad financiera y enfoque base de la pirámide.',
    focusAreas: ['empleo y emprendimiento', 'agricultura y desarrollo rural', 'salud', 'educación'],
    instruments: ['Deuda', 'Equity', 'Acompañamiento técnico'],
    ticket: ticket(50_000, 800_000, 'USD'),
    eligibility: ['Negocios sociales en etapa temprana o crecimiento', 'Modelo de ingresos y equipo dedicado'],
  }),
  seed({
    id: 'cat-capria',
    name: 'Capria Ventures',
    type: 'VC impacto',
    country: 'Estados Unidos',
    region: 'Global',
    website: 'https://www.capria.vc',
    thesis: 'Inversión en fondos y empresas de tecnología con impacto en mercados emergentes.',
    focusAreas: ['tecnología e innovación', 'empleo y emprendimiento', 'inclusión y discapacidad'],
    instruments: ['Equity'],
    ticket: ticket(500_000, 5_000_000, 'USD'),
    eligibility: ['Startups tecnológicas en etapa semilla o Serie A', 'Crecimiento y gobernanza demostrables'],
  }),

  /* ------------------------------ Aceleradoras ----------------------------- */
  seed({
    id: 'cat-newventures',
    name: 'New Ventures LatAm',
    type: 'Aceleradora',
    country: 'México',
    region: 'Latinoamérica',
    website: 'https://www.newventures.lat',
    thesis: 'Aceleración de emprendimientos sostenibles con impacto social y ambiental en América Latina.',
    focusAreas: ['cambio climático y medio ambiente', 'empleo y emprendimiento', 'agricultura y desarrollo rural'],
    instruments: ['Aceleración', 'Conexión con inversionistas'],
    ticket: ticket(20_000, 100_000, 'USD'),
    eligibility: ['Emprendimientos en etapa temprana con solución validada', 'Equipo a tiempo completo'],
  }),
  seed({
    id: 'cat-vilcap',
    name: 'Village Capital',
    type: 'Aceleradora',
    country: 'Estados Unidos',
    region: 'Global',
    website: 'https://vilcap.com',
    thesis: 'Programas de aceleración con metodología entre pares para emprendimientos de impacto en mercados emergentes.',
    focusAreas: ['tecnología e innovación', 'seguridad alimentaria y nutrición', 'empleo y emprendimiento', 'salud'],
    instruments: ['Aceleración', 'Inversión temprana'],
    ticket: ticket(50_000, 250_000, 'USD'),
    eligibility: ['Startups con impacto social o ambiental medible', 'Etapa pre-semilla o semilla'],
  }),
  seed({
    id: 'cat-socialab',
    name: 'Socialab',
    type: 'Aceleradora',
    country: 'Chile',
    region: 'Latinoamérica',
    website: 'https://socialab.com',
    thesis: 'Desafíos de innovación social y acompañamiento a emprendimientos que resuelven problemas comunitarios.',
    focusAreas: ['empleo y emprendimiento', 'educación', 'primera infancia y niñez', 'cambio climático y medio ambiente'],
    instruments: ['Aceleración', 'Premios y subvenciones semilla'],
    ticket: ticket(10_000, 60_000, 'USD'),
    eligibility: ['Equipos con solución en validación o piloto', 'Enfoque en innovación social abierta'],
  }),
];

export function catalogById(id: string): CatalogFunder | undefined {
  return FUNDER_CATALOG.find((f) => f.id === id);
}
