import { CURRENCY_NAME } from '../constants';
import { formatMoney } from '../format';
import type {
  ActivitiesPayload,
  AlternativesPayload,
  BudgetPayload,
  LogframePayload,
  StakeholdersPayload,
  SummaryPayload,
  TreesPayload,
} from './payloads';

export interface PromptSpec {
  system: string;
  user: string;
  temperature: number;
  maxOutputTokens: number;
}

const BASE_SYSTEM = `Eres un especialista senior en formulación y evaluación de proyectos de inversión pública, social y de cooperación, con dominio experto de la Metodología de Marco Lógico (MML) y del Enfoque del Marco Lógico (EML) para América Latina y el Caribe.

Principios de trabajo:
- Escribes siempre en español claro, técnico y sin relleno. Nada de frases motivacionales ni promesas vacías.
- Eres concreto y territorial: usas los nombres de la población, del lugar y de las organizaciones que aparecen en el brief; no inventas cifras oficiales, pero sí propones líneas base y metas verosímiles y las marcas como estimadas cuando corresponde.
- Respetas la lógica causa-efecto y la coherencia vertical y horizontal del Marco Lógico: cada nivel se deriva del anterior y cada indicador mide lo que dice el resumen narrativo.
- Cumples estrictamente el esquema JSON solicitado: mismas claves, tipos correctos, sin texto adicional, sin bloques de código, sin comentarios.
- Si el usuario pide ajustes ("instrucción adicional"), los aplicas con prioridad sobre tus preferencias, sin romper el esquema ni la coherencia metodológica.`;

function instructionBlock(instruction?: string): string {
  const t = instruction?.trim();
  if (!t) return '';
  return `\n\nINDICACIÓN ADICIONAL DEL USUARIO (prioritaria, aplícala sin romper el esquema ni la coherencia metodológica):\n${t}`;
}

function briefBlock(brief: { situation: string; currentSolutions: string }): string {
  return `BRIEF DEL PROYECTO
1) Situación problemática, población objetivo y ubicación:
${brief.situation}

2) Soluciones actuales y resultados o cambios en la población:
${brief.currentSolutions}`;
}

function alternativeBlock(a: {
  title: string;
  approach: string;
  mechanism: string;
  summary: string;
  targetFocus?: string;
  keyActions?: string[];
  expectedChange?: string;
  novelty?: string;
  risks?: string[];
  estimatedDurationMonths?: number;
  estimatedBudgetLevel?: string;
}): string {
  const lines = [
    `Título: ${a.title}`,
    `Enfoque: ${a.approach}`,
    `Mecanismo de cambio: ${a.mechanism}`,
    `Idea central: ${a.summary}`,
  ];
  if (a.targetFocus) lines.push(`Foco de población: ${a.targetFocus}`);
  if (a.expectedChange) lines.push(`Cambio esperado: ${a.expectedChange}`);
  if (a.novelty) lines.push(`Novedad: ${a.novelty}`);
  if (a.keyActions?.length) lines.push(`Acciones clave: ${a.keyActions.join(' | ')}`);
  if (a.risks?.length) lines.push(`Riesgos identificados: ${a.risks.join(' | ')}`);
  if (a.estimatedDurationMonths) lines.push(`Duración sugerida: ${a.estimatedDurationMonths} meses`);
  if (a.estimatedBudgetLevel) lines.push(`Nivel presupuestal: ${a.estimatedBudgetLevel}`);
  return lines.join('\n');
}

/* ------------------------------ Alternativas ------------------------------ */

export function buildAlternativesPrompt(p: AlternativesPayload): PromptSpec {
  const user = `${briefBlock(p.brief)}

Moneda del proyecto: ${CURRENCY_NAME[p.currency]}.
Fecha prevista de inicio: ${p.startDate}.

TAREA
Propón EXACTAMENTE 4 alternativas de proyecto o programa de inversión que aborden el problema descrito. Deben ser alternativas de solución, no actividades sueltas ni listas de deseos.

Requisitos de diversidad y novedad:
- Cada alternativa debe tener un ENFOQUE distinto (por ejemplo: preventivo/comunitario, de servicios, de infraestructura o tecnología, de política/gestión, de cadenas productivas o economía local, de formación de capacidades). No repitas el mismo enfoque con otro nombre.
- Cada alternativa debe ser claramente distinta de las soluciones actuales descritas en el brief y explicar por qué (campo whyDifferent).
- Deben ser novedosas para el territorio: aprovechan activos locales, rompen una práctica inercial o combinan elementos de forma poco común, sin caer en ocurrencias inviables.
- Deben ser plausibles y financiables con recursos públicos, de cooperación o privados; evita tecnologías de ciencia ficción.
- Todas atienden a la población objetivo del brief, pero pueden priorizar subgrupos distintos (targetFocus).
- Redacta títulos breves (máximo 12 palabras) que comuniquen la idea; evita títulos genéricos como "Alternativa 1".
- keyActions: entre 3 y 5 acciones concretas y distintas entre alternativas.
- timeToResultsMonths y estimatedDurationMonths: coherentes entre sí y con el tipo de intervención.
- estimatedBudgetLevel: relativo al alcance descrito (Bajo, Medio, Alto).
- feasibility: Alta, Media o Baja según capacidades, tiempo y recursos.
- risks: entre 1 y 3 riesgos reales del contexto.
- Escribe todos los textos en español.${instructionBlock(p.instruction)}`;

  return { system: BASE_SYSTEM, user, temperature: 1.0, maxOutputTokens: 12288 };
}

/* ------------------------------ Involucrados ------------------------------ */

export function buildStakeholdersPrompt(p: StakeholdersPayload): PromptSpec {
  const user = `${briefBlock(p.brief)}

ALTERNATIVA ELEGIDA
${alternativeBlock(p.alternative)}

Moneda del proyecto: ${CURRENCY_NAME[p.currency]}.

TAREA
Construye la Matriz de Involucrados del proyecto para la alternativa elegida. Identifica entre 8 y 12 actores relevantes y distintos entre sí.

Para cada actor:
- name: nombre propio y concreto (entidad, organización, grupo o rol reconocible en el territorio; evita nombres genéricos como "la comunidad").
- type: Público, Privado, Social, Comunitario, Académico, Cooperación u Otro.
- role: qué hace o qué relación tiene con el problema y con el proyecto (una frase).
- expectation: qué espera del proyecto o qué interés tiene (una frase).
- power: Alto, Medio o Bajo según su capacidad real de influir en el éxito del proyecto.
- position: A favor, Neutral o En contra frente al proyecto.
- strategy: estrategia concreta de participación o gestión (qué hacer con ese actor, no una etiqueta).

Incluye al menos: la población objetivo o su organización representativa, la entidad ejecutora o quien lideraría, una autoridad local o sectorial, y actores que puedan facilitar u obstaculizar (financiadores, gremios, academia, liderazgos comunitarios, posibles opositores). No repitas actores con el mismo rol.${instructionBlock(p.instruction)}`;

  return { system: BASE_SYSTEM, user, temperature: 0.8, maxOutputTokens: 12288 };
}

/* --------------------------------- Árboles -------------------------------- */

export function buildTreesPrompt(p: TreesPayload): PromptSpec {
  const user = `${briefBlock(p.brief)}

ALTERNATIVA ELEGIDA
${alternativeBlock(p.alternative)}

TAREA
Construye el Árbol de Problemas y su Árbol de Soluciones (objetivos) para la alternativa elegida.

Árbol de problemas:
- central: el problema central formulado como situación negativa existente, concreto, delimitado a la población y al territorio del brief (una frase, sin mencionar la solución).
- causes: entre 3 y 5 causas directas del problema central. Cada causa debe ser una situación negativa existente (no la ausencia de una actividad) y tener entre 1 y 4 subcausas que la expliquen.
- effects: entre 2 y 4 efectos directos que el problema ya produce en la población. Cada efecto debe tener entre 1 y 3 subefectos o consecuencias.
- Las causas deben ser plausibles y accionables desde el ámbito del proyecto; evita causas macroeconómicas inmutables como causa principal.

Árbol de soluciones:
- Es el espejo positivo del árbol de problemas, en el MISMO ORDEN y con la MISMA ESTRUCTURA.
- central: el problema central convertido en situación deseada (una frase en positivo).
- means: un medio por cada causa, en el mismo orden; submeans con la misma cantidad que las subcausas de esa causa, también en el mismo orden.
- ends: un fin por cada efecto, en el mismo orden; subends con la misma cantidad que los subefectos de ese efecto.
- Redacta medios y fines en positivo y en términos de logro (no como actividades).${instructionBlock(p.instruction)}`;

  return { system: BASE_SYSTEM, user, temperature: 0.8, maxOutputTokens: 16384 };
}

/* ------------------------------ Marco lógico ------------------------------ */

function treeToString(tree: {
  central: string;
  causes?: Array<{ id: string; text: string; children: Array<{ id: string; text: string }> }>;
  effects?: Array<{ id: string; text: string; children: Array<{ id: string; text: string }> }>;
  means?: Array<{ id: string; text: string; children: Array<{ id: string; text: string }> }>;
  ends?: Array<{ id: string; text: string; children: Array<{ id: string; text: string }> }>;
}): string {
  const side = (label: string, items: Array<{ text: string; children: Array<{ text: string }> }>) =>
    `${label}:\n${items
      .map((i) => `- ${i.text}${i.children.length ? `\n${i.children.map((c) => `    · ${c.text}`).join('\n')}` : ''}`)
      .join('\n')}`;
  const parts = [`Central: ${tree.central}`];
  if (tree.causes) parts.push(side('Causas', tree.causes));
  if (tree.effects) parts.push(side('Efectos', tree.effects));
  if (tree.means) parts.push(side('Medios', tree.means));
  if (tree.ends) parts.push(side('Fines', tree.ends));
  return parts.join('\n');
}

export function buildLogframePrompt(p: LogframePayload): PromptSpec {
  const user = `${briefBlock(p.brief)}

ALTERNATIVA ELEGIDA
${alternativeBlock(p.alternative)}

ÁRBOL DE PROBLEMAS
${treeToString(p.problemTree)}

ÁRBOL DE SOLUCIONES
${treeToString(p.objectiveTree)}

TAREA
Construye la Matriz de Marco Lógico completa (fin, propósito y componentes) coherente con la alternativa y con ambos árboles.

Reglas metodológicas:
- FIN: impacto de largo plazo al que contribuye el proyecto (derivado de los fines del árbol de soluciones). El proyecto no lo logra solo.
- PROPÓSITO: cambio directo y observable en la población objetivo al finalizar el proyecto (el objetivo central del árbol de soluciones). Redáctalo como situación lograda.
- COMPONENTES: entre 3 y 4 componentes (bienes, servicios o productos que el proyecto entrega y que son condiciones necesarias del propósito). Cada componente debe agrupar medios del árbol de soluciones.
- Para fin, propósito y cada componente incluye:
  · statement: resumen narrativo en una o dos frases.
  · indicators: entre 1 y 3 indicadores. Cada indicador tiene name (qué se mide, con sujeto y unidad), baseline (línea base con valor y año; si no hay dato oficial, indica "estimado") y target (meta con valor y plazo).
  · meansOfVerification: entre 1 y 3 fuentes concretas y verificables (registros, encuestas, informes, actas, sistemas de información).
  · assumptions: entre 1 y 3 supuestos externos necesarios para que el nivel se cumpla y que el proyecto no controla. Redáctalos como condiciones que deben cumplirse (no como riesgos).
- Coherencia vertical: los componentes son medios para el propósito; el propósito contribuye al fin.
- Coherencia horizontal: cada indicador mide el resumen narrativo de su nivel; los medios de verificación permiten comprobar el indicador; los supuestos no son actividades del proyecto.
- Compón names breves (3 a 8 palabras); statement más descriptivo.${instructionBlock(p.instruction)}`;

  return { system: BASE_SYSTEM, user, temperature: 0.8, maxOutputTokens: 16384 };
}

/* ------------------------------- Actividades ------------------------------ */

export function buildActivitiesPrompt(p: ActivitiesPayload): PromptSpec {
  const comps = p.components.map((c) => `- ${c.code} | ${c.name}: ${c.statement}`).join('\n');
  const user = `${briefBlock(p.brief)}

ALTERNATIVA ELEGIDA
${alternativeBlock(p.alternative)}

DATOS DEL PROYECTO
Ubicación: ${p.meta.location || 'según el brief'}
Población objetivo: ${p.meta.population || 'según el brief'}
Organización ejecutora: ${p.meta.organization || 'por definir'}
Moneda: ${CURRENCY_NAME[p.meta.currency]}

COMPONENTES DEL MARCO LÓGICO
${comps}

TAREA
Define las actividades necesarias para producir cada componente. Genera entre 3 y 4 actividades por CADA componente (en total, entre 3 y 16 actividades), en el orden de los componentes.

Para cada actividad:
- componentCode: el código exacto del componente al que pertenece (C1, C2, ...). Todas las actividades de un componente deben usar su código.
- name: verbo en infinitivo + objeto concreto (máximo 12 palabras). Ejecutable, no un objetivo.
- description: qué se hará concretamente, con alcance y entregable (1 o 2 frases).
- responsible: rol o entidad responsable de ejecutarla (por ejemplo "Coordinador del proyecto", "Secretaría de Salud municipal", "Líder comunitario de ..."). No uses el nombre del proyecto como responsable.
- resultIndicators: entre 1 y 2 indicadores de resultado de la actividad (producto entregado, cantidad, plazo).
- assumptions: entre 1 y 2 supuestos externos específicos de la actividad.
- startMonth y durationMonths: programación realista en meses del proyecto (1 = primer mes). Considera secuencias (contratación y diagnóstico al inicio, ejecución en el medio, cierre y evaluación al final) y que las actividades de un mismo componente pueden solaparse. La duración total sugerida de la alternativa es ${p.alternative.estimatedDurationMonths ?? 12} meses; procura que la última actividad termine dentro de ese horizonte o hasta 6 meses después.
- Evita actividades duplicadas entre componentes y actividades puramente administrativas repetidas.${instructionBlock(p.instruction)}`;

  return { system: BASE_SYSTEM, user, temperature: 0.8, maxOutputTokens: 20480 };
}

/* ------------------------------- Presupuesto ------------------------------ */

export function buildBudgetPrompt(p: BudgetPayload): PromptSpec {
  const comps = p.components.map((c) => `- ${c.code}: ${c.name}`).join('\n');
  const acts = p.activities
    .map(
      (a) =>
        `- ${a.activityCode} (${a.componentCode}) | ${a.name} | Inicia mes ${a.startMonth}, dura ${a.durationMonths} meses | ${a.description}`,
    )
    .join('\n');
  const cur = p.meta.currency;
  const reference =
    cur === 'COP'
      ? 'En Colombia, para proyectos sociales: honorarios de profesionales entre 3.000.000 y 9.000.000 COP/mes; técnicos 1.800.000 a 4.000.000 COP/mes; talleres 1.500.000 a 6.000.000 COP; equipos de cómputo 2.500.000 a 6.000.000 COP por unidad.'
      : cur === 'USD'
        ? 'Referencias internacionales aproximadas: profesionales 600 a 2.500 USD/mes; técnicos 400 a 1.200 USD/mes; talleres 300 a 2.000 USD; equipos de cómputo 600 a 1.800 USD por unidad.'
        : 'Referencias internacionales aproximadas: profesionales 600 a 2.500 EUR/mes; técnicos 400 a 1.200 EUR/mes; talleres 300 a 2.000 EUR; equipos de cómputo 600 a 1.800 EUR por unidad.';

  const user = `PROYECTO
Alternativa: ${p.alternative.title}
Enfoque: ${p.alternative.approach}
Idea central: ${p.alternative.summary}
Nivel presupuestal esperado: ${p.alternative.estimatedBudgetLevel}
Ubicación: ${p.meta.location || 'según el brief'}
Moneda: ${CURRENCY_NAME[cur]}

COMPONENTES
${comps}

ACTIVIDADES A PRESUPUESTAR
${acts}

TAREA
Elabora el presupuesto de cada actividad listada. Genera una entrada por CADA actividad solicitada, usando su activityCode exacto (por ejemplo 1.1, 2.3), en el mismo orden. Para cada actividad propón entre 2 y 5 partidas presupuestarias.

Cada partida tiene:
- category: exactamente una de estas claves: "talento" (talento humano), "equipos", "materiales", "servicios" o "tecnologia" (servicios y tecnologías).
- description: descripción concreta del bien, servicio o perfil (por ejemplo "Profesional en nutrición", "Tabletas con conectividad", "Taller de formación a cuidadores").
- unit: unidad de medida coherente con la cantidad (mes, persona/mes, unidad, taller, licencia/mes, kit, jornal, etc.).
- quantity: cantidad de unidades (número mayor que cero).
- months: tiempo de uso o prestación en meses (número entero de 1 a la duración de la actividad; si la partida es puntual como la compra de un equipo, usa 1).
- monthlyCost: costo por mes por unidad, en la moneda del proyecto (número). El costo total de la partida se calcula como quantity × months × monthlyCost.

Reglas presupuestales:
- El costo total de una partida es quantity × months × monthlyCost. Ajusta quantity, months y monthlyCost para que el total sea realista.
- Usa la categoría "talento" para personal contratado o honorarios; "equipos" para bienes adquiribles (cómputo, mobiliario, maquinaria, instrumentos); "materiales" para insumos y suministros; "servicios" para servicios contratados (talleres, consultorías, transporte, arriendo, comunicaciones, logística); "tecnologia" para software, licencias, plataformas, conectividad, sensores y desarrollos digitales.
- Combina categorías de forma justificada según la actividad: no todas las actividades llevan las cinco categorías ni todas son solo talento humano. Incluye equipos o tecnología solo si la actividad los requiere.
- Si la actividad dura varios meses y la partida es recurrente (personal, conectividad, arriendo), usa months igual a los meses de uso dentro de la actividad. Para talleres o compras puntuales usa months = 1 y la cantidad de talleres o unidades en quantity.
- Los costos deben ser verosímiles para el contexto y la moneda. ${reference}
- No incluyas IVA, imprevistos ni administración como partidas: se calculan aparte. No dejes partidas en cero ni con costos simbólicos.
- Cubre todas las actividades con al menos 2 partidas; procura que el total guarde relación con el nivel presupuestal esperado (${p.alternative.estimatedBudgetLevel}).${instructionBlock(p.instruction)}`;

  return { system: BASE_SYSTEM, user, temperature: 0.7, maxOutputTokens: 32768 };
}

/* --------------------------------- Resumen -------------------------------- */

export function buildSummaryPrompt(p: SummaryPayload): PromptSpec {
  const comps = p.components.map((c) => `- ${c.code} ${c.name}: ${c.statement}`).join('\n');
  const acts = p.activities
    .map((a) => `- ${a.code} ${a.name} (responsable: ${a.responsible}; meses ${a.startMonth}–${a.startMonth + a.durationMonths - 1})`)
    .join('\n');
  const cats = p.budget.byCategory.map((c) => `${c.label}: ${formatMoney(c.subtotal, p.meta.currency)}`).join(' | ');
  const user = `${briefBlock(p.brief)}

ALTERNATIVA ELEGIDA
${alternativeBlock(p.alternative)}

DATOS DEL PROYECTO
Ubicación: ${p.meta.location || 'según el brief'}
Población objetivo: ${p.meta.population || 'según el brief'}
Organización: ${p.meta.organization || 'por definir'}
Inicio: ${p.meta.startDate} · Duración: ${p.budget.totalMonths} meses
Presupuesto total: ${formatMoney(p.budget.total, p.meta.currency)} (subtotal ${formatMoney(p.budget.subtotal, p.meta.currency)} + imprevistos ${formatMoney(p.budget.contingency, p.meta.currency)})
Distribución por categoría: ${cats}

COMPONENTES
${comps}

ACTIVIDADES
${acts}

INVOLUCRADOS CLAVE
${p.stakeholders.join(', ')}

TAREA
Redacta el resumen ejecutivo del proyecto para presentarlo a financiadores y autoridades. Debe ser coherente con todo lo anterior y no inventar datos que contradigan el contexto.

- problemStatement: planteamiento del problema (2 o 3 frases) con población y territorio.
- justification: por qué este proyecto y esta alternativa son la mejor respuesta frente a las soluciones actuales (3 o 4 frases).
- generalObjective: objetivo general en una frase con verbo en infinitivo, alineado con el propósito.
- expectedResults: entre 3 y 5 resultados esperados, cada uno asociado a un componente y expresado como cambio logrado.
- sustainability: cómo se sostiene el proyecto después del cierre (2 o 3 frases): capacidades instaladas, institucionalidad, ingresos o apropiación comunitaria.
- risks: entre 3 y 5 riesgos relevantes, cada uno con su medida de mitigación en la misma frase (formato "Riesgo: ...; mitigación: ...").${instructionBlock(p.instruction)}`;

  return { system: BASE_SYSTEM, user, temperature: 0.8, maxOutputTokens: 8192 };
}
