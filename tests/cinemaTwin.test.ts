import test from 'node:test';
import assert from 'node:assert/strict';
import { ProductionSimulator } from '../src/lib/simulator.js';
import { buildSampleProject } from '../src/lib/demoProject.js';
import { Complexity, Genre, newId, ShotType } from '../src/lib/models.js';
import { estimateShotCompute, estimateShotDifficulty } from '../src/lib/compute.js';

test('newId generates unique prefixed IDs', () => {
  const a = newId('t_');
  const b = newId('t_');
  assert.notEqual(a, b);
  assert.ok(a.startsWith('t_'));
});

test('echoes of the void matches original Python simulation outputs', () => {
  const sim = new ProductionSimulator();
  buildSampleProject(sim);
  const project = sim.runSimulation();

  assert.equal(project.title, 'Echoes of the Void');
  assert.equal(project.genre, Genre.SCI_FI);
  assert.equal(project.scenes.length, 5);
  assert.equal(
    project.scenes.reduce((a, s) => a + s.shots.length, 0),
    18,
  );
  assert.equal(project.total_gpu_hours, 9.932);
  assert.equal(project.total_budget, 23952.33);
  assert.equal(project.total_estimated_days, 23);
  assert.equal(project.overall_continuity_risk, 0.369);
  assert.equal(project.overall_difficulty, 55.6);
  assert.equal(project.metadata.agent_risk_level, 'MODERATE');
});

test('create and simulate unit test film', () => {
  const sim = new ProductionSimulator();
  const p = sim.createProject({
    title: 'Unit Test Film',
    genre: 'drama',
    target_runtime_min: 5.0,
    ai_model_tier: 'standard',
  });
  assert.equal(p.title, 'Unit Test Film');

  sim.addCharacter('Hero', 'Main');
  const sc = sim.addScene({
    number: 1,
    title: 'Opening',
    description: 'A quiet room',
    location: 'Interior',
    time_of_day: 'day',
    complexity: 'low',
  });
  const sh = sim.addShot(sc, {
    shot_number: 1,
    shot_type: 'medium',
    description: 'Hero sits',
    duration_sec: 4.0,
    complexity: 'low',
    character_names: ['Hero'],
    has_dialogue: false,
  });

  assert.equal(sc.shots.length, 1);
  assert.equal(sh.shot_type, ShotType.MEDIUM);

  const result = sim.runSimulation();
  assert.ok(result.total_gpu_hours > 0);
  assert.ok(result.total_budget > 0);
  assert.ok(result.total_estimated_days > 0);
  assert.ok(result.overall_difficulty >= 0);
  assert.ok('agent_risk_level' in result.metadata);
  assert.ok(sim.agentReport !== null);
  assert.ok(sim.agentReport.executive_summary.length > 0);
});

test('difficulty scoring and compute estimates', () => {
  const sh = {
    id: 'x',
    scene_id: 's',
    shot_number: 1,
    shot_type: ShotType.AERIAL,
    description: 'x',
    duration_sec: 5,
    complexity: Complexity.EXTREME,
    has_vfx: true,
    has_dialogue: false,
    has_action: true,
    characters: [],
    props: [],
    location: '',
    lighting_notes: '',
    camera_notes: '',
    difficulty_score: 0,
    estimated_gen_time_min: 0,
    estimated_gpu_hours: 0,
    continuity_risk: 0,
    notes: [],
  };
  const score = estimateShotDifficulty(sh);
  assert.ok(score > 70 && score <= 100);

  const [genMin, gpu] = estimateShotCompute(
    { ...sh, shot_type: ShotType.WIDE, duration_sec: 60, complexity: Complexity.MEDIUM },
    '1080p',
    'pro',
  );
  assert.ok(gpu > 0 && genMin > 0);
});

test('summary table and agent Q&A', () => {
  const sim = new ProductionSimulator();
  sim.createProject({ title: 'QA Test' });
  const sc = sim.addScene({ number: 1, title: 'S', description: 'd', location: 'loc' });
  sim.addShot(sc, { shot_number: 1, shot_type: 'medium', description: 'd', duration_sec: 3.0 });
  sim.runSimulation();

  const table = sim.summaryTable();
  assert.ok(table.some((r) => r.Metric === 'Title'));
  assert.ok(table.some((r) => r.Metric === 'Total Budget (USD)'));

  const agent = sim.getAgent();
  const ans = agent.answer('What is the budget?');
  assert.ok(ans.toLowerCase().includes('budget') || ans.includes('$'));
});
