# Progresio

Aplicación web en español que automatiza el diseño de proyectos de inversión con **Marco Lógico** e inteligencia artificial (Google Gemini). A partir de dos campos iniciales, la IA propone cuatro alternativas novedosas; al elegir una, construye de forma autónoma la matriz de involucrados, los árboles de problemas y soluciones, la matriz de marco lógico, las actividades, el cronograma, el presupuesto y el resumen ejecutivo. Todo el expediente queda editable, se guarda en la nube y se exporta a PDF, Excel y JSON. Incluye un módulo opcional de **Financiación**: radar de financiadores con IA y fuentes citadas, análisis de tesis y criterios, conciliación del expediente con mejoras propuestas (sin reescribirlo) y DOFA con plan de acción para el analista.

- Documento de arquitectura y especificaciones: [`ARQUITECTURA.md`](./ARQUITECTURA.md)
- Stack: Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Zustand + Immer · Supabase (Auth + Postgres con RLS) · Google Gemini (`@google/genai`) · ExcelJS · Vitest.

---

## 1. Puesta en marcha local

### Requisitos

- Node.js 20 o superior (probado con Node 26) y npm.

### Pasos

```bash
npm install
```

1. Copia `.env.example` a `.env.local` y completa las variables (ver sección 3).
2. Prepara Supabase (secciones 2.1 y 2.2).
3. Ejecuta el servidor de desarrollo:

```bash
npm run dev
```

Abre `http://localhost:3000`. La primera vez te llevará a `/entrar` para crear una cuenta o iniciar sesión.

### Scripts

| Comando             | Qué hace                                            |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | Servidor de desarrollo.                             |
| `npm run build`     | Compila la aplicación para producción.              |
| `npm run start`     | Sirve la compilación de producción.                 |
| `npm run typecheck` | Verificación de tipos con TypeScript (`tsc --noEmit`). |
| `npm test`          | Pruebas unitarias con Vitest.                       |

---

## 2. Configuración de Supabase

### 2.1 Crear el esquema

En el proyecto de Supabase, abre **SQL Editor → New query**, pega el contenido completo de [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql) y ejecútalo. El script:

- crea la tabla `public.projects` (`id`, `user_id`, `title`, `data jsonb`, marcas de tiempo);
- habilita **Row Level Security** con políticas para que cada usuario solo lea, cree, actualice y elimine sus propios proyectos;
- crea un trigger que actualiza `updated_at`;
- concede permisos al rol `authenticated` y revoca todo a `anon`.

### 2.2 Autenticación por correo y contraseña

En **Authentication → Sign In / Providers → Email**:

- Deja habilitado **Email**.
- **Desactiva “Confirm email”** para que el registro inicie sesión de inmediato. Si prefieres mantener la confirmación, configura un servidor SMTP propio (Supabase limita el envío incluido a pocos correos por hora). La pantalla `/entrar` ya contempla ambos casos y muestra el aviso “revisa tu correo” cuando corresponde.

No se necesita la contraseña de la base de datos: la aplicación solo usa la URL del proyecto y la clave pública (`publishable` / `anon`), y toda la seguridad de datos recae en las políticas RLS.

### 2.3 Variables de entorno

Crea `.env.local` (ignorado por Git) con:

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
GEMINI_API_KEY=tu_clave_de_gemini
GEMINI_MODEL=gemini-3-flash-preview
GEMINI_FALLBACK_MODELS=gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-flash-latest
FUNDING_WEB_SEARCH=on
FUNDING_MAX_FUNDERS=8
NVIDIA_API_KEY=tu_clave_de_nvidia
NVIDIA_MODEL=
NVIDIA_FALLBACK_MODELS=
TAVILY_API_KEY=tu_clave_de_tavily
```

- `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`: **Project Settings → API**.
- `GEMINI_API_KEY`: se obtiene en Google AI Studio. Se usa **solo en el servidor** (rutas `/api/...`); nunca se expone al navegador.
- `GEMINI_MODEL`: opcional. Por defecto `gemini-3.6-flash` (estable; los modelos *preview* tienen límites de cuota más bajos). El cliente de Gemini usa `apiVersion: 'v1beta'`.
- `GEMINI_FALLBACK_MODELS`: opcional. Lista separada por comas de modelos de respaldo; si el modelo principal está saturado (503/429), rechaza la solicitud (400, p. ej. por no soportar la búsqueda con Google o estar deprecado), tarda más de 75 s o no está disponible (404), la app prueba el siguiente automáticamente y los límites de cuota son por modelo. Por defecto: `gemini-3.5-flash-lite,gemini-3.8-flash,gemini-helium,gemini-3.1-flash-lite` (todos soportan grounding y salida JSON). Usa `off` para desactivarlos.
- `FUNDING_WEB_SEARCH`: opcional. `on` (por defecto) permite el radar en modo búsqueda web con Tavily. Usa `off`, `false`, `0` o `no` para desactivarlo en el servidor (el modo catálogo sigue disponible y una petición `web` responde `403`).
- `FUNDING_MAX_FUNDERS`: opcional. Máximo de financiadores devueltos por corrida del radar; se limita a `1–12` (por defecto `8`).
- `NVIDIA_API_KEY`: clave de NVIDIA (build.nvidia.com) para **todo el módulo de Financiación** (radar, tesis, conciliación y DOFA), solo en el servidor. El pipeline principal del proyecto sigue con Gemini.
- `NVIDIA_MODEL` / `NVIDIA_FALLBACK_MODELS`: modelo principal y respaldos de NVIDIA (separados por coma; `off` desactiva los respaldos). Por defecto: `qwen/qwen4-35b-a3b` con `poolside/laguna-xs-2.1` y `nvidia/nemotron-3.5-lightning-30b-a3b`. Los modelos de NVIDIA no buscan en la web: las fuentes las aporta Tavily.
- `TAVILY_API_KEY`: clave de Tavily (tavily.com) para la búsqueda web real del radar, solo en el servidor.

> **Seguridad de claves.** Si alguna clave real fue compartida por un chat o correo, rótala: genera una nueva en AI Studio / Supabase, actualiza `.env.local` y las variables de Vercel, y revoca la anterior. No subas `.env.local` a Git.

---

## 3. Despliegue en Vercel

1. Sube el repositorio a GitHub/GitLab/Bitbucket e impórtalo en Vercel (framework detectado: Next.js; no hace falta cambiar el comando de build).
2. En **Project Settings → Environment Variables**, agrega las variables de la sección 2.3 (las dos de Supabase, `GEMINI_API_KEY`, `NVIDIA_API_KEY`, `TAVILY_API_KEY` y las opcionales) para Production (y opcionalmente Preview/Development). Las claves de servidor se guardan como **Secret**; las dos públicas de Supabase, como **Config**.
3. Despliega. La función de IA (`/api/ai/[stage]`) corre en Node.js con `maxDuration = 300` y la de Excel (`/api/proyectos/[id]/excel`) con `maxDuration = 60`. Cada etapa es una llamada independiente a Gemini, pero con demanda alta puede tardar entre 40 y 150 s, así que conviene mantener **Fluid Compute** activado (viene por defecto en proyectos nuevos de Vercel) para que el límite de 300 s se aplique; con el límite antiguo de 60 s las etapas lentas se cortarían. El radar web hace las consultas a Tavily más la extracción en NVIDIA (y, si hay tiempo, la evaluación del catálogo también en NVIDIA) dentro del mismo presupuesto de 300 s.

> **Costo y privacidad de la búsqueda web.** Tavily se factura por crédito de búsqueda (el plan gratuito incluye 1.000 créditos/mes según tu cuenta) y NVIDIA consume la cuota de tu clave de build.nvidia.com. En modo web solo se envían a Tavily las consultas derivadas de un perfil saneado del proyecto (sector, ubicación, temas, moneda, presupuesto, duración y tipo de organización); nunca el brief ni textos internos. La app pide confirmación explícita antes de ejecutar la búsqueda web y permite desactivarla con `FUNDING_WEB_SEARCH=off`.
4. Tras el primer despliegue, verifica en Supabase **Authentication → URL Configuration** que la URL de producción esté permitida como *Site URL* / *Redirect URLs*.

No se usa middleware de Next.js: la protección de páginas es del lado del cliente (`useRequireAuth`) y, de forma crítica, la API valida la sesión contra Supabase en cada petición y devuelve `401` si no hay usuario; RLS impide acceder a datos de otra cuenta incluso conociendo un `id`.

---

## 4. Uso

1. **Nuevo proyecto** (`/nuevo`): escribe (1) la situación problemática, la población objetivo y la ubicación; y (2) las soluciones actuales y los resultados o cambios observados en la población. Elige moneda (COP, USD o EUR) y fecha de inicio.
2. **Alternativas** (`/proyecto/[id]/alternativas`): la IA devuelve exactamente cuatro alternativas distintas y novedosas. Puedes editarlas, regenerarlas con una indicación y elegir una.
3. Al confirmar la alternativa, la app construye en orden y de forma autónoma: **Involucrados → Árbol de problemas → Árbol de soluciones → Marco lógico → Actividades → Cronograma → Presupuesto → Resumen**. Si una etapa falla, se detiene y puedes reanudar desde la primera pendiente; cada sección también se puede regenerar por separado con una indicación.
4. Todo es editable: actores, nodos de los árboles (dos niveles), indicadores, medios de verificación, supuestos, actividades, fechas y partidas presupuestarias. El autoguardado en Supabase ocurre ~0.9 s después de cada cambio.
5. **Presupuesto**: cada partida es `cantidad × tiempo de uso (meses) × costo mensual`, en cinco categorías (talento humano, equipos, materiales, servicios y tecnologías). El subtotal, los imprevistos (porcentaje editable sobre el subtotal), el total, la participación por categoría/componente y el desembolso mensual estimado se recalculan al instante.
6. **Resumen** (`/proyecto/[id]`): cifras clave, avance de construcción, **chequeo de coherencia** en vivo (11 verificaciones), metadatos y resumen ejecutivo editables, descarga del respaldo JSON.
7. **Informe** (`/proyecto/[id]/informe`): informe imprimible en A4 con portada y todas las secciones, incluido presupuesto y flujo de caja. Usa “Imprimir o guardar en PDF” del navegador. La exportación a Excel (`.xlsx`, doce hojas) está disponible desde el taller, el resumen y el informe.
8. **Financiación** (módulo opcional, disponible cuando el expediente está listo o ya tiene financiadores):
   - **Radar** (`/proyecto/[id]/financiadores`): descubre y prioriza financiadores de los siete tipos (cooperación, multilateral, público, filantropía, banca de desarrollo, VC de impacto y aceleradoras) con cobertura global y prioridad Colombia/Latinoamérica. Funciona en modo **catálogo curado** (34 fichas semilla evaluadas por la IA) o **búsqueda web** con Tavily y citas verificables (la extracción y el análisis corren en NVIDIA); el modo web combina la extracción web con la evaluación del catálogo (híbrido). La app pide confirmación antes de ejecutar la búsqueda web (consume créditos de Tavily) y muestra las consultas y fuentes recuperadas.
   - **Análisis de encaje**: la IA califica 11 dimensiones (0–3) con evidencia y el código calcula el puntaje 0–100; un requisito duro incumplido marca al financiador como **no elegible** independientemente del puntaje. Cada ficha conserva tesis, base de la tesis (declarada o inferida), ticket en su moneda original, plazo, requisitos, documentos, criterios y fuentes. El radar es exploratorio y no exhaustivo.
   - **Tesis y criterios** (`/proyecto/[id]/financiadores`, corta lista): profundiza en los financiadores seleccionados o, en su defecto, en los elegibles mejor puntuados (hasta 5).
   - **Conciliación** (`/proyecto/[id]/conciliacion`): contrasta los criterios de los financiadores del shortlist con la evidencia del expediente; cada brecha recibe una **mejora propuesta** (acción, texto sugerido, impacto, esfuerzo y sección enlazada). Las propuestas **nunca se aplican automáticamente**: el analista decide si edita el expediente.
   - **DOFA** (`/proyecto/[id]/dofa`): fortalezas, debilidades, oportunidades y amenazas con evidencia; estrategias cruzadas FO/FA/DO/DA; plan de acción 30/60/90 días y preguntas abiertas. Es un insumo para el analista, no sustituye su juicio.
   - **Dossier** (`/proyecto/[id]/financiacion/informe`): documento imprimible A4 con radar, perfiles, conciliación y DOFA; descarga en Markdown, Excel y respaldo JSON (que conserva financiación).
   - Si el expediente cambia después de conciliar o generar la DOFA, la app avisa que el resultado quedó **desactualizado** (hash de base del expediente) y permite regenerarlo. Un nuevo radar o nuevas tesis limpian la conciliación y la DOFA previas.

En la pantalla de proyectos (`/`) puedes **cargar un proyecto de ejemplo** completo (fixture local, sin consumir cuota de IA) para revisar la interfaz y las exportaciones, e **importar un respaldo JSON** exportado previamente; el proyecto importado recibe un id nuevo.

---

## 5. Estructura del código

```
src/
  app/
    entrar/                     Inicio de sesión y registro
    page.tsx                    Lista de proyectos (cargar ejemplo, importar, eliminar)
    nuevo/                      Formulario de dos campos
    proyecto/[id]/
      (taller)/                 Taller con barra lateral “cadena causal”
        layout.tsx  page.tsx (resumen)  alternativas/  involucrados/
        arbol-problemas/  arbol-soluciones/  marco-logico/  actividades/
        cronograma/  presupuesto/  financiadores/  conciliacion/  dofa/
      informe/                  Informe imprimible A4
      financiacion/informe/     Dossier de financiación imprimible A4
    api/ai/[stage]/route.ts     Etapas de IA (alternatives, stakeholders, trees,
                                logframe, activities, budget, summary, funders,
                                theses, reconcile, dofa)
    api/proyectos/[id]/excel/   Exportación .xlsx con ExcelJS
    globals.css                 Tokens de diseño y estilos (framed-sheet, informe, impresión)
  components/
    ui/                         Button, Field, Modal, Pill, Spinner, NumberInput, …
    workspace/                  ProjectProvider, BuildRunner, FundingRunner, WorkspaceShell, PageHeader, …
    pages/                      Vistas de cada sección + ReportView + FundingReportView
    funding/                    Componentes compartidos de financiación (FunderCard, avisos, estado)
    charts/                     Gantt, MonthlyDisbursement, CategoryBars
  lib/
    types.ts                    Modelo de datos canónico (incluye Project.funding)
    budget.ts                   itemTotal, computeSchedule, computeBudget, computeCoherence
    project.ts                  newProject, normalizeProject, firstPendingStage, normalizeFunding, …
    constants.ts  format.ts  id.ts  status.ts  demo.ts
    funding/                    catalog, profile, discovery, score, hash, dofa, sections, sources, evidence, display
    store/projectStore.ts       Zustand + Immer, rev y estado de guardado
    auth/useRequireAuth.ts      Guardia de sesión en cliente
    data/projects.ts            CRUD contra Supabase
    supabase/{client,server}.ts Clientes de navegador y servidor
    ai/                         schemas (Zod), geminiSchemas, prompts, payloads,
                                apply (normalizadores), gemini (SDK), nvidia (financiación),
                                websearch (Tavily), client
    export/{excel,fundingMarkdown,json}.ts  Excel, dossier Markdown y respaldo/restauración JSON
supabase/migrations/0001_init.sql
ARQUITECTURA.md
```

---

## 6. Cómo funciona la IA

- Cada etapa tiene un *prompt* propio en `src/lib/ai/prompts.ts` que incluye el brief, la alternativa elegida y los resultados anteriores necesarios.
- `src/lib/ai/gemini.ts` llama a Gemini con **salida JSON estructurada** (`responseJsonSchema`), valida la respuesta con **Zod** (`src/lib/ai/schemas.ts`) y reintenta hasta 3 veces con corrección si el JSON no cumple el esquema o la cuota/red falla de forma transitoria.
- Los esquemas de `src/lib/ai/geminiSchemas.ts` evitan rangos numéricos (`minimum`/`maximum`) y límites de longitud anidados en las etapas con arreglos grandes (actividades y presupuesto): Gemini rechaza con error 400 los esquemas que generan demasiados estados en su gramática de salida estructurada. Los rangos se indican en las descripciones y se validan y recortan con Zod/normalizadores al recibir la respuesta.
- Los normalizadores de `src/lib/ai/apply.ts` traducen la salida a los identificadores internos (`alt-1…4`, `s1…`, `c1`, `c1.1`, `comp-1`, `C1`, `act-…`, `bi-…`) y resuelven referencias por código: las actividades llegan con el código del componente (`C1`, `C2`) y se remapean a su `id` real; al regenerar el marco lógico se conserva la relación actividad→componente por código; al regenerar actividades se conservan las partidas de actividades con el mismo nombre.
- Las claves de Gemini y Supabase (servidor) nunca se envían al navegador. Los errores de la API se devuelven en español con códigos HTTP claros.
- **Financiación:** las etapas `funders`, `theses`, `reconcile` y `dofa` usan el mismo endpoint. El modo catálogo evalúa fichas semilla con la IA y calcula el encaje en código (`computeFit`, 0–100). El modo web hace una búsqueda grounded con Google Search, normaliza las fuentes citadas y luego una extracción estructurada; una ficha sin índice de fuente real se descarta (`normalizeWebFunders`), y se fusiona con la evaluación del catálogo curado deduplicando por nombre/dominio (`mergeFunders`). La conciliación valida referencias a financiadores y criterios existentes y devuelve solo propuestas; la frescura se controla con un hash del expediente (`projectBasisHash`). La DOFA asigna ids estables por cuadrante y normaliza prioridades.

## 7. Pruebas

```bash
npm test
```

Cubren:

- `itemTotal`: fórmula cantidad × meses × costo mensual y saneamiento de valores inválidos.
- `computeSchedule`: meses del proyecto, fechas de inicio, casos vacíos.
- `computeBudget`: subtotales, imprevistos, total, agrupación por componente, actividades huérfanas, participación por categoría y reparto lineal del desembolso mensual (incluido el límite a la duración de la actividad).
- `computeCoherence`: proyecto de ejemplo completo y detección de fallas (responsables, árboles, partidas, presupuesto, ausencia de actividades).
- Normalizadores de IA: alternativas, involucrados, árboles, actividades (resolución de componente y códigos), presupuesto (códigos desconocidos, meses fuera de rango, valores negativos) y `applyBuildStage` (remapeos y preservación de partidas).
- Respaldo JSON: restauración con id nuevo, formato sin envoltorio y rechazo de archivos inválidos.
- Excel: generación de un `.xlsx` válido con las doce hojas del expediente, incluidas `Financiadores`, `Conciliación` y `DOFA`, tanto con el proyecto de ejemplo como con un expediente vacío.
- Selección de modelos de IA: principal, respaldos por defecto, lista propia y desactivación con `off`.
- Financiación (`funding.test.ts`): encaje determinista 0–100, requisitos duros, ranking y shortlist; perfil saneado y consultas sin textos del brief; normalizadores de catálogo y web (anti-alucinación, índices de fuente, deduplicación); tesis, conciliación y DOFA; reparación de etapas interrumpidas y proyectos antiguos sin `funding`; frescura por hash; aplicación de etapas; respaldo JSON y dossier Markdown.

### Pruebas de integración con Gemini (opcionales)

Las pruebas `live.pipeline.test.ts` (pipeline completo desde el brief hasta el resumen) y `live.stages.test.ts` (actividades, presupuesto y resumen sobre el proyecto de ejemplo) llaman a la API real, consumen cuota y tardan minutos, así que se omiten por defecto. Para ejecutarlas con las credenciales de `.env.local`:

```powershell
# Windows PowerShell
$env:LIVE_AI='1'; npm test
```

```bash
# macOS / Linux
LIVE_AI=1 npm test
```

Verifican que Gemini devuelva JSON válido para todas las etapas, que los normalizadores produzcan un expediente sin actividades huérfanas, que el presupuesto sea mayor que cero y que el chequeo de coherencia pase completo.

## 8. Decisiones y limitaciones conocidas

- **Sin middleware**: la guardia de rutas es en cliente y la API valida sesión + RLS en servidor.
- **Construcción secuencial en el cliente**: si se cierra la pestaña a mitad de una etapa, la etapa en curso queda en `running`; al volver, el resumen ofrece reanudar desde la primera etapa pendiente.
- **Desembolso mensual estimado**: cada partida se reparte linealmente entre los meses de uso dentro de la duración de su actividad; los imprevistos no se reparten por mes.
- **Modelo de IA y respaldos**: el modelo principal es `GEMINI_MODEL` (por defecto `gemini-3.6-flash`, estable); los alias `-latest` y los modelos preview pueden cambiar de versión o sufrir saturación, por eso existen los respaldos de `GEMINI_FALLBACK_MODELS` y conviene fijar versiones concretas si necesitas reproducibilidad. Un modelo que rechaza la solicitud (400) o está deprecado no detiene la petición: se rota al siguiente de la lista; solo una clave inválida (401/403) la aborta.
- **Tiempo de respuesta de la IA**: cada etapa hace una llamada a Gemini con un máximo de 75 s por intento y 240 s en total (la ruta declara `maxDuration = 300`); si un modelo falla por saturación o lentitud se rota al siguiente antes de agotar el tiempo. En local no hay límite de plataforma; en Vercel conviene mantener Fluid Compute activado.
- **ExcelJS** se ejecuta solo en el servidor (`serverExternalPackages`) para evitar problemas de empaquetado.
- **Diseño**: sistema visual “framed-sheet” con tipografía IBM Plex Sans / Plex Mono, sin sombras ni degradados, color reservado a datos y a la acción primaria; navegación lateral en escritorio y cajón en móvil (< 1024 px).
- **Financiación**: el radar es exploratorio y no exhaustivo; la búsqueda web depende de la disponibilidad y cuota de Tavily, y en modo catálogo el universo se limita a las 34 fichas curadas. Los montos se conservan en su moneda original sin conversión. Las mejoras de conciliación son propuestas y nunca modifican el expediente automáticamente; el analista es un revisor humano externo y no hay roles nuevos. La búsqueda web requiere `FUNDING_WEB_SEARCH` activo y confirmación explícita del usuario.
