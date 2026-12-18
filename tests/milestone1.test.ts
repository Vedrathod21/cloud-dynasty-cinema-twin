import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { ProjectStore, ProjectStoreError } from '../src/lib/projectStore.js';
import { migrateProjectJson, MigrationValidationError } from '../src/lib/migration.js';
import { estimateTimeline } from '../src/lib/compute.js';
import { createDefaultProject } from '../src/lib/models.js';
import { ProductionSimulator } from '../src/lib/simulator.js';
import { buildSampleProject } from '../src/lib/demoProject.js';
import { exportProjectToExcelBuffer } from '../src/lib/spreadsheet.js';
import { askLlmAgent, auditProjectWithLlm, GeminiConfigError } from '../src/lib/llmAgent.js';

function makeTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'cinematwin-m1-'));
}

test('multi-project CRUD persists to disk across reloads', () => {
  const dir = makeTempDir();
  try {
    const store1 = new ProjectStore(dir);
    assert.equal(store1.listProjects().length, 1);
    const demoId = store1.getStatePayload().activeProjectId;

    const second = store1.createProject({
      title: 'Solaris Drift',
      genre: 'drama',
      target_runtime_min: 14,
      resolution: '4k',
      ai_model_tier: 'ultra',
    });
    assert.equal(store1.listProjects().length, 2);

    const copy = store1.duplicateProject(second.id);
    assert.equal(store1.listProjects().length, 3);
    assert.ok(copy.title.includes('(Copy)'));

    store1.selectProject(demoId);
    assert.equal(store1.getStatePayload().activeProjectId, demoId);

    // Reload from disk to verify persistence
    const store2 = new ProjectStore(dir);
    assert.equal(store2.listProjects().length, 3);
    assert.equal(store2.getStatePayload().activeProjectId, demoId);

    // Delete non-active projects until 1 remains, then guard prevents deleting last
    store2.deleteProject(copy.id);
    store2.deleteProject(second.id);
    assert.equal(store2.listProjects().length, 1);
    assert.throws(() => store2.deleteProject(demoId), ProjectStoreError);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('backward-compatible import of legacy demo/output/project_state.json preserves original IDs', () => {
  const legacyPath = path.resolve(process.cwd(), 'demo', 'output', 'project_state.json');
  const rawJson = JSON.parse(fs.readFileSync(legacyPath, 'utf-8'));

  const migrated = migrateProjectJson(rawJson);
  assert.equal(migrated.id, rawJson.id);
  assert.equal(migrated.title, 'Echoes of the Void');
  assert.equal(migrated.scenes.length, 5);
  assert.equal(migrated.scenes[0].id, rawJson.scenes[0].id);
  assert.equal(migrated.scenes[0].shots[0].id, rawJson.scenes[0].shots[0].id);
  assert.equal(migrated.metadata.migrated_from_version, '0.1.0');

  const dir = makeTempDir();
  try {
    const store = new ProjectStore(dir);
    const imported = store.importProject(rawJson);
    // Same ID preserved since seeded demo has a freshly generated proj_* id
    assert.equal(imported.project.id, rawJson.id);
    assert.equal(imported.renamedId, false);
    assert.equal(imported.project.total_budget, 23952.33);
    assert.equal(imported.project.total_gpu_hours, 9.932);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('corrupted or invalid project JSON is cleanly rejected', () => {
  assert.throws(() => migrateProjectJson(null), MigrationValidationError);
  assert.throws(() => migrateProjectJson([]), MigrationValidationError);
  assert.throws(() => migrateProjectJson({ title: '' }), MigrationValidationError);
  assert.throws(
    () =>
      migrateProjectJson({
        id: 'bad id with spaces!!',
        title: 'Test',
        genre: 'sci-fi',
        target_runtime_min: -5,
      }),
    MigrationValidationError,
  );
});

test('backup export and restore round-trips all projects', () => {
  const dir = makeTempDir();
  try {
    const store = new ProjectStore(dir);
    store.createProject({ title: 'Neon Rain', genre: 'thriller', target_runtime_min: 9 });
    const bundle = store.exportBackupBundle();
    assert.equal(bundle.format, 'cloud-dynasty-cinema-twin-backup');
    assert.equal(bundle.projects.length, 2);

    const dir2 = makeTempDir();
    try {
      const target = new ProjectStore(dir2);
      const res = target.restoreBackupBundle(bundle);
      assert.equal(res.restoredCount, 2);
      assert.ok(target.listProjects().some((p) => p.title === 'Neon Rain'));
    } finally {
      fs.rmSync(dir2, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('timeline phases have zero floating-point drift when genDays exceeds 5', () => {
  const proj = createDefaultProject({ total_gpu_hours: 113.7 });
  const phases = estimateTimeline(proj);
  for (let i = 1; i < phases.length; i++) {
    const prev = phases[i - 1];
    const curr = phases[i];
    const expectedStart = Number((prev.start_day + prev.duration_days).toFixed(1));
    assert.equal(curr.start_day, expectedStart);
  }
});

test('excel export buffer contains all 6 Cloud Dynasty sheets', async () => {
  const sim = new ProductionSimulator();
  buildSampleProject(sim);
  const project = sim.runSimulation();
  const buf = await exportProjectToExcelBuffer(project, sim.agentReport);
  assert.ok(buf.byteLength > 2000);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as Parameters<ExcelJS.Workbook['xlsx']['load']>[0]);
  const names = wb.worksheets.map((ws) => ws.name);
  assert.deepEqual(names, ['Overview', 'Scenes', 'Shots', 'Budget', 'Timeline', 'Agent Analysis']);
});

test('LLM agent fails cleanly with GeminiConfigError when GEMINI_API_KEY is missing', async () => {
  const original = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const sim = new ProductionSimulator();
    buildSampleProject(sim);
    sim.runSimulation();
    await assert.rejects(() => askLlmAgent(sim, 'Budget?'), GeminiConfigError);
    await assert.rejects(() => auditProjectWithLlm(sim), GeminiConfigError);
  } finally {
    if (original !== undefined) process.env.GEMINI_API_KEY = original;
  }
});

test('large project (200 shots) simulates cleanly with finite metrics', () => {
  const sim = new ProductionSimulator();
  sim.createProject({
    title: 'Epic Feature Simulation',
    genre: 'sci-fi',
    target_runtime_min: 90,
    resolution: '4k',
    ai_model_tier: 'ultra',
  });
  sim.addCharacter('Elena', 'Lead');
  sim.addCharacter('Marcus', 'Pilot');
  sim.addProp('Star Key', 'Artifact', true);

  for (let s = 1; s <= 10; s++) {
    const sc = sim.addScene({
      number: s,
      title: `Sequence ${s}`,
      description: `Large scene ${s}`,
      location: s % 2 === 0 ? 'Orbit' : 'Citadel',
      time_of_day: s % 3 === 0 ? 'night' : 'day',
      complexity: s % 4 === 0 ? 'extreme' : 'high',
    });
    for (let sh = 1; sh <= 20; sh++) {
      sim.addShot(sc, {
        shot_number: sh,
        shot_type: sh % 2 === 0 ? 'tracking' : 'close-up',
        description: `Shot ${s}.${sh}`,
        duration_sec: 4 + (sh % 5),
        complexity: sh % 3 === 0 ? 'extreme' : 'medium',
        has_vfx: sh % 2 === 0,
        has_action: sh % 5 === 0,
        character_names: ['Elena'],
        prop_names: sh % 4 === 0 ? ['Star Key'] : [],
      });
    }
  }

  const project = sim.runSimulation();
  assert.equal(project.scenes.length, 10);
  assert.equal(
    project.scenes.reduce((a, s) => a + s.shots.length, 0),
    200,
  );
  assert.ok(Number.isFinite(project.total_budget) && project.total_budget > 0);
  assert.ok(Number.isFinite(project.total_gpu_hours) && project.total_gpu_hours > 0);
  assert.ok(Number.isFinite(project.total_estimated_days) && project.total_estimated_days > 0);
  assert.ok(project.overall_continuity_risk >= 0 && project.overall_continuity_risk <= 1);
  assert.ok(project.overall_difficulty >= 0 && project.overall_difficulty <= 100);
});
