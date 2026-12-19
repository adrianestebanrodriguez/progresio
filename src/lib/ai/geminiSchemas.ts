/**
 * Esquemas JSON (responseJsonSchema) para la salida estructurada de Gemini.
 * Solo se usan las palabras clave admitidas por la API: type, description, enum,
 * items, minItems, maxItems, minimum, maximum, properties, required, additionalProperties.
 */

type S = Record<string, unknown>;

const str = (description?: string): S => ({ type: 'string', ...(description ? { description } : {}) });

/**
 * Entero. Los rangos (minimum/maximum) son opcionales: en etapas con arreglos
 * grandes se omiten porque la API de Gemini cuenta cada valor entero como un
 * estado de la gramática y rechaza los esquemas demasiado grandes.
 */
const int = (description: string, minimum?: number, maximum?: number): S => ({
  type: 'integer',
  description,
  ...(minimum !== undefined ? { minimum } : {}),
  ...(maximum !== undefined ? { maximum } : {}),
});

const num = (description: string, minimum?: number, maximum?: number): S => ({
  type: 'number',
  description,
  ...(minimum !== undefined ? { minimum } : {}),
  ...(maximum !== undefined ? { maximum } : {}),
});

const arr = (items: S, description: string, minItems?: number, maxItems?: number): S => ({
  type: 'array',
  description,
  items,
  ...(minItems !== undefined ? { minItems } : {}),
  ...(maxItems !== undefined ? { maxItems } : {}),
});

const en = (values: string[], description: string): S => ({
  type: 'string',
  enum: values,
  description,
});

function obj(props: Record<string, S>): S {
  return {
    type: 'object',
    properties: props,
    required: Object.keys(props),
    additionalProperties: false,
  };
}

const alternativeSchema = obj({
  title: str('Título breve y atractivo de la alternativa (máximo 12 palabras).'),
  approach: str('Nombre corto del enfoque (máximo 6 palabras).'),
  mechanism: str('Cómo produce el cambio esta alternativa (una frase).'),
  summary: str('Idea central de la alternativa (2 a 4 frases).'),
  targetFocus: str('A quién involucra directamente y cómo.'),
  keyActions: arr(str('Acción concreta.'), 'Entre 3 y 5 acciones clave.', 3, 5),
  expectedChange: str('Cambio observable en la población objetivo.'),
  whyDifferent: str('Por qué se diferencia de las soluciones actuales descritas.'),
  novelty: str('Qué la hace novedosa para ese territorio.'),
  risks: arr(str('Riesgo.'), 'Entre 1 y 3 riesgos principales.', 1, 3),
  feasibility: en(['Alta', 'Media', 'Baja'], 'Factibilidad de implementación.'),
  timeToResultsMonths: int('Meses hasta observar resultados (1 a 60).', 1, 60),
  estimatedDurationMonths: int('Duración total sugerida en meses (6 a 36).', 6, 36),
  estimatedBudgetLevel: en(['Bajo', 'Medio', 'Alto'], 'Nivel presupuestal relativo.'),
});

export const alternativesJsonSchema: S = obj({
  alternatives: arr(alternativeSchema, 'Exactamente 4 alternativas con mecanismos distintos.', 4, 4),
});

const stakeholderSchema = obj({
  name: str('Nombre propio y concreto del actor.'),
  type: en(
    ['Público', 'Privado', 'Social', 'Comunitario', 'Académico', 'Cooperación', 'Otro'],
    'Tipo de actor.',
  ),
  role: str('Rol o relación con el problema.'),
  expectation: str('Interés o expectativa frente al proyecto.'),
  power: en(['Alto', 'Medio', 'Bajo'], 'Poder o influencia sobre el proyecto.'),
  position: en(['A favor', 'Neutral', 'En contra'], 'Posición frente al proyecto.'),
  strategy: str('Estrategia concreta para involucrarlo o gestionarlo.'),
});

export const stakeholdersJsonSchema: S = obj({
  stakeholders: arr(stakeholderSchema, 'Entre 8 y 12 actores relevantes y diversos.', 8, 12),
});

export const treesJsonSchema: S = obj({
  problemTree: obj({
    central: str('Problema central como situación negativa existente (una frase).'),
    causes: arr(
      obj({
        text: str('Causa directa del problema central.'),
        subcauses: arr(str('Subcausa que explica la causa directa.'), 'Entre 1 y 4 subcausas.', 1, 4),
      }),
      'Entre 3 y 5 causas directas.',
      3,
      5,
    ),
    effects: arr(
      obj({
        text: str('Efecto directo del problema central.'),
        subeffects: arr(str('Subefecto o consecuencia del efecto directo.'), 'Entre 1 y 3 subefectos.', 1, 3),
      }),
      'Entre 2 y 4 efectos directos.',
      2,
      4,
    ),
  }),
  objectiveTree: obj({
    central: str('Problema central convertido en objetivo (situación deseada, una frase).'),
    means: arr(
      obj({
        text: str('Medio correspondiente a la causa en el mismo orden.'),
        submeans: arr(str('Submedio correspondiente a la subcausa en el mismo orden.'), 'Misma cantidad que las subcausas.', 1, 4),
      }),
      'Un medio por cada causa, en el mismo orden.',
      3,
      5,
    ),
    ends: arr(
      obj({
        text: str('Fin correspondiente al efecto en el mismo orden.'),
        subends: arr(str('Subfin correspondiente al subefecto en el mismo orden.'), 'Misma cantidad que los subefectos.', 1, 3),
      }),
      'Un fin por cada efecto, en el mismo orden.',
      2,
      4,
    ),
  }),
});

const indicatorSchema = obj({
  name: str('Nombre medible del indicador (incluye el sujeto y la unidad de medida).'),
  baseline: str('Línea base con valor inicial.'),
  target: str('Meta con valor y plazo.'),
});

const levelFields = {
  statement: str('Resumen narrativo del nivel.'),
  indicators: arr(indicatorSchema, 'Entre 1 y 3 indicadores.', 1, 3),
  meansOfVerification: arr(str('Medio de verificación.'), 'Entre 1 y 3 medios de verificación.', 1, 3),
  assumptions: arr(str('Supuesto externo.'), 'Entre 1 y 3 supuestos.', 1, 3),
};

export const logframeJsonSchema: S = obj({
  fin: obj({ ...levelFields, statement: str('Fin: impacto de largo plazo.') }),
  proposito: obj({ ...levelFields, statement: str('Propósito: cambio directo en la población objetivo.') }),
  components: arr(
    obj({
      name: str('Nombre corto del componente (3 a 8 palabras).'),
      statement: str('Resumen narrativo del componente.'),
      indicators: arr(indicatorSchema, 'Entre 1 y 3 indicadores.', 1, 3),
      meansOfVerification: arr(str('Medio de verificación.'), 'Entre 1 y 3 medios de verificación.', 1, 3),
      assumptions: arr(str('Supuesto externo.'), 'Entre 1 y 3 supuestos.', 1, 3),
    }),
    'Entre 3 y 4 componentes.',
    3,
    4,
  ),
});

/**
 * Nota: la API de Gemini rechaza los esquemas con demasiados "estados" en la
 * gramática de salida estructurada. Por eso las actividades y el presupuesto
 * no usan minimum/maximum en enteros ni límites en el arreglo exterior; los
 * rangos se indican en las descripciones y se validan con Zod al recibir.
 */
export const activitiesJsonSchema: S = obj({
  activities: arr(
    obj({
      componentCode: str('Código exacto del componente (C1, C2, ...).'),
      name: str('Nombre de la actividad (verbo en infinitivo + objeto).'),
      description: str('Qué se hará concretamente (1 o 2 frases).'),
      responsible: str('Rol o entidad responsable.'),
      resultIndicators: arr(str('Indicador de resultado medible.'), 'Entre 1 y 2 indicadores de resultado.'),
      assumptions: arr(str('Supuesto externo.'), 'Entre 1 y 2 supuestos.'),
      startMonth: int('Mes de inicio, entero entre 1 y 60 (1 = primer mes del proyecto).'),
      durationMonths: int('Duración en meses, entero entre 1 y 24.'),
    }),
    '3 a 4 actividades por cada componente (máximo 20 en total).',
    6,
    20,
  ),
});

export const budgetJsonSchema: S = obj({
  activities: arr(
    obj({
      activityCode: str('Código exacto de la actividad (por ejemplo 1.1).'),
      items: arr(
        obj({
          category: en(
            ['talento', 'equipos', 'materiales', 'servicios', 'tecnologia'],
            'Categoría de la partida.',
          ),
          description: str('Descripción concreta de la partida.'),
          unit: str('Unidad de medida (mes, persona/mes, unidad, taller, licencia/mes...).'),
          quantity: num('Cantidad de unidades (número mayor que 0; usualmente 1 a 100).'),
          months: int('Tiempo de uso en meses, entero entre 1 y 60.'),
          monthlyCost: num('Costo por mes por unidad, en la moneda del proyecto (número mayor o igual a 0).'),
        }),
        'Entre 2 y 5 partidas.',
        2,
        5,
      ),
    }),
    'Una entrada por cada actividad solicitada.',
  ),
});

export const summaryJsonSchema: S = obj({
  summary: obj({
    problemStatement: str('Planteamiento del problema (2 o 3 frases).'),
    justification: str('Justificación del proyecto (3 o 4 frases).'),
    generalObjective: str('Objetivo general (una frase con verbo en infinitivo).'),
    expectedResults: arr(str('Resultado esperado.'), 'Entre 3 y 5 resultados esperados.', 3, 5),
    sustainability: str('Sostenibilidad del proyecto (2 o 3 frases).'),
    risks: arr(str('Riesgo y su medida de mitigación.'), 'Entre 3 y 5 riesgos.', 3, 5),
  }),
});

/* ------------------------------ Financiación ----------------------------- */

/** Las 11 dimensiones de encaje; el orden y los ids son fijos. */
const fitDimensionDescriptions: Record<string, string> = {
  thesis: 'Alineación temática con la tesis o prioridades del financiador.',
  eligibility: 'Elegibilidad legal y geográfica.',
  stage: 'Etapa y madurez del proyecto frente a lo que financia el fondo.',
  ticket: 'Monto del proyecto frente al ticket del fondo.',
  instrument: 'Compatibilidad del instrumento financiero (subvención, crédito, equity...).',
  cofinancing: 'Cofinanciamiento o contrapartida exigida o valorada.',
  impact: 'Calidad de indicadores, línea base y medición de impacto.',
  sustainability: 'Sostenibilidad financiera después del financiamiento.',
  capacity: 'Capacidad institucional y de ejecución.',
  safeguards: 'Salvaguardas ambientales, sociales, de género y protección.',
  timeline: 'Plazos, convocatoria vigente y documentos exigidos.',
};

const fitJsonSchema = obj({
  ratings: arr(
    obj({
      id: en(Object.keys(fitDimensionDescriptions), 'Id exacto de la dimensión evaluada.'),
      rating: int(
        'Calificación entera de 0 a 3: 0 sin evidencia o incompatible, 1 bajo, 2 medio, 3 alto.',
        0,
        3,
      ),
      note: str('Evidencia concreta del perfil o de la fuente que sustenta la calificación.'),
    }),
    'Las 11 dimensiones de encaje, cada una exactamente una vez.',
  ),
  blockers: arr(
    str('Requisito de elegibilidad incumplido (solo si es un impedimento duro).'),
    'Lista vacía si no hay impedimentos duros; máximo 4.',
  ),
  confidence: en(['Alta', 'Media', 'Baja'], 'Confianza de la evaluación según calidad de fuentes.'),
  rationale: str('Justificación breve del encaje global (2 o 3 frases).'),
});

const ticketJsonSchema = obj({
  min: str('Monto mínimo como número sin separadores ni símbolo; cadena vacía si no consta en la fuente.'),
  max: str('Monto máximo como número sin separadores ni símbolo; cadena vacía si no consta en la fuente.'),
  currency: str('Código ISO de la moneda original (USD, EUR, COP...); vacío si no hay monto.'),
});

const criterionJsonSchema = obj({
  label: str('Nombre corto del criterio de evaluación (2 a 5 palabras).'),
  requirement: str('Qué exige o valora el financiador, concreto y verificable.'),
  evidenceRequired: str('Evidencia documental o del expediente que permite demostrarlo.'),
  weight: num('Peso relativo orientativo entre 0.05 y 0.3 (sin normalizar).'),
});

const funderTypeValues = [
  'Cooperación',
  'Multilateral',
  'Público',
  'Filantropía',
  'Banca de desarrollo',
  'VC impacto',
  'Aceleradora',
];

const webFunderJsonSchema = obj({
  name: str('Nombre oficial del financiador o programa.'),
  type: en(funderTypeValues, 'Tipo de financiador.'),
  country: str('País de origen o sede del financiador.'),
  region: str('Cobertura geográfica (país, Latinoamérica, Global...).'),
  website: str('Sitio web oficial de la convocatoria o del financiador (URL de una fuente citada).'),
  thesis: str('Tesis de inversión o prioridades de evaluación del fondo según la fuente (2 o 3 frases).'),
  thesisBasis: en(['declarada', 'inferida'], 'Si la tesis está declarada en la fuente o inferida de ella.'),
  focusAreas: arr(str('Área temática prioritaria.'), 'Entre 1 y 5 áreas temáticas.'),
  instruments: arr(str('Instrumento financiero (Subvención, Crédito, Equity...).'), 'Entre 1 y 4 instrumentos.'),
  ticket: ticketJsonSchema,
  deadline: str('Fecha o periodo de convocatoria SOLO si consta en la fuente; cadena vacía si no consta.'),
  eligibility: arr(str('Requisito de elegibilidad.'), 'Entre 1 y 5 requisitos.'),
  documents: arr(str('Documento exigido.'), 'Entre 1 y 6 documentos.'),
  sourceIndexes: arr(
    int('Número de la fuente citada (1, 2, 3... tal como aparece en la lista numerada).'),
    'Entre 1 y 4 índices de las fuentes que sustentan esta ficha.',
  ),
  criteria: arr(criterionJsonSchema, 'Entre 3 y 6 criterios de evaluación.', 2, 6),
  fit: fitJsonSchema,
});

export const catalogAssessmentsJsonSchema: S = obj({
  assessments: arr(
    obj({
      catalogId: str('Id exacto del candidato del catálogo (por ejemplo cat-aecid-co).'),
      fit: fitJsonSchema,
    }),
    'Una evaluación de encaje por cada candidato recibido, sin omitir ninguno.',
  ),
});

export const webFundersJsonSchema: S = obj({
  funders: arr(
    webFunderJsonSchema,
    'Financiadores extraídos de las fuentes citadas; máximo 8. No inventes fichas sin fuente.',
  ),
});

export const thesesJsonSchema: S = obj({
  theses: arr(
    obj({
      funderId: str('Id exacto del financiador recibido.'),
      thesis: str('Tesis de inversión o lineamientos de evaluación priorizados y aterrizados al proyecto.'),
      thesisBasis: en(['declarada', 'inferida'], 'Si la tesis está declarada en las fuentes o inferida de ellas.'),
      focusAreas: arr(str('Área temática prioritaria.'), 'Entre 1 y 5 áreas temáticas.'),
      instruments: arr(str('Instrumento financiero compatible.'), 'Entre 1 y 4 instrumentos.'),
      criteria: arr(criterionJsonSchema, 'Entre 3 y 6 criterios de evaluación.', 2, 6),
      documents: arr(str('Documento exigido.'), 'Entre 1 y 6 documentos.'),
      fit: fitJsonSchema,
    }),
    'Una entrada por cada financiador recibido.',
  ),
});

const improvementSectionValues = [
  'resumen',
  'marco-logico',
  'actividades',
  'cronograma',
  'presupuesto',
  'involucrados',
];
const impactEffortValues = ['Alto', 'Medio', 'Bajo'];

export const reconcileJsonSchema: S = obj({
  funders: arr(
    obj({
      funderId: str('Id exacto del financiador.'),
      alignment: arr(
        obj({
          criterionId: str('Id exacto del criterio del financiador.'),
          criterionLabel: str('Etiqueta del criterio.'),
          requirement: str('Qué exige el criterio (resumen fiel).'),
          projectEvidence: str('Evidencia concreta hallada en el expediente o "Sin evidencia en el expediente".'),
          status: en(['cumple', 'parcial', 'no cumple', 'sin evidencia'], 'Estado frente al criterio.'),
          gap: str('Brecha concreta; cadena vacía si cumple plenamente.'),
          improvement: obj({
            action: str('Acción de mejora propuesta (no aplicada).'),
            section: en(improvementSectionValues, 'Sección del expediente donde se sugiere el ajuste.'),
            suggestedText: str('Texto sugerido listo para revisar y adoptar por el analista.'),
            impact: en(impactEffortValues, 'Impacto esperado en la elegibilidad o el puntaje.'),
            effort: en(impactEffortValues, 'Esfuerzo estimado de implementación.'),
          }),
        }),
        'Entre 2 y 6 criterios evaluados para este financiador.',
      ),
      tailoredSummary: str('Síntesis de cómo el proyecto responde a la tesis del financiador (2 o 3 frases).'),
      cofinancingNotes: arr(str('Nota de cofinanciamiento o contrapartida.'), 'Hasta 4 notas.'),
    }),
    'Una entrada por cada financiador evaluado.',
  ),
  quickWins: arr(
    obj({
      action: str('Mejora de alto impacto y bajo esfuerzo.'),
      section: en(improvementSectionValues, 'Sección del expediente donde aplicarla.'),
      impact: en(impactEffortValues, 'Impacto esperado.'),
      effort: en(impactEffortValues, 'Esfuerzo estimado.'),
      funderIds: arr(str('Id exacto de un financiador al que sirve la mejora.'), 'Entre 1 y 4 financiadores.'),
    }),
    'Entre 2 y 5 mejoras rápidas.',
  ),
  missingEvidence: arr(
    str('Evidencia o soporte ausente en el expediente y necesario para postular.'),
    'Entre 2 y 8 evidencias faltantes.',
  ),
});

const dofaItemJsonSchema = obj({
  statement: str('Afirmación concreta (fortaleza, debilidad, oportunidad o amenaza).'),
  evidence: str('Evidencia verificable del expediente o del radar de financiadores.'),
  priority: en(impactEffortValues, 'Prioridad.'),
  action: str('Acción sugerida para potenciarla o mitigarla.'),
  source: str('Referencia breve: sección del expediente o nombre del financiador.'),
});

export const dofaJsonSchema: S = obj({
  strengths: arr(dofaItemJsonSchema, 'Entre 3 y 5 fortalezas.', 2, 6),
  weaknesses: arr(dofaItemJsonSchema, 'Entre 3 y 5 debilidades.', 2, 6),
  opportunities: arr(dofaItemJsonSchema, 'Entre 3 y 5 oportunidades.', 2, 6),
  threats: arr(dofaItemJsonSchema, 'Entre 2 y 4 amenazas.', 2, 6),
  strategies: arr(
    obj({
      type: en(['FO', 'FA', 'DO', 'DA'], 'Tipo de estrategia cruzada.'),
      statement: str('Estrategia cruzada (una frase).'),
      actions: arr(str('Acción concreta de la estrategia.'), 'Entre 2 y 4 acciones.', 1, 4),
    }),
    'Al menos una estrategia de cada tipo FO, FA, DO y DA.',
  ),
  plan: arr(
    obj({
      horizon: en(['30 días', '60 días', '90 días'], 'Horizonte de tiempo.'),
      action: str('Acción prioritaria.'),
      owner: str('Rol responsable (analista, equipo formulador, dirección...).'),
      result: str('Entregable o resultado verificable.'),
    }),
    'Entre 4 y 8 acciones distribuidas en 30, 60 y 90 días.',
  ),
  openQuestions: arr(str('Pregunta abierta para validar con el equipo o el financiador.'), 'Entre 2 y 5 preguntas.'),
});
