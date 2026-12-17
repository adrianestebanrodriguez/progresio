'use client';

import { useCurrentProject, useProjectStore } from '@/lib/store/projectStore';
import { TreeWorkspace, type TreeShape } from '@/components/workspace/TreeWorkspace';

export function ProblemTreeView() {
  const project = useCurrentProject();
  const tree = project.problemTree;

  const shape: TreeShape | null = tree
    ? { central: tree.central, left: tree.causes, right: tree.effects }
    : null;

  const handleChange = (next: TreeShape) => {
    useProjectStore.getState().update((d) => {
      d.problemTree = { central: next.central, causes: next.left, effects: next.right };
    });
  };

  return (
    <TreeWorkspace
      title="Árbol de problemas"
      description="El problema central al centro; a la izquierda las causas que lo explican y a la derecha los efectos que produce sobre la población. Cada causa o efecto puede desagregarse en un segundo nivel."
      centralLabel="Problema central"
      centralPlaceholder="Describe el problema central como una situación negativa concreta…"
      regenerateSectionLabel="los árboles de problemas y soluciones"
      tree={shape}
      left={{
        title: 'Causas',
        subtitle: 'Por qué existe el problema. Lo que lo origina.',
        addLabel: 'Agregar causa',
        rootPlaceholder: 'Causa principal',
        childPlaceholder: 'Subcausa',
      }}
      right={{
        title: 'Efectos',
        subtitle: 'Qué produce el problema en la población y el territorio.',
        addLabel: 'Agregar efecto',
        rootPlaceholder: 'Efecto principal',
        childPlaceholder: 'Subefecto',
      }}
      onChange={handleChange}
    />
  );
}
