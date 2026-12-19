import type { ImprovementSection } from '../types';

export interface ImprovementSectionDef {
  id: ImprovementSection;
  label: string;
  /** Segmento de ruta después de /proyecto/[id]; vacío para el resumen. */
  path: string;
}

export const IMPROVEMENT_SECTIONS: ImprovementSectionDef[] = [
  { id: 'resumen', label: 'Resumen del expediente', path: '' },
  { id: 'involucrados', label: 'Matriz de involucrados', path: 'involucrados' },
  { id: 'marco-logico', label: 'Marco lógico', path: 'marco-logico' },
  { id: 'actividades', label: 'Actividades', path: 'actividades' },
  { id: 'cronograma', label: 'Cronograma', path: 'cronograma' },
  { id: 'presupuesto', label: 'Presupuesto', path: 'presupuesto' },
];

export const IMPROVEMENT_SECTION_IDS: readonly ImprovementSection[] = IMPROVEMENT_SECTIONS.map(
  (s) => s.id,
);

export function isImprovementSection(value: unknown): value is ImprovementSection {
  return typeof value === 'string' && (IMPROVEMENT_SECTION_IDS as readonly string[]).includes(value);
}

export function improvementSectionLabel(section: ImprovementSection): string {
  return IMPROVEMENT_SECTIONS.find((s) => s.id === section)?.label ?? section;
}

/** Enlace a la sección del expediente donde se propone la mejora (solo navegación, no aplica cambios). */
export function improvementSectionHref(projectId: string, section: ImprovementSection): string {
  const def = IMPROVEMENT_SECTIONS.find((s) => s.id === section);
  const base = `/proyecto/${projectId}`;
  return def && def.path ? `${base}/${def.path}` : base;
}
