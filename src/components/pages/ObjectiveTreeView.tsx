'use client';

import { useCurrentProject, useProjectStore } from '@/lib/store/projectStore';
import { TreeWorkspace, type TreeShape } from '@/components/workspace/TreeWorkspace';

export function ObjectiveTreeView() {
  const project = useCurrentProject();
  const tree = project.objectiveTree;

  const shape: TreeShape | null = tree
    ? { central: tree.central, left: tree.means, right: tree.ends }
    : null;

  const handleChange = (next: TreeShape) => {
    useProjectStore.getState().update((d) => {
      d.objectiveTree = { central: next.central, means: next.left, ends: next.right };
    });
  };

  return (
    <TreeWorkspace
      title="Árbol de soluciones"
      description="El espejo positivo del árbol de problemas: el problema central se convierte en objetivo, las causas en medios y los efectos en fines. Cada medio puede desagregarse en un segundo nivel."
      centralLabel="Objetivo central"
      centralPlaceholder="Describe la situación deseada como un logro concreto…"
      regenerateSectionLabel="los árboles de problemas y soluciones"
      tree={shape}
      left={{
        title: 'Medios',
        subtitle: 'Qué se necesita para lograr el objetivo. El espejo de las causas.',
        addLabel: 'Agregar medio',
        rootPlaceholder: 'Medio principal',
        childPlaceholder: 'Medio específico',
      }}
      right={{
        title: 'Fines',
        subtitle: 'Qué cambia en la población cuando se logra el objetivo. El espejo de los efectos.',
        addLabel: 'Agregar fin',
        rootPlaceholder: 'Fin principal',
        childPlaceholder: 'Fin específico',
      }}
      onChange={handleChange}
    />
  );
}
