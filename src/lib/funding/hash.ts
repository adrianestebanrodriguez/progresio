import type { Project } from '../types';

/** Hash FNV-1a doble (64 bits efectivos) en hex; funciona igual en navegador y servidor. */
export function hashString(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9747b28c;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
    h2 ^= h2 >>> 13;
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/** Campos del expediente que sustentan la conciliación y la DOFA (sin metadatos de edición). */
export function projectBasis(project: Project): unknown {
  return {
    brief: project.brief,
    meta: project.meta,
    selectedAlternativeId: project.selectedAlternativeId,
    alternatives: project.alternatives,
    summary: project.summary,
    stakeholders: project.stakeholders,
    problemTree: project.problemTree,
    objectiveTree: project.objectiveTree,
    logframe: project.logframe,
    activities: project.activities,
    budgetSettings: project.budgetSettings,
  };
}

export function projectBasisHash(project: Project): string {
  return hashString(JSON.stringify(projectBasis(project)));
}

/** True si existe conciliación y el expediente cambió desde que se calculó. */
export function isReconciliationStale(project: Project): boolean {
  const rec = project.funding?.reconciliation;
  if (!rec) return false;
  return rec.basisHash !== projectBasisHash(project);
}
