import { formatPct } from '../format';
import { formatRunDate, formatTicket, sourceHost } from '../funding/display';
import { FIT_DIMENSION_BY_ID } from '../funding/score';
import { improvementSectionLabel } from '../funding/sections';
import { slugify } from '../format';
import type { DofaItem, Funder, GapStatus, Project } from '../types';

function cell(text: string | number | null | undefined): string {
  const value = text === null || text === undefined || text === '' ? '—' : String(text);
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function bullet(items: string[], empty = 'Sin dato en la fuente.'): string[] {
  const clean = items.map((t) => t.trim()).filter(Boolean);
  if (clean.length === 0) return [`- ${empty}`];
  return clean.map((t) => `- ${t}`);
}

function itemBlock(item: DofaItem): string[] {
  const lines = [`- **${item.statement}** (prioridad ${item.priority.toLowerCase()})`];
  if (item.evidence) lines.push(`  - Evidencia: ${item.evidence}`);
  if (item.action) lines.push(`  - Acción sugerida: ${item.action}`);
  if (item.source) lines.push(`  - Fuente: ${item.source}`);
  return lines;
}

const GAP_LABEL: Record<GapStatus, string> = {
  cumple: 'Cumple',
  parcial: 'Parcial',
  'no cumple': 'No cumple',
  'sin evidencia': 'Sin evidencia',
};

function funderSection(funder: Funder, rank: number): string[] {
  const lines: string[] = [];
  lines.push(`### ${rank}. ${funder.name}`);
  lines.push('');
  lines.push(
    `${funder.type} · ${[funder.country, funder.region].filter(Boolean).join(' · ') || 'Cobertura sin dato'} · Encaje **${funder.fit.score}/100** · Estado **${funder.status}** · ${funder.verified ? 'Fuente verificable' : 'Sin verificar'} · Confianza ${funder.fit.confidence.toLowerCase()}`,
  );
  if (funder.website) lines.push(`Sitio web: ${funder.website}`);
  lines.push('');
  if (!funder.fit.eligible) {
    lines.push('**No elegible.** Requisitos duros incumplidos:');
    for (const b of funder.fit.blockers) lines.push(`- ${b}`);
    lines.push('');
  }
  lines.push(
    `**Tesis de financiación (${funder.thesisBasis === 'declarada' ? 'declarada en la fuente' : 'inferida de la fuente'}).** ${funder.thesis || 'Sin tesis registrada.'}`,
  );
  lines.push('');
  lines.push(`- **Ticket:** ${formatTicket(funder.ticket)}`);
  lines.push(`- **Plazo:** ${funder.deadline ?? 'Sin dato en la fuente'}`);
  lines.push(`- **Áreas priorizadas:** ${funder.focusAreas.length > 0 ? funder.focusAreas.join(', ') : 'Sin dato en la fuente'}`);
  lines.push(`- **Instrumentos:** ${funder.instruments.length > 0 ? funder.instruments.join(', ') : 'Sin dato en la fuente'}`);
  lines.push('');
  lines.push('**Lectura del encaje.**');
  lines.push('');
  lines.push(funder.fit.rationale || 'Sin justificación registrada.');
  lines.push('');
  lines.push('| Dimensión | Peso | Calificación | Nota |');
  lines.push('| --- | ---: | ---: | --- |');
  for (const dim of funder.fit.dimensions) {
    const weight = FIT_DIMENSION_BY_ID.get(dim.id)?.weight ?? 0;
    lines.push(`| ${cell(dim.label)} | ${Math.round(weight * 100)} % | ${dim.rating}/3 | ${cell(dim.note)} |`);
  }
  lines.push('');
  lines.push('**Elegibilidad.**');
  lines.push(...bullet(funder.eligibility));
  lines.push('');
  lines.push('**Documentos exigidos.**');
  lines.push(...bullet(funder.documents));
  lines.push('');
  lines.push(`**Criterios de evaluación (${funder.criteria.length}).**`);
  if (funder.criteria.length === 0) {
    lines.push('');
    lines.push('Sin criterios registrados en la ficha.');
  } else {
    for (const c of funder.criteria) {
      lines.push(`- **${c.label}** (peso ${Math.round(c.weight * 100)} %): exige ${c.requirement} · evidencia: ${c.evidenceRequired}`);
    }
  }
  lines.push('');
  lines.push(`**Fuentes (${funder.sources.length}).**`);
  if (funder.sources.length === 0) {
    lines.push('');
    lines.push('Sin fuentes registradas.');
  } else {
    for (const s of funder.sources) {
      lines.push(`- [${s.title || sourceHost(s.url)}](${s.url})${s.accessedAt ? ` — consultada ${formatRunDate(s.accessedAt)}` : ''}`);
    }
  }
  lines.push('');
  return lines;
}

/** Dossier de financiación en Markdown, listo para guardar o compartir. */
export function buildFundingMarkdown(project: Project): string {
  const funding = project.funding;
  const base = `/proyecto/${project.id}`;
  const lines: string[] = [];

  lines.push(`# Dossier de financiación · ${project.meta.title || 'Proyecto sin título'}`);
  lines.push('');
  const today = new Date().toISOString().slice(0, 10);
  lines.push(
    `${[project.meta.location, project.meta.sector].filter(Boolean).join(' · ') || 'Ubicación y sector por definir'} · Generado con Progresio el ${today}`,
  );
  lines.push('');

  lines.push('## 1. Resumen del radar');
  lines.push('');
  if (funding.funders.length === 0) {
    lines.push('_Aún no hay financiadores en el radar._');
    lines.push('');
  } else {
    lines.push(
      `Modo de búsqueda: **${funding.research.mode === 'web' ? 'búsqueda web con citas + catálogo curado' : 'catálogo curado'}** · Última ejecución: ${formatRunDate(funding.research.lastRunAt)}`,
    );
    lines.push('');
    const priority = funding.funders.filter((f) => f.status === 'prioridad').length;
    const eligible = funding.funders.filter((f) => f.fit.eligible).length;
    const verified = funding.funders.filter((f) => f.verified).length;
    lines.push(`- Financiadores evaluados: ${funding.funders.length}`);
    lines.push(`- Elegibles: ${eligible}`);
    lines.push(`- En prioridad: ${priority}`);
    lines.push(`- Con fuente verificable: ${verified}`);
    const types = funding.filters.types.length > 0 ? funding.filters.types.join(', ') : 'todos los tipos';
    lines.push(`- Filtros del radar: ${types} · cobertura ${funding.filters.geography} · ${funding.filters.onlyVerified ? 'solo fuentes verificables' : 'todas las fuentes'}`);
    lines.push('');
    lines.push('| # | Financiador | Tipo | Cobertura | Encaje | Estado | Elegible | Verificado |');
    lines.push('| ---: | --- | --- | --- | ---: | --- | --- | --- |');
    funding.funders.forEach((f, i) => {
      lines.push(
        `| ${i + 1} | ${cell(f.name)} | ${cell(f.type)} | ${cell([f.country, f.region].filter(Boolean).join(' · '))} | ${f.fit.score}/100 | ${cell(f.status)} | ${f.fit.eligible ? 'Sí' : 'No'} | ${f.verified ? 'Sí' : 'No'} |`,
      );
    });
    lines.push('');
    lines.push('> Radar exploratorio, no exhaustivo. Verifica la convocatoria vigente antes de aplicar. Los montos se muestran en su moneda original, sin conversión.');
    lines.push('');
  }

  lines.push('## 2. Perfiles de financiadores');
  lines.push('');
  if (funding.funders.length === 0) {
    lines.push('_Sin financiadores para perfilar._');
    lines.push('');
  } else {
    funding.funders.forEach((f, i) => lines.push(...funderSection(f, i + 1)));
  }

  lines.push('## 3. Conciliación del expediente');
  lines.push('');
  const reconciliation = funding.reconciliation;
  if (!reconciliation) {
    lines.push('_Aún no se ha ejecutado la conciliación del expediente._');
    lines.push('');
  } else {
    const gaps = reconciliation.byFunder.flatMap((bf) => bf.alignment);
    const cumple = gaps.filter((g) => g.status === 'cumple').length;
    const coverage = gaps.length > 0 ? cumple / gaps.length : 0;
    lines.push(`Actualizada el ${formatRunDate(reconciliation.lastRunAt)} · Cobertura ${formatPct(coverage, 0)} (${cumple} de ${gaps.length} criterios cumplen con evidencia).`);
    lines.push('');
    lines.push('> Solo propuestas: las mejoras sugeridas no modifican el expediente. Requieren revisión y edición humana en la sección enlazada.');
    lines.push('');

    if (reconciliation.quickWins.length > 0) {
      lines.push('### Mejoras rápidas');
      lines.push('');
      for (const w of reconciliation.quickWins) {
        const names = w.funderIds
          .map((id) => funding.funders.find((f) => f.id === id)?.name)
          .filter(Boolean)
          .join(', ');
        lines.push(
          `- **${improvementSectionLabel(w.section)}** · impacto ${w.impact.toLowerCase()} · esfuerzo ${w.effort.toLowerCase()}: ${w.action}${names ? ` (sirve a: ${names})` : ''}`,
        );
      }
      lines.push('');
    }

    if (reconciliation.missingEvidence.length > 0) {
      lines.push('### Evidencia faltante');
      lines.push('');
      reconciliation.missingEvidence.forEach((item, i) => lines.push(`${i + 1}. ${item}`));
      lines.push('');
    }

    for (const bf of reconciliation.byFunder) {
      const funder = funding.funders.find((f) => f.id === bf.funderId);
      lines.push(`### ${funder?.name ?? bf.funderId}`);
      lines.push('');
      if (funder) {
        lines.push(`${funder.type} · Encaje ${funder.fit.score}/100 · Estado ${funder.status}`);
        lines.push('');
      }
      lines.push(bf.tailoredSummary);
      lines.push('');
      if (bf.cofinancingNotes.length > 0) {
        lines.push('**Cofinanciamiento y contrapartida**');
        lines.push(...bullet(bf.cofinancingNotes));
        lines.push('');
      }
      for (const gap of bf.alignment) {
        lines.push(`#### ${gap.criterionLabel}`);
        lines.push('');
        lines.push(`- **Estado:** ${GAP_LABEL[gap.status]}`);
        if (gap.requirement) lines.push(`- **Requiere:** ${gap.requirement}`);
        lines.push(`- **Evidencia en el expediente:** ${gap.projectEvidence || '—'}`);
        lines.push(`- **Brecha:** ${gap.gap || 'Sin brecha: el criterio se cumple con la evidencia disponible.'}`);
        const imp = gap.improvement;
        if (imp.action || imp.suggestedText) {
          lines.push(
            `- **Mejora propuesta (no aplicada):** ${imp.action || '—'} · impacto ${imp.impact.toLowerCase()} · esfuerzo ${imp.effort.toLowerCase()} · sección ${improvementSectionLabel(imp.section)}`,
          );
          if (imp.suggestedText) lines.push(`  - Texto sugerido: ${imp.suggestedText}`);
        }
        lines.push('');
      }
    }
  }

  lines.push('## 4. DOFA de financiación');
  lines.push('');
  const dofa = funding.dofa;
  if (!dofa) {
    lines.push('_Aún no se ha generado la DOFA._');
    lines.push('');
  } else {
    if (dofa.lastRunAt) {
      lines.push(`Generada el ${formatRunDate(dofa.lastRunAt)}.`);
      lines.push('');
    }
    const blocks: Array<[string, DofaItem[]]> = [
      ['Fortalezas', dofa.strengths],
      ['Debilidades', dofa.weaknesses],
      ['Oportunidades', dofa.opportunities],
      ['Amenazas', dofa.threats],
    ];
    for (const [label, items] of blocks) {
      lines.push(`### ${label}`);
      lines.push('');
      if (items.length === 0) {
        lines.push('_Sin observaciones registradas._');
      } else {
        for (const item of items) lines.push(...itemBlock(item));
      }
      lines.push('');
    }

    if (dofa.strategies.length > 0) {
      lines.push('### Estrategias cruzadas');
      lines.push('');
      for (const s of dofa.strategies) {
        lines.push(`- **${s.type}:** ${s.statement}`);
        for (const a of s.actions) lines.push(`  - ${a}`);
      }
      lines.push('');
    }

    if (dofa.plan.length > 0) {
      lines.push('### Plan de acción 30 / 60 / 90 días');
      lines.push('');
      lines.push('| Horizonte | Acción | Responsable sugerido | Resultado esperado |');
      lines.push('| --- | --- | --- | --- |');
      for (const p of dofa.plan) {
        lines.push(`| ${cell(p.horizon)} | ${cell(p.action)} | ${cell(p.owner)} | ${cell(p.result)} |`);
      }
      lines.push('');
    }

    if (dofa.openQuestions.length > 0) {
      lines.push('### Preguntas abiertas para el analista');
      lines.push('');
      dofa.openQuestions.forEach((q, i) => lines.push(`${i + 1}. ${q}`));
      lines.push('');
    }
  }

  lines.push('## 5. Notas y limitaciones');
  lines.push('');
  lines.push('- Documento de apoyo para el analista; no reemplaza la revisión de las convocatorias ni el juicio profesional.');
  lines.push('- «Radar exploratorio, no exhaustivo. Verifica la convocatoria vigente antes de aplicar.»');
  lines.push('- Los montos de ticket se conservan en la moneda original reportada por la fuente; no se convierten divisas.');
  lines.push('- Las mejoras de conciliación son propuestas: no se aplicaron automáticamente al expediente.');
  lines.push('- Elaborado con Progresio. Enlace local del expediente: ' + base);
  lines.push('');
  lines.push('---');
  lines.push('');
  lines.push('Elaborado por: ______________________    Revisado por: ______________________    Aprobado por: ______________________');
  lines.push('');

  return lines.join('\n');
}

/** Descarga el dossier de financiación en Markdown. */
export function downloadFundingMarkdown(project: Project): void {
  const text = buildFundingMarkdown(project);
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugify(project.meta.title || 'proyecto')}-financiacion.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
