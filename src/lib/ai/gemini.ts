import { GoogleGenAI } from '@google/genai';
import type { ZodType } from 'zod';

export class AiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = 'AiError';
    this.status = status;
  }
}

class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimeoutError';
  }
}

/** Modelo principal por defecto (estable de la familia Flash; los preview tienen límites más bajos). */
const DEFAULT_MODEL = 'gemini-3.6-flash';
/**
 * Modelos alternativos si el principal está saturado, no existe o no responde.
 * Todos soportan búsqueda con Google (grounding) y salida JSON estructurada,
 * y abarcan generaciones distintas para repartir la carga entre cuotas.
 */
const DEFAULT_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-helium',
  'gemini-3.1-flash-lite',
];

/** Tiempo máximo por llamada individual a Gemini. */
const REQUEST_TIMEOUT_MS = 75_000;
/** Tiempo máximo total por petición HTTP (debajo de maxDuration = 300 s de la ruta). */
const TOTAL_BUDGET_MS = 240_000;
/** Llamadas totales máximas (incluye reintentos y cambios de modelo). */
const MAX_CALLS = 10;
/** Respuestas inválidas permitidas con un mismo modelo antes de rotar. */
const MAX_VALIDATION_FAILURES_PER_MODEL = 2;

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AiError('Falta configurar GEMINI_API_KEY en el servidor.', 500);
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
  }
  return client;
}

/**
 * Lista ordenada de modelos a intentar: primero `GEMINI_MODEL`, luego
 * `GEMINI_FALLBACK_MODELS` (separados por coma) o la lista integrada.
 * Usa `GEMINI_FALLBACK_MODELS=off` para desactivar los respaldos.
 */
export function getModelCandidates(): string[] {
  const primary = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const raw = process.env.GEMINI_FALLBACK_MODELS?.trim();
  let fallbacks: string[];
  if (raw && /^(off|none|no|0)$/i.test(raw)) {
    fallbacks = [];
  } else if (raw) {
    fallbacks = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  } else {
    fallbacks = DEFAULT_FALLBACK_MODELS;
  }
  return Array.from(new Set([primary, ...fallbacks]));
}

export function getModelName(): string {
  return getModelCandidates()[0];
}

export interface StructuredRequest<T> {
  system: string;
  user: string;
  jsonSchema: Record<string, unknown>;
  zod: ZodType<T>;
  temperature?: number;
  maxOutputTokens?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError(message)), Math.max(1, ms));
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function extractJson(text: string): unknown {
  let t = (text || '').trim();
  if (!t) throw new SyntaxError('La IA devolvió una respuesta vacía.');
  const fence = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fence) t = fence[1].trim();
  try {
    return JSON.parse(t);
  } catch {
    const start = t.indexOf('{');
    const end = t.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(t.slice(start, end + 1));
    }
    throw new SyntaxError('La respuesta de la IA no es JSON válido.');
  }
}

function formatZodError(error: { issues?: Array<{ path?: PropertyKey[]; message?: string }> }): string {
  const issues = error.issues ?? [];
  return issues
    .slice(0, 8)
    .map((i) => `${(i.path ?? []).map(String).join('.') || '(raíz)'}: ${i.message ?? 'inválido'}`)
    .join('; ');
}

function extractStatus(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const e = err as { status?: unknown; code?: unknown; message?: unknown };
  if (typeof e.status === 'number') return e.status;
  if (typeof e.code === 'number') return e.code;
  if (typeof e.message === 'string') {
    const m = e.message.match(/"?code"?\s*:\s*(\d{3})/);
    if (m) return Number(m[1]);
  }
  return null;
}

/** Estados en los que rotar de modelo no ayuda: credenciales o permisos de la clave. */
export function isFatalAuthError(status: number | null): boolean {
  return status === 401 || status === 403;
}

function mapError(err: unknown, model: string): AiError {
  if (err instanceof AiError) return err;
  if (err instanceof TimeoutError) {
    return new AiError('El servicio de IA tardó demasiado en responder. Inténtalo de nuevo en unos segundos.', 504);
  }
  const status = extractStatus(err);
  const raw = err instanceof Error ? err.message : String(err);
  if (status === 404) {
    return new AiError(
      `El modelo de IA configurado (${model}) no está disponible con esta clave. Revisa GEMINI_MODEL y GEMINI_FALLBACK_MODELS.`,
      502,
    );
  }
  if (status === 400) {
    return new AiError(
      'Ninguno de los modelos de IA configurados aceptó la solicitud. Revisa GEMINI_MODEL y GEMINI_FALLBACK_MODELS: el modelo puede no existir con esta clave, no soportar la búsqueda con Google o haber sido deprecado.',
      502,
    );
  }
  if (status === 429) {
    return new AiError(
      'El servicio de IA está saturado o se agotó la cuota del modelo (por minuto o diaria). Espera unos minutos y vuelve a intentarlo; si persiste, revisa los límites en Google AI Studio.',
      503,
    );
  }
  if (status === 503) {
    return new AiError(
      'El servicio de IA está saturado en este momento. Espera unos segundos y vuelve a intentarlo.',
      503,
    );
  }
  if (status === 401 || status === 403) {
    return new AiError('La clave de Gemini no es válida o no tiene permisos. Revisa GEMINI_API_KEY.', 502);
  }
  console.error('[ai] error final:', raw.slice(0, 600));
  return new AiError(
    'El servicio de IA no respondió correctamente. Inténtalo de nuevo en unos segundos.',
    502,
  );
}

export interface GroundedRequest {
  system?: string;
  user: string;
  /** Modelo preferido; si falla se prueban los respaldos de getModelCandidates(). */
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface GroundedSource {
  title: string;
  url: string;
}

export interface GroundedResult {
  text: string;
  sources: GroundedSource[];
  queries: string[];
  model: string;
}

function cleanHttpUrl(value: string | undefined): string {
  const url = (value ?? '').trim();
  return /^https?:\/\/\S+$/i.test(url) ? url : '';
}

/**
 * Búsqueda web con grounding de Google Search. Devuelve el texto libre y las
 * fuentes citadas en `groundingMetadata` (URLs reales devueltas por la API).
 * No usa salida JSON: la extracción estructurada se hace en una segunda llamada
 * que solo puede referenciar estas fuentes.
 */
export async function generateGrounded(req: GroundedRequest): Promise<GroundedResult> {
  const ai = getClient();
  const configured = getModelCandidates();
  const preferred = req.model?.trim();
  const models = preferred ? Array.from(new Set([preferred, ...configured])) : configured;
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastError: unknown = null;
  let calls = 0;

  while (calls < Math.min(models.length, MAX_CALLS)) {
    const remaining = deadline - Date.now();
    if (remaining < 3_000) break;
    const model = models[calls % models.length];
    calls += 1;
    const timeout = Math.min(REQUEST_TIMEOUT_MS, remaining);
    const started = Date.now();
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: req.user,
          config: {
            ...(req.system ? { systemInstruction: req.system } : {}),
            tools: [{ googleSearch: {} }],
            temperature: req.temperature ?? 0.4,
            maxOutputTokens: req.maxOutputTokens ?? 4096,
          },
        }),
        timeout,
        `El modelo ${model} no respondió en ${Math.round(timeout / 1000)} s.`,
      );
      const text = (response.text ?? '').trim();
      const meta = response.candidates?.[0]?.groundingMetadata;
      const sources: GroundedSource[] = [];
      const seen = new Set<string>();
      for (const chunk of meta?.groundingChunks ?? []) {
        const web = chunk.web;
        const url = cleanHttpUrl(web?.uri);
        if (!url || seen.has(url)) continue;
        seen.add(url);
        const title = (web?.title ?? '').trim() || new URL(url).hostname;
        sources.push({ title, url });
      }
      const queries = (meta?.webSearchQueries ?? []).map((q) => q.trim()).filter(Boolean);
      console.log(
        `[ai] grounded model=${model} call=${calls} ms=${Date.now() - started} chars=${text.length} sources=${sources.length}`,
      );
      if (!text && sources.length === 0) {
        lastError = new AiError('La búsqueda web no devolvió resultados.', 502);
        continue;
      }
      return { text, sources, queries, model };
    } catch (err) {
      lastError = err;
      const status = extractStatus(err);
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[ai] grounded error modelo=${model} (llamada ${calls}): ${message.slice(0, 300)}`);
      // Solo credenciales/permisos abortan: un 400 (p. ej. modelo sin soporte de
      // grounding o deprecado) rota al siguiente modelo de la lista.
      if (isFatalAuthError(status)) break;
      if (!(err instanceof TimeoutError) && calls < models.length) {
        await sleep(Math.min(1500 * calls, 3000));
      }
    }
  }

  throw mapError(lastError, models[0]);
}

/**
 * Llama a Gemini con salida JSON, valida con Zod y reintenta con corrección si hace falta.
 * Si un modelo falla por saturación, lentitud o falta de disponibilidad, rota al siguiente
 * modelo de `getModelCandidates()` y continúa dentro del presupuesto total de tiempo.
 */
export async function generateStructured<T>(req: StructuredRequest<T>): Promise<T> {
  const ai = getClient();
  const models = getModelCandidates();
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let modelIdx = 0;
  let calls = 0;
  let validationFailures = 0;
  let correction = '';
  let lastModel = models[0];
  let lastApiError: unknown = null;
  let lastValidation: string | null = null;

  const rotateModel = () => {
    if (models.length > 1) modelIdx = (modelIdx + 1) % models.length;
    validationFailures = 0;
    correction = '';
  };

  while (calls < MAX_CALLS) {
    const remaining = deadline - Date.now();
    if (remaining < 3_000) break;
    const model = models[modelIdx];
    lastModel = model;
    const timeout = Math.min(REQUEST_TIMEOUT_MS, remaining);
    const userContent = correction
      ? `${req.user}\n\nCORRECCIÓN OBLIGATORIA: tu respuesta anterior no pasó la validación (${correction}). Devuelve de nuevo el objeto JSON COMPLETO corregido, sin texto adicional.`
      : req.user;
    const started = Date.now();
    calls += 1;

    let text = '';
    let finish: string | undefined;
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: userContent,
          config: {
            systemInstruction: req.system,
            responseMimeType: 'application/json',
            responseJsonSchema: req.jsonSchema,
            temperature: req.temperature ?? 0.9,
            maxOutputTokens: req.maxOutputTokens ?? 16384,
          },
        }),
        timeout,
        `El modelo ${model} no respondió en ${Math.round(timeout / 1000)} s.`,
      );
      text = response.text ?? '';
      finish = response.candidates?.[0]?.finishReason;
      console.log(
        `[ai] model=${model} call=${calls} ms=${Date.now() - started} finish=${finish} chars=${text.length}`,
      );
    } catch (err) {
      lastApiError = err;
      lastValidation = null;
      validationFailures = 0;
      correction = '';
      const status = extractStatus(err);
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[ai] error modelo=${model} (llamada ${calls}): ${message.slice(0, 300)}`);
      // Solo credenciales/permisos abortan; un 400 (esquema no soportado por el
      // modelo o modelo deprecado) rota al siguiente de la lista.
      if (isFatalAuthError(status)) break;
      if (models.length > 1) {
        modelIdx = (modelIdx + 1) % models.length;
        // Saturación o cuota: pequeña espera antes de probar el siguiente modelo.
        if ((status === 429 || status === 503) && !(err instanceof TimeoutError)) {
          await sleep(Math.min(1000 * calls, 3000));
        }
      } else if (!(err instanceof TimeoutError)) {
        await sleep(Math.min(1500 * calls, 4000));
      }
      continue;
    }

    // A partir de aquí hubo respuesta del modelo: los fallos son de formato o validación.
    if (finish === 'MAX_TOKENS') {
      lastValidation = 'la respuesta se cortó por longitud';
      lastApiError = null;
      validationFailures += 1;
      correction = lastValidation;
      console.warn(`[ai] respuesta truncada modelo=${model} (llamada ${calls})`);
      if (validationFailures >= MAX_VALIDATION_FAILURES_PER_MODEL) rotateModel();
      continue;
    }
    try {
      const parsed = extractJson(text);
      const validated = req.zod.safeParse(parsed);
      if (validated.success) return validated.data;
      lastValidation = formatZodError(validated.error);
      lastApiError = null;
      validationFailures += 1;
      correction = lastValidation;
      console.warn(`[ai] validación falló modelo=${model} (llamada ${calls}): ${lastValidation}`);
      if (validationFailures >= MAX_VALIDATION_FAILURES_PER_MODEL) rotateModel();
    } catch (err) {
      lastValidation = err instanceof Error ? err.message : 'JSON inválido o incompleto';
      lastApiError = null;
      validationFailures += 1;
      correction = 'JSON inválido o incompleto';
      console.warn(`[ai] JSON inválido modelo=${model} (llamada ${calls}): ${lastValidation}`);
      if (validationFailures >= MAX_VALIDATION_FAILURES_PER_MODEL) rotateModel();
    }
  }

  if (lastApiError) throw mapError(lastApiError, lastModel);
  if (lastValidation) {
    throw new AiError(
      `La IA no devolvió un resultado válido tras varios intentos (${lastValidation}). Vuelve a intentarlo.`,
      502,
    );
  }
  throw new AiError('El servicio de IA no respondió correctamente. Inténtalo de nuevo.', 502);
}
