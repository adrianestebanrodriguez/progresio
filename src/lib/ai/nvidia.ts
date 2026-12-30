import {
  AiError,
  describeAiStatus,
  extractJson,
  formatZodError,
  isFatalAuthError,
  type StructuredRequest,
} from './gemini';

/**
 * Cliente para la API de NVIDIA (build.nvidia.com), compatible con OpenAI:
 * POST https://integrate.api.nvidia.com/v1/chat/completions
 *
 * Se usa solo para el módulo de Financiación (radar, tesis, conciliación y
 * DOFA). El pipeline principal del proyecto sigue en Gemini. Los modelos de
 * NVIDIA no tienen buscador web: las fuentes las aporta Tavily (ver
 * websearch.ts) y este cliente solo extrae/analiza.
 *
 * Clave: NVIDIA_API_KEY (solo servidor, sin prefijo público).
 * Modelos: NVIDIA_MODEL y NVIDIA_FALLBACK_MODELS (coma) o la lista integrada.
 */

const DEFAULT_MODEL = 'qwen/qwen4-35b-a3b';
const DEFAULT_FALLBACK_MODELS = ['poolside/laguna-xs-2.1', 'nvidia/nemotron-3.5-lightning-30b-a3b'];
const DEFAULT_BASE_URL = 'https://integrate.api.nvidia.com/v1';

/**
 * Presupuesto del primer intento: como mínimo 60 s y como máximo 180 s, y en
 * torno al 62 % del tiempo restante (los intentos siguientes usan todo lo que
 * queda). Con streaming, un modelo que genera sin parar puede aprovechar su
 * presupuesto completo; el corte de 75 s de Gemini dejaba fuera extracciones
 * grandes que NVIDIA tarda ~60 tokens/s en producir.
 */
/** Tiempo máximo total por petición (debajo de maxDuration = 300 s de la ruta). */
const TOTAL_BUDGET_MS = 240_000;
/** Llamadas totales máximas (incluye reintentos y cambios de modelo). */
const MAX_CALLS = 8;
/** Respuestas inválidas permitidas con un mismo modelo antes de rotar. */
const MAX_VALIDATION_FAILURES_PER_MODEL = 2;

class NvidiaHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'NvidiaHttpError';
    this.status = status;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getBaseUrl(): string {
  const raw = process.env.NVIDIA_API_BASE_URL?.trim();
  return (raw || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

function getApiKey(): string {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) {
    throw new AiError('Falta configurar NVIDIA_API_KEY en el servidor.', 500);
  }
  return apiKey;
}

/**
 * Lista ordenada de modelos NVIDIA a intentar: primero `NVIDIA_MODEL`, luego
 * `NVIDIA_FALLBACK_MODELS` (separados por coma) o la lista integrada.
 * Usa `NVIDIA_FALLBACK_MODELS=off` para desactivar los respaldos.
 */
export function getNvidiaModelCandidates(env: NodeJS.ProcessEnv = process.env): string[] {
  const primary = env.NVIDIA_MODEL?.trim() || DEFAULT_MODEL;
  const raw = env.NVIDIA_FALLBACK_MODELS?.trim();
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

function extractStatus(err: unknown): number | null {
  if (err instanceof NvidiaHttpError) return err.status;
  if (!err || typeof err !== 'object') return null;
  const e = err as { status?: unknown; code?: unknown };
  if (typeof e.status === 'number') return e.status;
  if (typeof e.code === 'number') return e.code;
  return null;
}

function isTimeout(err: unknown): boolean {
  return err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError');
}

const MAX_ATTEMPT_SUMMARY = 400;

function withAttemptSummary(base: AiError, attempts: string[]): AiError {
  if (attempts.length === 0) return base;
  let summary = attempts.join('; ');
  if (summary.length > MAX_ATTEMPT_SUMMARY) summary = `${summary.slice(0, MAX_ATTEMPT_SUMMARY)}…`;
  return new AiError(`${base.message} (Intentos: ${summary})`, base.status);
}

function resolveDeadline(deadlineMs: number | undefined): number {
  if (deadlineMs && Number.isFinite(deadlineMs) && deadlineMs > Date.now()) return deadlineMs;
  return Date.now() + TOTAL_BUDGET_MS;
}

function mapNvidiaError(err: unknown, model: string): AiError {
  if (err instanceof AiError) return err;
  if (isTimeout(err)) {
    return new AiError('El servicio de IA (NVIDIA) tardó demasiado en responder. Inténtalo de nuevo en unos segundos.', 504);
  }
  const status = extractStatus(err);
  if (status === 401 || status === 403) {
    return new AiError('La clave de NVIDIA no es válida o no tiene permisos. Revisa NVIDIA_API_KEY.', 502);
  }
  if (status === 404) {
    return new AiError(
      `El modelo de NVIDIA configurado (${model}) no está disponible con esta clave. Revisa NVIDIA_MODEL y NVIDIA_FALLBACK_MODELS.`,
      502,
    );
  }
  if (status === 429) {
    return new AiError(
      'El servicio de IA (NVIDIA) está saturado o se agotó la cuota (por minuto o mensual). Espera unos minutos y vuelve a intentarlo; si persiste, revisa los límites en build.nvidia.com.',
      503,
    );
  }
  if (status === 503) {
    return new AiError('El servicio de IA (NVIDIA) está saturado en este momento. Espera unos segundos y vuelve a intentarlo.', 503);
  }
  if (status === 400) {
    return new AiError(
      'Ninguno de los modelos de NVIDIA configurados aceptó la solicitud. Revisa NVIDIA_MODEL y NVIDIA_FALLBACK_MODELS: el modelo puede no existir con esta clave o requerir otros parámetros.',
      502,
    );
  }
  const raw = err instanceof Error ? err.message : String(err);
  console.error('[ai/nvidia] error final:', raw.slice(0, 600));
  return new AiError('El servicio de IA (NVIDIA) no respondió correctamente. Inténtalo de nuevo en unos segundos.', 502);
}

interface ChatCompletionChunk {
  choices?: Array<{
    message?: { content?: unknown };
    delta?: { content?: unknown };
    finish_reason?: string | null;
  }>;
}

/** Silencio máximo entre chunks con streaming antes de abortar el intento. */
const STREAM_IDLE_TIMEOUT_MS = 75_000;

function contentToText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && 'text' in part) {
          const t = (part as { text?: unknown }).text;
          return typeof t === 'string' ? t : '';
        }
        return '';
      })
      .join('');
  }
  return '';
}

async function callNvidiaChat(args: {
  apiKey: string;
  model: string;
  system: string;
  user: string;
  temperature: number;
  maxOutputTokens: number;
  timeoutMs: number;
}): Promise<{ text: string; finishReason?: string }> {
  const controller = new AbortController();
  let abortReason: 'timeout' | 'idle' | null = null;
  const overallTimer = setTimeout(() => {
    abortReason = 'timeout';
    controller.abort();
  }, Math.max(1, args.timeoutMs));
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  const armIdleTimer = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      abortReason = 'idle';
      controller.abort();
    }, STREAM_IDLE_TIMEOUT_MS);
  };
  armIdleTimer();
  try {
    const response = await fetch(`${getBaseUrl()}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${args.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model: args.model,
        messages: [
          { role: 'system', content: args.system },
          { role: 'user', content: args.user },
        ],
        temperature: args.temperature,
        max_tokens: args.maxOutputTokens,
        stream: true,
        // Qwen (y otros híbridos) queman gran parte del presupuesto en tokens
        // de razonamiento ocultos; para salida JSON estructurada no se usan.
        ...(args.model.toLowerCase().includes('qwen')
          ? { chat_template_kwargs: { enable_thinking: false } }
          : {}),
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      let detail = '';
      try {
        detail = (await response.text()).slice(0, 300);
      } catch {
        detail = '';
      }
      throw new NvidiaHttpError(response.status, `HTTP ${response.status} ${detail}`.trim());
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!response.body || contentType.includes('application/json')) {
      const payload = (await response.json()) as ChatCompletionChunk;
      const choice = payload.choices?.[0];
      return { text: contentToText(choice?.message?.content), finishReason: choice?.finish_reason ?? undefined };
    }

    // Streaming SSE: acumula los delta de contenido. El timeout global del
    // intento lo marca el llamador; aquí solo se aborta por silencio
    // prolongado (sin chunks) para rotar de modelo sin esperar al límite.
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
    let finishReason: string | undefined;
    let done = false;
    try {
      while (!done) {
        const { done: streamDone, value } = await reader.read();
        if (streamDone) break;
        armIdleTimer();
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const data = trimmed.slice(5).trim();
          if (data === '[DONE]') {
            done = true;
            break;
          }
          try {
            const chunk = JSON.parse(data) as ChatCompletionChunk;
            const choice = chunk.choices?.[0];
            text += contentToText(choice?.delta?.content ?? choice?.message?.content);
            if (choice?.finish_reason) finishReason = choice.finish_reason;
          } catch {
            // línea parcial o keep-alive: se ignora
          }
        }
      }
    } catch (err) {
      if (abortReason && controller.signal.aborted) {
        const timeoutErr = new Error(
          abortReason === 'idle'
            ? `sin tokens durante ${Math.round(STREAM_IDLE_TIMEOUT_MS / 1000)} s`
            : 'tiempo total del intento agotado',
        );
        timeoutErr.name = 'AbortError';
        throw timeoutErr;
      }
      throw err;
    } finally {
      try {
        void reader.cancel().catch(() => undefined);
      } catch {
        // ya terminado
      }
    }
    return { text, finishReason };
  } finally {
    clearTimeout(overallTimer);
    if (idleTimer) clearTimeout(idleTimer);
  }
}

/**
 * Llama a NVIDIA con salida JSON, valida con Zod y reintenta con corrección si
 * hace falta. Si un modelo falla por saturación, lentitud o falta de
 * disponibilidad, rota al siguiente de `getNvidiaModelCandidates()` dentro
 * del presupuesto total de tiempo. La interfaz es la misma que la de Gemini,
 * salvo que el esquema JSON no se impone por API: se exige por instrucción.
 */
export async function generateStructuredNvidia<T>(req: StructuredRequest<T>): Promise<T> {
  const apiKey = getApiKey();
  const models = getNvidiaModelCandidates();
  const deadline = resolveDeadline(req.deadlineMs);
  const schemaText = (() => {
    try {
      return JSON.stringify(req.jsonSchema);
    } catch {
      return '';
    }
  })();
  const system = `${req.system}\n\nResponde SOLO con un objeto JSON válido que cumpla exactamente el siguiente esquema JSON (mismas claves en la raíz y en cada objeto, sin claves adicionales, sin markdown ni texto adicional):\n${schemaText}`;
  let modelIdx = 0;
  let calls = 0;
  let validationFailures = 0;
  let correction = '';
  let lastModel = models[0];
  let lastApiError: unknown = null;
  let lastValidation: string | null = null;
  const attempts: string[] = [];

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
    const timeout =
      calls === 0
        ? Math.min(remaining, Math.max(60_000, Math.min(180_000, Math.round(remaining * 0.62))))
        : remaining;
    const userContent = correction
      ? `${req.user}\n\nCORRECCIÓN OBLIGATORIA: tu respuesta anterior no pasó la validación (${correction}). Devuelve de nuevo el objeto JSON COMPLETO corregido, sin texto adicional.`
      : req.user;
    const started = Date.now();
    calls += 1;

    let text = '';
    let finish: string | undefined;
    try {
      const res = await callNvidiaChat({
        apiKey,
        model,
        system,
        user: userContent,
        temperature: req.temperature ?? 0.4,
        maxOutputTokens: req.maxOutputTokens ?? 16384,
        timeoutMs: timeout,
      });
      text = res.text;
      finish = res.finishReason;
      console.log(
        `[ai/nvidia] model=${model} call=${calls} ms=${Date.now() - started} finish=${finish} chars=${text.length}`,
      );
    } catch (err) {
      lastApiError = err;
      lastValidation = null;
      validationFailures = 0;
      correction = '';
      const status = extractStatus(err);
      const timedOut = isTimeout(err);
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[ai/nvidia] error modelo=${model} (llamada ${calls}): ${message.slice(0, 300)}`);
      attempts.push(`${model}: ${describeAiStatus(status, timedOut)}`);
      if (isFatalAuthError(status)) break;
      if (models.length > 1) {
        modelIdx = (modelIdx + 1) % models.length;
        if ((status === 429 || status === 503) && !timedOut) {
          await sleep(Math.min(1000 * calls, 3000));
        }
      } else if (!timedOut) {
        await sleep(Math.min(1500 * calls, 4000));
      }
      continue;
    }

    if (finish === 'length') {
      lastValidation = 'la respuesta se cortó por longitud';
      lastApiError = null;
      validationFailures += 1;
      correction = lastValidation;
      console.warn(`[ai/nvidia] respuesta truncada modelo=${model} (llamada ${calls})`);
      attempts.push(`${model}: truncado`);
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
      console.warn(`[ai/nvidia] validación falló modelo=${model} (llamada ${calls}): ${lastValidation}`);
      attempts.push(`${model}: validación (${lastValidation.slice(0, 80)})`);
      if (validationFailures >= MAX_VALIDATION_FAILURES_PER_MODEL) rotateModel();
    } catch (err) {
      lastValidation = err instanceof Error ? err.message : 'JSON inválido o incompleto';
      lastApiError = null;
      validationFailures += 1;
      correction = 'JSON inválido o incompleto';
      console.warn(`[ai/nvidia] JSON inválido modelo=${model} (llamada ${calls}): ${lastValidation}`);
      attempts.push(`${model}: JSON inválido`);
      if (validationFailures >= MAX_VALIDATION_FAILURES_PER_MODEL) rotateModel();
    }
  }

  if (lastApiError) throw withAttemptSummary(mapNvidiaError(lastApiError, lastModel), attempts);
  if (lastValidation) {
    throw withAttemptSummary(
      new AiError(
        `La IA (NVIDIA) no devolvió un resultado válido tras varios intentos (${lastValidation}). Vuelve a intentarlo.`,
        502,
      ),
      attempts,
    );
  }
  throw withAttemptSummary(new AiError('El servicio de IA (NVIDIA) no respondió correctamente. Inténtalo de nuevo.', 502), attempts);
}
