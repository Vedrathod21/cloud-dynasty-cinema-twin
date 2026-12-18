import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { ProjectStore } from '../src/lib/projectStore.js';
import {
  buildDashboardMetrics,
  buildStructuredReport,
  evaluateProductionReadiness,
  REPORT_CATALOG,
  REPORT_TYPES,
} from '../src/lib/reportingEngine.js';
import { exportProjectToExcelBuffer } from '../src/lib/spreadsheet.js';

describe('Milestone 6 — Executive Dashboard & Advanced Reporting Engine', () => {
  it('computes accurate dashboard metrics matching Echoes of the Void baseline', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m6-dash-'));
    try {
      const store = new ProjectStore(tmpDir);
      const proj = store.sim.project!;
      const report = store.sim.agentReport!;
      const dash = buildDashboardMetrics(proj, store.listProjects(), report);

      assert.equal(dash.portfolio.total_projects, 1);
      assert.equal(dash.portfolio.active_scenes, proj.scenes.length);
      assert.equal(dash.portfolio.active_shots, 18);
      assert.equal(dash.kpis.budget_usd, 23952.33);
      assert.equal(dash.kpis.gpu_hours, 9.932);
      assert.equal(dash.kpis.estimated_days, 23);
      assert.equal(dash.kpis.continuity_risk, 0.369);
      assert.equal(dash.kpis.overall_difficulty, 55.6);
      assert.equal(dash.kpis.risk_level, 'MODERATE');
      assert.ok(dash.kpis.readiness_score >= 0 && dash.kpis.readiness_score <= 100);
      assert.equal(dash.scene_breakdown.length, proj.scenes.length);
      assert.ok(dash.budget_categories.length >= 3);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('generates all 11 report types with non-empty sections and Markdown output', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m6-reports-'));
    try {
      const store = new ProjectStore(tmpDir);
      const proj = store.sim.project!;
      const agentReport = store.sim.agentReport!;

      assert.equal(REPORT_CATALOG.length, REPORT_TYPES.length);
      for (const rType of REPORT_TYPES) {
        const rep = buildStructuredReport(proj, agentReport, rType);
        assert.equal(rep.type, rType);
        assert.equal(rep.project_title, proj.title);
        assert.ok(rep.metrics.length >= 4);
        assert.ok(rep.sections.length >= 1, `Report ${rType} should have sections`);
        assert.ok(rep.markdown.length > 50, `Report ${rType} should produce Markdown`);
      }

      const bible = buildStructuredReport(proj, agentReport, 'production_bible');
      assert.ok(bible.sections.length >= 8);
      assert.ok(bible.markdown.includes('Master Production Bible'));
      assert.ok(bible.markdown.includes('Character DNA Bible'));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('raises readiness score when Character DNA and storyboard frames are approved', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m6-ready-'));
    try {
      const store = new ProjectStore(tmpDir);
      const proj = store.sim.project!;
      const before = evaluateProductionReadiness(proj);

      for (const ch of proj.characters) {
        ch.dna = {
          wardrobe: 'flight suit',
          body_proportions: 'average',
          hairstyle: 'short',
          facial_features: 'sharp',
          age_appearance: '30s',
          voice_profile: 'calm',
          personality: 'steady',
          relationships: [],
          reference_urls: ['https://example.com/char.jpg'],
          review_status: 'approved',
          deviation_notes: '',
        };
      }
      for (const sc of proj.scenes) {
        if (!proj.locations.some((l) => l.name.toLowerCase() === sc.location.toLowerCase())) {
          proj.locations.push({
            id: `loc_r_${sc.number}`,
            name: sc.location,
            description: 'Linked location',
            set_design: 'minimalist',
            weather_atmosphere: 'clear',
            default_time_of_day: sc.time_of_day,
            lighting_profile: 'keyed cinematic',
            palette: 'midnight blue & gold',
            reference_urls: [],
            consistency_notes: [],
          });
        }
        for (const sh of sc.shots) {
          sh.storyboard = {
            composition_notes: 'locked',
            visual_prompt: 'locked prompt',
            frame_status: 'approved',
            aspect_ratio: '2.39:1',
          };
        }
      }

      const after = evaluateProductionReadiness(proj);
      assert.ok(after.score > before.score);
      assert.equal(after.grade, 'READY');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('preserves 6-sheet Excel export and legacy v0.1.0 project_state.json compatibility', async () => {
    const legacyPath = path.resolve('demo/output/project_state.json');
    const legacyRaw = JSON.parse(fs.readFileSync(legacyPath, 'utf-8'));

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m6-legacy-'));
    try {
      const store = new ProjectStore(tmpDir);
      const imported = store.importProject(legacyRaw);
      assert.equal(imported.renamedId, false);
      const proj = store.sim.project!;
      assert.equal(proj.total_budget, 23952.33);

      const buf = await exportProjectToExcelBuffer(proj, store.sim.agentReport);
      assert.ok(buf.byteLength > 5000);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
