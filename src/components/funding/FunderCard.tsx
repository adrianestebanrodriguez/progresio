'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  fitTone,
  formatRunDate,
  formatTicket,
  sourceHost,
  statusTone,
} from '@/lib/funding/display';
import { FIT_DIMENSION_BY_ID } from '@/lib/funding/score';
import { useProjectStore } from '@/lib/store/projectStore';
import type { Funder, FunderStatus } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Pill } from '@/components/ui/Pill';

const STATUS_LABEL: Record<FunderStatus, string> = {
  prioridad: 'Prioridad',
  evaluar: 'Evaluar',
  descartado: 'Descartado',
};

function Chips({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <span className="text-muted">{empty}</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className="badge">
          {item}
        </span>
      ))}
    </span>
  );
}

function TextList({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="text-[12.5px] text-muted">{empty}</p>;
  return (
    <ul className="list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function FunderCard({
  funder: f,
  rank,
  disabled,
}: {
  funder: Funder;
  rank: number;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);

  const patch = (recipe: (x: Funder) => void) =>
    useProjectStore.getState().update((d) => {
      const target = d.funding.funders.find((x) => x.id === f.id);
      if (target) recipe(target);
    });

  const detailsId = `funder-${f.id}-details`;

  return (
    <article className="card" aria-labelledby={`funder-${f.id}-name`}>
      <div className="card-body flex flex-col gap-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mono text-[11px] text-muted">#{rank}</span>
              <h3 id={`funder-${f.id}-name`} className="text-[15px] font-semibold leading-snug">
                {f.name}
              </h3>
              <Pill tone={f.verified ? 'positive' : 'warning'}>
                {f.verified ? 'Fuente verificable' : 'Sin verificar'}
              </Pill>
              {!f.fit.eligible ? <Pill tone="negative">No elegible</Pill> : null}
            </div>
            <p className="mt-1 text-[12.5px] text-muted">
              {f.type} · {[f.country, f.region].filter(Boolean).join(' · ') || 'Cobertura sin dato'} · Confianza{' '}
              {f.fit.confidence.toLowerCase()}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Pill tone={fitTone(f.fit.score, f.fit.eligible)} large>
              {f.fit.score}/100
            </Pill>
            <Pill tone={statusTone(f.status)}>{STATUS_LABEL[f.status]}</Pill>
          </div>
        </div>

        {f.fit.blockers.length > 0 ? (
          <div className="rounded-md border border-border bg-raised px-3 py-2 text-[12.5px] leading-relaxed">
            <p className="font-medium text-negative">Requisitos duros incumplidos</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted">
              {f.fit.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div>
          <p className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-muted">
            Tesis de financiación
            <Pill tone={f.thesisBasis === 'declarada' ? 'neutral' : 'warning'}>
              {f.thesisBasis === 'declarada' ? 'Declarada en la fuente' : 'Inferida de la fuente'}
            </Pill>
          </p>
          <p className="mt-1 text-[13.5px] leading-relaxed">{f.thesis || 'Sin tesis registrada.'}</p>
        </div>

        <dl className="grid gap-x-6 gap-y-2 text-[12.5px] leading-relaxed sm:grid-cols-2">
          <div className="flex flex-wrap gap-x-1.5">
            <dt className="text-muted">Ticket:</dt>
            <dd className="font-medium">{formatTicket(f.ticket)}</dd>
          </div>
          <div className="flex flex-wrap gap-x-1.5">
            <dt className="text-muted">Plazo:</dt>
            <dd className={f.deadline ? 'font-medium' : 'text-muted'}>{f.deadline ?? 'Sin dato en la fuente'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted">Áreas priorizadas</dt>
            <dd className="mt-1">
              <Chips items={f.focusAreas} empty="Sin dato en la fuente" />
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-muted">Instrumentos</dt>
            <dd className="mt-1">
              <Chips items={f.instruments} empty="Sin dato en la fuente" />
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule pt-3">
          <label className="flex cursor-pointer items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--accent)]"
              checked={f.selected}
              disabled={disabled}
              onChange={(e) => patch((x) => void (x.selected = e.target.checked))}
            />
            Seleccionar para análisis profundo
          </label>
          <label className="flex items-center gap-2 text-[13px]">
            <span className="text-muted">Estado</span>
            <select
              className="select select-sm w-auto"
              value={f.status}
              disabled={disabled}
              aria-label={`Estado de ${f.name}`}
              onChange={(e) => {
                const next = e.target.value as FunderStatus;
                patch((x) => {
                  x.status = next;
                  if (next === 'descartado') {
                    if (!x.discardReason) x.discardReason = 'Marcado como descartado por el analista.';
                  } else {
                    x.discardReason = undefined;
                  }
                });
              }}
            >
              <option value="prioridad">Prioridad</option>
              <option value="evaluar">Evaluar</option>
              <option value="descartado">Descartado</option>
            </select>
          </label>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {f.website ? (
              <a
                href={f.website}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm"
              >
                <ExternalLink size={13} aria-hidden="true" />
                Sitio web
              </a>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls={detailsId}
            >
              {open ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
              {open ? 'Ocultar detalle' : 'Ver encaje, criterios y fuentes'}
            </Button>
          </div>
        </div>

        {f.status === 'descartado' && f.discardReason ? (
          <p className="-mt-1 text-[12px] text-muted">Motivo de descarte: {f.discardReason}</p>
        ) : null}

        {open ? (
          <div id={detailsId} className="flex flex-col gap-5 border-t border-rule pt-4">
            <div>
              <p className="label">Lectura del encaje</p>
              <p className="text-[13px] leading-relaxed">{f.fit.rationale || 'Sin justificación registrada.'}</p>
            </div>

            <div>
              <p className="label">Dimensiones de encaje</p>
              <ul className="flex flex-col divide-y divide-rule border-y border-rule">
                {f.fit.dimensions.map((d) => {
                  const weight = FIT_DIMENSION_BY_ID.get(d.id)?.weight ?? 0;
                  const barColor =
                    d.rating === 3
                      ? 'bg-positive'
                      : d.rating === 2
                        ? 'bg-accent'
                        : d.rating === 1
                          ? 'bg-warning'
                          : 'bg-active';
                  return (
                    <li
                      key={d.id}
                      className="grid gap-1.5 py-2.5 sm:grid-cols-[minmax(0,190px)_minmax(0,1fr)] sm:gap-4"
                    >
                      <div>
                        <p className="text-[12.5px] font-medium leading-snug">{d.label}</p>
                        <p className="mt-0.5 text-[11.5px] text-muted">
                          Peso {Math.round(weight * 100)} % · calificación {d.rating}/3
                        </p>
                      </div>
                      <div>
                        <div className="flex gap-1" aria-hidden="true">
                          {[0, 1, 2].map((i) => (
                            <span
                              key={i}
                              className={cn(
                                'h-1.5 flex-1 rounded-full',
                                i < d.rating ? barColor : 'bg-active',
                              )}
                            />
                          ))}
                        </div>
                        <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{d.note}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="label">Elegibilidad</p>
                <TextList items={f.eligibility} empty="Sin dato en la fuente" />
              </div>
              <div>
                <p className="label">Documentos exigidos</p>
                <TextList items={f.documents} empty="Sin dato en la fuente" />
              </div>
            </div>

            <div>
              <p className="label">Criterios de evaluación ({f.criteria.length})</p>
              {f.criteria.length === 0 ? (
                <p className="text-[12.5px] text-muted">Sin criterios registrados en la ficha.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {f.criteria.map((c) => (
                    <li key={c.id} className="rounded-md border border-border px-3 py-2">
                      <p className="flex flex-wrap items-center gap-2 text-[13px] font-medium">
                        {c.label}
                        <span className="text-[11.5px] font-normal text-muted">
                          Peso {Math.round(c.weight * 100)} %
                        </span>
                      </p>
                      <p className="mt-1 text-[12.5px] leading-relaxed">
                        <span className="text-muted">Exige:</span> {c.requirement}
                      </p>
                      <p className="mt-0.5 text-[12.5px] leading-relaxed">
                        <span className="text-muted">Evidencia requerida:</span> {c.evidenceRequired}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="label">Fuentes ({f.sources.length})</p>
              {f.sources.length === 0 ? (
                <p className="text-[12.5px] text-muted">Sin fuentes registradas.</p>
              ) : (
                <ul className="flex flex-col gap-1.5 text-[12.5px] leading-relaxed">
                  {f.sources.map((s) => (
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
              {f.website ? (
                <p className="mt-2 break-words text-[12px] text-muted">
                  Sitio oficial: <span className="text-text">{f.website}</span>
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
}
