import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  Complexity,
  ShotType,
  UpdateBudgetConfigSchema,
} from '../src/shared/schema.js';
import { buildSampleProject } from '../src/lib/demoProject.js';
import {
  analyzeBudgetIntelligence,
  analyzeDigitalTwin,
  buildGenerationWaves,
} from '../src/lib/digitalTwin.js';
import { ProjectStore } from '../src/lib/projectStore.js';
import { ProductionSimulator } from '../src/lib/simulator.js';

describe('Milestone 3 — Digital Twin 2.0 & Budget Intelligence', () => {
  it('preserves exact Echoes of the Void baseline math when budget_config is absent', () => {
    const sim = new ProductionSimulator();
    buildSampleProject(sim);
    const project = sim.runSimulation();

    assert.equal(project.total_gpu_hours, 9.932);
    assert.equal(project.total_budget, 23952.33);
    assert.equal(project.total_estimated_days, 23);
    assert.equal(project.overall_continuity_risk, 0.369);
    assert.equal(project.overall_difficulty, 55.6);
    assert.equal(project.metadata.agent_risk_level, 'MODERATE');

    const twin = analyzeDigitalTwin(project);
    const expected = twin.scenarios.find((s) => s.key === 'expected');
    assert.ok(expected);
    assert.equal(expected.total_budget_usd, 23952.33);
    assert.equal(expected.gpu_hours, 9.932);
    assert.equal(expected.estimated_days, 23);
  });

  it('orders Best <= Expected <= Worst scenarios for budget and GPU hours', () => {
    const sim = new ProductionSimulator();
    buildSampleProject(sim);
    const project = sim.runSimulation();
    const twin = analyzeDigitalTwin(project);

    const best = twin.scenarios.find((s) => s.key === 'best')!;
    const expected = twin.scenarios.find((s) => s.key === 'expected')!;
    const worst = twin.scenarios.find((s) => s.key === 'worst')!;

    assert.ok(best.total_budget_usd <= expected.total_budget_usd);
    assert.ok(expected.total_budget_usd <= worst.total_budget_usd);
    assert.ok(best.gpu_hours <= expected.gpu_hours);
    assert.ok(expected.gpu_hours <= worst.gpu_hours);
    assert.ok(twin.budget_sensitivity.length >= 4);
    assert.ok(
      twin.budget_sensitivity[0].swing_usd >= twin.budget_sensitivity[twin.budget_sensitivity.length - 1].swing_usd,
      'Sensitivity factors should be sorted descending by swing',
    );
  });

  it('produces deterministic Monte Carlo stats for a given seed', () => {
    const sim = new ProductionSimulator();
    buildSampleProject(sim);
    const project = sim.runSimulation();

    const runA = analyzeDigitalTwin(project, { iterations: 500, seed: 1234 });
    const runB = analyzeDigitalTwin(project, { iterations: 500, seed: 1234 });
    const runC = analyzeDigitalTwin(project, { iterations: 500, seed: 9999 });

    assert.deepEqual(runA.monte_carlo.budget_usd, runB.monte_carlo.budget_usd);
    assert.deepEqual(runA.monte_carlo.timeline_days, runB.monte_carlo.timeline_days);
    assert.notEqual(runA.monte_carlo.budget_usd.mean, runC.monte_carlo.budget_usd.mean);

    const stats = runA.monte_carlo.budget_usd;
    assert.ok(stats.min <= stats.p10);
    assert.ok(stats.p10 <= stats.p50);
    assert.ok(stats.p50 <= stats.p80);
    assert.ok(stats.p80 <= stats.p90);
    assert.ok(stats.p90 <= stats.max);
    assert.equal(
      runA.monte_carlo.budget_histogram.reduce((a, b) => a + b.count, 0),
      500,
    );
  });

  it('schedules parallel generation waves and detects dependency cycles cleanly', () => {
    const sim = new ProductionSimulator();
    const project = sim.createProject({ title: 'Wave Test' });
    const sc = sim.addScene({
      number: 1,
      title: 'Sequence',
      location: 'Bay',
      time_of_day: 'day',
      complexity: Complexity.MEDIUM,
    });
    const sh1 = sim.addShot(sc, {
      shot_type: ShotType.WIDE,
      description: 'Establish',
      duration_sec: 4,
      complexity: Complexity.MEDIUM,
    });
    const sh2 = sim.addShot(sc, {
      shot_type: ShotType.MEDIUM,
      description: 'Reaction',
      duration_sec: 4,
      complexity: Complexity.MEDIUM,
    });
    const sh3 = sim.addShot(sc, {
      shot_type: ShotType.CLOSE_UP,
      description: 'Payoff',
      duration_sec: 4,
      complexity: Complexity.HIGH,
    });
    sh3.depends_on_shot_ids = [sh1.id, sh2.id];
    sim.runSimulation();

    const plan = buildGenerationWaves(project, 2, 1.2);
    assert.equal(plan.cycle_detected, false);
    assert.equal(plan.waves.length, 2);
    assert.equal(plan.waves[0].shot_count, 2);
    assert.equal(plan.waves[1].shot_count, 1);
    assert.equal(plan.critical_path.length, 2);

    // Force a cycle between sh1 and sh2 (without running enrichShotPlanning cleanup)
    sh1.depends_on_shot_ids = [sh2.id];
    sh2.depends_on_shot_ids = [sh1.id];
    const cyclic = buildGenerationWaves(project, 2, 1.2);
    assert.equal(cyclic.cycle_detected, true);
    assert.ok(cyclic.waves.some((w) => w.shot_refs.some((r) => r.includes('(cycle)'))));
  });

  it('applies custom vendor rates, API usage, contingency, and persists via ProjectStore', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m3-budget-'));
    try {
      const store = new ProjectStore(tmpDir);
      const baseTotal = store.sim.project!.total_budget;

      store.sim.project!.budget_config = {
        currency: 'EUR',
        exchange_rate: 0.92,
        target_budget_cap: 20000,
        contingency_pct: 10,
        api_usage_usd: 250,
        custom_rates: { gpu_hour_pro: 5.0 },
        actual_costs: { 'Project Setup & Licensing Buffer': 1800 },
        gpu_nodes: 8,
        retry_multiplier: 1.35,
        monte_carlo_iterations: 400,
        monte_carlo_seed: 77,
      };
      store.sim.runSimulation();
      store.persist();

      const reloaded = new ProjectStore(tmpDir);
      const proj = reloaded.sim.project!;
      assert.ok(proj.total_budget > baseTotal, 'Custom rate + API + contingency should increase total');
      assert.ok(proj.budget_lines.some((l) => l.category === 'API Usage' && l.total === 250));
      assert.ok(proj.budget_lines.some((l) => l.category === 'Contingency'));

      const bi = analyzeBudgetIntelligence(proj);
      assert.equal(bi.currency, 'EUR');
      assert.equal(bi.exchange_rate, 0.92);
      assert.equal(bi.actual_total_usd, 1800);
      assert.ok(
        bi.alerts.some((a) => a.severity === 'critical' && a.message.includes('exceeds target cap')),
        'Expected critical over-cap budget alert',
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('validates UpdateBudgetConfigSchema and rejects invalid values', () => {
    assert.equal(UpdateBudgetConfigSchema.safeParse({ currency: 'INR', exchange_rate: 84 }).success, true);
    assert.equal(UpdateBudgetConfigSchema.safeParse({ currency: 'BTC' }).success, false);
    assert.equal(UpdateBudgetConfigSchema.safeParse({ contingency_pct: 75 }).success, false);
    assert.equal(UpdateBudgetConfigSchema.safeParse({ gpu_nodes: 0 }).success, false);
    assert.equal(UpdateBudgetConfigSchema.safeParse({ monte_carlo_iterations: 50000 }).success, false);
    assert.equal(
      UpdateBudgetConfigSchema.safeParse({ custom_rates: { gpu_hour_pro: -10 } }).success,
      false,
    );
  });

  it('imports legacy v0.1.0 project_state.json cleanly without budget_config', () => {
    const legacyPath = path.resolve('demo/output/project_state.json');
    const legacyRaw = JSON.parse(fs.readFileSync(legacyPath, 'utf-8'));

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m3-legacy-'));
    try {
      const store = new ProjectStore(tmpDir);
      const imported = store.importProject(legacyRaw);
      assert.equal(imported.renamedId, false);
      const state = store.getStatePayload();
      assert.ok(state.digitalTwin);
      assert.equal(state.digitalTwin.scenarios.length, 3);
      assert.ok(state.digitalTwin.budget_intelligence.currency === 'USD');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
