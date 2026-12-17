import { afterEach, describe, expect, it } from 'vitest';
import { getModelCandidates, getModelName } from '../ai/gemini';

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
  it('usa gemini-3-flash-preview y los respaldos integrados por defecto', () => {
    setEnv({});
    expect(getModelName()).toBe('gemini-3-flash-preview');
    expect(getModelCandidates()).toEqual([
      'gemini-3-flash-preview',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-flash-latest',
    ]);
  });

  it('respeta GEMINI_MODEL y agrega los respaldos por defecto', () => {
    setEnv({ GEMINI_MODEL: 'mi-modelo' });
    expect(getModelCandidates()).toEqual([
      'mi-modelo',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-flash-latest',
    ]);
  });

  it('quita duplicados si el principal ya está entre los respaldos', () => {
    setEnv({ GEMINI_MODEL: 'gemini-flash-lite-latest' });
    expect(getModelCandidates()).toEqual([
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-flash-latest',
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
