'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen, Globe, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { FUNDER_TYPES, FUNDING_GEOGRAPHIES } from '@/lib/constants';
import { formatMoney } from '@/lib/format';
import {
  formatRunDate,
  sourceHost,
} from '@/lib/funding/display';
import { isReconciliationStale } from '@/lib/funding/hash';
import { buildFunderProfile, buildSearchQueries } from '@/lib/funding/profile';
import { useCurrentProject, useProjectStore } from '@/lib/store/projectStore';
import type { FundingMode, FunderType } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Pill } from '@/components/ui/Pill';
import { FunderCard } from '@/components/funding/FunderCard';
import { FundingStageStatus } from '@/components/funding/FundingStageStatus';
import { InfoNotice, StaleNotice, WebRadarDisclaimer } from '@/components/funding/Notices';
import { PageHeader } from '@/components/workspace/PageHeader';
import { fundingUnlocked, useFunding } from '@/components/workspace/FundingRunner';

export function FundersView() {
  const project = useCurrentProject();
  const funding = project.funding;
  const funders = funding.funders;
  const filters = funding.filters;
  const research = funding.research;
  const base = `/proyecto/${project.id}`;
  const router = useRouter();

  const { busy, runningStage, lastFundersMode, runFunders, runTheses } = useFunding();
  const [webOpen, setWebOpen] = useState(false);
  const [catalogConfirmOpen, setCatalogConfirmOpen] = useState(false);
  const [thesesConfirmOpen, setThesesConfirmOpen] = useState(false);

  const unlocked = fundingUnlocked(project);

  const profile = useMemo(() => buildFunderProfile(project), [project]);
  const queriesPreview = useMemo(() => buildSearchQueries(profile, filters), [profile, filters]);

  const update = (recipe: (draft: typeof project) => void) => {
    useProjectStore.getState().update(recipe);
  };

  const toggleType = (type: FunderType) => {
    update((d) => {
      const types = d.funding.filters.types;
      d.funding.filters.types = types.includes(type) ? types.filter((t) => t !== type) : [...types, type];
    });
  };

  const startFunders = (mode: FundingMode) => {
    setWebOpen(false);
    setCatalogConfirmOpen(false);
    void runFunders(mode);
  };

  const handleCatalog = () => {
    if (funders.length > 0) {
      setCatalogConfirmOpen(true);
      return;
    }
    startFunders('catalog');
  };

  const handleTheses = async () => {
    setThesesConfirmOpen(false);
    const ok = await runTheses();
    if (ok) router.push(`${base}/conciliacion`);
  };

  const handleThesesClick = () => {
    if (funding.stages.theses.status === 'done' || funding.reconciliation) {
      setThesesConfirmOpen(true);
      return;
    }
    void handleTheses();
  };

  if (!unlocked) {
    return (
      <div className="page">
        <PageHeader
          title="Radar de financiadores"
          description="Módulo opcional de financiación: descubre fondos, analiza tesis y criterios, concilia el expediente y produce una DOFA para el analista."
        />
        <EmptyState
          title="Disponible cuando el expediente esté listo"
          description="La financiación es un módulo opcional posterior a la construcción del expediente. Primero completa las etapas del proyecto; después podrás buscar financiadores con IA, sin alterar el expediente."
          action={
            <Link href={base} className="btn btn-primary">
              Ver resumen del expediente
            </Link>
          }
        />
      </div>
    );
  }

  const priorityCount = funders.filter((f) => f.status === 'prioridad').length;
  const verifiedCount = funders.filter((f) => f.verified).length;
  const eligibleCount = funders.filter((f) => f.fit.eligible).length;
  const selectedCount = funders.filter((f) => f.selected).length;
  const canRunTheses = selectedCount > 0 || eligibleCount > 0;
  const staleReconciliation = isReconciliationStale(project);
  const geographyLabel =
    FUNDING_GEOGRAPHIES.find((g) => g.id === filters.geography)?.label ?? filters.geography;
  const onlyVerifiedLabel = filters.onlyVerified ? 'solo fuentes verificables' : 'todas las fuentes';

  return (
    <div className="page">
      <PageHeader
        title="Radar de financiadores"
        meta={
          funders.length > 0 ? (
            <>
              <Pill>{funders.length} financiadores</Pill>
              <Pill tone="positive">{priorityCount} en prioridad</Pill>
              <Pill tone="neutral">{verifiedCount} con fuente verificable</Pill>
              {research.mode ? (
                <Pill tone={research.mode === 'web' ? 'accent' : 'neutral'}>
                  {research.mode === 'web' ? 'Búsqueda web con citas' : 'Catálogo curado'}
                </Pill>
              ) : null}
            </>
          ) : undefined
        }
        description="Fondos de cooperación, multilaterales, públicos, filantrópicos, banca de desarrollo, VC de impacto y aceleradoras. El encaje 0–100 se calcula en código a partir de dimensiones calificadas por la IA con evidencia; tú decides qué fondos analizar y descartar."
        actions={
          funders.length > 0 ? (
            <Link href={`${base}/financiacion/informe`} className="btn btn-secondary">
              Dossier de financiación
            </Link>
          ) : undefined
        }
      />

      {staleReconciliation ? (
        <StaleNotice href={`${base}/conciliacion`} linkLabel="Revisar conciliación">
          El expediente cambió después de la última conciliación. Los resultados de conciliación pueden estar
          desactualizados.
        </StaleNotice>
      ) : null}

      <section className="card mb-6" aria-labelledby="funding-filters-title">
        <div className="card-head">
          <h2 id="funding-filters-title" className="section-title">
            Filtros del radar
          </h2>
          <span className="text-[12px] text-muted">Se guardan automáticamente</span>
        </div>
        <div className="card-body flex flex-col gap-4">
          <div>
            <p className="label">Tipos de financiador priorizados</p>
            <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Tipos de financiador">
              {FUNDER_TYPES.map((t) => {
                const active = filters.types.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    className={cn('btn btn-sm', active ? 'btn-primary' : 'btn-secondary')}
                    aria-pressed={active}
                    disabled={busy}
                    onClick={() => toggleType(t)}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
            <p className="hint mt-1.5">
              Sin selección se incluyen todos los tipos. La cobertura es global con prioridad en Colombia y
              América Latina.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cobertura geográfica" htmlFor="funding-geography">
              <select
                id="funding-geography"
                className="select"
                value={filters.geography}
                disabled={busy}
                onChange={(e) =>
                  update((d) => {
                    d.funding.filters.geography = e.target.value as typeof d.funding.filters.geography;
                  })
                }
              >
                {FUNDING_GEOGRAPHIES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex flex-col justify-end">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-border px-3 py-2.5 text-[13px] leading-snug">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                  checked={filters.onlyVerified}
                  disabled={busy}
                  onChange={(e) =>
                    update((d) => {
                      d.funding.filters.onlyVerified = e.target.checked;
                    })
                  }
                />
                <span>
                  <span className="font-medium">Solo fuentes verificables</span>
                  <span className="block text-[12px] text-muted">
                    Descarta fichas sin URL válida registrada.
                  </span>
                </span>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 border-t border-rule pt-4 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              variant="primary"
              onClick={handleCatalog}
              loading={runningStage === 'funders' && lastFundersMode === 'catalog'}
              disabled={busy}
            >
              {!(runningStage === 'funders' && lastFundersMode === 'catalog') ? (
                <BookOpen size={14} aria-hidden="true" />
              ) : null}
              Buscar en catálogo curado
            </Button>
            <Button
              variant="secondary"
              onClick={() => setWebOpen(true)}
              loading={runningStage === 'funders' && lastFundersMode === 'web'}
              disabled={busy}
            >
              {!(runningStage === 'funders' && lastFundersMode === 'web') ? (
                <Globe size={14} aria-hidden="true" />
              ) : null}
              Buscar en la web (IA + citas)
            </Button>
            <p className="text-[12px] leading-relaxed text-muted sm:ml-auto sm:max-w-xs">
              Híbrido: la búsqueda web también evalúa el catálogo curado.{' '}
              <span className="font-medium text-text">Radar exploratorio, no exhaustivo.</span>
            </p>
          </div>
        </div>
      </section>

      <FundingStageStatus
        stage="funders"
        hint="Buscando fondos y evaluando su encaje con el expediente."
      />
      <FundingStageStatus
        stage="theses"
        hint="Profundizando en tesis, criterios de evaluación y documentos."
      />

      {research.lastRunAt ? (
        <section className="card mb-6" aria-labelledby="funding-research-title">
          <div className="card-body flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h2 id="funding-research-title" className="section-title">
                  Última búsqueda
                </h2>
                <p className="mt-1 text-[13px] text-muted">
                  {research.mode === 'web'
                    ? 'Búsqueda web con Google Search + evaluación del catálogo curado'
                    : 'Evaluación del catálogo curado'}{' '}
                  · {formatRunDate(research.lastRunAt)}
                </p>
              </div>
              <Pill tone={research.mode === 'web' ? 'accent' : 'neutral'}>
                {research.mode === 'web' ? 'Web con citas' : 'Catálogo curado'}
              </Pill>
            </div>

            {research.warning ? <InfoNotice tone="warning">{research.warning}</InfoNotice> : null}
            {research.mode === 'web' ? <WebRadarDisclaimer /> : null}

            {research.queries.length > 0 || research.sources.length > 0 ? (
              <details className="border-t border-rule pt-3">
                <summary className="cursor-pointer text-[12.5px] font-medium text-muted hover:text-text">
                  Consultas y fuentes de la búsqueda ({research.queries.length} consultas ·{' '}
                  {research.sources.length} fuentes)
                </summary>
                <div className="mt-3 grid gap-4 lg:grid-cols-2">
                  <div>
                    <p className="label">Consultas ejecutadas</p>
                    {research.queries.length === 0 ? (
                      <p className="text-[12.5px] text-muted">Sin consultas web registradas.</p>
                    ) : (
                      <ol className="list-decimal space-y-1 pl-4 text-[12.5px] leading-relaxed">
                        {research.queries.map((q, i) => (
                          <li key={`${i}-${q}`}>{q}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                  <div>
                    <p className="label">Fuentes recuperadas</p>
                    {research.sources.length === 0 ? (
                      <p className="text-[12.5px] text-muted">Sin fuentes web registradas.</p>
                    ) : (
                      <ul className="flex flex-col gap-1.5 text-[12.5px] leading-relaxed">
                        {research.sources.map((s) => (
                          <li key={s.url} className="break-words">
                            <a
                              href={s.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-accent hover:underline"
                            >
                              {s.title || sourceHost(s.url)}
                            </a>
                            <span className="text-muted">
                              {' '}
                              · {sourceHost(s.url)}
                              {s.accessedAt ? ` · consultada ${formatRunDate(s.accessedAt)}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </details>
            ) : null}
          </div>
        </section>
      ) : null}

      {funders.length > 0 ? (
        <section className="card mb-6" aria-labelledby="theses-cta-title">
          <div className="card-body flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <h2 id="theses-cta-title" className="section-title">
                Análisis de tesis y criterios
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                La IA profundiza en los financiadores seleccionados (hasta 5): tesis, criterios de evaluación,
                documentos y encaje. Si no seleccionas ninguno, toma los elegibles mejor puntuados.
              </p>
              <p className="mt-1 text-[12px] text-muted">
                {selectedCount > 0
                  ? `${selectedCount} seleccionado${selectedCount === 1 ? '' : 's'} para análisis profundo.`
                  : eligibleCount > 0
                    ? 'Ninguno seleccionado: se usarán los elegibles mejor puntuados.'
                    : 'Marca al menos un financiador elegible para continuar.'}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                variant="primary"
                onClick={handleThesesClick}
                loading={runningStage === 'theses'}
                disabled={busy || !canRunTheses}
              >
                {runningStage !== 'theses' ? <Sparkles size={14} aria-hidden="true" /> : null}
                {funding.stages.theses.status === 'done' ? 'Actualizar tesis y criterios' : 'Analizar tesis y criterios'}
              </Button>
              <Link href={`${base}/conciliacion`} className="btn btn-secondary">
                Conciliar expediente
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {funders.length === 0 ? (
        <EmptyState
          title="Aún no hay financiadores en el radar"
          description="Elige un modo de búsqueda arriba: catálogo curado (rápido, sin búsqueda web) o búsqueda web con citas (híbrida con el catálogo). Puedes ajustar los filtros antes de ejecutar."
        />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-muted">
              {funders.length} financiador{funders.length === 1 ? '' : 'es'} ordenado{funders.length === 1 ? '' : 's'} por
              elegibilidad y encaje. Abre cada ficha para ver dimensiones, criterios y fuentes.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            {funders.map((f, i) => (
              <FunderCard key={f.id} funder={f} rank={i + 1} disabled={busy} />
            ))}
          </div>
        </>
      )}

      {/* Confirmación de búsqueda web con transparencia de datos y costos */}
      <Modal
        open={webOpen}
        onClose={() => setWebOpen(false)}
        title="Buscar financiadores en la web"
        description="Búsqueda con Gemini + Google Search y extracción estructurada con fuentes citadas."
        width={640}
        footer={
          <>
            <Button variant="secondary" onClick={() => setWebOpen(false)} disabled={busy}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={() => startFunders('web')} disabled={busy}>
              <Globe size={14} aria-hidden="true" />
              Buscar en la web
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4 text-[13px] leading-relaxed">
          <InfoNotice tone="warning">
            <span className="font-medium text-text">Radar exploratorio, no exhaustivo.</span> Verifica la
            convocatoria vigente antes de aplicar. Las fichas resultantes solo se conservan si citan al menos una
            URL real de las fuentes recuperadas.
          </InfoNotice>

          <div>
            <p className="label">Búsqueda con Google Search</p>
            <p className="text-muted">
              Gemini ejecutará las consultas con Google Search en el proyecto de Google configurado en el
              servidor. El uso de Google Search tiene costo por consulta (las primeras miles al mes son sin
              costo según la tarifa vigente de Google) y límite diario; no se usan otras claves ni servicios de
              terceros.
            </p>
          </div>

          <div>
            <p className="label">Datos que se envían (perfil saneado)</p>
            <dl className="grid gap-x-4 gap-y-1.5 rounded-md border border-border bg-raised px-3 py-2.5 text-[12.5px] sm:grid-cols-2">
              <div className="flex gap-1.5">
                <dt className="text-muted">Sector:</dt>
                <dd>{profile.sector}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted">Ubicación:</dt>
                <dd>{profile.location || 'sin dato'}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted">País:</dt>
                <dd>{profile.country}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted">Tipo de organización:</dt>
                <dd>{profile.organizationType}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted">Presupuesto:</dt>
                <dd>{formatMoney(profile.budgetTotal, profile.currency)}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted">Duración:</dt>
                <dd>{profile.durationMonths} meses</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted">Áreas temáticas</dt>
                <dd>{profile.focusAreas.join(', ')}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted">Filtros</dt>
                <dd>
                  {filters.types.length > 0 ? filters.types.join(', ') : 'todos los tipos'} · {geographyLabel} ·{' '}
                  {onlyVerifiedLabel}
                </dd>
              </div>
            </dl>
            <p className="mt-1.5 text-[12px] text-muted">
              Nunca se envía el brief ni textos internos: solo este perfil y las consultas derivadas.
            </p>
          </div>

          <div>
            <p className="label">Consultas previstas ({queriesPreview.length})</p>
            <ol className="list-decimal space-y-1 rounded-md border border-border px-3 py-2 pl-7 text-[12.5px]">
              {queriesPreview.map((q, i) => (
                <li key={`${i}-${q}`} className="break-words">
                  {q}
                </li>
              ))}
            </ol>
          </div>

          {funders.length > 0 ? (
            <InfoNotice tone="warning">
              Ya tienes un radar con {funders.length} financiador{funders.length === 1 ? '' : 'es'}. Una nueva
              búsqueda lo reemplaza y deja sin efecto la conciliación y la DOFA existentes.
            </InfoNotice>
          ) : null}
        </div>
      </Modal>

      <ConfirmDialog
        open={catalogConfirmOpen}
        title="Regenerar el radar con el catálogo curado"
        description={`Esto reemplaza los ${funders.length} financiadores actuales, reinicia selecciones y estados manuales, y borra la conciliación y la DOFA existentes.`}
        confirmLabel="Regenerar radar"
        loading={busy}
        onClose={() => setCatalogConfirmOpen(false)}
        onConfirm={() => startFunders('catalog')}
      />

      <ConfirmDialog
        open={thesesConfirmOpen}
        title="Volver a analizar tesis y criterios"
        description="Se actualizarán los criterios de los financiadores del shortlist y se borrará la conciliación y la DOFA existentes. Tendrás que conciliar de nuevo."
        confirmLabel="Analizar de nuevo"
        loading={busy}
        onClose={() => setThesesConfirmOpen(false)}
        onConfirm={() => void handleTheses()}
      />
    </div>
  );
}
