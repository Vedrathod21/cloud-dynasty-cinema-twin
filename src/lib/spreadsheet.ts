import ExcelJS from 'exceljs';
import type { AgentReport, ProductionProject } from './models.js';

// Cloud Dynasty palette
const CD_MIDNIGHT = 'FF080F1D';
const CD_IVORY = 'FFF4F3EF';
const CD_SILVER = 'FFD9E0E8';
const CD_GOLD = 'FFC8A96B';
const CD_PLATINUM = 'FFAAB7C8';
const CD_SURFACE = 'FF101827';

const thinBorder: Partial<ExcelJS.Borders> = {
  left: { style: 'thin', color: { argb: CD_PLATINUM } },
  right: { style: 'thin', color: { argb: CD_PLATINUM } },
  top: { style: 'thin', color: { argb: CD_PLATINUM } },
  bottom: { style: 'thin', color: { argb: CD_PLATINUM } },
};

function styleHeaderRow(ws: ExcelJS.Worksheet, rowNumber: number, cols: number): void {
  const row = ws.getRow(rowNumber);
  for (let col = 1; col <= cols; col++) {
    const cell = row.getCell(col);
    cell.font = { name: 'Calibri', bold: true, color: { argb: CD_IVORY }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CD_MIDNIGHT } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = thinBorder;
  }
}

export async function exportProjectToExcelBuffer(
  project: ProductionProject,
  agentReport: AgentReport | null,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Cloud Dynasty · Cinema Twin';
  wb.created = new Date();

  // ----- Overview -----
  const ws = wb.addWorksheet('Overview', { views: [{ showGridLines: false }] });
  ws.getCell('A1').value = 'CLOUD DYNASTY · CINEMA TWIN';
  ws.getCell('A1').font = { name: 'Calibri', bold: true, size: 16, color: { argb: CD_GOLD } };
  ws.getCell('A2').value = 'Production Digital Twin — Simulation Report';
  ws.getCell('A2').font = { name: 'Calibri', size: 12, color: { argb: CD_SILVER } };
  ws.getCell('A3').value = `Beyond Boundaries. Beyond Time.  |  ${project.created_at}`;
  ws.getCell('A3').font = { name: 'Calibri', size: 9, color: { argb: CD_PLATINUM } };

  ws.getCell('A5').value = 'Metric';
  ws.getCell('B5').value = 'Value';
  styleHeaderRow(ws, 5, 2);

  const overviewRows: Array<[string, string | number]> = [
    ['Project Title', project.title],
    ['Genre', project.genre],
    ['Target Runtime (min)', project.target_runtime_min],
    ['Resolution', project.resolution],
    ['AI Model Tier', project.ai_model_tier],
    ['Style Notes', project.style_notes || '—'],
    ['Scenes', project.scenes.length],
    ['Total Shots', project.scenes.reduce((a, s) => a + s.shots.length, 0)],
    ['Characters', project.characters.length],
    ['Total GPU Hours', project.total_gpu_hours],
    [
      'Total Budget (USD)',
      `$${project.total_budget.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    ],
    ['Estimated Calendar Days', project.total_estimated_days],
    ['Overall Difficulty (0-100)', project.overall_difficulty],
    ['Overall Continuity Risk (0-1)', project.overall_continuity_risk],
    ['Agent Risk Level', String(project.metadata.agent_risk_level ?? 'N/A')],
    ['Brand', project.brand],
    ['Version', project.version],
  ];

  overviewRows.forEach(([metric, value], idx) => {
    const r = idx + 6;
    ws.getCell(r, 1).value = metric;
    ws.getCell(r, 2).value = value;
    for (let c = 1; c <= 2; c++) {
      const cell = ws.getCell(r, c);
      cell.border = thinBorder;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CD_SURFACE } };
      cell.font = { color: { argb: CD_IVORY }, bold: c === 1 };
    }
  });

  if (agentReport) {
    ws.getCell('A24').value = 'Agent Executive Summary';
    ws.getCell('A24').font = { bold: true, size: 12, color: { argb: CD_GOLD } };
    ws.mergeCells('A25:F28');
    ws.getCell('A25').value = agentReport.executive_summary;
    ws.getCell('A25').alignment = { wrapText: true, vertical: 'top' };
    ws.getCell('A25').font = { color: { argb: CD_IVORY }, size: 10 };
    ws.getCell('A25').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CD_SURFACE } };
  }
  ws.getColumn(1).width = 32;
  ws.getColumn(2).width = 55;

  // ----- Scenes -----
  const ws2 = wb.addWorksheet('Scenes', { views: [{ showGridLines: false }] });
  const scHeaders = ['#', 'Title', 'Location', 'Time', 'Complexity', 'Shots', 'Runtime (s)', 'Risk Flags'];
  scHeaders.forEach((h, i) => {
    ws2.getCell(1, i + 1).value = h;
  });
  styleHeaderRow(ws2, 1, scHeaders.length);
  project.scenes.forEach((sc, idx) => {
    const r = idx + 2;
    const vals: Array<string | number> = [
      sc.number,
      sc.title,
      sc.location,
      sc.time_of_day,
      sc.complexity,
      sc.shots.length,
      Number(sc.estimated_runtime_sec.toFixed(1)),
      sc.risk_flags.length > 0 ? sc.risk_flags.join('; ') : '—',
    ];
    vals.forEach((v, c) => {
      const cell = ws2.getCell(r, c + 1);
      cell.value = v;
      cell.border = thinBorder;
      cell.font = { color: { argb: CD_IVORY } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CD_SURFACE } };
    });
  });
  for (let i = 1; i <= 8; i++) ws2.getColumn(i).width = 16;
  ws2.getColumn(2).width = 28;
  ws2.getColumn(8).width = 30;

  // ----- Shots -----
  const ws3 = wb.addWorksheet('Shots', { views: [{ showGridLines: false }] });
  const shHeaders = [
    'Scene',
    'Shot#',
    'Type',
    'Description',
    'Dur (s)',
    'Complexity',
    'VFX',
    'Dialogue',
    'Action',
    'Difficulty',
    'GPU-h',
    'Cont. Risk',
    'Gen Time (min)',
  ];
  shHeaders.forEach((h, i) => {
    ws3.getCell(1, i + 1).value = h;
  });
  styleHeaderRow(ws3, 1, shHeaders.length);
  let shotRow = 2;
  for (const sc of project.scenes) {
    for (const sh of sc.shots) {
      const vals: Array<string | number> = [
        sc.number,
        sh.shot_number,
        sh.shot_type,
        sh.description.slice(0, 60),
        sh.duration_sec,
        sh.complexity,
        sh.has_vfx ? 'Y' : 'N',
        sh.has_dialogue ? 'Y' : 'N',
        sh.has_action ? 'Y' : 'N',
        sh.difficulty_score,
        sh.estimated_gpu_hours,
        sh.continuity_risk,
        sh.estimated_gen_time_min,
      ];
      vals.forEach((v, c) => {
        const cell = ws3.getCell(shotRow, c + 1);
        cell.value = v;
        cell.border = thinBorder;
        cell.font = { color: { argb: CD_IVORY }, size: 9 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CD_SURFACE } };
      });
      shotRow++;
    }
  }
  for (let i = 1; i <= 13; i++) ws3.getColumn(i).width = 12;
  ws3.getColumn(4).width = 40;

  // ----- Budget -----
  const ws4 = wb.addWorksheet('Budget', { views: [{ showGridLines: false }] });
  const bHeaders = ['Category', 'Item', 'Qty', 'Unit Cost', 'Total (USD)', 'Notes', 'AI Compute?'];
  bHeaders.forEach((h, i) => {
    ws4.getCell(1, i + 1).value = h;
  });
  styleHeaderRow(ws4, 1, bHeaders.length);
  project.budget_lines.forEach((b, idx) => {
    const r = idx + 2;
    const vals: Array<string | number> = [
      b.category,
      b.item,
      b.quantity,
      b.unit_cost,
      b.total,
      b.notes,
      b.is_ai_compute ? 'Yes' : 'No',
    ];
    vals.forEach((v, c) => {
      const cell = ws4.getCell(r, c + 1);
      cell.value = v;
      cell.border = thinBorder;
      cell.font = { color: { argb: CD_IVORY } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CD_SURFACE } };
    });
  });
  const totalRow = project.budget_lines.length + 2;
  ws4.getCell(totalRow, 4).value = 'TOTAL';
  ws4.getCell(totalRow, 4).font = { bold: true, color: { argb: CD_GOLD } };
  ws4.getCell(totalRow, 5).value = project.total_budget;
  ws4.getCell(totalRow, 5).font = { bold: true, color: { argb: CD_GOLD } };
  for (let i = 1; i <= 7; i++) ws4.getColumn(i).width = 18;
  ws4.getColumn(2).width = 36;
  ws4.getColumn(6).width = 40;

  // ----- Timeline -----
  const ws5 = wb.addWorksheet('Timeline', { views: [{ showGridLines: false }] });
  const tHeaders = ['Phase', 'Start Day', 'Duration (days)', 'Dependencies', 'Notes'];
  tHeaders.forEach((h, i) => {
    ws5.getCell(1, i + 1).value = h;
  });
  styleHeaderRow(ws5, 1, tHeaders.length);
  project.timeline.forEach((t, idx) => {
    const r = idx + 2;
    const vals: Array<string | number> = [
      t.name,
      t.start_day,
      t.duration_days,
      t.dependencies.length > 0 ? t.dependencies.join(', ') : '—',
      t.notes,
    ];
    vals.forEach((v, c) => {
      const cell = ws5.getCell(r, c + 1);
      cell.value = v;
      cell.border = thinBorder;
      cell.font = { color: { argb: CD_IVORY } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CD_SURFACE } };
    });
  });
  for (let i = 1; i <= 5; i++) ws5.getColumn(i).width = 28;

  // ----- Agent Analysis -----
  const ws6 = wb.addWorksheet('Agent Analysis', { views: [{ showGridLines: false }] });
  ws6.getCell('A1').value = 'CINEMA TWIN AGENT REPORT';
  ws6.getCell('A1').font = { bold: true, size: 14, color: { argb: CD_GOLD } };
  if (agentReport) {
    ws6.getCell('A3').value = 'Executive Summary';
    ws6.getCell('A3').font = { bold: true, color: { argb: CD_SILVER } };
    ws6.mergeCells('A4:E7');
    ws6.getCell('A4').value = agentReport.executive_summary;
    ws6.getCell('A4').alignment = { wrapText: true, vertical: 'top' };
    ws6.getCell('A4').font = { color: { argb: CD_IVORY } };
    ws6.getCell('A4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CD_SURFACE } };

    ws6.getCell('A9').value = 'Overall Risk Level';
    ws6.getCell('A9').font = { bold: true, color: { argb: CD_SILVER } };
    ws6.getCell('B9').value = agentReport.overall_risk_level;
    ws6.getCell('B9').font = { bold: true, color: { argb: CD_GOLD } };

    ws6.getCell('A11').value = 'Recommendations';
    ws6.getCell('A11').font = { bold: true, color: { argb: CD_SILVER } };
    agentReport.recommendations.forEach((rec, i) => {
      const r = 12 + i;
      ws6.mergeCells(r, 1, r, 5);
      ws6.getCell(r, 1).value = `• ${rec}`;
      ws6.getCell(r, 1).alignment = { wrapText: true };
      ws6.getCell(r, 1).font = { color: { argb: CD_IVORY } };
    });

    const start = 12 + agentReport.recommendations.length + 2;
    ws6.getCell(start, 1).value = 'Priority Generation Order (top)';
    ws6.getCell(start, 1).font = { bold: true, color: { argb: CD_SILVER } };
    agentReport.priority_generation_order.slice(0, 10).forEach((prio, i) => {
      ws6.getCell(start + 1 + i, 1).value = prio;
      ws6.getCell(start + 1 + i, 1).font = { color: { argb: CD_IVORY } };
    });
  }
  ws6.getColumn(1).width = 100;

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}
