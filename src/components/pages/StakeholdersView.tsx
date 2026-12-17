'use client';

import Link from 'next/link';
import { Plus, Trash2 } from 'lucide-react';
import { POSITIONS, POWER_LEVELS, STAKEHOLDER_TYPES } from '@/lib/constants';
import { uid } from '@/lib/id';
import { useCurrentProject, useProjectStore } from '@/lib/store/projectStore';
import type { Stakeholder } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Pill, positionTone } from '@/components/ui/Pill';
import { PageHeader } from '@/components/workspace/PageHeader';
import { RegenerateButton } from '@/components/workspace/RegenerateButton';

export function StakeholdersView() {
  const project = useCurrentProject();
  const stakeholders = project.stakeholders;
  const base = `/proyecto/${project.id}`;

  const update = (recipe: (draft: typeof project) => void) => useProjectStore.getState().update(recipe);

  const patch = (id: string, recipe: (s: Stakeholder) => void) =>
    update((d) => {
      const s = d.stakeholders.find((x) => x.id === id);
      if (s) recipe(s);
    });

  const addStakeholder = () =>
    update((d) => {
      d.stakeholders.push({
        id: uid('s'),
        name: '',
        type: 'Comunitario',
        role: '',
        expectation: '',
        power: 'Medio',
        position: 'A favor',
        strategy: '',
      });
    });

  const removeStakeholder = (id: string) =>
    update((d) => {
      d.stakeholders = d.stakeholders.filter((s) => s.id !== id);
    });

  const countPosition = (p: string) => stakeholders.filter((s) => s.position === p).length;
  const highPower = stakeholders.filter((s) => s.power === 'Alto').length;

  return (
    <div className="page">
      <PageHeader
        title="Matriz de involucrados"
        meta={
          stakeholders.length > 0 ? (
            <>
              <Pill>{stakeholders.length} actores</Pill>
              <Pill tone="positive">{countPosition('A favor')} a favor</Pill>
              <Pill tone="warning">{countPosition('Neutral')} neutrales</Pill>
              <Pill tone="negative">{countPosition('En contra')} en contra</Pill>
              <Pill tone="accent">{highPower} con poder alto</Pill>
            </>
          ) : null
        }
        description="Quiénes tienen interés o influencia sobre el problema y el proyecto, qué esperan, cuánto poder tienen y cómo se gestionarán. Edita cualquier celda: se guarda automáticamente."
        actions={<RegenerateButton stage="stakeholders" sectionLabel="la matriz de involucrados" />}
      />

      {stakeholders.length === 0 ? (
        <EmptyState
          title="Aún no hay involucrados"
          description={
            project.stage === 'building'
              ? 'La matriz de involucrados es la primera etapa de la construcción autónoma. Cuando termine aparecerá aquí.'
              : 'Genera la matriz con IA a partir del brief y de la alternativa elegida. Luego podrás ajustar actores, poder y estrategia.'
          }
          action={
            <>
              {project.stage === 'building' ? (
                <Link href={base} className="btn btn-primary">
                  Ver progreso de la construcción
                </Link>
              ) : null}
            </>
          }
        />
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-[13px] text-muted">
              {stakeholders.length} actores identificados. Ajusta los campos o agrega los que falten.
            </p>
            <Button variant="secondary" size="sm" onClick={addStakeholder}>
              <Plus size={14} aria-hidden="true" />
              Agregar actor
            </Button>
          </div>

          <ul className="flex flex-col gap-3">
            {stakeholders.map((s, index) => (
              <li key={s.id} className="card">
                <div className="card-body flex flex-col gap-3.5">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <label className="label" htmlFor={`sh-name-${s.id}`}>
                        Actor {index + 1}
                      </label>
                      <input
                        id={`sh-name-${s.id}`}
                        className="input font-medium"
                        value={s.name}
                        placeholder="Nombre del actor o grupo"
                        onChange={(e) => patch(s.id, (x) => void (x.name = e.target.value))}
                      />
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 pt-[22px]">
                      <Pill tone={positionTone(s.position)}>{s.position}</Pill>
                      <Button
                        variant="ghost"
                        size="sm"
                        iconOnly
                        aria-label={`Eliminar actor ${s.name || index + 1}`}
                        title="Eliminar actor"
                        onClick={() => removeStakeholder(s.id)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-3">
                    <Field label="Tipo" htmlFor={`sh-type-${s.id}`}>
                      <select
                        id={`sh-type-${s.id}`}
                        className="select"
                        value={s.type}
                        onChange={(e) => patch(s.id, (x) => void (x.type = e.target.value))}
                      >
                        {STAKEHOLDER_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                        {!(STAKEHOLDER_TYPES as readonly string[]).includes(s.type) ? (
                          <option value={s.type}>{s.type}</option>
                        ) : null}
                      </select>
                    </Field>
                    <Field label="Poder o influencia" htmlFor={`sh-power-${s.id}`}>
                      <select
                        id={`sh-power-${s.id}`}
                        className="select"
                        value={s.power}
                        onChange={(e) =>
                          patch(s.id, (x) => void (x.power = e.target.value as Stakeholder['power']))
                        }
                      >
                        {POWER_LEVELS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Posición frente al proyecto" htmlFor={`sh-pos-${s.id}`}>
                      <select
                        id={`sh-pos-${s.id}`}
                        className="select"
                        value={s.position}
                        onChange={(e) =>
                          patch(s.id, (x) => void (x.position = e.target.value as Stakeholder['position']))
                        }
                      >
                        {POSITIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <Field label="Rol o relación con el problema" htmlFor={`sh-role-${s.id}`}>
                      <textarea
                        id={`sh-role-${s.id}`}
                        className="textarea textarea-sm"
                        value={s.role}
                        placeholder="Qué hace o qué relación tiene con el problema"
                        onChange={(e) => patch(s.id, (x) => void (x.role = e.target.value))}
                      />
                    </Field>
                    <Field label="Expectativa o interés" htmlFor={`sh-exp-${s.id}`}>
                      <textarea
                        id={`sh-exp-${s.id}`}
                        className="textarea textarea-sm"
                        value={s.expectation}
                        placeholder="Qué espera del proyecto"
                        onChange={(e) => patch(s.id, (x) => void (x.expectation = e.target.value))}
                      />
                    </Field>
                  </div>

                  <Field label="Estrategia de participación o gestión" htmlFor={`sh-str-${s.id}`}>
                    <textarea
                      id={`sh-str-${s.id}`}
                      className="textarea textarea-sm"
                      value={s.strategy}
                      placeholder="Qué haremos con este actor"
                      onChange={(e) => patch(s.id, (x) => void (x.strategy = e.target.value))}
                    />
                  </Field>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
