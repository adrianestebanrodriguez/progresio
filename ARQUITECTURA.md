# Progresio — Arquitectura y especificaciones

> Aplicación web para diseñar y formular proyectos de inversión con IA bajo la metodología de Marco Lógico: desde un brief de dos campos hasta el expediente completo (involucrados, árboles, matriz, actividades, cronograma, presupuesto) y su informe exportable.

---

## 1. Resumen

| Aspecto | Decisión |
| --- | --- |
| Tipo | Aplicación web (app screen / herramienta de trabajo), responsive, en español |
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Estilos | Tailwind CSS v4 + tokens CSS propios |
| IA | Google Gemini vía `@google/genai`, solo desde el servidor, salida JSON estructurada + validación Zod + reintento |
| Autenticación | Supabase Auth (email + contraseña) con `@supabase/ssr` |
| Persistencia | Supabase Postgres (tabla `projects`, documento JSONB por proyecto) con RLS por usuario |
| Estado cliente | Zustand + Immer, autoguardado con debounce en Supabase |
| Exportables | PDF (informe imprimible A4 con `@media print`), Excel (`.xlsx` con ExcelJS, 12 hojas), dossier Markdown y respaldo JSON |
| Financiación | Módulo opcional posterior a `ready`: radar de financiadores (catálogo curado + búsqueda web con Tavily; análisis en NVIDIA), conciliación con mejoras propuestas y DOFA |
| Despliegue | Vercel (funciones Node.js, `maxDuration = 60`) |
| Monedas | COP (predeterminada), USD, EUR — seleccionables por proyecto |

---

## 2. Flujo funcional

1. **Acceso** — `/entrar`: registro e inicio de sesión con email y contraseña.
2. **Mis proyectos** — `/`: lista de proyectos del usuario, crear nuevo, cargar proyecto de ejemplo, eliminar.
3. **Nuevo proyecto** — `/nuevo`: dos campos.
   - **Campo 1**: situación problemática, población objetivo y ubicación.
   - **Campo 2**: soluciones actuales y resultados o cambios que han tenido en la población.
   - Ajustes: moneda (COP/USD/EUR), fecha de inicio del cronograma. Nombre opcional (la IA propone título).
4. **Alternativas** — la IA devuelve **4 alternativas** con mecanismos de intervención distintos entre sí y respecto a las soluciones actuales. Se comparan, se pueden regenerar con una indicación opcional y se elige una.
5. **Construcción autónoma** — al elegir una alternativa se ejecuta el pipeline:
   `Involucrados → Árboles (problema y soluciones) → Marco lógico → Actividades → Presupuesto → Resumen`.
   El progreso se ve en vivo; si una etapa falla se detiene y se puede **reintentar desde esa etapa** sin perder lo anterior.
6. **Taller de edición** — cada sección generada es editable en línea (textos, indicadores, partidas, fechas, responsables) y se puede regenerar con IA (con indicación opcional).
7. **Entrega** — `/proyecto/[id]/informe`: informe completo imprimible (Guardar como PDF), descarga Excel y respaldo JSON.
8. **Financiación (opcional, tras `ready`)** — grupo propio en la barra lateral:
   - **Radar de financiadores** (`/proyecto/[id]/financiadores`): búsqueda por catálogo curado o web con citas; filtros por tipo, cobertura geográfica y solo fuentes verificables; orden por elegibilidad, verificación, encaje y confianza; selección de shortlist; análisis profundo de tesis y criterios.
   - **Conciliación** (`/proyecto/[id]/conciliacion`): contraste de criterios del shortlist con la evidencia del expediente; brechas y mejoras propuestas con sección enlazada (nunca se aplican solas).
   - **DOFA** (`/proyecto/[id]/dofa`): matriz con evidencia, estrategias cruzadas FO/FA/DO/DA, plan 30/60/90 días y preguntas abiertas.
   - **Dossier** (`/proyecto/[id]/financiacion/informe`): documento imprimible A4 y descargas Excel/Markdown/JSON. El módulo no forma parte del pipeline autónomo de construcción.

### Estados del proyecto

| `stage` | Significado | Pantalla de entrada |
| --- | --- | --- |
| `brief` | Creado con el brief, sin alternativas todavía | redirige a Alternativas |
| `alternatives` | Alternativas generadas, pendiente elegir | Alternativas |
| `building` | Pipeline en ejecución o interrumpido | Resumen muestra el progreso |
| `ready` | Expediente completo | Resumen |

El detalle de construcción vive en `build.stages[etapa] = { status: 'idle' | 'running' | 'done' | 'error', error? }`. Si se recarga la página con una etapa en `running`, el cliente la marca como interrumpida y ofrece "Reanudar construcción".

---

## 3. Modelo de datos

### 3.1 Supabase (Postgres)

```sql
public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Proyecto sin título',
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)
```

- RLS activo: `select/insert/update/delete` permitidos solo cuando `auth.uid() = user_id`.
- Trigger `set_updated_at` actualiza `updated_at`.
- `title` se mantiene sincronizado con `data.meta.title` para listar rápido; todo lo demás vive en `data`.
- Migración: `supabase/migrations/0001_init.sql`.

### 3.2 Documento `Project` (TypeScript, `src/lib/types.ts`)

```
Project
├─ id, createdAt, updatedAt
├─ stage: 'brief' | 'alternatives' | 'building' | 'ready'
├─ brief { situation, currentSolutions }
├─ meta { title, currency, startDate, location, population, sector, organization, durationMonths }
├─ build { status, currentStage, stages: Record<BuildStage, { status, error? }> }
├─ alternatives: Alternative[]          (4 propuestas: enfoque, mecanismo, idea, acciones, cambio esperado, novedad, riesgos, factibilidad…)
├─ selectedAlternativeId
├─ stakeholders: Stakeholder[]          (actor, tipo, rol, expectativa, poder, posición, estrategia)
├─ problemTree { central, causes: TreeNode[], effects: TreeNode[] }    (2 niveles: causa → subcausas)
├─ objectiveTree { central, means: TreeNode[], ends: TreeNode[] }      (espejo positivo del árbol de problemas)
├─ logframe { fin: Level, proposito: Level, components: Component[] }
│     Level = { statement, indicators: Indicator[], meansOfVerification: string[], assumptions: string[] }
│     Indicator = { id, name, baseline, target }
├─ activities: Activity[]
│     Activity = { id, componentId, code, name, description, responsible,
│                  resultIndicators: string[], assumptions: string[], startMonth, durationMonths, budgetItems: BudgetItem[] }
│     BudgetItem = { id, category, description, unit, quantity, months, monthlyCost }
│     category ∈ 'talento' | 'equipos' | 'materiales' | 'servicios' | 'tecnologia'
├─ budgetSettings { contingencyPct }
└─ summary { problemStatement, justification, generalObjective, expectedResults[], sustainability, risks[] }
└─ funding (opcional; ver 3.3)
```

Los importes, la duración y los indicadores derivados **no se guardan**: se calculan con funciones puras (`src/lib/budget.ts`) para que siempre cuadren.

### 3.3 Módulo `funding`

`Project.funding` se normaliza con `normalizeFunding` (proyectos antiguos o importados sin el campo reciben un estado seguro vacío; las etapas `running` interrumpidas se reparan a `idle`).

```
funding
├─ version: 1
├─ filters { types: FunderType[], geography: 'proyecto' | 'latam' | 'global', onlyVerified }
├─ stages Record<'funders' | 'theses' | 'reconcile' | 'dofa', StageState>
├─ research { lastRunAt, mode: 'catalog' | 'web' | null, queries[], sources[], warning? }
├─ funders: Funder[]
├─ reconciliation: Reconciliation | null
└─ dofa: Dofa | null

Funder = { id, name, type (7 tipos), country, region, website, thesis, thesisBasis ('declarada'|'inferida'),
           focusAreas[], instruments[], ticket { min, max, currency }, deadline,
           eligibility[], criteria[] { id, label, requirement, evidenceRequired, weight }, documents[],
           sources[] { title, url, accessedAt }, verified, fit, status ('prioridad'|'evaluar'|'descartado'),
           discardReason?, selected }
fit = { score 0–100, eligible, blockers[], confidence, dimensions[11] { id, label, rating 0–3, note }, rationale }
Reconciliation = { basisHash, lastRunAt, byFunder[FunderReconciliation], quickWins[], missingEvidence[] }
Dofa = { strengths/weaknesses/opportunities/threats: DofaItem[] { id, statement, evidence, priority, action, source },
         strategies[] { type FO|FA|DO|DA, statement, actions[] }, plan[] { horizon, action, owner, result },
         openQuestions[], basisHash, lastRunAt }
```

- **Encaje determinista** (`src/lib/funding/score.ts`): la IA califica 11 dimensiones (0–3) con nota de evidencia; el código pondera y normaliza (`computeFitScore`, 0–100). Cualquier requisito duro en `blockers` marca `eligible = false` y el financiador se ordena al final. `rankFunders` ordena por elegibilidad → fuente verificada → encaje → confianza → plazo → nombre y asigna estados (`prioridad` solo para elegibles verificados con encaje ≥ 60 y cupo; `descartado` por no elegible o encaje < 30). `selectDefaultShortlist` preselecciona hasta 3 elegibles; `shortlistFunders` respeta la selección manual (máx. 5).
- **Anti-alucinación**: toda ficha web exige al menos una URL `http(s)` real citada por índice de fuente (`normalizeWebFunders` descarta fichas sin índice válido); las fichas de catálogo se generan desde fichas semilla curadas. Los montos se conservan en su moneda original sin conversión y los plazos dudosos se normalizan a `null`.
- **Búsqueda web**: `buildFunderProfile` construye un perfil saneado (sector, ubicación, país, temas de una taxonomía cerrada, moneda, presupuesto, duración y tipo de organización); `buildSearchQueries` deriva las consultas solo de ese perfil. Nunca se envía el brief ni textos internos. Fases: `searchFundingWeb` (Tavily: fuentes reales con extractos) → extracción estructurada en NVIDIA (`generateStructuredNvidia`) con índices de fuente → evaluación del catálogo curado en NVIDIA (híbrido, se omite si queda poco presupuesto de tiempo) → `mergeFunders` deduplica por nombre/dominio normalizado. Todo el módulo de financiación (catálogo, web, tesis, conciliación, DOFA) corre en NVIDIA; el pipeline principal del proyecto sigue en Gemini.
- **Frescura**: `projectBasisHash` (hash FNV-1a doble de `projectBasis`: brief, meta, alternativa elegida, alternativas, resumen, involucrados, árboles, marco lógico, actividades, presupuesto) se guarda en `reconciliation.basisHash` y `dofa.basisHash` al aplicar la etapa. `isReconciliationStale` e `isDofaStale` detectan cambios posteriores; `isDofaOlderThanReconciliation` marca la DOFA si la conciliación se rehízo después. Un nuevo radar o análisis de tesis limpia conciliación y DOFA y sus estados.
- **Mejoras solo-propuesta**: la conciliación devuelve acción, sección sugerida (una de `resumen`, `marco-logico`, `actividades`, `cronograma`, `presupuesto`, `involucrados`), texto sugerido, impacto y esfuerzo; la UI enlaza a la sección pero nunca modifica el expediente.

---

## 4. Reglas de cálculo

### 4.1 Presupuesto (`computeBudget`)

- Costo total de una partida = `cantidad × tiempo de uso (meses) × costo por mes`.
- Subtotal por actividad = suma de sus partidas. Subtotal por componente = suma de sus actividades.
- Subtotal general = suma de todas las partidas.
- Imprevistos = `subtotal × contingencyPct / 100` (por defecto 5 %).
- **Total = subtotal + imprevistos**.
- Desembolso mensual: el total de cada partida se reparte linealmente entre los meses de la actividad (`startMonth … startMonth + durationMonths − 1`).
- Redondeo a 2 decimales solo en la presentación; los cálculos usan el valor completo.

### 4.2 Cronograma (`computeSchedule`)

- `startDate` es el primer día del mes de inicio (formato `YYYY-MM-01`).
- Una actividad ocupa los meses `[startMonth, startMonth + durationMonths − 1]`.
- Duración total del proyecto = máximo mes de finalización de las actividades.
- `startMonth` ≥ 1 y `durationMonths` ≥ 1.

### 4.3 Chequeo de coherencia (`computeCoherence`)

Lista de verificaciones derivadas en vivo:

- Cada componente tiene al menos un indicador con línea base y meta.
- Fin y propósito tienen indicadores, medios de verificación y supuestos.
- Cada actividad tiene responsable, al menos un indicador de resultado y al menos un supuesto.
- Cada actividad tiene al menos una partida presupuestaria.
- Todas las actividades tienen fechas válidas dentro del horizonte.
- El presupuesto total es mayor que cero.
- Existe resumen ejecutivo.

---

## 5. Arquitectura de la aplicación

```
Navegador (React client components)
├─ Supabase Auth (cookies, @supabase/ssr)      ← login / sesión
├─ Supabase Postgres (RLS)                       ← CRUD de projects
├─ Zustand store + autosave (debounce 900 ms)
└─ fetch → API Routes (Node runtime, Vercel)
     ├─ POST /api/ai/[stage]        (requiere sesión)  → Gemini → JSON validado
     └─ GET  /api/proyectos/[id]/excel (requiere sesión) → ExcelJS → .xlsx
```

- **Sin middleware**: la protección de rutas se hace en cliente (redirección a `/entrar` si no hay sesión) y **toda API verifica la sesión en servidor** con `supabase.auth.getUser()`; las consultas a `projects` pasan por RLS. La clave de Gemini nunca llega al navegador.
- **Orquestación en el cliente**: el pipeline de construcción vive en un runner montado en el layout del taller (`BuildRunner`). Cada etapa es una petición independiente; el cliente envía el contexto necesario, recibe el resultado, lo normaliza (ids, códigos), actualiza el store y se autoguarda. Así se evitan timeouts largos y se puede reintentar por etapa.
- **Regenerar con IA**: cualquier sección se puede regenerar llamando a la misma etapa con `instruction` opcional; el servidor la añade al prompt. La UI pide confirmación antes de reemplazar datos.

### 5.1 Endpoint de IA

`POST /api/ai/[stage]` con `stage ∈ alternatives | stakeholders | trees | logframe | activities | budget | summary | funders | theses | reconcile | dofa`.

- Body: contexto según etapa + `instruction?`.
- Respuesta: `{ data: … }` con el resultado ya normalizado o `{ error }` con código HTTP 4xx/5xx.
- Implementación: `generateStructured()` en `src/lib/ai/gemini.ts`:
  1. Construye prompt de sistema + usuario (`src/lib/ai/prompts.ts`).
  2. Llama a Gemini con `responseMimeType: 'application/json'` y `responseSchema` (esquema OpenAPI de Gemini).
  3. Parsea JSON (limpiando cercas de código si aparecen) y valida con Zod (`src/lib/ai/schemas.ts`).
  4. Si falla, reintenta (máx. 2 intentos) enviando el error de validación como corrección.
  5. Temperatura 0.8–1.0 según etapa; `maxOutputTokens` acorde al tamaño esperado.
- Modelo: `GEMINI_MODEL` (por defecto `gemini-3.6-flash`, estable), con respaldos automáticos `GEMINI_FALLBACK_MODELS` (por defecto `gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-helium`, `gemini-3.1-flash-lite`) cuando el principal devuelve saturación (503/429), rechaza la solicitud (400, p. ej. sin soporte de grounding o deprecado), es lento o no está disponible (404). Solo 401/403 (credenciales) abortan la rotación; ante 429/503 hay una espera breve antes de probar el siguiente modelo. **Excepción:** las etapas de financiación (`funders`, `theses`, `reconcile`, `dofa`) usan `generateStructuredNvidia()` (`src/lib/ai/nvidia.ts`, modelos `NVIDIA_MODEL`/`NVIDIA_FALLBACK_MODELS`, por defecto `qwen/qwen4-35b-a3b` → `poolside/laguna-xs-2.1` → `nvidia/nemotron-3.5-lightning-30b-a3b`) con la misma validación Zod y reintentos; la búsqueda web usa Tavily (`src/lib/ai/websearch.ts`) en lugar de grounding.
- Límite de ejecución: `export const maxDuration = 300` (con presupuesto interno de 240 s y 75 s máximos por llamada a Gemini).

### 5.2 Etapas y contenido

| Etapa | Entrada | Salida (JSON) | Normalización |
| --- | --- | --- | --- |
| `alternatives` | brief + moneda + instrucción | 4 alternativas | ids `alt-1…4` |
| `stakeholders` | brief + alternativa elegida | 8–12 actores | ids `s1…` |
| `trees` | brief + alternativa | problemas (central, causas+subcausas, efectos+subefectos) y objetivos (central, medios+submedios, fines+subfines) | ids `c1`, `c1.1`, `e1`, `m1`, `f1` |
| `logframe` | brief + alternativa + árboles | fin, propósito, 3–4 componentes con indicadores, MV y supuestos | ids `comp-n`, códigos `C1…` |
| `activities` | brief + meta + alternativa + componentes | 3–4 actividades por componente con responsable, indicadores de resultado, supuestos, mes de inicio y duración | `componentId`, códigos `1.1…`, ids `act-n` |
| `budget` | ubicación, moneda, componentes y actividades | partidas por actividad en las 5 categorías | ids `bi-…`, clamp de meses a la duración de la actividad, números saneados |
| `summary` | brief + meta + alternativa + componentes + totales | resumen ejecutivo | ids `ind-…` |
| `funders` | perfil saneado + contexto + filtros + `mode` (`catalog`\|`web`) + instrucción | `{ funders[], research }` | ids `fun-…` o ids del catálogo; fit calculado en código; solo fuentes reales |
| `theses` | contexto + shortlist | tesis, criterios, documentos y fit por financiador | conserva ids y criterios existentes |
| `reconcile` | contexto + shortlist con criterios | alineación por criterio, mejoras propuestas, quick wins y evidencia faltante | valida IDs de financiador/criterio y secciones; aplica `basisHash`/`lastRunAt` |
| `dofa` | contexto + shortlist + conciliación | fortalezas, debilidades, oportunidades, amenazas, estrategias, plan y preguntas | ids `f-n`/`d-n`/`o-n`/`a-n`; prioridades `Alta`/`Media`/`Baja`; aplica `basisHash`/`lastRunAt` |

#### 5.2.1 Financiación: seguridad, cuota y errores

- La ruta aplica el mismo control de sesión que el resto de etapas; `maxDuration = 300`.
- `FUNDING_WEB_SEARCH=off|false|0|no` hace que el modo `web` responda `403` con un mensaje que invita a usar el catálogo curado. `FUNDING_MAX_FUNDERS` (1–12, por defecto 8) limita las fichas devueltas. `NVIDIA_API_KEY`, `NVIDIA_MODEL` y `NVIDIA_FALLBACK_MODELS` configuran los modelos de NVIDIA del módulo; `TAVILY_API_KEY` habilita la búsqueda web real.
- En modo web, si no hay fuentes citables o ninguna ficha cita una fuente real, se responde `502` en español. Si la evaluación híbrida del catálogo falla o excede 120 s, se devuelve solo lo web con un aviso en `research.warning`.
- La respuesta de `funders` incluye `research` (`lastRunAt`, `mode`, `queries`, `sources`, `warning?`); `queries` usa las realmente ejecutadas en Tavily o, en su defecto, las derivadas del perfil.
- Los prompts de financiación imponen: citar solo fuentes reales, no inventar plazos ni montos, marcar la base de la tesis (declarada o inferida), mantener montos en su moneda original y tratar el radar como exploratorio no exhaustivo.

### 5.3 Estructura de carpetas

```
src/
├─ app/
│  ├─ layout.tsx, globals.css, icon.svg
│  ├─ page.tsx                              Mis proyectos
│  ├─ entrar/page.tsx                       Login / registro
│  ├─ nuevo/page.tsx                        Brief de 2 campos
│  ├─ proyecto/[id]/
│  │  ├─ (taller)/layout.tsx                Shell + provider + autosave + build runner
│  │  ├─ (taller)/page.tsx                  Resumen / progreso de construcción
│  │  ├─ (taller)/alternativas/page.tsx
│  │  ├─ (taller)/involucrados/page.tsx
│  │  ├─ (taller)/arbol-problemas/page.tsx
│  │  ├─ (taller)/arbol-soluciones/page.tsx
│  │  ├─ (taller)/marco-logico/page.tsx
│  │  ├─ (taller)/actividades/page.tsx
│  │  ├─ (taller)/cronograma/page.tsx
│  │  ├─ (taller)/presupuesto/page.tsx
│  │  ├─ (taller)/financiadores/page.tsx     Radar de financiadores
│  │  ├─ (taller)/conciliacion/page.tsx      Conciliación del expediente
│  │  ├─ (taller)/dofa/page.tsx              Matriz DOFA y plan
│  │  └─ financiacion/informe/page.tsx       Dossier imprimible de financiación
│  │  └─ informe/page.tsx                    Informe imprimible
│  └─ api/
│     ├─ ai/[stage]/route.ts
│     └─ proyectos/[id]/excel/route.ts
├─ components/
│  ├─ ui/            (Button, Field, Modal, EmptyState, Spinner, Pill, StringListEditor)
│  ├─ workspace/     (WorkspaceShell, ProjectProvider, BuildRunner, FundingRunner, BuildProgress, Logo, PageHeader)
│  ├─ funding/       (FunderCard, FundingStageStatus, Notices)
│  ├─ pages/         (vistas de cada sección + FundingReportView)
│  └─ charts/        (MonthlyBars, Gantt, BarList)
└─ lib/
   ├─ types.ts, constants.ts, format.ts, budget.ts, demo.ts, id.ts, status.ts, project.ts
   ├─ funding/       (catalog, profile, discovery, score, hash, dofa, sections, sources, evidence, display)
   ├─ store/projectStore.ts
   ├─ ai/ (gemini.ts, nvidia.ts, websearch.ts, schemas.ts, prompts.ts, apply.ts, payloads.ts)
   ├─ supabase/ (client.ts, server.ts)
   ├─ export/{excel,fundingMarkdown,json}.ts
   └─ auth/useRequireAuth.ts
supabase/migrations/0001_init.sql
```

---

## 6. Diseño visual y experiencia

Dirección asignada por la skill de diseño (hoja *Framed sheet*, seed 1099671142): **marco tintado + hoja blanca**.

### 6.1 Tokens

| Rol | Valor |
| --- | --- |
| Fondo del marco (`--ground`) | `#f6f7f5` (paso cálido-neutro del tintado) |
| Hoja / superficie | `#ffffff` |
| Superficie elevada / cabeceras de tabla | `#f4f6f8` |
| Elemento activo | `#ebedee` |
| Bordes | `#e8eaec` (hoja y tarjetas), reglas `#f0f1f2`, controles `#cdced1` |
| Tinta | `#131416`; secundaria `#5d5f60` |
| Acento / dato | `#1b6c80` (azul petróleo) |
| Positivo / negativo / aviso | `#1e7b4f` / `#c4242a` / `#92400e` |
| Radios | hoja 16 px, tarjeta 8 px, control 6 px |
| Medidas | sidebar 240 px, top bar 48 px, gap único 24 px, padding hoja 24–32 px |

- **Tipografía**: IBM Plex Sans (400/500/600) vía `next/font/google`; IBM Plex Mono solo para códigos (`C1`, `ACT-1.1`, `FIN`). Cifras con `font-variant-numeric: tabular-nums`.
- **Tamaños**: título 22–24, sección 16, KPI principal 30–32, cuerpo 14, pequeño 12. Sin mayúsculas espaciadas.
- **Color**: interfaz casi acromática; el acento solo en datos, selección y la acción principal de IA. Sin gradientes, sin sombras en reposo, sin glass, sin emojis, sin la paleta morada/terracota típica.
- **Elemento firma**: la cadena causal en la barra lateral (Alternativas → Involucrados → Árboles → Marco lógico → Actividades → Cronograma → Presupuesto → Resumen) y el **chequeo de coherencia** del expediente.

### 6.2 Shell

- Escritorio: sidebar de 240 px y top bar de 48 px sobre el marco tintado (sin línea entre ellos); la página es una hoja blanca con borde 1 px y radio 16 px, insertada 8 px del borde derecho e inferior. La hoja es el área con scroll.
- Sidebar: marca Progresio (símbolo propio: cadena ascendente de tres nodos), selector "← Mis proyectos", título del proyecto, cuatro grupos de navegación (Diseño, Formulación, Entrega y Financiación) con rutas reales y un punto de estado por sección (relleno si ya tiene datos), y pie con usuario + salir. El grupo Financiación aparece tras Entrega con Radar, Conciliación, DOFA y Dossier.
- Top bar: título del proyecto, estado de guardado y acciones reales (Excel, Informe).
- Móvil: el marco desaparece; top bar de 48 px con menú que abre un panel deslizable con la navegación; la hoja ocupa toda la pantalla. Tablas → fichas apiladas; Gantt con scroll horizontal; árboles apilados; el editor de presupuesto usa tarjetas por partida.

### 6.3 Pantallas

| Ruta | Pregunta que responde | Elemento dominante |
| --- | --- | --- |
| `/` Mis proyectos | ¿Qué proyectos tengo y cuál sigo? | Lista de proyectos con estado y presupuesto |
| `/entrar` | ¿Cómo entro? | Formulario + marca |
| `/nuevo` | ¿Qué problema y qué se ha hecho ya? | Dos campos guiados |
| Alternativas | ¿Qué enfoque distinto elijo? | 4 propuestas comparables + acción de construir |
| Involucrados | ¿Quiénes importan y cómo gestionarlos? | Fichas de actor con poder/posición |
| Árbol de problemas / soluciones | ¿Qué causa qué? | Columnas Causas · Problema · Efectos |
| Marco lógico | ¿Qué prometemos y cómo lo medimos? | Matriz de 4 columnas editable |
| Actividades | ¿Qué haremos, quién y con qué indicador? | Actividades agrupadas por componente |
| Cronograma | ¿Cuándo ocurre cada cosa? | Gantt de un solo tono |
| Presupuesto | ¿Cuánto cuesta y en qué se va? | Total, categorías, partidas y desembolso mensual |
| Resumen | ¿Cómo va el expediente completo? | Cifras clave + chequeo de coherencia |
| Informe | Documento final | Hoja A4 imprimible |
| Financiadores | ¿A qué fondos encaja el proyecto y con qué evidencia? | Radar ordenado + fichas con encaje y fuentes + confirmación de búsqueda web |
| Conciliación | ¿Qué exige cada fondo frente a lo que ya tenemos? | Brechas por criterio + mejoras propuestas con sección enlazada |
| DOFA | ¿Qué fortalezas, riesgos y estrategias de financiación tenemos? | Matriz 2×2 con evidencia + estrategias cruzadas + plan 30/60/90 |
| Dossier de financiación | ¿Cómo presento el radar, la conciliación y la DOFA? | Hoja A4 imprimible + descargas Excel/Markdown/JSON |

La matriz DOFA usa una rejilla 2×2 que colapsa a una columna en móvil (`max-width: 760px`) y se mantiene en dos columnas al imprimir; el dossier reutiliza las reglas `report-*` y `@page A4` del informe, con cortes de bloque para fichas y celdas DOFA.

### 6.4 Movimiento

Solo retroalimentación (hover, foco, presión, aparición de estados y progreso); nada decorativo. Respeto por `prefers-reduced-motion`.

---

## 7. Seguridad

- `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en `.env.local` (ignorado por git) y en Vercel. `.env.example` documenta las variables.
- Las claves de Gemini y cualquier clave de servicio nunca se exponen al cliente ni se versionan.
- Cada endpoint de IA y de exportación valida la sesión con Supabase (`getUser()`), por lo que una URL pública no permite consumir cuota ajena.
- RLS por `user_id` en `projects`. La descarga Excel lee el proyecto con el cliente del usuario (no usa `service_role`).
- Supabase con "Confirm email" desactivado para email+contraseña mientras no haya SMTP propio (ver README).
- Financiación: la búsqueda web solo se ejecuta tras confirmación explícita del analista; a Tavily solo van las consultas derivadas del perfil saneado y nunca el brief. `FUNDING_WEB_SEARCH=off` desactiva el modo web en el servidor. La conciliación es solo-propuesta y no muta el expediente. No hay roles nuevos: el módulo corre con NVIDIA (modelos) + Tavily (búsqueda) y Supabase (datos/sesión); el pipeline principal sigue con Gemini.

---

## 8. Despliegue en Vercel

1. Repositorio en GitHub → importar en Vercel (framework Next.js, sin configuración extra).
2. Variables de entorno (Production y Preview): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `NVIDIA_API_KEY` y `TAVILY_API_KEY` (estas tres últimas como **Secret**); opcionales `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`, `NVIDIA_MODEL`, `NVIDIA_FALLBACK_MODELS`, `FUNDING_WEB_SEARCH` y `FUNDING_MAX_FUNDERS`.
3. En Supabase → Authentication → URL Configuration: añadir la URL de Vercel.
4. Ejecutar `supabase/migrations/0001_init.sql` en el SQL Editor.
5. Las funciones usan Node.js runtime: `/api/ai/[stage]` con `maxDuration = 300` y `/api/proyectos/[id]/excel` con `maxDuration = 60`. Mantén Fluid Compute activado para aprovechar los 300 s.

---

## 9. Pruebas y verificación

- `npm run test` (Vitest): presupuesto (totales, categorías, desembolsos), cronograma, chequeo de coherencia, normalización de resultados de IA y financiación (encaje, perfil/consultas, normalizadores de catálogo y web, tesis, conciliación, DOFA, frescura, respaldo JSON, dossier Markdown y Excel con 12 hojas).
- `npm run typecheck`: verificación de tipos sin errores.
- `npm run build`: compilación de producción sin errores de tipos.
- Prueba de humo de la API de IA con el modelo configurado.
- Inspección visual a 1440, 768 y 390 px sobre la app en ejecución (rejilla DOFA a una columna en móvil; fichas y tablas report adaptadas).

---

## 10. Limitaciones conocidas y siguientes pasos

- Un proyecto pertenece a un solo usuario (sin colaboración ni equipos).
- El PDF se obtiene con la impresión del navegador ("Guardar como PDF"), sin dependencia de Chromium en servidor.
- Los costos que propone la IA son referenciales y editables; no consulta precios de mercado en vivo.
- El desembolso mensual es una distribución lineal por actividad (no reprograma partidas individualmente).
- **Financiación**: el radar es exploratorio y no exhaustivo; el modo catálogo se limita a 34 fichas curadas y el modo web depende de la cuota, latencia y resultados de Tavily (extracción en NVIDIA). Los montos no se convierten de divisa y los plazos pueden quedar sin dato. La conciliación y la DOFA son insumos para el analista (revisor humano externo), no decisiones automáticas; la frescura se avisa con un hash del expediente y no se propaga a los entregables existentes.
- Futuras iteraciones: evaluación económica (VAN/TIR), línea de tiempo con hitos, colaboración, historial de versiones, SMTP propio, OAuth, más fichas de catálogo y verificación en vivo de convocatorias.
