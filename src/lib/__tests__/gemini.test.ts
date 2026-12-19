import { afterEach, describe, expect, it } from 'vitest';
import { getModelCandidates, getModelName, isFatalAuthError } from '../ai/gemini';

const KEYS = ['GEMINI_MODEL', 'GEMINI_FALLBACK_MODELS'] as const;
const saved: Partial<Record<(typeof KEYS)[number], string | undefined>> = {};

function setEnv(values: Partial<Record<(typeof KEYS)[number], string>>) {
  for (const key of KEYS) {
    if (!(key in saved)) saved[key] = process.env[key];
    const value = values[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  for (const key of KEYS) delete saved[key];
});

describe('getModelCandidates', () => {
  it('usa gemini-3.6-flash y los respaldos integrados por defecto', () => {
    setEnv({});
    expect(getModelName()).toBe('gemini-3.6-flash');
    expect(getModelCandidates()).toEqual([
      'gemini-3.6-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemini-helium',
      'gemini-3.1-flash-lite',
    ]);
  });

  it('respeta GEMINI_MODEL y agrega los respaldos por defecto', () => {
    setEnv({ GEMINI_MODEL: 'mi-modelo' });
    expect(getModelCandidates()).toEqual([
      'mi-modelo',
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemini-helium',
      'gemini-3.1-flash-lite',
    ]);
  });

  it('quita duplicados si el principal ya está entre los respaldos', () => {
    setEnv({ GEMINI_MODEL: 'gemini-3.5-flash-lite' });
    expect(getModelCandidates()).toEqual([
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemini-helium',
      'gemini-3.1-flash-lite',
    ]);
  });

  it('acepta una lista propia de respaldos separada por comas', () => {
    setEnv({ GEMINI_MODEL: 'principal', GEMINI_FALLBACK_MODELS: ' respaldo-1 , respaldo-2 ,, ' });
    expect(getModelCandidates()).toEqual(['principal', 'respaldo-1', 'respaldo-2']);
  });

  it('permite desactivar los respaldos con off', () => {
    setEnv({ GEMINI_MODEL: 'principal', GEMINI_FALLBACK_MODELS: 'off' });
    expect(getModelCandidates()).toEqual(['principal']);
  });
});

describe('isFatalAuthError', () => {
  it('solo 401 y 403 son fatales; el resto rota de modelo', () => {
    expect(isFatalAuthError(401)).toBe(true);
    expect(isFatalAuthError(403)).toBe(true);
    // 400: modelo sin soporte o deprecado → rotable.
    expect(isFatalAuthError(400)).toBe(false);
    // Saturación, cuota, no disponible y sin estado → rotables.
    expect(isFatalAuthError(429)).toBe(false);
    expect(isFatalAuthError(503)).toBe(false);
    expect(isFatalAuthError(404)).toBe(false);
    expect(isFatalAuthError(null)).toBe(false);
  });
});
