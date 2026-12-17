# Progresio

Aplicación web en español que automatiza el diseño de proyectos de inversión con **Marco Lógico** e inteligencia artificial (Google Gemini). A partir de dos campos iniciales, la IA propone cuatro alternativas novedosas; al elegir una, construye de forma autónoma la matriz de involucrados, los árboles de problemas y soluciones, la matriz de marco lógico, las actividades, el cronograma, el presupuesto y el resumen ejecutivo. Todo el expediente queda editable, se guarda en la nube y se exporta a PDF, Excel y JSON.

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
```

- `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`: **Project Settings → API**.
- `GEMINI_API_KEY`: se obtiene en Google AI Studio. Se usa **solo en el servidor** (rutas `/api/...`); nunca se expone al navegador.
- `GEMINI_MODEL`: opcional. Por defecto `gemini-3-flash-preview`. El cliente de Gemini usa `apiVersion: 'v1beta'`.
- `GEMINI_FALLBACK_MODELS`: opcional. Lista separada por comas de modelos de respaldo; si el modelo principal está saturado (503), tarda más de 75 s o no está disponible (404), la app prueba el siguiente automáticamente. Por defecto: `gemini-flash-lite-latest,gemini-3.1-flash-lite,gemini-flash-latest`. Usa `off` para desactivarlos.

> **Seguridad de claves.** Si alguna clave real fue compartida por un chat o correo, rótala: genera una nueva en AI Studio / Supabase, actualiza `.env.local` y las variables de Vercel, y revoca la anterior. No subas `.env.local` a Git.

---

## 3. Despliegue en Vercel

1. Sube el repositorio a GitHub/GitLab/Bitbucket e impórtalo en Vercel (framework detectado: Next.js; no hace falta cambiar el comando de build).
2. En **Project Settings → Environment Variables**, agrega las cuatro variables de la sección 2.3 para Production (y opcionalmente Preview/Development).
3. Despliega. La función de IA (`/api/ai/[stage]`) corre en Node.js con `maxDuration = 300` y la de Excel (`/api/proyectos/[id]/excel`) con `maxDuration = 60`. Cada etapa es una llamada independiente a Gemini, pero con demanda alta puede tardar entre 40 y 150 s, así que conviene mantener **Fluid Compute** activado (viene por defecto en proyectos nuevos de Vercel) para que el límite de 300 s se aplique; con el límite antiguo de 60 s las etapas lentas se cortarían.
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
7. **Informe** (`/proyecto/[id]/informe`): informe imprimible en A4 con portada y todas las secciones, incluido presupuesto y flujo de caja. Usa “Imprimir o guardar en PDF” del navegador. La exportación a Excel (`.xlsx`, nueve hojas) está disponible desde el taller, el resumen y el informe.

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
        cronograma/  presupuesto/
      informe/                  Informe imprimible A4
    api/ai/[stage]/route.ts     Etapas de IA (alternatives, stakeholders, trees,
                                logframe, activities, budget, summary)
    api/proyectos/[id]/excel/   Exportación .xlsx con ExcelJS
    globals.css                 Tokens de diseño y estilos (framed-sheet, informe, impresión)
  components/
    ui/                         Button, Field, Modal, Pill, Spinner, NumberInput, …
    workspace/                  ProjectProvider, BuildRunner, WorkspaceShell, PageHeader, …
    pages/                      Vistas de cada sección + ReportView
    charts/                     Gantt, MonthlyDisbursement, CategoryBars
  lib/
    types.ts                    Modelo de datos canónico
    budget.ts                   itemTotal, computeSchedule, computeBudget, computeCoherence
    project.ts                  newProject, normalizeProject, firstPendingStage, …
    constants.ts  format.ts  id.ts  status.ts  demo.ts
    store/projectStore.ts       Zustand + Immer, rev y estado de guardado
    auth/useRequireAuth.ts      Guardia de sesión en cliente
    data/projects.ts            CRUD contra Supabase
    supabase/{client,server}.ts Clientes de navegador y servidor
    ai/                         schemas (Zod), geminiSchemas, prompts, payloads,
                                apply (normalizadores), gemini (SDK), client
    export/{excel,json}.ts      Generación de Excel y respaldo/restauración JSON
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
- Excel: generación de un `.xlsx` válido con las nueve hojas, tanto con el proyecto de ejemplo como con un expediente vacío.
- Selección de modelos de IA: principal, respaldos por defecto, lista propia y desactivación con `off`.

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
- **Modelo de IA y respaldos**: el modelo principal es `GEMINI_MODEL` (por defecto `gemini-3-flash-preview`); los alias `-latest` y los modelos preview pueden cambiar de versión o sufrir saturación, por eso existen los respaldos de `GEMINI_FALLBACK_MODELS` y conviene fijar versiones concretas si necesitas reproducibilidad.
- **Tiempo de respuesta de la IA**: cada etapa hace una llamada a Gemini con un máximo de 75 s por intento y 240 s en total (la ruta declara `maxDuration = 300`); si un modelo falla por saturación o lentitud se rota al siguiente antes de agotar el tiempo. En local no hay límite de plataforma; en Vercel conviene mantener Fluid Compute activado.
- **ExcelJS** se ejecuta solo en el servidor (`serverExternalPackages`) para evitar problemas de empaquetado.
- **Diseño**: sistema visual “framed-sheet” con tipografía IBM Plex Sans / Plex Mono, sin sombras ni degradados, color reservado a datos y a la acción primaria; navegación lateral en escritorio y cajón en móvil (< 1024 px).
