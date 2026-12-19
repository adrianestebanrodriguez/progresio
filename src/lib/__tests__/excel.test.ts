import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { buildProjectWorkbook } from '../export/excel';
import { demoProject } from '../demo';

describe('buildProjectWorkbook', () => {
  it('genera un .xlsx válido con las doce hojas del expediente y financiación', async () => {
    const buffer = await buildProjectWorkbook(demoProject);
    expect(buffer.length).toBeGreaterThan(10_000);
    // Firma ZIP de un libro de Excel.
    expect(buffer.subarray(0, 2).toString('utf8')).toBe('PK');

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    expect(wb.worksheets.map((ws) => ws.name)).toEqual([
      'Resumen',
      'Alternativa',
      'Involucrados',
      'Árboles',
      'Marco lógico',
      'Actividades',
      'Cronograma',
      'Presupuesto',
      'Desembolso mensual',
      'Financiadores',
      'Conciliación',
      'DOFA',
    ]);

    const presupuesto = wb.getWorksheet('Presupuesto');
    expect(presupuesto).toBeDefined();
    const columnJ = presupuesto!.getColumn(10);
    const moneyValues: number[] = [];
    columnJ.eachCell((cell) => {
      if (typeof cell.value === 'number') moneyValues.push(cell.value);
    });
    // Debe incluir montos y el total del presupuesto de ejemplo.
    expect(moneyValues.length).toBeGreaterThan(20);
  });

  it('funciona con un proyecto vacío (sin etapas construidas)', async () => {
    const empty = structuredClone(demoProject);
    empty.alternatives = [];
    empty.selectedAlternativeId = null;
    empty.stakeholders = [];
    empty.problemTree = null;
    empty.objectiveTree = null;
    empty.logframe = null;
    empty.activities = [];
    empty.summary = null;
    empty.stage = 'brief';
    const buffer = await buildProjectWorkbook(empty);
    expect(buffer.subarray(0, 2).toString('utf8')).toBe('PK');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    expect(wb.worksheets).toHaveLength(12);
  });
});
