'use client';

import { normalizeProject } from '../project';
import { slugify } from '../format';
import { uuid } from '../id';
import type { Project } from '../types';

/** Descarga el expediente completo como respaldo JSON. */
export function downloadProjectJson(project: Project): void {
  const payload = {
    app: 'progresio',
    version: 1,
    exportedAt: new Date().toISOString(),
    project,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(project.meta.title || 'proyecto')}-progresio.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Lee un respaldo JSON exportado por Progresio y devuelve un proyecto nuevo listo para guardarse. */
export function parseProjectBackup(text: string): { project: Project } | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { error: 'El archivo no es un JSON válido.' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: 'El archivo no tiene la estructura de un respaldo de Progresio.' };
  }
  const record = raw as Record<string, unknown>;
  const inner = record.project;
  if (inner !== undefined && (!inner || typeof inner !== 'object' || Array.isArray(inner))) {
    return { error: 'El archivo no tiene la estructura de un respaldo de Progresio.' };
  }
  const doc = (inner && typeof inner === 'object' ? inner : record) as Partial<Project>;
  if (!doc.meta || !doc.brief || typeof doc.brief !== 'object') {
    return { error: 'El archivo no parece un expediente de Progresio (faltan metadatos o brief).' };
  }
  const now = new Date().toISOString();
  const freshId = uuid();
  const project = normalizeProject(
    {
      ...doc,
      id: freshId,
      createdAt: now,
      updatedAt: now,
    },
    freshId,
  );
  // El proyecto importado es independiente del original: se guarda completo y se marca listo si ya tenía etapas.
  const stagesDone = Object.values(project.build.stages).every((s) => s.status === 'done');
  if (project.stage === 'building' && stagesDone) {
    project.stage = 'ready';
    project.build.status = 'done';
    project.build.currentStage = null;
  }
  return { project };
}
