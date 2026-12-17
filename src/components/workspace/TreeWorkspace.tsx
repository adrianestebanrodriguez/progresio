'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import { uid } from '@/lib/id';
import type { TreeNode } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { PageHeader } from '@/components/workspace/PageHeader';
import { RegenerateButton } from '@/components/workspace/RegenerateButton';
import { useBuild } from '@/components/workspace/BuildRunner';

export interface TreeShape {
  central: string;
  left: TreeNode[];
  right: TreeNode[];
}

export interface TreeSideSpec {
  title: string;
  subtitle: string;
  addLabel: string;
  rootPlaceholder: string;
  childPlaceholder: string;
  items: TreeNode[];
}

function cloneNode(text = ''): TreeNode {
  return { id: uid('n'), text, children: [] };
}

function SideColumn({
  spec,
  onChange,
}: {
  spec: TreeSideSpec;
  onChange: (items: TreeNode[]) => void;
}) {
  const { items } = spec;

  const patchRoot = (rootId: string, text: string) =>
    onChange(items.map((n) => (n.id === rootId ? { ...n, text } : n)));

  const removeRoot = (rootId: string) => onChange(items.filter((n) => n.id !== rootId));

  const addChild = (rootId: string) =>
    onChange(items.map((n) => (n.id === rootId ? { ...n, children: [...n.children, cloneNode()] } : n)));

  const patchChild = (rootId: string, childId: string, text: string) =>
    onChange(
      items.map((n) =>
        n.id === rootId
          ? { ...n, children: n.children.map((c) => (c.id === childId ? { ...c, text } : c)) }
          : n,
      ),
    );

  const removeChild = (rootId: string, childId: string) =>
    onChange(
      items.map((n) => (n.id === rootId ? { ...n, children: n.children.filter((c) => c.id !== childId) } : n)),
    );

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label={spec.title}>
      <div>
        <h2 className="section-title">{spec.title}</h2>
        <p className="mt-0.5 text-[12.5px] text-muted">{spec.subtitle}</p>
      </div>

      {items.length === 0 ? (
        <p className="rounded-[8px] border border-dashed border-border px-3 py-4 text-[12.5px] text-muted">
          Sin elementos. Agrega el primero.
        </p>
      ) : null}

      <ul className="flex flex-col gap-2.5">
        {items.map((node) => (
          <li key={node.id} className="card">
            <div className="card-body flex flex-col gap-2 !p-3">
              <div className="flex items-start gap-1.5">
                <textarea
                  className="textarea textarea-sm min-h-[52px] flex-1 font-medium"
                  value={node.text}
                  rows={2}
                  placeholder={spec.rootPlaceholder}
                  aria-label={`${spec.rootPlaceholder} ${node.id}`}
                  onChange={(e) => patchRoot(node.id, e.target.value)}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  className="shrink-0"
                  aria-label={`Quitar ${spec.rootPlaceholder.toLowerCase()}`}
                  title="Quitar"
                  onClick={() => removeRoot(node.id)}
                >
                  <X size={14} aria-hidden="true" />
                </Button>
              </div>

              {node.children.length > 0 ? (
                <ul className="ml-3 flex flex-col gap-1.5 border-l border-border pl-2.5">
                  {node.children.map((child) => (
                    <li key={child.id} className="flex items-start gap-1.5">
                      <textarea
                        className="textarea textarea-sm min-h-[36px] flex-1"
                        value={child.text}
                        rows={1}
                        placeholder={spec.childPlaceholder}
                        aria-label={`${spec.childPlaceholder} ${child.id}`}
                        onChange={(e) => patchChild(node.id, child.id, e.target.value)}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        className="shrink-0"
                        aria-label={`Quitar ${spec.childPlaceholder.toLowerCase()}`}
                        title="Quitar"
                        onClick={() => removeChild(node.id, child.id)}
                      >
                        <X size={13} aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div>
                <Button variant="ghost" size="sm" onClick={() => addChild(node.id)}>
                  <Plus size={13} aria-hidden="true" />
                  {spec.childPlaceholder}
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div>
        <Button variant="secondary" size="sm" onClick={() => onChange([...items, cloneNode()])}>
          <Plus size={14} aria-hidden="true" />
          {spec.addLabel}
        </Button>
      </div>
    </section>
  );
}

export function TreeWorkspace({
  title,
  description,
  centralLabel,
  centralPlaceholder,
  regenerateSectionLabel,
  tree,
  left,
  right,
  onChange,
}: {
  title: string;
  description: string;
  centralLabel: string;
  centralPlaceholder: string;
  regenerateSectionLabel: string;
  tree: TreeShape | null;
  left: Omit<TreeSideSpec, 'items'>;
  right: Omit<TreeSideSpec, 'items'>;
  onChange: (next: TreeShape) => void;
}) {
  const params = useParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const { busy } = useBuild();

  const header = (
    <PageHeader
      title={title}
      meta={
        tree ? (
          <>
            <Pill>{tree.left.length} {left.title.toLowerCase()}</Pill>
            <Pill>{tree.right.length} {right.title.toLowerCase()}</Pill>
            <Pill>
              {tree.left.reduce((n, x) => n + x.children.length, 0) +
                tree.right.reduce((n, x) => n + x.children.length, 0)}{' '}
              elementos de segundo nivel
            </Pill>
          </>
        ) : null
      }
      description={description}
      actions={<RegenerateButton stage="trees" sectionLabel={regenerateSectionLabel} disabled={busy} />}
    />
  );

  if (!tree) {
    return (
      <div className="page">
        {header}
        <EmptyState
          title="Aún no hay árboles"
          description="Los árboles de problemas y de soluciones se generan juntos a partir del brief y de la alternativa elegida. El árbol de soluciones es el espejo positivo del de problemas."
          action={
            <Link href={`/proyecto/${id}`} className="btn btn-secondary">
              Ver progreso de la construcción
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="page">
      {header}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)_minmax(0,1fr)] lg:items-start">
        <div className="order-2 min-w-0 lg:order-1">
          <SideColumn
            spec={{ ...left, items: tree.left }}
            onChange={(items) => onChange({ ...tree, left: items })}
          />
        </div>

        <div className="order-1 min-w-0 lg:order-2">
          <section className="card" aria-label={centralLabel}>
            <div className="card-body flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="tree-central" className="label !mb-0">
                  {centralLabel}
                </label>
                <span className="code">central</span>
              </div>
              <textarea
                id="tree-central"
                className="textarea min-h-[132px] text-[14px] font-medium leading-relaxed"
                value={tree.central}
                placeholder={centralPlaceholder}
                onChange={(e) => onChange({ ...tree, central: e.target.value })}
              />
              <p className="hint">
                {regenerateSectionLabel === 'los árboles de problemas y soluciones'
                  ? 'Una sola frase concreta, con la población y el territorio.'
                  : 'Redactado como situación deseada, con la población y el territorio.'}
              </p>
            </div>
          </section>
          <p className="mt-2.5 hidden text-center text-[12px] leading-relaxed text-muted lg:block">
            Las columnas se leen de izquierda a derecha: las causas o medios explican el centro, y el centro produce
            los efectos o fines.
          </p>
        </div>

        <div className="order-3 min-w-0">
          <SideColumn
            spec={{ ...right, items: tree.right }}
            onChange={(items) => onChange({ ...tree, right: items })}
          />
        </div>
      </div>
    </div>
  );
}
