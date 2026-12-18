import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

describe('End-to-End Vercel Serverless Handler Verification', () => {
  let server: http.Server;
  let baseUrl = '';
  let tmpDataDir = '';

  before(async () => {
    tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-e2e-'));
    process.env.VERCEL = '1';
    process.env.DATA_DIR = tmpDataDir;

    const { default: app } = await import('../api/index.js');
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
    delete process.env.VERCEL;
    delete process.env.DATA_DIR;
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  });

  async function req(route: string, init?: RequestInit) {
    return fetch(`${baseUrl}${route}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    });
  }

  it('responds healthy on /api/health with vercel-serverless runtime', async () => {
    const res = await req('/api/health');
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.service, 'cloud-dynasty-cinema-twin');
    assert.equal(body.runtime, 'vercel-serverless');
  });

  it('serves exact Echoes of the Void baseline metrics on /api/state and /api/dashboard', async () => {
    const stateRes = await req('/api/state');
    assert.equal(stateRes.status, 200);
    const state = await stateRes.json();
    assert.equal(state.project.title, 'Echoes of the Void');
    assert.equal(state.project.total_budget, 23952.33);
    assert.equal(state.project.total_gpu_hours, 9.932);
    assert.equal(state.project.total_estimated_days, 23);
    assert.equal(state.project.overall_continuity_risk, 0.369);
    assert.equal(state.project.overall_difficulty, 55.6);
    assert.equal(state.agentReport.overall_risk_level, 'MODERATE');

    const dashRes = await req('/api/dashboard');
    assert.equal(dashRes.status, 200);
    const dash = await dashRes.json();
    assert.equal(dash.kpis.budget_usd, 23952.33);
    assert.equal(dash.kpis.gpu_hours, 9.932);
  });

  it('handles full project, scene, shot, and backup lifecycle cleanly', async () => {
    const createRes = await req('/api/projects', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Vercel Smoke Test Film',
        genre: 'sci-fi',
        target_runtime_min: 3,
        resolution: '1080p',
        ai_model_tier: 'pro',
        style_notes: 'Atmospheric midnight blues',
      }),
    });
    assert.equal(createRes.status, 201);
    const createdState = await createRes.json();
    const newProjId = createdState.activeProjectId;
    assert.equal(createdState.project.title, 'Vercel Smoke Test Film');

    const sceneRes = await req('/api/scenes', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Orbital Arrival',
        description: 'Shuttle docks in silence.',
        location: 'Docking Bay',
        time_of_day: 'night',
        complexity: 'medium',
      }),
    });
    assert.equal(sceneRes.status, 201);
    const withScene = await sceneRes.json();
    const sceneId = withScene.project.scenes[0].id;

    const shotRes = await req(`/api/scenes/${sceneId}/shots`, {
      method: 'POST',
      body: JSON.stringify({
        shot_type: 'wide',
        description: 'Slow push toward airlock doors.',
        duration_sec: 6,
        complexity: 'high',
        has_vfx: true,
        has_dialogue: false,
        has_action: false,
        location: 'Docking Bay',
      }),
    });
    assert.equal(shotRes.status, 201);
    const withShot = await shotRes.json();
    assert.ok(withShot.project.total_gpu_hours > 0);

    const backupRes = await req('/api/backup/export');
    assert.equal(backupRes.status, 200);
    const backup = await backupRes.json();
    assert.equal(backup.format, 'cloud-dynasty-cinema-twin-backup');
    assert.ok(backup.projects.length >= 2);

    const deleteRes = await req(`/api/projects/${newProjId}`, { method: 'DELETE' });
    assert.equal(deleteRes.status, 200);
  });

  it('runs screenplay analysis, storyboard, continuity, digital twin, workflow, video dry-run, and offline agent', async () => {
    const scriptRes = await req('/api/script/analyze', {
      method: 'POST',
      body: JSON.stringify({
        mode: 'local',
        filename: 'test.txt',
        text: 'INT. BRIDGE - NIGHT\nARIA\nWe are drifting beyond the rim.\nA silver compass glows on the console.\n',
      }),
    });
    assert.equal(scriptRes.status, 200);
    const scriptData = await scriptRes.json();
    assert.ok(scriptData.draft.scenes.length >= 1);

    const sbRes = await req('/api/storyboard');
    assert.equal(sbRes.status, 200);
    const sbMdRes = await req('/api/storyboard/export');
    assert.equal(sbMdRes.status, 200);

    const contRes = await req('/api/continuity');
    assert.equal(contRes.status, 200);

    const twinRes = await req('/api/twin/simulate', {
      method: 'POST',
      body: JSON.stringify({ gpu_nodes: 2, resolution: '4k' }),
    });
    assert.equal(twinRes.status, 200);

    const wfRes = await req('/api/workflow/seed', { method: 'POST' });
    assert.equal(wfRes.status, 201);

    const vpRes = await req('/api/video/providers');
    assert.equal(vpRes.status, 200);

    const state = await (await req('/api/state')).json();
    const firstScene = state.project.scenes[0];
    const firstShot = firstScene.shots[0];
    const jobRes = await req('/api/video/jobs', {
      method: 'POST',
      body: JSON.stringify({
        scene_id: firstScene.id,
        shot_id: firstShot.id,
        provider_id: 'prompt_package',
        prompt: 'Wide celestial shot of the void.',
      }),
    });
    assert.equal(jobRes.status, 201);
    const jobBody = await jobRes.json();
    assert.equal(jobBody.job.provider_id, 'prompt_package');
    assert.equal(jobBody.job.output_url, undefined);

    const llmRes = await req('/api/agent/llm-chat', {
      method: 'POST',
      body: JSON.stringify({
        message: 'Summarize the main production risk.',
        provider: 'local_heuristic',
        agent_role: 'line_producer',
      }),
    });
    assert.equal(llmRes.status, 200);
    const llmBody = await llmRes.json();
    assert.ok(typeof llmBody.answer === 'string' && llmBody.answer.length > 10);
  });

  it('generates all 11 reports, Markdown, JSON, and valid Excel workbook', async () => {
    const listRes = await req('/api/reports');
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.reports.length, 11);

    const bibleRes = await req('/api/reports/production_bible');
    assert.equal(bibleRes.status, 200);
    const bible = await bibleRes.json();
    assert.ok(bible.sections.length >= 5);

    const mdRes = await req('/api/reports/production_bible?format=markdown');
    assert.equal(mdRes.status, 200);
    const md = await mdRes.text();
    assert.ok(md.length > 500);

    const badReport = await req('/api/reports/does_not_exist');
    assert.equal(badReport.status, 404);

    const excelRes = await req('/api/export/excel');
    assert.equal(excelRes.status, 200);
    const buf = Buffer.from(await excelRes.arrayBuffer());
    assert.ok(buf.length > 8000);
    assert.equal(buf[0], 0x50); // 'P'
    assert.equal(buf[1], 0x4b); // 'K' (valid zip/.xlsx header)

    const jsonRes = await req('/api/export/json');
    assert.equal(jsonRes.status, 200);
    const jsonProj = await jsonRes.json();
    assert.equal(jsonProj.title, 'Echoes of the Void');
  });

  it('rejects malformed JSON and invalid IDs cleanly with 400', async () => {
    const malformedRes = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid json',
    });
    assert.equal(malformedRes.status, 400);

    const badIdRes = await req('/api/projects/..%2Fetc/select', { method: 'POST' });
    assert.equal(badIdRes.status, 400);

    const resetRes = await req('/api/project/reset', { method: 'POST' });
    assert.equal(resetRes.status, 200);
  });
});
