import { describe, expect, it } from 'vitest';
import { parseProjectBackup } from '../export/json';
import { demoProject } from '../demo';

describe('parseProjectBackup', () => {
  it('restaura un respaldo exportado con un id nuevo', () => {
    const text = JSON.stringify({ app: 'progresio', version: 1, exportedAt: new Date().toISOString(), project: demoProject });
    const parsed = parseProjectBackup(text);
    expect('error' in parsed).toBe(false);
    if ('error' in parsed) return;
    expect(parsed.project.id).not.toBe(demoProject.id);
    expect(parsed.project.meta.title).toBe(demoProject.meta.title);
    expect(parsed.project.activities).toHaveLength(demoProject.activities.length);
    expect(parsed.project.selectedAlternativeId).toBe(demoProject.selectedAlternativeId);
  });

  it('acepta también un expediente sin el envoltorio { project }', () => {
    const parsed = parseProjectBackup(JSON.stringify(demoProject));
    expect('error' in parsed).toBe(false);
    if ('error' in parsed) return;
    expect(parsed.project.brief.situation).toBe(demoProject.brief.situation);
  });

  it('rechaza JSON inválido o con forma equivocada', () => {
    expect(parseProjectBackup('no es json')).toEqual({ error: 'El archivo no es un JSON válido.' });
    expect(parseProjectBackup('[]')).toEqual({
      error: 'El archivo no tiene la estructura de un respaldo de Progresio.',
    });
    expect(parseProjectBackup('{"hola":1}')).toEqual({
      error: 'El archivo no parece un expediente de Progresio (faltan metadatos o brief).',
    });
  });
});
