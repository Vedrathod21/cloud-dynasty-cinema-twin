import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { VideoJobSchema } from '../src/shared/schema.js';
import {
  ensureAgentState,
  listLlmProviders,
  resolvePendingApproval,
  runAgentTurn,
} from '../src/lib/agentOrchestrator.js';
import { GeminiConfigError } from '../src/lib/llmAgent.js';
import { ProjectStore } from '../src/lib/projectStore.js';
import {
  createAndSubmitVideoJob,
  listVideoProviders,
  retryVideoJob,
} from '../src/lib/videoAdapters.js';
import { seedDefaultWorkflow } from '../src/lib/workflowEngine.js';

describe('Milestone 5 — Multi-Provider Agent, Video Adapters & Workflow Management', () => {
  it('lists LLM and video providers safely without exposing secret values', () => {
    const llm = listLlmProviders();
    assert.ok(llm.some((p) => p.id === 'local_heuristic' && p.configured));
    assert.ok(llm.some((p) => p.id === 'gemini'));
    assert.ok(llm.some((p) => p.id === 'openai_compatible'));
    assert.ok(llm.some((p) => p.id === 'anthropic_compatible'));
    assert.ok(!('apiKey' in llm[0]));

    const vid = listVideoProviders();
    assert.ok(vid.some((p) => p.id === 'prompt_package' && p.configured));
    assert.ok(vid.some((p) => p.id === 'gemini_omni_1_2' && p.requires_paid_key));
    assert.ok(vid.some((p) => p.id === 'external_http'));
  });

  it('runs offline specialist roles, persists history and usage across ProjectStore reload', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m5-agent-'));
    try {
      const store = new ProjectStore(tmpDir);
      const res1 = await runAgentTurn(store.sim, {
        message: 'How do I optimize budget?',
        provider: 'local_heuristic',
        agent_role: 'budget_optimizer',
        require_approval: true,
      });
      assert.ok(res1.answer.includes('Budget Optimizer'));
      assert.ok(res1.answer.includes('23,952.33'));

      const res2 = await runAgentTurn(store.sim, {
        message: 'Check continuity risks',
        provider: 'local_heuristic',
        agent_role: 'continuity_supervisor',
        require_approval: true,
      });
      assert.ok(res2.answer.includes('Continuity Supervisor'));
      store.persist();

      const reloaded = new ProjectStore(tmpDir);
      const proj = reloaded.sim.project!;
      assert.equal(proj.agent_history?.length, 4);
      assert.equal(proj.agent_usage?.total_requests, 2);
      assert.equal(proj.agent_usage?.by_provider.local_heuristic, 2);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('executes or rejects queued producer approvals safely', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m5-apr-'));
    try {
      const store = new ProjectStore(tmpDir);
      const proj = store.sim.project!;
      const { approvals } = ensureAgentState(proj);
      approvals.push(
        {
          id: 'apr_test_1',
          tool_name: 'update_project_settings',
          summary: 'Switch tier to standard',
          args: { ai_model_tier: 'standard' },
          status: 'pending',
          agent_role: 'budget_optimizer',
          created_at: new Date().toISOString(),
        },
        {
          id: 'apr_test_2',
          tool_name: 'update_project_settings',
          summary: 'Switch resolution to 4k',
          args: { resolution: '4k' },
          status: 'pending',
          agent_role: 'creative_director',
          created_at: new Date().toISOString(),
        },
      );

      const originalRes = proj.resolution;
      const rejected = resolvePendingApproval(store.sim, 'apr_test_2', 'rejected');
      assert.equal(rejected.approval.status, 'rejected');
      assert.equal(proj.resolution, originalRes);

      const approved = resolvePendingApproval(store.sim, 'apr_test_1', 'approved');
      assert.equal(approved.approval.status, 'approved');
      assert.equal(proj.ai_model_tier, 'standard');
      assert.ok(approved.actionsTaken.length > 0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('fails honestly with GeminiConfigError when external LLM env keys are unset', async () => {
    const prevOpenAi = process.env.OPENAI_API_KEY;
    const prevAnthropic = process.env.ANTHROPIC_API_KEY;
    const prevGemini = process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m5-keys-'));
    try {
      const store = new ProjectStore(tmpDir);
      await assert.rejects(
        () =>
          runAgentTurn(store.sim, {
            message: 'hi',
            provider: 'openai_compatible',
            agent_role: 'line_producer',
            require_approval: true,
          }),
        (err: unknown) => err instanceof GeminiConfigError && err.status === 400,
      );
      await assert.rejects(
        () =>
          runAgentTurn(store.sim, {
            message: 'hi',
            provider: 'anthropic_compatible',
            agent_role: 'line_producer',
            require_approval: true,
          }),
        (err: unknown) => err instanceof GeminiConfigError && err.status === 400,
      );
      await assert.rejects(
        () =>
          runAgentTurn(store.sim, {
            message: 'hi',
            provider: 'gemini',
            agent_role: 'line_producer',
            require_approval: true,
          }),
        (err: unknown) => err instanceof GeminiConfigError && err.status === 400,
      );
    } finally {
      if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
      if (prevAnthropic !== undefined) process.env.ANTHROPIC_API_KEY = prevAnthropic;
      if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('queues dry-run video jobs without fake URLs, fails unconfigured external adapter, and versions retries', async () => {
    const prevEndpoint = process.env.VIDEO_PROVIDER_ENDPOINT;
    const prevKey = process.env.VIDEO_PROVIDER_API_KEY;
    delete process.env.VIDEO_PROVIDER_ENDPOINT;
    delete process.env.VIDEO_PROVIDER_API_KEY;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m5-video-'));
    try {
      const store = new ProjectStore(tmpDir);
      const proj = store.sim.project!;
      const sc = proj.scenes[0];
      const sh = sc.shots[0];

      const dryJob = await createAndSubmitVideoJob(proj, {
        scene_id: sc.id,
        shot_id: sh.id,
        provider_id: 'prompt_package',
      });
      assert.equal(dryJob.status, 'queued');
      assert.equal(dryJob.output_url, undefined);
      assert.equal(dryJob.version, 1);

      const retried = await retryVideoJob(proj, dryJob.id);
      assert.equal(retried.version, 2);
      assert.equal(retried.retry_count, 1);

      const failedJob = await createAndSubmitVideoJob(proj, {
        scene_id: sc.id,
        shot_id: sh.id,
        provider_id: 'external_http',
      });
      assert.equal(failedJob.status, 'failed');
      assert.ok(failedJob.error_message?.includes('VIDEO_PROVIDER_ENDPOINT'));
      assert.equal(failedJob.output_url, undefined);

      // Unsafe URL validation check
      assert.equal(
        VideoJobSchema.safeParse({
          ...dryJob,
          output_url: 'javascript:alert(1)',
        }).success,
        false,
      );
    } finally {
      if (prevEndpoint !== undefined) process.env.VIDEO_PROVIDER_ENDPOINT = prevEndpoint;
      if (prevKey !== undefined) process.env.VIDEO_PROVIDER_API_KEY = prevKey;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('seeds production workflow tasks, milestones, and revision history preserving Echoes math', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m5-wf-'));
    try {
      const store = new ProjectStore(tmpDir);
      const wf = seedDefaultWorkflow(store.sim.project!);
      assert.equal(wf.tasks.length, 6);
      assert.equal(wf.milestones.length, 3);
      assert.ok(wf.revisions.length >= 1);
      store.persist();

      const reloaded = new ProjectStore(tmpDir);
      const proj = reloaded.sim.project!;
      assert.equal(proj.workflow?.tasks.length, 6);
      assert.equal(proj.total_gpu_hours, 9.932);
      assert.equal(proj.total_budget, 23952.33);
      assert.equal(proj.total_estimated_days, 23);
      assert.equal(proj.overall_continuity_risk, 0.369);
      assert.equal(proj.overall_difficulty, 55.6);
      assert.equal(proj.metadata.agent_risk_level, 'MODERATE');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('imports legacy v0.1.0 project_state.json cleanly without M5 fields', () => {
    const legacyPath = path.resolve('demo/output/project_state.json');
    const legacyRaw = JSON.parse(fs.readFileSync(legacyPath, 'utf-8'));

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cinema-twin-m5-legacy-'));
    try {
      const store = new ProjectStore(tmpDir);
      const imported = store.importProject(legacyRaw);
      assert.equal(imported.renamedId, false);
      const state = store.getStatePayload();
      assert.ok(Array.isArray(state.llmProviders) && state.llmProviders.length >= 4);
      assert.ok(Array.isArray(state.videoProviders) && state.videoProviders.length >= 3);
      assert.equal(state.project.total_budget, 23952.33);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
