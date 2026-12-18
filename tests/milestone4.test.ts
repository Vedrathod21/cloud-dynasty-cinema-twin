import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  Complexity,
  ShotType,
  StoryboardMetaSchema,
} from '../src/shared/schema.js';
import { buildSampleProject } from '../src/lib/demoProject.js';
import { analyzeScreenplayDraftWithLlm, GeminiConfigError } from '../src/lib/llmAgent.js';
import { ProjectStore } from '../src/lib/projectStore.js';
import { analyzeScreenplayLocal, commitScriptDraft } from '../src/lib/scriptParser.js';
import { ProductionSimulator } from '../src/lib/simulator.js';
import {
  buildStoryboardReport,
  formatStoryboardMarkdown,
} from '../src/lib/storyboardEngine.js';

const SAMPLE_FOUNTAIN = `Title: Orbital Relic
FADE IN:

INT. OBSERVATION DECK - DAY

The hologram beacon hums beside the steel console.

ARIA (V.O.)
We only have one shot at the orbital beacon.

MARCUS
(quietly)
Keep the portal steady and grab the beacon.

CUT TO:

EXT. OBSERVATION DECK - NIGHT

Marcus sprints across the deck as an explosion rocks the spaceship.
The beacon shatters energy sparks across the floor.

ARIA
Run!

FADE OUT.
`;

describe('Milestone 4 — Script Studio & Cinematic Storyboard Engine', () => {
  it('parses a multi-scene screenplay locally with sluglines, cues, props, shots, and continuity warnings', () => {
    const result = analyzeScreenplayLocal(SAMPLE_FOUNTAIN, { filename: 'orbital_relic.fountain' });

    assert.equal(result.source, 'local');
    assert.equal(result.draft.title, 'Orbital Relic');
    assert.equal(result.stats.scenes_detected, 2);
    assert.equal(result.draft.scenes[0].time_of_day, 'day');
    assert.equal(result.draft.scenes[1].time_of_day, 'night');

    // Uppercase cues extracted, ignoring V.O. and transitions
    const charNames = result.draft.characters.map((c) => c.name);
    assert.ok(charNames.includes('Aria'));
    assert.ok(charNames.includes('Marcus'));
    assert.ok(!charNames.some((n) => n.toLowerCase().includes('cut to')));
    assert.ok(!charNames.some((n) => n.toLowerCase().includes('fade')));

    assert.ok(result.stats.dialogue_blocks >= 3);
    assert.ok(result.stats.action_blocks >= 2);
    assert.ok(result.draft.props.some((p) => p.name === 'Beacon' && p.critical));
    assert.ok(result.draft.scenes[0].shots.length >= 3);
    assert.ok(result.draft.scenes[1].shots.some((sh) => sh.has_vfx && sh.has_action));

    // Time-of-day shift warning on same location
    assert.ok(
      result.issues.some(
        (i) => i.category === 'continuity' && i.message.toLowerCase().includes('time-of-day shift'),
      ),
      'Expected time-of-day shift continuity warning',
    );
    assert.ok(result.suggestions.length >= 1);
  });

  it('flags missing sluglines when plain text has no INT./EXT. headings', () => {
    const plain = 'A lone traveler walks across a quiet desert ridge searching for a compass.';
    const result = analyzeScreenplayLocal(plain, { filename: 'outline.txt' });

    assert.equal(result.stats.scenes_detected, 1);
    assert.ok(
      result.issues.some(
        (i) => i.category === 'structure' && i.message.toLowerCase().includes('no standard screenplay sluglines'),
      ),
    );
    assert.ok(result.issues.some((i) => i.category === 'character'));
  });

  it('commits a draft as a new project and as appended scenes, persisting across reload', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m4-commit-'));
    try {
      const store = new ProjectStore(tmpDir);
      const parsed = analyzeScreenplayLocal(SAMPLE_FOUNTAIN);

      // 1. Commit as new project
      const created = commitScriptDraft(store.sim, parsed.draft, 'new_project');
      store.persist();

      assert.equal(created.title, 'Orbital Relic');
      assert.equal(created.scenes.length, 2);
      assert.ok(created.total_budget > 0);
      assert.ok(created.total_gpu_hours > 0);

      // 2. Append scenes into the same project
      const extraSceneDraft = {
        ...parsed.draft,
        scenes: [
          {
            number: 1,
            title: 'Airlock Escape',
            description: 'Zero-G exit toward the shuttle.',
            location: 'Airlock',
            time_of_day: 'night' as const,
            complexity: Complexity.HIGH,
            estimated_duration_sec: 18,
            dialogue_lines: 0,
            action_lines: 2,
            shots: [
              {
                shot_number: 1,
                shot_type: ShotType.TRACKING,
                description: 'Tracking Aria out the airlock.',
                duration_sec: 5,
                complexity: Complexity.HIGH,
                has_vfx: true,
                has_dialogue: false,
                has_action: true,
                character_names: ['Aria'],
                prop_names: ['Beacon'],
              },
            ],
          },
        ],
      };
      commitScriptDraft(store.sim, extraSceneDraft, 'append_scenes');
      store.persist();

      const reloaded = new ProjectStore(tmpDir);
      const active = reloaded.sim.project!;
      assert.equal(active.scenes.length, 3);
      assert.equal(active.scenes[2].number, 3);
      assert.equal(active.scenes[2].title, 'Airlock Escape');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('builds DNA- and location-aware storyboard frames, respects custom metadata, and exports Markdown', () => {
    const sim = new ProductionSimulator();
    buildSampleProject(sim);
    const project = sim.runSimulation();

    // Attach DNA cue and storyboard metadata to the first shot
    const firstChar = project.characters[0];
    firstChar.dna = {
      ...firstChar.dna,
      wardrobe: 'silver exo-suit',
      hairstyle: 'cropped jet-black hair',
    };
    const firstScene = project.scenes[0];
    project.locations.push({
      id: 'loc-custom-test',
      name: firstScene.location,
      lighting_profile: 'bioluminescent amber key',
      palette: 'obsidian and champagne gold',
      set_design: 'minimalist ribbed glass atrium',
      weather_atmosphere: 'light drifting haze',
    });
    const firstShot = firstScene.shots[0];
    firstShot.characters = [firstChar.id];
    firstShot.storyboard = {
      composition_notes: 'Centered monolith framing with deep shadow edges.',
      frame_status: 'approved',
      aspect_ratio: '2.39:1',
      reference_url: 'https://example.com/frames/s01-sh01.jpg',
      approved_by: 'Director',
    };

    const report = buildStoryboardReport(project);
    const totalShots = project.scenes.reduce((acc, s) => acc + s.shots.length, 0);
    assert.equal(report.total_frames, totalShots);
    assert.equal(report.approved_frames, 1);
    assert.equal(report.with_references, 1);

    const frame = report.frames[0];
    assert.equal(frame.frame_status, 'approved');
    assert.equal(frame.approved_by, 'Director');
    assert.equal(frame.reference_url, 'https://example.com/frames/s01-sh01.jpg');
    assert.equal(frame.composition_notes, 'Centered monolith framing with deep shadow edges.');
    assert.ok(frame.visual_prompt.includes('silver exo-suit'));
    assert.ok(frame.visual_prompt.includes('bioluminescent amber key'));
    assert.ok(frame.visual_prompt.includes('obsidian and champagne gold'));

    const md = formatStoryboardMarkdown(report);
    assert.ok(md.includes(`# Storyboard — ${project.title}`));
    assert.ok(md.includes('## Scene 01:'));
    assert.ok(md.includes('**Camera:**'));
    assert.ok(md.includes('**Visual Prompt:**'));
    assert.ok(md.includes('https://example.com/frames/s01-sh01.jpg'));
  });

  it('rejects unsafe reference_url schemes in StoryboardMetaSchema', () => {
    assert.equal(
      StoryboardMetaSchema.safeParse({
        reference_url: 'https://example.com/ref.png',
        frame_status: 'reference_attached',
        aspect_ratio: '16:9',
      }).success,
      true,
    );
    assert.equal(
      StoryboardMetaSchema.safeParse({ reference_url: 'javascript:alert(1)' }).success,
      false,
    );
    assert.equal(
      StoryboardMetaSchema.safeParse({ reference_url: 'data:text/html,<script>x</script>' }).success,
      false,
    );
    assert.equal(
      StoryboardMetaSchema.safeParse({ reference_url: 'ftp://files.example.com/a.jpg' }).success,
      false,
    );
  });

  it('fails cleanly with GeminiConfigError when GEMINI_API_KEY is unset', async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      await assert.rejects(
        () => analyzeScreenplayDraftWithLlm(SAMPLE_FOUNTAIN),
        (err: unknown) => err instanceof GeminiConfigError,
      );
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('imports legacy v0.1.0 project_state.json preserving exact Echoes totals and generating a storyboard report', () => {
    const legacyPath = path.resolve('demo/output/project_state.json');
    const legacyRaw = JSON.parse(fs.readFileSync(legacyPath, 'utf-8'));

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m4-legacy-'));
    try {
      const store = new ProjectStore(tmpDir);
      const imported = store.importProject(legacyRaw);
      assert.equal(imported.renamedId, false);
      const proj = store.sim.project!;
      assert.equal(proj.total_gpu_hours, 9.932);
      assert.equal(proj.total_budget, 23952.33);
      assert.equal(proj.total_estimated_days, 23);
      assert.equal(proj.overall_continuity_risk, 0.369);
      assert.equal(proj.overall_difficulty, 55.6);
      assert.equal(proj.metadata.agent_risk_level, 'MODERATE');

      const state = store.getStatePayload();
      assert.ok(state.storyboard);
      assert.equal(state.storyboard.total_frames, proj.scenes.reduce((a, s) => a + s.shots.length, 0));
      assert.equal(state.storyboard.approved_frames, 0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
