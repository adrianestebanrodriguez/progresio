import { projectBasisHash } from './hash';
import type { Project } from '../types';

/** True si existe DOFA y el expediente cambió desde que se calculó. */
export function isDofaStale(project: Project): boolean {
  const dofa = project.funding?.dofa;
  if (!dofa) return false;
  if (!dofa.basisHash) return false;
  return dofa.basisHash !== projectBasisHash(project);
}

/** True si la DOFA es anterior a la última conciliación (la conciliación cambió después). */
export function isDofaOlderThanReconciliation(project: Project): boolean {
  const dofa = project.funding?.dofa;
  const rec = project.funding?.reconciliation;
  if (!dofa || !rec) return false;
  if (!dofa.lastRunAt || !rec.lastRunAt) return false;
  return dofa.lastRunAt < rec.lastRunAt;
}
