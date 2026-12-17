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
