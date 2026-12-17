'use client';

import Link from 'next/link';
import { Plus, Trash2, X } from 'lucide-react';
import { uid } from '@/lib/id';
import { useCurrentProject, useProjectStore } from '@/lib/store/projectStore';
import type { Indicator, LogframeComponent, LogframeLevel } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { PageHeader } from '@/components/workspace/PageHeader';
import { RegenerateButton } from '@/components/workspace/RegenerateButton';
import { StringListEditor } from '@/components/ui/StringListEditor';
import { Pill } from '@/components/ui/Pill';

function newIndicator(): Indicator {
  return { id: uid('ind'), name: '', baseline: '', target: '' };
}

function IndicatorsEditor({
  indicators,
  onChange,
  idPrefix,
}: {
  indicators: Indicator[];
  onChange: (next: Indicator[]) => void;
  idPrefix: string;
}) {
  const patch = (id: string, recipe: (i: Indicator) => void) =>
    onChange(
      indicators.map((ind) => {
        if (ind.id !== id) return ind;
        const copy = { ...ind };
        recipe(copy);
        return copy;
      }),
    );

  return (
    <div className="flex flex-col gap-2">
      {indicators.length > 0 ? (
        <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_28px] gap-1.5 sm:grid">
          <span className="label !mb-0">Indicador</span>
          <span className="label !mb-0">Línea base</span>
          <span className="label !mb-0">Meta</span>
          <span className="sr-only">Acciones</span>
        </div>
      ) : null}
      {indicators.map((ind, i) => (
        <div
          key={ind.id}
          className="grid grid-cols-1 gap-1.5 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_28px] sm:items-start"
        >
          <textarea
            className="textarea textarea-sm min-h-[34px] sm:min-h-[36px]"
            rows={1}
            value={ind.name}
            placeholder={`Indicador ${i + 1}`}
            aria-label={`Nombre del indicador ${i + 1}`}
            onChange={(e) => patch(ind.id, (x) => void (x.name = e.target.value))}
          />
          <textarea
            className="textarea textarea-sm min-h-[34px] sm:min-h-[36px]"
            rows={1}
            value={ind.baseline}
            placeholder="Línea base"
            aria-label={`Línea base del indicador ${i + 1} (${idPrefix})`}
            onChange={(e) => patch(ind.id, (x) => void (x.baseline = e.target.value))}
          />
          <textarea
            className="textarea textarea-sm min-h-[34px] sm:min-h-[36px]"
            rows={1}
            value={ind.target}
            placeholder="Meta"
            aria-label={`Meta del indicador ${i + 1}`}
            onChange={(e) => patch(ind.id, (x) => void (x.target = e.target.value))}
          />
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            className="justify-self-end"
            aria-label={`Quitar indicador ${i + 1}`}
            title="Quitar indicador"
            onClick={() => onChange(indicators.filter((x) => x.id !== ind.id))}
          >
            <X size={14} aria-hidden="true" />
          </Button>
        </div>
      ))}
      <div>
        <Button variant="ghost" size="sm" onClick={() => onChange([...indicators, newIndicator()])}>
          <Plus size={14} aria-hidden="true" />
          Agregar indicador
        </Button>
      </div>
    </div>
  );
}

function LevelBody({
  level,
  onChange,
  idPrefix,
  statementLabel,
  statementPlaceholder,
  statementRows = 2,
}: {
  level: LogframeLevel;
  onChange: (recipe: (l: LogframeLevel) => void) => void;
  idPrefix: string;
  statementLabel: string;
  statementPlaceholder: string;
  statementRows?: number;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Field label={statementLabel} htmlFor={`${idPrefix}-statement`}>
        <textarea
          id={`${idPrefix}-statement`}
          className="textarea"
          rows={statementRows}
          value={level.statement}
          placeholder={statementPlaceholder}
          onChange={(e) => onChange((l) => void (l.statement = e.target.value))}
        />
      </Field>

      <div>
        <p className="label">Indicadores</p>
        <IndicatorsEditor
          indicators={level.indicators}
          idPrefix={idPrefix}
          onChange={(next) => onChange((l) => void (l.indicators = next))}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="label">Medios de verificación</p>
          <StringListEditor
            value={level.meansOfVerification}
            compact
            ariaLabel={`Medio de verificación (${idPrefix})`}
            placeholder="Fuente o documento donde se comprueba el indicador"
            addLabel="Agregar medio"
            onChange={(next) => onChange((l) => void (l.meansOfVerification = next))}
          />
        </div>
        <div>
          <p className="label">Supuestos</p>
          <StringListEditor
            value={level.assumptions}
            compact
            ariaLabel={`Supuesto (${idPrefix})`}
            placeholder="Condición externa que debe cumplirse"
            addLabel="Agregar supuesto"
            onChange={(next) => onChange((l) => void (l.assumptions = next))}
          />
        </div>
      </div>
    </div>
  );
}

function nextComponentCode(count: number): string {
  return `C${count + 1}`;
}

export function LogframeView() {
  const project = useCurrentProject();
  const lf = project.logframe;
  const base = `/proyecto/${project.id}`;

  const update = (recipe: (draft: typeof project) => void) => useProjectStore.getState().update(recipe);

  const patchFin = (recipe: (l: LogframeLevel) => void) =>
    update((d) => {
      if (d.logframe) recipe(d.logframe.fin);
    });

  const patchProposito = (recipe: (l: LogframeLevel) => void) =>
    update((d) => {
      if (d.logframe) recipe(d.logframe.proposito);
    });

  const patchComponent = (id: string, recipe: (c: LogframeComponent) => void) =>
    update((d) => {
      const comp = d.logframe?.components.find((c) => c.id === id);
      if (comp) recipe(comp);
    });

  const addComponent = () =>
    update((d) => {
      if (!d.logframe) return;
      const code = nextComponentCode(d.logframe.components.length);
      const id = uid('comp');
      d.logframe.components.push({
        id,
        code,
        name: '',
        statement: '',
        indicators: [newIndicator()],
        meansOfVerification: [''],
        assumptions: [''],
      });
    });

  const removeComponent = (id: string) =>
    update((d) => {
      if (!d.logframe) return;
      const comp = d.logframe.components.find((c) => c.id === id);
      if (!comp) return;
      d.logframe.components = d.logframe.components.filter((c) => c.id !== id);
      // Las actividades del componente se mueven al primer componente restante o quedan sin componente.
      const fallback = d.logframe.components[0]?.id ?? '';
      for (const a of d.activities) {
        if (a.componentId === id) a.componentId = fallback;
      }
    });

  const header = (
    <PageHeader
      title="Matriz de marco lógico"
      meta={
        lf ? (
          <>
            <Pill>Fin</Pill>
            <Pill>Propósito</Pill>
            <Pill>{lf.components.length} componentes</Pill>
          </>
        ) : null
      }
      description="Fin, propósito y componentes con sus indicadores, medios de verificación y supuestos. El componente se desagrega en actividades en la siguiente sección."
      actions={<RegenerateButton stage="logframe" sectionLabel="la matriz de marco lógico" />}
    />
  );

  if (!lf) {
    return (
      <div className="page">
        {header}
        <EmptyState
          title="Aún no hay matriz de marco lógico"
          description="La matriz se construye a partir de los árboles y la alternativa elegida. Si la construcción está en curso, aparecerá aquí al terminar esa etapa."
          action={
            <Link href={base} className="btn btn-secondary">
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

      <div className="flex flex-col gap-6">
        <section className="card" aria-labelledby="lf-fin">
          <div className="card-head">
            <div className="flex items-center gap-2">
              <span className="code">Fin</span>
              <h2 id="lf-fin" className="section-title">
                Fin · impacto a largo plazo
              </h2>
            </div>
            <span className="text-[12px] text-muted">Nivel superior del marco lógico</span>
          </div>
          <div className="card-body">
            <LevelBody
              level={lf.fin}
              onChange={patchFin}
              idPrefix="fin"
              statementLabel="Declaración del fin"
              statementPlaceholder="El fin último al que contribuye el proyecto…"
            />
          </div>
        </section>

        <section className="card" aria-labelledby="lf-proposito">
          <div className="card-head">
            <div className="flex items-center gap-2">
              <span className="code">Propósito</span>
              <h2 id="lf-proposito" className="section-title">
                Propósito · objetivo central del proyecto
              </h2>
            </div>
            <span className="text-[12px] text-muted">El cambio que el proyecto garantiza</span>
          </div>
          <div className="card-body">
            <LevelBody
              level={lf.proposito}
              onChange={patchProposito}
              idPrefix="proposito"
              statementLabel="Declaración del propósito"
              statementPlaceholder="La situación deseada que el proyecto logrará…"
            />
          </div>
        </section>

        <section aria-labelledby="lf-components">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="lf-components" className="section-title">
                Componentes · resultados del proyecto
              </h2>
              <p className="mt-1 text-[13px] text-muted">
                Cada componente es un resultado que el proyecto entrega y que se desagrega en actividades.
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={addComponent}>
              <Plus size={14} aria-hidden="true" />
              Agregar componente
            </Button>
          </div>

          {lf.components.length === 0 ? (
            <p className="rounded-[8px] border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted">
              Sin componentes. Agrega el primero para poder definir actividades.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {lf.components.map((comp, index) => (
                <li key={comp.id} className="card">
                  <div className="card-head">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="code">{comp.code || `C${index + 1}`}</span>
                      <h3 className="text-[14.5px] font-semibold leading-snug">
                        {comp.name.trim() || `Componente ${index + 1}`}
                      </h3>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      iconOnly
                      aria-label={`Eliminar componente ${index + 1}`}
                      title="Eliminar componente (sus actividades pasan al primer componente)"
                      onClick={() => removeComponent(comp.id)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="card-body flex flex-col gap-4">
                    <div className="grid gap-3.5 sm:grid-cols-[110px_minmax(0,1fr)]">
                      <Field label="Código" htmlFor={`comp-code-${comp.id}`}>
                        <input
                          id={`comp-code-${comp.id}`}
                          className="input mono"
                          value={comp.code}
                          maxLength={6}
                          onChange={(e) => patchComponent(comp.id, (c) => void (c.code = e.target.value.toUpperCase()))}
                        />
                      </Field>
                      <Field label="Nombre del componente" htmlFor={`comp-name-${comp.id}`}>
                        <input
                          id={`comp-name-${comp.id}`}
                          className="input font-medium"
                          value={comp.name}
                          placeholder="Resultado que entrega el proyecto"
                          onChange={(e) => patchComponent(comp.id, (c) => void (c.name = e.target.value))}
                        />
                      </Field>
                    </div>
                    <LevelBody
                      level={comp}
                      onChange={(recipe) => patchComponent(comp.id, (c) => recipe(c))}
                      idPrefix={comp.id}
                      statementLabel="Resumen narrativo del componente"
                      statementPlaceholder="Qué entrega el componente y para quién…"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
