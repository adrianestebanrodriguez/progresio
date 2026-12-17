'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Pencil, RefreshCw, Sparkles } from 'lucide-react';
import { useProjectStore } from '@/lib/store/projectStore';
import { resetForBuild } from '@/lib/project';
import type { Alternative, Project } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Pill, budgetLevelTone, feasibilityTone } from '@/components/ui/Pill';
import { RegenerateDialog } from '@/components/ui/RegenerateDialog';
import { Spinner } from '@/components/ui/Spinner';
import { StringListEditor } from '@/components/ui/StringListEditor';
import { PageHeader } from '@/components/workspace/PageHeader';
import { useBuild } from '@/components/workspace/BuildRunner';

function AlternativeEditor({
  alt,
  onUpdate,
}: {
  alt: Alternative;
  onUpdate: (recipe: (a: Alternative) => void) => void;
}) {
  return (
    <div className="flex flex-col gap-3.5 border-t border-rule pt-4">
      <Field label="Título" htmlFor={`alt-title-${alt.id}`}>
        <input
          id={`alt-title-${alt.id}`}
          className="input"
          value={alt.title}
          maxLength={140}
          onChange={(e) => onUpdate((a) => void (a.title = e.target.value))}
        />
      </Field>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Enfoque" htmlFor={`alt-approach-${alt.id}`}>
          <input
            id={`alt-approach-${alt.id}`}
            className="input"
            value={alt.approach}
            onChange={(e) => onUpdate((a) => void (a.approach = e.target.value))}
          />
        </Field>
        <Field label="Población foco" htmlFor={`alt-focus-${alt.id}`}>
          <input
            id={`alt-focus-${alt.id}`}
            className="input"
            value={alt.targetFocus}
            onChange={(e) => onUpdate((a) => void (a.targetFocus = e.target.value))}
          />
        </Field>
      </div>
      <Field label="Mecanismo de cambio" htmlFor={`alt-mech-${alt.id}`}>
        <textarea
          id={`alt-mech-${alt.id}`}
          className="textarea textarea-sm"
          value={alt.mechanism}
          onChange={(e) => onUpdate((a) => void (a.mechanism = e.target.value))}
        />
      </Field>
      <Field label="Idea central" htmlFor={`alt-summary-${alt.id}`}>
        <textarea
          id={`alt-summary-${alt.id}`}
          className="textarea textarea-sm"
          value={alt.summary}
          onChange={(e) => onUpdate((a) => void (a.summary = e.target.value))}
        />
      </Field>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Cambio esperado" htmlFor={`alt-change-${alt.id}`}>
          <textarea
            id={`alt-change-${alt.id}`}
            className="textarea textarea-sm"
            value={alt.expectedChange}
            onChange={(e) => onUpdate((a) => void (a.expectedChange = e.target.value))}
          />
        </Field>
        <Field label="Novedad" htmlFor={`alt-novelty-${alt.id}`}>
          <textarea
            id={`alt-novelty-${alt.id}`}
            className="textarea textarea-sm"
            value={alt.novelty}
            onChange={(e) => onUpdate((a) => void (a.novelty = e.target.value))}
          />
        </Field>
      </div>
      <Field label="Por qué es distinta de las soluciones actuales" htmlFor={`alt-diff-${alt.id}`}>
        <textarea
          id={`alt-diff-${alt.id}`}
          className="textarea textarea-sm"
          value={alt.whyDifferent}
          onChange={(e) => onUpdate((a) => void (a.whyDifferent = e.target.value))}
        />
      </Field>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <p className="label">Acciones clave</p>
          <StringListEditor
            value={alt.keyActions}
            compact
            ariaLabel="Acción clave"
            placeholder="Acción concreta"
            addLabel="Agregar acción"
            onChange={(next) => onUpdate((a) => void (a.keyActions = next))}
          />
        </div>
        <div>
          <p className="label">Riesgos</p>
          <StringListEditor
            value={alt.risks}
            compact
            ariaLabel="Riesgo"
            placeholder="Riesgo principal"
            addLabel="Agregar riesgo"
            onChange={(next) => onUpdate((a) => void (a.risks = next))}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <Field label="Factibilidad" htmlFor={`alt-feas-${alt.id}`}>
          <select
            id={`alt-feas-${alt.id}`}
            className="select"
            value={alt.feasibility}
            onChange={(e) => onUpdate((a) => void (a.feasibility = e.target.value as Alternative['feasibility']))}
          >
            <option>Alta</option>
            <option>Media</option>
            <option>Baja</option>
          </select>
        </Field>
        <Field label="Nivel presupuestal" htmlFor={`alt-budget-${alt.id}`}>
          <select
            id={`alt-budget-${alt.id}`}
            className="select"
            value={alt.estimatedBudgetLevel}
            onChange={(e) =>
              onUpdate((a) => void (a.estimatedBudgetLevel = e.target.value as Alternative['estimatedBudgetLevel']))
            }
          >
            <option>Bajo</option>
            <option>Medio</option>
            <option>Alto</option>
          </select>
        </Field>
        <Field label="Duración (meses)" htmlFor={`alt-dur-${alt.id}`}>
          <input
            id={`alt-dur-${alt.id}`}
            type="number"
            min={3}
            max={60}
            className="input input-num"
            value={alt.estimatedDurationMonths}
            onChange={(e) =>
              onUpdate((a) => void (a.estimatedDurationMonths = Math.max(3, Math.min(60, Math.round(Number(e.target.value) || 12)))))
            }
          />
        </Field>
        <Field label="Meses a resultados" htmlFor={`alt-ttr-${alt.id}`}>
          <input
            id={`alt-ttr-${alt.id}`}
            type="number"
            min={1}
            max={120}
            className="input input-num"
            value={alt.timeToResultsMonths}
            onChange={(e) =>
              onUpdate((a) => void (a.timeToResultsMonths = Math.max(1, Math.min(120, Math.round(Number(e.target.value) || 6)))))
            }
          />
        </Field>
      </div>
    </div>
  );
}

export function AlternativesView() {
  const router = useRouter();
  const project = useProjectStore((s) => s.project) as Project;
  const {
    generateAlternatives,
    busy: buildBusy,
    alternativesBusy,
    regenerating,
    regenError,
    clearRegenError,
    resumeBuild,
  } = useBuild();

  const [regenOpen, setRegenOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmBuild, setConfirmBuild] = useState(false);
  const autoTried = useRef(false);

  const alternatives = project.alternatives;
  const selectedId = project.selectedAlternativeId;
  const selected = alternatives.find((a) => a.id === selectedId) ?? null;
  const hasBuiltData =
    project.stakeholders.length > 0 ||
    Boolean(project.logframe) ||
    project.activities.length > 0 ||
    Boolean(project.summary);
  const base = `/proyecto/${project.id}`;

  /* Genera automáticamente las alternativas si el proyecto aún no tiene ninguna. */
  useEffect(() => {
    if (autoTried.current) return;
    if (alternatives.length > 0) return;
    const key = `progresio:alt-auto:${project.id}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // sessionStorage puede no estar disponible
    }
    autoTried.current = true;
    void generateAlternatives();
  }, [alternatives.length, generateAlternatives, project.id]);

  const selectAlternative = useCallback(
    (alt: Alternative) => {
      useProjectStore.getState().update((d) => {
        d.selectedAlternativeId = alt.id;
        if (!d.meta.title.trim() || d.meta.title === 'Proyecto sin título') {
          d.meta.title = alt.title;
        }
        if (d.stage === 'brief') d.stage = 'alternatives';
      });
    },
    [],
  );

  const startBuild = () => {
    setConfirmBuild(false);
    const current = useProjectStore.getState().project;
    if (!current) return;
    const selectedNow = current.alternatives.find((a) => a.id === current.selectedAlternativeId);
    if (!selectedNow) return;
    useProjectStore.getState().update((d) => {
      resetForBuild(d);
    });
    router.push(base);
  };

  const requestBuild = () => {
    if (hasBuiltData) setConfirmBuild(true);
    else startBuild();
  };

  const openRegen = () => {
    clearRegenError();
    setRegenOpen(true);
  };

  const loadingAlternatives = alternativesBusy;

  const isBuiltWithSelected =
    Boolean(selected) && (project.stage === 'ready' || (project.stage === 'building' && hasBuiltData));
  const isBuildingSelected = Boolean(selected) && project.stage === 'building' && !hasBuiltData;

  return (
    <div className="page">
      <PageHeader
        title="Alternativas"
        description="Cuatro enfoques distintos entre sí y frente a las soluciones actuales. Compáralos, ajústalos si quieres y elige uno: con esa alternativa la IA construirá todo el expediente."
        actions={
          <Button
            variant="secondary"
            onClick={openRegen}
            disabled={alternativesBusy || buildBusy || regenerating !== null}
          >
            <Sparkles size={14} aria-hidden="true" />
            Regenerar alternativas
          </Button>
        }
      />

      {alternatives.length === 0 ? (
        loadingAlternatives ? (
          <div className="card">
            <div className="card-body flex items-start gap-3 py-8">
              <Spinner className="mt-0.5 text-accent" />
              <div>
                <p className="text-[14px] font-medium">La IA está proponiendo cuatro alternativas…</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">
                  Está leyendo el brief y construyendo enfoques distintos y novedosos para el territorio. Suele tardar
                  entre 15 y 40 segundos.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <EmptyState
            title="No se pudieron generar las alternativas"
            description={regenError?.stage === 'alternatives' ? regenError.message : 'Puedes intentarlo de nuevo.'}
            action={
              <Button
                variant="primary"
                loading={alternativesBusy}
                onClick={() => {
                  clearRegenError();
                  void generateAlternatives();
                }}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Generar alternativas
              </Button>
            }
          />
        )
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {alternatives.map((alt, i) => {
            const isSelected = alt.id === selectedId;
            const isEditing = editingId === alt.id;
            return (
              <article
                key={alt.id}
                className="card flex min-w-0 flex-col"
                style={isSelected ? { borderColor: 'var(--accent)' } : undefined}
                aria-label={`Alternativa ${i + 1}: ${alt.title}`}
              >
                <div className="card-body flex flex-1 flex-col gap-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="code">Alternativa {i + 1}</span>
                    <div className="flex items-center gap-2">
                      {isSelected ? <Pill tone="accent">Seleccionada</Pill> : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingId(isEditing ? null : alt.id)}
                        aria-expanded={isEditing}
                      >
                        <Pencil size={13} aria-hidden="true" />
                        {isEditing ? 'Listo' : 'Editar'}
                      </Button>
                    </div>
                  </div>

                  {isEditing ? (
                    <AlternativeEditor
                      alt={alt}
                      onUpdate={(recipe) =>
                        useProjectStore.getState().update((d) => {
                          const target = d.alternatives.find((a) => a.id === alt.id);
                          if (target) recipe(target);
                        })
                      }
                    />
                  ) : (
                    <>
                      <div>
                        <h2 className="text-[16.5px] font-semibold leading-snug tracking-[-0.01em]">{alt.title}</h2>
                        <p className="mt-1 text-[12.5px] text-muted">{alt.approach}</p>
                      </div>

                      <p className="text-[13.5px] leading-relaxed">{alt.summary}</p>

                      <div className="flex flex-wrap gap-1.5">
                        <Pill tone={feasibilityTone(alt.feasibility)}>Factibilidad {alt.feasibility.toLowerCase()}</Pill>
                        <Pill tone={budgetLevelTone(alt.estimatedBudgetLevel)}>
                          Presupuesto {alt.estimatedBudgetLevel.toLowerCase()}
                        </Pill>
                        <Pill>{alt.estimatedDurationMonths} meses</Pill>
                        <Pill>Resultados en {alt.timeToResultsMonths} meses</Pill>
                      </div>

                      <dl className="flex flex-col gap-2.5 border-t border-rule pt-3.5 text-[13px]">
                        <div>
                          <dt className="label !mb-0.5">Mecanismo de cambio</dt>
                          <dd className="leading-relaxed">{alt.mechanism}</dd>
                        </div>
                        <div>
                          <dt className="label !mb-0.5">Por qué es distinta</dt>
                          <dd className="leading-relaxed">{alt.whyDifferent}</dd>
                        </div>
                        <div>
                          <dt className="label !mb-0.5">Novedad</dt>
                          <dd className="leading-relaxed">{alt.novelty}</dd>
                        </div>
                        <div>
                          <dt className="label !mb-0.5">Acciones clave</dt>
                          <dd>
                            <ul className="flex list-disc flex-col gap-1 pl-4 leading-relaxed marker:text-muted">
                              {alt.keyActions.map((a, k) => (
                                <li key={k}>{a}</li>
                              ))}
                            </ul>
                          </dd>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <dt className="label !mb-0.5">Cambio esperado</dt>
                            <dd className="leading-relaxed">{alt.expectedChange}</dd>
                          </div>
                          <div>
                            <dt className="label !mb-0.5">Riesgos</dt>
                            <dd>
                              <ul className="flex list-disc flex-col gap-1 pl-4 leading-relaxed marker:text-muted">
                                {alt.risks.map((r, k) => (
                                  <li key={k}>{r}</li>
                                ))}
                              </ul>
                            </dd>
                          </div>
                        </div>
                      </dl>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule px-4 py-3">
                  {isSelected ? (
                    isBuiltWithSelected ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted">
                          <Check size={14} className="text-positive" aria-hidden="true" />
                          {project.stage === 'ready' ? 'Expediente construido con esta alternativa' : 'Construcción iniciada'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button variant="secondary" size="sm" onClick={requestBuild} disabled={buildBusy}>
                            Reconstruir
                          </Button>
                          <Link href={base} className="btn btn-primary btn-sm">
                            Ver resumen
                          </Link>
                        </div>
                      </>
                    ) : isBuildingSelected ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted">
                          <Spinner className="text-accent" />
                          {project.build.status === 'error' ? 'Construcción interrumpida' : 'Construyendo el expediente…'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {project.build.status === 'error' ? (
                            <Button variant="primary" size="sm" onClick={resumeBuild} disabled={buildBusy}>
                              <RefreshCw size={13} aria-hidden="true" />
                              Reanudar
                            </Button>
                          ) : null}
                          <Link href={base} className="btn btn-secondary btn-sm">
                            Ver progreso
                          </Link>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="text-[12.5px] text-muted">Elegida. El siguiente paso es construir.</span>
                        <Button variant="primary" size="sm" onClick={requestBuild} disabled={buildBusy}>
                          <Sparkles size={14} aria-hidden="true" />
                          Construir expediente
                        </Button>
                      </>
                    )
                  ) : (
                    <>
                      <span className="text-[12.5px] text-muted">¿Te convence este enfoque?</span>
                      <Button variant="secondary" size="sm" onClick={() => selectAlternative(alt)}>
                        Elegir esta alternativa
                      </Button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selected ? (
        <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
          Al construir, la IA generará en orden: involucrados, árboles, marco lógico, actividades, presupuesto y
          resumen ejecutivo. Podrás editar cada sección y regenerarla con IA.
        </p>
      ) : null}

      <ConfirmDialog
        open={confirmBuild}
        title="Reconstruir el expediente"
        description={
          <p>
            Ya tienes secciones construidas. Al construir de nuevo con{' '}
            <span className="font-medium text-text">{selected?.title}</span> se reemplazarán los involucrados, los
            árboles, el marco lógico, las actividades, el presupuesto y el resumen. Esta acción no se puede deshacer.
          </p>
        }
        confirmLabel="Reconstruir expediente"
        loading={false}
        onClose={() => setConfirmBuild(false)}
        onConfirm={startBuild}
      />

      <RegenerateDialog
        open={regenOpen}
        sectionLabel="las 4 alternativas"
        loading={alternativesBusy}
        error={regenError?.stage === 'alternatives' ? regenError.message : null}
        onClose={() => setRegenOpen(false)}
        onConfirm={async (instruction) => {
          const ok = await generateAlternatives(instruction);
          if (ok) setRegenOpen(false);
        }}
      />
    </div>
  );
}
