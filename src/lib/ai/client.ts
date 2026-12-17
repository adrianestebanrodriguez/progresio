'use client';

import type { StageResults } from './apply';
import type { AiStage, StagePayloadMap } from './payloads';
import type { Alternative } from '../types';

export class AiClientError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'AiClientError';
    this.status = status;
  }
}

export interface AlternativesResult {
  alternatives: Alternative[];
}

export type AiResultMap = StageResults & { alternatives: AlternativesResult };

/** Llama a la API de IA del servidor para una etapa. Lanza AiClientError con mensaje en español. */
export async function callAiStage<S extends AiStage>(
  stage: S,
  payload: StagePayloadMap[S],
  signal?: AbortSignal,
): Promise<AiResultMap[S]> {
  let res: Response;
  try {
    res = await fetch(`/api/ai/${stage}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new AiClientError('La generación tardó demasiado y se canceló. Inténtalo de nuevo.', 408);
    }
    throw new AiClientError(
      'No se pudo conectar con el servidor. Revisa tu conexión a internet e inténtalo de nuevo.',
      0,
    );
  }

  let json: { data?: AiResultMap[S]; error?: string } = {};
  try {
    json = await res.json();
  } catch {
    // respuesta no JSON
  }

  if (!res.ok) {
    throw new AiClientError(json.error || `El servidor respondió con un error (${res.status}).`, res.status);
  }
  if (!json.data) {
    throw new AiClientError('El servidor devolvió una respuesta vacía. Inténtalo de nuevo.', 500);
  }
  return json.data;
}
