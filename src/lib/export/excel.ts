import ExcelJS from 'exceljs';
import { categoryLabel } from '../constants';
import { computeBudget, computeCoherence, computeSchedule, itemTotal } from '../budget';
import { currencyDecimals, formatDateLong, formatNumber, formatPct, monthRangeLabel } from '../format';
import { formatRunDate, formatTicket } from '../funding/display';
import { improvementSectionLabel } from '../funding/sections';
import type { Dofa, DofaItem, LogframeLevel, Project, TreeNode } from '../types';

const INK = 'FF131416';
const MUTED = 'FF5D5F60';
const ACCENT = 'FF1B6C80';
const HEADER_FILL = 'FFF4F6F8';
const ACCENT_FILL = 'FF1B6C80';
const RULE = 'FFE8EAEC';

type Worksheet = ExcelJS.Worksheet;
type Cell = ExcelJS.Cell;

function moneyFormat(project: Project): string {
  return currencyDecimals(project.meta.currency) > 0 ? '#,##0.00' : '#,##0';
}

function numberFormat(project: Project): string {
  void project;
  return '#,##0.##';
}

function styleTitle(ws: Worksheet, row: number, text: string, span: number): void {
  const r = ws.getRow(row);
  r.getCell(1).value = text;
  r.getCell(1).font = { name: 'Calibri', size: 16, bold: true, color: { argb: INK } };
  r.height = 24;
  if (span > 1) ws.mergeCells(row, 1, row, span);
}

function styleSubtitle(ws: Worksheet, row: number, text: string, span: number): void {
  const r = ws.getRow(row);
  r.getCell(1).value = text;
  r.getCell(1).font = { name: 'Calibri', size: 10.5, color: { argb: MUTED } };
  if (span > 1) ws.mergeCells(row, 1, row, span);
}

function styleSection(ws: Worksheet, row: number, text: string, span: number): void {
  const r = ws.getRow(row);
  r.height = 20;
  for (let c = 1; c <= span; c += 1) {
    const cell = r.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
    cell.border = { bottom: { style: 'thin', color: { argb: RULE } } };
  }
  const cell = r.getCell(1);
  cell.value = text;
  cell.font = { name: 'Calibri', size: 11.5, bold: true, color: { argb: INK } };
  if (span > 1) ws.mergeCells(row, 1, row, span);
}

function headerRow(ws: Worksheet, row: number, headers: string[]): void {
  const r = ws.getRow(row);
  r.height = 20;
  headers.forEach((h, i) => {
    const cell = r.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: MUTED } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
    cell.alignment = { vertical: 'bottom', wrapText: true };
    cell.border = { bottom: { style: 'thin', color: { argb: RULE } } };
  });
}

function bodyCell(cell: Cell, options: { bold?: boolean; num?: boolean; wrap?: boolean; muted?: boolean } = {}): void {
  cell.font = {
    name: 'Calibri',
    size: 10.5,
    bold: options.bold || false,
    color: { argb: options.muted ? MUTED : INK },
  };
  cell.alignment = { vertical: 'top', wrapText: options.wrap !== false, horizontal: options.num ? 'right' : 'left' };
  cell.border = { bottom: { style: 'hair', color: { argb: RULE } } };
}

function treeRows(nodes: TreeNode[]): Array<{ text: string; children: string }> {
  return nodes.map((n) => ({
    text: n.text,
    children: n.children
      .map((c) => c.text.trim())
      .filter(Boolean)
      .join(' · '),
  }));
}

function levelIndicators(level: LogframeLevel): string {
  return level.indicators
    .filter((i) => i.name.trim())
    .map((i) => {
      const parts: string[] = [];
      if (i.baseline.trim()) parts.push(`LB: ${i.baseline.trim()}`);
      if (i.target.trim()) parts.push(`Meta: ${i.target.trim()}`);
      return parts.length > 0 ? `${i.name} (${parts.join('; ')})` : i.name;
    })
    .join('\n');
}

function list(items: string[]): string {
  return items
    .map((t) => t.trim())
    .filter(Boolean)
    .join('\n');
}

export async function buildProjectWorkbook(project: Project): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Progresio';
  wb.lastModifiedBy = 'Progresio';
  wb.created = new Date();
  wb.modified = new Date();

  const money = moneyFormat(project);
  const currency = project.meta.currency;
  const components = project.logframe?.components ?? [];
  const budget = computeBudget({
    activities: project.activities,
    components,
    contingencyPct: project.budgetSettings.contingencyPct,
    startDate: project.meta.startDate,
  });
  const schedule = computeSchedule(project.activities, project.meta.startDate);
  const checks = computeCoherence(project);
  const selected = project.alternatives.find((a) => a.id === project.selectedAlternativeId) ?? null;
  const title = project.meta.title || 'Proyecto sin título';

  /* ------------------------------- Resumen ------------------------------- */

  const ws = wb.addWorksheet('Resumen', { views: [{ state: 'frozen', ySplit: 2, showGridLines: false }] });
  ws.columns = [{ width: 30 }, { width: 38 }, { width: 22 }, { width: 22 }];

  styleTitle(ws, 1, title, 4);
  styleSubtitle(
    ws,
    2,
    `Expediente de Marco Lógico · ${[project.meta.location, project.meta.sector].filter(Boolean).join(' · ') || 'Sin ubicación'} · Generado el ${formatDateLong(new Date().toISOString().slice(0, 10))}`,
    4,
  );

  let r = 4;
  styleSection(ws, r++, 'Ficha del proyecto', 4);
  const facts: Array<[string, string | number, boolean?]> = [
    ['Ubicación', project.meta.location || '—'],
    ['Población objetivo', project.meta.population || '—'],
    ['Organización ejecutora', project.meta.organization || '—'],
    ['Sector', project.meta.sector || '—'],
    ['Moneda', currency],
    ['Inicio del cronograma', formatDateLong(project.meta.startDate)],
    ['Duración', project.activities.length > 0 ? `${schedule.totalMonths} meses (${monthRangeLabel(project.meta.startDate, schedule.totalMonths)})` : '—'],
    ['Componentes', components.length],
    ['Actividades', project.activities.length],
    ['Partidas presupuestarias', budget.itemCount],
    ['Subtotal actividades', budget.subtotal, true],
    [`Imprevistos (${budget.contingencyPct} %)`, budget.contingency, true],
    ['Presupuesto total', budget.total, true],
  ];
  for (const [label, value, isMoney] of facts) {
    const row = ws.getRow(r++);
    bodyCell(row.getCell(1), { bold: true });
    row.getCell(1).value = label;
    bodyCell(row.getCell(2));
    row.getCell(2).value = value;
    if (isMoney) row.getCell(2).numFmt = money;
    ws.mergeCells(r - 1, 2, r - 1, 4);
  }

  r += 1;
  styleSection(ws, r++, 'Resumen ejecutivo', 4);
  if (project.summary) {
    const blocks: Array<[string, string]> = [
      ['Planteamiento del problema', project.summary.problemStatement],
      ['Justificación', project.summary.justification],
      ['Objetivo general', project.summary.generalObjective],
      ['Resultados esperados', project.summary.expectedResults.map((t, i) => `${i + 1}. ${t}`).join('\n')],
      ['Sostenibilidad', project.summary.sustainability],
      ['Riesgos y mitigación', project.summary.risks.map((t) => `• ${t}`).join('\n')],
    ];
    for (const [label, text] of blocks) {
      const row = ws.getRow(r++);
      bodyCell(row.getCell(1), { bold: true });
      row.getCell(1).value = label;
      bodyCell(row.getCell(2));
      row.getCell(2).value = text;
      ws.mergeCells(r - 1, 2, r - 1, 4);
    }
  } else {
    const row = ws.getRow(r++);
    bodyCell(row.getCell(1), { muted: true });
    row.getCell(1).value = 'El resumen ejecutivo aún no ha sido redactado.';
    ws.mergeCells(r - 1, 1, r - 1, 4);
  }

  r += 1;
  styleSection(ws, r++, 'Chequeo de coherencia', 4);
  headerRow(ws, r++, ['Verificación', 'Detalle', 'Estado', '']);
  for (const c of checks) {
    const row = ws.getRow(r++);
    bodyCell(row.getCell(1), { bold: true });
    row.getCell(1).value = c.label;
    bodyCell(row.getCell(2));
    row.getCell(2).value = c.detail;
    bodyCell(row.getCell(3));
    row.getCell(3).value = c.ok ? 'Cumple' : 'Por revisar';
    row.getCell(3).font = {
      name: 'Calibri',
      size: 10.5,
      bold: true,
      color: { argb: c.ok ? 'FF1E7B4F' : 'FF92400E' },
    };
  }

  /* ------------------------------ Alternativa ---------------------------- */

  const wa = wb.addWorksheet('Alternativa', { views: [{ showGridLines: false }] });
  wa.columns = [{ width: 30 }, { width: 96 }];
  styleTitle(wa, 1, 'Alternativa seleccionada', 2);
  if (selected) {
    styleSubtitle(wa, 2, 'Enfoque elegido para construir el expediente.', 2);
    const rows: Array<[string, string]> = [
      ['Título', selected.title],
      ['Enfoque', selected.approach],
      ['Resumen', selected.summary],
      ['Mecanismo de cambio', selected.mechanism],
      ['Población foco', selected.targetFocus],
      ['Acciones clave', selected.keyActions.map((t) => `• ${t}`).join('\n')],
      ['Cambio esperado', selected.expectedChange],
      ['Por qué es distinta', selected.whyDifferent],
      ['Novedad', selected.novelty],
      ['Riesgos', selected.risks.map((t) => `• ${t}`).join('\n')],
      ['Factibilidad', selected.feasibility],
      ['Nivel presupuestal', selected.estimatedBudgetLevel],
      ['Duración estimada', `${selected.estimatedDurationMonths} meses`],
      ['Tiempo a resultados', `${selected.timeToResultsMonths} meses`],
    ];
    let rowIdx = 4;
    for (const [label, text] of rows) {
      const row = wa.getRow(rowIdx++);
      bodyCell(row.getCell(1), { bold: true });
      row.getCell(1).value = label;
      bodyCell(row.getCell(2));
      row.getCell(2).value = text;
    }
  } else {
    styleSubtitle(wa, 3, 'No hay una alternativa seleccionada.', 2);
  }

  /* ------------------------------ Involucrados --------------------------- */

  const wi = wb.addWorksheet('Involucrados', { views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
  wi.columns = [{ width: 30 }, { width: 14 }, { width: 38 }, { width: 38 }, { width: 10 }, { width: 11 }, { width: 42 }];
  styleTitle(wi, 1, 'Matriz de involucrados', 7);
  styleSubtitle(wi, 2, `${project.stakeholders.length} actores identificados`, 7);
  headerRow(wi, 3, ['Actor', 'Tipo', 'Rol o relación con el problema', 'Expectativa o interés', 'Poder', 'Posición', 'Estrategia de participación']);
  for (const s of project.stakeholders) {
    const row = wi.addRow([s.name, s.type, s.role, s.expectation, s.power, s.position, s.strategy]);
    row.eachCell((cell) => bodyCell(cell));
    row.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
  }

  /* -------------------------------- Árboles ------------------------------ */

  const wt = wb.addWorksheet('Árboles', { views: [{ showGridLines: false }] });
  wt.columns = [{ width: 22 }, { width: 70 }, { width: 60 }];
  styleTitle(wt, 1, 'Árbol de problemas y árbol de soluciones', 3);
  styleSubtitle(wt, 2, 'Lectura de izquierda a derecha: causas → problema → efectos; medios → objetivo → fines.', 3);
  let tr = 4;
  styleSection(wt, tr++, 'Árbol de problemas', 3);
  headerRow(wt, tr++, ['Nivel', 'Planteamiento', 'Detalle de segundo nivel']);
  if (project.problemTree) {
    const central = wt.getRow(tr++);
    bodyCell(central.getCell(1), { bold: true });
    central.getCell(1).value = 'Problema central';
    bodyCell(central.getCell(2), { bold: true });
    central.getCell(2).value = project.problemTree.central;
    bodyCell(central.getCell(3));
    for (const c of treeRows(project.problemTree.causes)) {
      const row = wt.getRow(tr++);
      bodyCell(row.getCell(1), { bold: true, muted: true });
      row.getCell(1).value = 'Causa';
      bodyCell(row.getCell(2));
      row.getCell(2).value = c.text;
      bodyCell(row.getCell(3), { muted: true });
      row.getCell(3).value = c.children || '—';
    }
    for (const e of treeRows(project.problemTree.effects)) {
      const row = wt.getRow(tr++);
      bodyCell(row.getCell(1), { bold: true, muted: true });
      row.getCell(1).value = 'Efecto';
      bodyCell(row.getCell(2));
      row.getCell(2).value = e.text;
      bodyCell(row.getCell(3), { muted: true });
      row.getCell(3).value = e.children || '—';
    }
  }
  tr += 1;
  styleSection(wt, tr++, 'Árbol de soluciones', 3);
  headerRow(wt, tr++, ['Nivel', 'Planteamiento', 'Detalle de segundo nivel']);
  if (project.objectiveTree) {
    const central = wt.getRow(tr++);
    bodyCell(central.getCell(1), { bold: true });
    central.getCell(1).value = 'Objetivo central';
    bodyCell(central.getCell(2), { bold: true });
    central.getCell(2).value = project.objectiveTree.central;
    bodyCell(central.getCell(3));
    for (const m of treeRows(project.objectiveTree.means)) {
      const row = wt.getRow(tr++);
      bodyCell(row.getCell(1), { bold: true, muted: true });
      row.getCell(1).value = 'Medio';
      bodyCell(row.getCell(2));
      row.getCell(2).value = m.text;
      bodyCell(row.getCell(3), { muted: true });
      row.getCell(3).value = m.children || '—';
    }
    for (const f of treeRows(project.objectiveTree.ends)) {
      const row = wt.getRow(tr++);
      bodyCell(row.getCell(1), { bold: true, muted: true });
      row.getCell(1).value = 'Fin';
      bodyCell(row.getCell(2));
      row.getCell(2).value = f.text;
      bodyCell(row.getCell(3), { muted: true });
      row.getCell(3).value = f.children || '—';
    }
  }

  /* ----------------------------- Marco lógico ---------------------------- */

  const wl = wb.addWorksheet('Marco lógico', { views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
  wl.columns = [{ width: 12 }, { width: 46 }, { width: 38 }, { width: 34 }, { width: 38 }];
  styleTitle(wl, 1, 'Matriz de marco lógico', 5);
  styleSubtitle(wl, 2, title, 5);
  headerRow(wl, 3, ['Nivel', 'Resumen narrativo', 'Indicadores', 'Medios de verificación', 'Supuestos']);
  if (project.logframe) {
    const lf = project.logframe;
    const addLevel = (levelLabel: string, statement: string, level: LogframeLevel) => {
      const row = wl.addRow([
        levelLabel,
        statement,
        levelIndicators(level),
        list(level.meansOfVerification),
        list(level.assumptions),
      ]);
      row.eachCell((cell) => bodyCell(cell));
      row.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: ACCENT } };
      row.getCell(1).alignment = { vertical: 'top', wrapText: true };
    };
    addLevel('Fin', lf.fin.statement, lf.fin);
    addLevel('Propósito', lf.proposito.statement, lf.proposito);
    for (const c of lf.components) {
      const row = wl.addRow([
        c.code,
        c.statement.trim() ? `${c.name}\n${c.statement}` : c.name,
        levelIndicators(c),
        list(c.meansOfVerification),
        list(c.assumptions),
      ]);
      row.eachCell((cell) => bodyCell(cell));
      row.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: ACCENT } };
      row.getCell(1).alignment = { vertical: 'top', wrapText: true };
      row.getCell(2).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
    }
  }

  /* ------------------------------ Actividades ---------------------------- */

  const wact = wb.addWorksheet('Actividades', { views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
  wact.columns = [
    { width: 8 },
    { width: 26 },
    { width: 34 },
    { width: 46 },
    { width: 24 },
    { width: 40 },
    { width: 36 },
    { width: 9 },
    { width: 10 },
    { width: 9 },
    { width: 18 },
    { width: 16 },
  ];
  styleTitle(wact, 1, 'Actividades', 12);
  styleSubtitle(wact, 2, `${project.activities.length} actividades · ${schedule.totalMonths} meses de cronograma`, 12);
  headerRow(wact, 3, [
    'Código',
    'Componente',
    'Actividad',
    'Descripción',
    'Responsable',
    'Indicadores de resultado',
    'Supuestos',
    'Inicio (mes)',
    'Duración (meses)',
    'Fin (mes)',
    'Periodo',
    'Costo total',
  ]);
  for (const a of project.activities) {
    const comp = components.find((c) => c.id === a.componentId);
    const start = schedule.months[Math.max(0, Math.min(schedule.months.length - 1, a.startMonth - 1))];
    const end = schedule.months[Math.max(0, Math.min(schedule.months.length - 1, a.startMonth + a.durationMonths - 2))];
    const row = wact.addRow([
      a.code,
      comp ? `${comp.code} · ${comp.name}` : 'Sin componente',
      a.name,
      a.description,
      a.responsible,
      list(a.resultIndicators),
      list(a.assumptions),
      a.startMonth,
      a.durationMonths,
      a.startMonth + a.durationMonths - 1,
      start && end ? `${start.label} – ${end.label}` : '—',
      a.budgetItems.reduce((s, i) => s + itemTotal(i), 0),
    ]);
    row.eachCell((cell) => bodyCell(cell));
    row.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
    row.getCell(3).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
    for (const col of [8, 9, 10, 12]) {
      row.getCell(col).alignment = { vertical: 'top', horizontal: 'right' };
    }
    row.getCell(12).numFmt = money;
  }
  const totalRow = wact.addRow([
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'Subtotal actividades',
    budget.subtotal,
  ]);
  totalRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
    cell.border = { top: { style: 'thin', color: { argb: RULE } } };
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
  });
  totalRow.getCell(12).numFmt = money;
  totalRow.getCell(12).alignment = { horizontal: 'right' };

  /* ------------------------------- Cronograma ---------------------------- */

  const wc = wb.addWorksheet('Cronograma', { views: [{ state: 'frozen', xSplit: 4, ySplit: 3, showGridLines: false }] });
  wc.columns = [
    { width: 8 },
    { width: 40 },
    { width: 8 },
    { width: 9 },
    ...schedule.months.map((m) => ({ width: 5.5 })),
  ];
  styleTitle(wc, 1, 'Cronograma', 4 + schedule.months.length);
  styleSubtitle(wc, 2, `${monthRangeLabel(project.meta.startDate, schedule.totalMonths)} · ${schedule.totalMonths} meses`, 4 + schedule.months.length);
  headerRow(wc, 3, ['Código', 'Actividad', 'Inicio', 'Dur.', ...schedule.months.map((m) => `${m.index}\n${m.short}`)]);
  for (const a of project.activities) {
    const start = Math.max(1, Math.round(a.startMonth) || 1);
    const end = start + Math.max(1, Math.round(a.durationMonths) || 1) - 1;
    const row = wc.addRow([
      a.code,
      a.name,
      a.startMonth,
      a.durationMonths,
      ...schedule.months.map((m) => (m.index >= start && m.index <= end ? '' : null)),
    ]);
    const cells: Cell[] = [];
    for (let col = 1; col <= 4; col += 1) cells.push(row.getCell(col));
    row.eachCell({ includeEmpty: false }, (cell) => cells.push(cell));
    for (let col = 1; col <= 4; col += 1) {
      const cell = row.getCell(col);
      bodyCell(cell, { bold: col <= 2 });
      cell.alignment = { vertical: 'middle', horizontal: col >= 3 ? 'right' : 'left', wrapText: false };
    }
    schedule.months.forEach((m, idx) => {
      const cell = row.getCell(5 + idx);
      cell.border = { left: { style: 'hair', color: { argb: RULE } }, bottom: { style: 'hair', color: { argb: RULE } } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      if (m.index >= start && m.index <= end) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ACCENT_FILL } };
      }
    });
    row.height = 18;
  }

  /* ------------------------------- Presupuesto --------------------------- */

  const wp = wb.addWorksheet('Presupuesto', { views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
  wp.columns = [
    { width: 26 },
    { width: 9 },
    { width: 30 },
    { width: 16 },
    { width: 40 },
    { width: 11 },
    { width: 10 },
    { width: 9 },
    { width: 15 },
    { width: 16 },
  ];
  styleTitle(wp, 1, 'Presupuesto', 10);
  styleSubtitle(
    wp,
    2,
    `Total ${currency} ${formatNumber(budget.total, currencyDecimals(currency))} · Cada partida = cantidad × meses de uso × costo mensual`,
    10,
  );
  headerRow(wp, 3, [
    'Componente',
    'Cód.',
    'Actividad',
    'Categoría',
    'Descripción',
    'Unidad',
    'Cantidad',
    'Meses',
    'Costo / mes',
    'Total',
  ]);

  const addSummaryRow = (label: string, value?: number, bold = false) => {
    const row = wp.addRow([label, '', '', '', '', '', '', '', '', value ?? null]);
    for (let c = 1; c <= 10; c += 1) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
      cell.border = { top: { style: 'thin', color: { argb: RULE } } };
      cell.font = { name: 'Calibri', size: 10.5, bold, color: { argb: INK } };
    }
    wp.mergeCells(row.number, 1, row.number, 9);
    row.getCell(10).numFmt = money;
    row.getCell(10).alignment = { horizontal: 'right' };
  };

  for (const group of budget.components) {
    if (group.activities.length === 0) continue;
    styleSection(wp, wp.rowCount + 1, `${group.code} · ${group.name || 'Componente sin nombre'}`, 10);
    for (const { activity, items, subtotal } of group.activities) {
      if (items.length === 0) continue;
      for (const { item, total } of items) {
        const row = wp.addRow([
          `${group.code} · ${group.name}`,
          activity.code,
          activity.name,
          categoryLabel(item.category),
          item.description,
          item.unit,
          item.quantity,
          item.months,
          item.monthlyCost,
          total,
        ]);
        row.eachCell((cell) => bodyCell(cell));
        for (const col of [7, 8, 9, 10]) {
          row.getCell(col).alignment = { vertical: 'top', horizontal: 'right' };
        }
        row.getCell(7).numFmt = numberFormat(project);
        row.getCell(8).numFmt = '0';
        row.getCell(9).numFmt = money;
        row.getCell(10).numFmt = money;
      }
      const sub = wp.addRow(['', activity.code, `Subtotal ${activity.code} · ${activity.name}`, '', '', '', '', '', '', subtotal]);
      wp.mergeCells(sub.number, 3, sub.number, 9);
      sub.getCell(3).font = { name: 'Calibri', size: 10.5, bold: true, italic: true, color: { argb: MUTED } };
      sub.getCell(10).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
      sub.getCell(10).numFmt = money;
      sub.getCell(10).alignment = { horizontal: 'right' };
      for (let c = 1; c <= 10; c += 1) {
        sub.getCell(c).border = { bottom: { style: 'thin', color: { argb: RULE } } };
      }
    }
  }
  if (budget.itemCount === 0) {
    const row = wp.addRow(['Sin partidas presupuestarias.']);
    bodyCell(row.getCell(1), { muted: true });
    wp.mergeCells(row.number, 1, row.number, 10);
  }
  addSummaryRow('Subtotal actividades', budget.subtotal, true);
  addSummaryRow(`Imprevistos (${budget.contingencyPct} %)`, budget.contingency, false);
  addSummaryRow('TOTAL', budget.total, true);

  // Tabla resumen por categoría
  const rStart = wp.rowCount + 2;
  styleSection(wp, rStart, 'Resumen por categoría', 10);
  headerRow(wp, rStart + 1, ['Categoría', 'Subtotal', 'Participación', '', '', '', '', '', '', '']);
  wp.mergeCells(rStart + 1, 1, rStart + 1, 8);
  wp.mergeCells(rStart + 1, 9, rStart + 1, 10);
  let cr = rStart + 2;
  for (const c of budget.categories) {
    const row = wp.getRow(cr++);
    row.getCell(1).value = `${c.label} — ${currency} ${formatNumber(c.subtotal, currencyDecimals(currency))}`;
    wp.mergeCells(cr - 1, 1, cr - 1, 8);
    bodyCell(row.getCell(1));
    row.getCell(9).value = c.share;
    row.getCell(9).numFmt = '0.0%';
    bodyCell(row.getCell(9), { num: true });
    wp.mergeCells(cr - 1, 9, cr - 1, 10);
  }

  /* --------------------------- Desembolso mensual ------------------------ */

  const wm = wb.addWorksheet('Desembolso mensual', { views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
  wm.columns = [{ width: 8 }, { width: 16 }, { width: 20 }, { width: 20 }, { width: 14 }];
  styleTitle(wm, 1, 'Desembolso mensual estimado', 5);
  styleSubtitle(wm, 2, 'Reparto lineal de cada partida entre los meses de su actividad.', 5);
  headerRow(wm, 3, ['Mes', 'Periodo', 'Desembolso', 'Acumulado', '% del subtotal']);
  for (const m of budget.monthly) {
    const row = wm.addRow([m.index, m.label, m.amount, m.cumulative, budget.subtotal > 0 ? m.amount / budget.subtotal : 0]);
    row.eachCell((cell) => bodyCell(cell));
    row.getCell(3).numFmt = money;
    row.getCell(4).numFmt = money;
    row.getCell(5).numFmt = '0.0%';
    for (const col of [1, 3, 4, 5]) row.getCell(col).alignment = { horizontal: 'right' };
  }
  if (budget.monthly.length > 0) {
    const row = wm.addRow(['', 'Total desembolsado', budget.subtotal, '', 1]);
    for (let c = 1; c <= 5; c += 1) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
      cell.border = { top: { style: 'thin', color: { argb: RULE } } };
      cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
    }
    row.getCell(3).numFmt = money;
    row.getCell(5).numFmt = '0%';
    row.getCell(3).alignment = { horizontal: 'right' };
    row.getCell(5).alignment = { horizontal: 'right' };
  }

  /* ----------------------------- Financiadores --------------------------- */

  const funding = project.funding;
  const wf = wb.addWorksheet('Financiadores', { views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
  wf.columns = [
    { width: 5 },
    { width: 34 },
    { width: 18 },
    { width: 16 },
    { width: 22 },
    { width: 9 },
    { width: 12 },
    { width: 9 },
    { width: 10 },
    { width: 10 },
    { width: 48 },
    { width: 12 },
    { width: 30 },
    { width: 26 },
    { width: 22 },
    { width: 10 },
    { width: 24 },
    { width: 36 },
    { width: 30 },
    { width: 48 },
    { width: 48 },
    { width: 30 },
  ];
  styleTitle(wf, 1, 'Radar de financiadores', 22);
  styleSubtitle(
    wf,
    2,
    funding.funders.length === 0
      ? 'Aún no hay financiadores en el radar.'
      : `${funding.funders.length} financiadores · ${funding.research.mode === 'web' ? 'búsqueda web con citas + catálogo curado' : 'catálogo curado'}${funding.research.lastRunAt ? ` · última búsqueda ${formatRunDate(funding.research.lastRunAt)}` : ''} · Encaje calculado en código (0–100) · Montos en su moneda original, sin conversión`,
    22,
  );
  if (funding.funders.length > 0) {
    headerRow(wf, 3, [
      '#',
      'Financiador',
      'Tipo',
      'País',
      'Región / cobertura',
      'Encaje',
      'Estado',
      'Elegible',
      'Verificado',
      'Confianza',
      'Tesis de financiación',
      'Base de la tesis',
      'Áreas priorizadas',
      'Instrumentos',
      'Ticket',
      'Moneda ticket',
      'Plazo',
      'Requisitos de elegibilidad',
      'Documentos exigidos',
      'Criterios de evaluación',
      'Fuentes',
      'Sitio web',
    ]);
    funding.funders.forEach((f, i) => {
      const row = wf.addRow([
        i + 1,
        f.name,
        f.type,
        f.country || '—',
        f.region || '—',
        f.fit.score,
        f.status === 'prioridad' ? 'Prioridad' : f.status === 'evaluar' ? 'Evaluar' : 'Descartado',
        f.fit.eligible ? 'Sí' : 'No',
        f.verified ? 'Sí' : 'No',
        f.fit.confidence,
        f.thesis,
        f.thesisBasis === 'declarada' ? 'Declarada en la fuente' : 'Inferida de la fuente',
        f.focusAreas.join('\n'),
        f.instruments.join('\n'),
        formatTicket(f.ticket),
        f.ticket.currency || '—',
        f.deadline ?? 'Sin dato en la fuente',
        list(f.eligibility),
        list(f.documents),
        f.criteria
          .map(
            (c) =>
              `${c.label} (${Math.round(c.weight * 100)} %): ${c.requirement} — Evidencia: ${c.evidenceRequired}`,
          )
          .join('\n'),
        f.sources.map((s) => `${s.title || s.url}\n${s.url}${s.accessedAt ? ` · consultada ${formatRunDate(s.accessedAt)}` : ''}`).join('\n'),
        f.website || '—',
      ]);
      row.eachCell((cell) => bodyCell(cell));
      row.getCell(1).alignment = { vertical: 'top', horizontal: 'right' };
      row.getCell(1).font = { name: 'Calibri', size: 10.5, color: { argb: MUTED } };
      for (const col of [2, 6]) {
        row.getCell(col).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
      }
      row.getCell(6).alignment = { vertical: 'top', horizontal: 'right' };
      row.getCell(7).font = {
        name: 'Calibri',
        size: 10.5,
        bold: true,
        color: { argb: f.status === 'prioridad' ? 'FF1E7B4F' : f.status === 'descartado' ? 'FFC4242A' : 'FF92400E' },
      };
    });
  }

  /* ------------------------------ Conciliación --------------------------- */

  const wr = wb.addWorksheet('Conciliación', { views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
  wr.columns = [
    { width: 32 },
    { width: 34 },
    { width: 34 },
    { width: 44 },
    { width: 14 },
    { width: 38 },
    { width: 44 },
    { width: 22 },
    { width: 48 },
    { width: 12 },
    { width: 12 },
  ];
  styleTitle(wr, 1, 'Conciliación del expediente', 11);
  const reconciliation = funding.reconciliation;
  if (!reconciliation) {
    styleSubtitle(wr, 2, 'Aún no se ha ejecutado la conciliación del expediente.', 11);
  } else {
    const allGaps = reconciliation.byFunder.flatMap((bf) => bf.alignment);
    const cumple = allGaps.filter((g) => g.status === 'cumple').length;
    const coverage = allGaps.length > 0 ? cumple / allGaps.length : 0;
    styleSubtitle(
      wr,
      2,
      `Actualizada el ${formatRunDate(reconciliation.lastRunAt)} · Cobertura ${formatPct(coverage, 0)} (${cumple} de ${allGaps.length} criterios cumplen con evidencia) · Solo propuestas: las mejoras no modifican el expediente y requieren revisión humana`,
      11,
    );
    headerRow(wr, 3, [
      'Financiador',
      'Criterio',
      'Requisito',
      'Evidencia en el expediente',
      'Estado',
      'Brecha',
      'Mejora propuesta (no aplicada)',
      'Sección sugerida',
      'Texto sugerido',
      'Impacto',
      'Esfuerzo',
    ]);
    for (const bf of reconciliation.byFunder) {
      const funder = funding.funders.find((f) => f.id === bf.funderId);
      for (const gap of bf.alignment) {
        const row = wr.addRow([
          funder?.name ?? bf.funderId,
          gap.criterionLabel,
          gap.requirement,
          gap.projectEvidence,
          gap.status === 'cumple'
            ? 'Cumple'
            : gap.status === 'parcial'
              ? 'Parcial'
              : gap.status === 'no cumple'
                ? 'No cumple'
                : 'Sin evidencia',
          gap.gap,
          gap.improvement.action,
          improvementSectionLabel(gap.improvement.section),
          gap.improvement.suggestedText,
          gap.improvement.impact,
          gap.improvement.effort,
        ]);
        row.eachCell((cell) => bodyCell(cell));
        row.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
        row.getCell(2).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
      }
    }

    let rr = wr.rowCount + 2;
    styleSection(wr, rr++, 'Mejoras rápidas', 11);
    headerRow(wr, rr++, ['Acción', 'Sección sugerida', 'Impacto', 'Esfuerzo', 'Sirve a', '', '', '', '', '', '']);
    for (const w of reconciliation.quickWins) {
      const names = w.funderIds
        .map((id) => funding.funders.find((f) => f.id === id)?.name)
        .filter(Boolean)
        .join(', ');
      const row = wr.getRow(rr++);
      row.getCell(1).value = w.action;
      row.getCell(2).value = improvementSectionLabel(w.section);
      row.getCell(3).value = w.impact;
      row.getCell(4).value = w.effort;
      row.getCell(5).value = names || 'Varios financiadores';
      for (let c = 1; c <= 5; c += 1) bodyCell(row.getCell(c));
      wr.mergeCells(row.number, 5, row.number, 11);
    }

    if (reconciliation.missingEvidence.length > 0) {
      rr += 1;
      styleSection(wr, rr++, 'Evidencia faltante', 11);
      reconciliation.missingEvidence.forEach((item, i) => {
        const row = wr.getRow(rr++);
        row.getCell(1).value = `${i + 1}. ${item}`;
        bodyCell(row.getCell(1));
        wr.mergeCells(row.number, 1, row.number, 11);
      });
    }
  }

  /* --------------------------------- DOFA -------------------------------- */

  const wd = wb.addWorksheet('DOFA', { views: [{ showGridLines: false }] });
  wd.columns = [{ width: 22 }, { width: 46 }, { width: 46 }, { width: 42 }];
  styleTitle(wd, 1, 'DOFA de financiación', 4);
  const dofa: Dofa | null = funding.dofa;
  if (!dofa) {
    styleSubtitle(wd, 2, 'Aún no se ha generado la DOFA.', 4);
  } else {
    styleSubtitle(
      wd,
      2,
      dofa.lastRunAt
        ? `Generada el ${formatRunDate(dofa.lastRunAt)} · Insumo para el analista: las acciones y el plan son recomendaciones sujetas a revisión humana`
        : 'Insumo para el analista: las acciones y el plan son recomendaciones sujetas a revisión humana',
      4,
    );
    let dr = 4;
    styleSection(wd, dr++, 'Matriz DOFA', 4);
    headerRow(wd, dr++, ['Fortalezas (F)', 'Debilidades (D)', 'Oportunidades (O)', 'Amenazas (A)']);
    const quadrants: DofaItem[][] = [dofa.strengths, dofa.weaknesses, dofa.opportunities, dofa.threats];
    const maxRows = Math.max(1, ...quadrants.map((q) => q.length));
    for (let i = 0; i < maxRows; i += 1) {
      const cells = quadrants.map((q) => {
        const item = q[i];
        if (!item) return '';
        return [
          `• ${item.statement}`,
          `Evidencia: ${item.evidence}`,
          `Acción sugerida: ${item.action}`,
          `Prioridad: ${item.priority}${item.source ? ` · Fuente: ${item.source}` : ''}`,
        ].join('\n');
      });
      const row = wd.addRow(cells);
      row.eachCell((cell) => bodyCell(cell));
    }

    dr = wd.rowCount + 2;
    styleSection(wd, dr++, 'Estrategias cruzadas', 4);
    headerRow(wd, dr++, ['Tipo', 'Estrategia', 'Acciones', '']);
    wd.mergeCells(dr - 1, 3, dr - 1, 4);
    for (const s of dofa.strategies) {
      const row = wd.getRow(dr++);
      row.getCell(1).value = s.type;
      row.getCell(2).value = s.statement;
      row.getCell(3).value = s.actions.map((a) => `• ${a}`).join('\n');
      for (let c = 1; c <= 4; c += 1) bodyCell(row.getCell(c));
      row.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: ACCENT } };
      wd.mergeCells(row.number, 3, row.number, 4);
    }

    dr += 1;
    styleSection(wd, dr++, 'Plan de acción 30 / 60 / 90 días', 4);
    headerRow(wd, dr++, ['Horizonte', 'Acción', 'Responsable sugerido', 'Resultado esperado']);
    for (const p of dofa.plan) {
      const row = wd.addRow([p.horizon, p.action, p.owner, p.result]);
      row.eachCell((cell) => bodyCell(cell));
      row.getCell(1).font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: INK } };
    }

    if (dofa.openQuestions.length > 0) {
      dr = wd.rowCount + 2;
      styleSection(wd, dr++, 'Preguntas abiertas para el analista', 4);
      dofa.openQuestions.forEach((q, i) => {
        const row = wd.getRow(dr++);
        row.getCell(1).value = `${i + 1}. ${q}`;
        bodyCell(row.getCell(1));
        wd.mergeCells(row.number, 1, row.number, 4);
      });
    }
  }

  // Anchos y ajustes de impresión
  for (const sheet of [ws, wa, wi, wt, wl, wact, wc, wp, wm, wf, wr, wd]) {
    sheet.pageSetup = {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    };
    sheet.properties.defaultRowHeight = 16;
  }
  ws.pageSetup.orientation = 'portrait';
  wa.pageSetup.orientation = 'portrait';

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}
