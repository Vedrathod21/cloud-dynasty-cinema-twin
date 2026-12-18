import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CharacterDnaSchema,
  Complexity,
  CreateLocationSchema,
  SafeHttpUrlSchema,
  ShotType,
} from '../src/shared/schema.js';
import {
  analyzeContinuity,
  computeCharacterConfidence,
  computeDnaCompleteness,
  enrichShotPlanningAndSceneFlags,
  estimateLipSyncScore,
  recommendMultiPassPlan,
} from '../src/lib/continuityEngine.js';
import { buildSampleProject } from '../src/lib/demoProject.js';
import { ProductionSimulator } from '../src/lib/simulator.js';
import { ProjectStore } from '../src/lib/projectStore.js';

describe('Milestone 2 — Character DNA, Locations & Advanced Shot Planning', () => {
  it('validates SafeHttpUrlSchema and rejects unsafe schemes', () => {
    assert.equal(SafeHttpUrlSchema.safeParse('https://example.com/ref.png').success, true);
    assert.equal(SafeHttpUrlSchema.safeParse('http://cdn.example.com/a.jpg').success, true);
    assert.equal(SafeHttpUrlSchema.safeParse('javascript:alert(1)').success, false);
    assert.equal(SafeHttpUrlSchema.safeParse('data:text/html,<script>alert(1)</script>').success, false);
    assert.equal(SafeHttpUrlSchema.safeParse('ftp://example.com/file').success, false);
    assert.equal(SafeHttpUrlSchema.safeParse('not-a-url').success, false);

    const badDna = CharacterDnaSchema.safeParse({
      reference_urls: ['javascript:void(0)'],
    });
    assert.equal(badDna.success, false);

    const badLoc = CreateLocationSchema.safeParse({
      name: 'Unsafe Set',
      reference_urls: ['data:image/svg+xml;base64,PHN2Zz4='],
    });
    assert.equal(badLoc.success, false);
  });

  it('bounds character confidence at 0.95 and scales with completeness, refs, and approval', () => {
    const sim = new ProductionSimulator();
    sim.createProject({ title: 'Confidence Test' });
    const bare = sim.addCharacter('Bare', '');
    const barePct = computeDnaCompleteness(bare);
    const bareConf = computeCharacterConfidence(bare, barePct);

    const full = sim.addCharacter('Full', 'Lead protagonist', {
      wardrobe: 'Obsidian flight suit',
      body_proportions: 'Athletic, 182cm',
      hairstyle: 'Short cropped',
      facial_features: 'Small scar over left brow',
      age_appearance: 'Early 30s',
      voice_profile: 'Calm baritone',
      personality: 'Stoic and methodical',
      relationships: [],
      reference_urls: [
        'https://example.com/ref1.png',
        'https://example.com/ref2.png',
        'https://example.com/ref3.png',
        'https://example.com/ref4.png',
      ],
      review_status: 'approved',
      deviation_notes: 'Keep scar on left brow.',
    });
    const fullPct = computeDnaCompleteness(full);
    const fullConf = computeCharacterConfidence(full, fullPct);

    assert.equal(barePct, 0);
    assert.equal(fullPct, 100);
    assert.ok(fullConf > bareConf, 'Expected full approved DNA confidence to exceed bare profile');
    assert.ok(fullConf <= 0.95, `Confidence must never exceed 0.95, got ${fullConf}`);
  });

  it('detects location time-of-day mismatch, lighting shifts, critical multi-scene props, and unreviewed DNA', () => {
    const sim = new ProductionSimulator();
    const project = sim.createProject({ title: 'Continuity Checks' });
    const hero = sim.addCharacter('Hero', 'Main lead');
    const amulet = sim.addProp('Chrono Amulet', 'Glowing relic', true);
    sim.addLocation({
      name: 'Observatory Dome',
      default_time_of_day: 'night',
      lighting_profile: 'Moonlight rim + amber console glow',
    });

    const s1 = sim.addScene({
      number: 1,
      title: 'Arrival',
      location: 'Observatory Dome',
      time_of_day: 'night',
      complexity: Complexity.MEDIUM,
    });
    sim.addShot(s1, {
      shot_type: ShotType.CLOSE_UP,
      description: 'Hero inspects amulet closely and speaks.',
      duration_sec: 7,
      complexity: Complexity.MEDIUM,
      has_dialogue: true,
      character_names: [hero.name],
      prop_names: [amulet.name],
    });

    const s2 = sim.addScene({
      number: 2,
      title: 'Dawn Breach',
      location: 'Observatory Dome',
      time_of_day: 'day',
      complexity: Complexity.HIGH,
    });
    sim.addShot(s2, {
      shot_type: ShotType.MEDIUM,
      description: 'Hero raises amulet as alarm flashes.',
      duration_sec: 5,
      complexity: Complexity.HIGH,
      character_names: [hero.name],
      prop_names: [amulet.name],
    });

    sim.runSimulation();
    const report = analyzeContinuity(project);

    assert.ok(
      report.warnings.some((w) => w.category === 'location' && w.message.includes('differing from default')),
      'Expected location default time-of-day mismatch warning',
    );
    assert.ok(
      report.warnings.some((w) => w.category === 'location' && w.message.includes('Lighting/time shift')),
      'Expected scene-to-scene lighting/time shift warning',
    );
    assert.ok(
      report.warnings.some((w) => w.category === 'prop' && w.message.includes('spans 2 scenes')),
      'Expected critical multi-scene prop warning',
    );
    assert.ok(
      report.warnings.some((w) => w.category === 'character' && w.message.includes('unreviewed')),
      'Expected unreviewed character DNA warning',
    );
    assert.ok(
      report.warnings.some((w) => w.category === 'shot' && w.message.includes('lip-sync')),
      'Expected high lip-sync warning on long close-up dialogue',
    );
  });

  it('enriches shot planning metrics and strips invalid or self shot dependencies', () => {
    const sim = new ProductionSimulator();
    const project = sim.createProject({ title: 'Shot Planning Test' });
    const scene = sim.addScene({
      number: 1,
      title: 'Reactor Escape',
      location: 'Core Bay',
      time_of_day: 'night',
      complexity: Complexity.HIGH,
    });
    const sh1 = sim.addShot(scene, {
      shot_type: ShotType.CLOSE_UP,
      description: 'Pilot delivers urgent warning',
      duration_sec: 7,
      complexity: Complexity.HIGH,
      has_dialogue: true,
    });
    const sh2 = sim.addShot(scene, {
      shot_type: ShotType.TRACKING,
      description: 'Zero-G debris sprint with explosions',
      duration_sec: 6,
      complexity: Complexity.EXTREME,
      has_vfx: true,
      has_action: true,
    });

    sh2.depends_on_shot_ids = [sh1.id, sh2.id, 'nonexistent_shot_id'];
    sim.runSimulation();
    enrichShotPlanningAndSceneFlags(project);

    assert.equal(estimateLipSyncScore(sh1), 85); // 35 + 40 (close-up) + 10 (>6s)
    assert.equal(recommendMultiPassPlan(sh2), '3-pass: blocking preview → hero gen → VFX/consistency upscale');
    assert.ok((sh1.priority_score ?? 0) > 0);
    assert.ok(sh1.camera_angle && sh1.camera_movement && sh1.lens_mm);
    assert.deepEqual(sh2.depends_on_shot_ids, [sh1.id]);
  });

  it('preserves backward-compatible v0.1.0 project_state.json import and Echoes baseline totals', () => {
    const legacyPath = path.resolve('demo/output/project_state.json');
    const legacyRaw = JSON.parse(fs.readFileSync(legacyPath, 'utf-8'));

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m2-import-'));
    try {
      const store = new ProjectStore(tmpDir);
      const imported = store.importProject(legacyRaw);
      assert.equal(imported.renamedId, false);
      assert.equal(imported.project.id, legacyRaw.id);
      assert.deepEqual(imported.project.locations, []);

      const sim = new ProductionSimulator();
      buildSampleProject(sim);
      const demo = sim.runSimulation();
      assert.equal(demo.total_gpu_hours, 9.932);
      assert.equal(demo.total_budget, 23952.33);
      assert.equal(demo.total_estimated_days, 23);
      assert.equal(demo.overall_continuity_risk, 0.369);
      assert.equal(demo.overall_difficulty, 55.6);
      assert.equal(demo.metadata.agent_risk_level, 'MODERATE');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('persists LocationProfile additions and edits via ProjectStore', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m2-loc-'));
    try {
      const store = new ProjectStore(tmpDir);
      const loc = store.sim.addLocation({
        name: 'Orbital Hangar',
        set_design: 'Brushed titanium gantry, docking bay 4',
        weather_atmosphere: 'Venting coolant steam',
        default_time_of_day: 'night',
        lighting_profile: 'Hard sodium rim lights',
        palette: 'Slate, amber, cold white',
        reference_urls: ['https://example.com/hangar.png'],
        consistency_notes: ['Keep bay 4 stencil visible on left wall.'],
      });
      store.sim.runSimulation();
      store.persist();

      const reloaded = new ProjectStore(tmpDir);
      const found = reloaded.sim.project?.locations.find((l) => l.id === loc.id);
      assert.ok(found, 'Expected persisted location profile after reload');
      assert.equal(found.name, 'Orbital Hangar');
      assert.equal(found.default_time_of_day, 'night');
      assert.deepEqual(found.reference_urls, ['https://example.com/hangar.png']);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
