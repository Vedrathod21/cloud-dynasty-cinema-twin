import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ZodType } from 'zod';
import {
  CreateCharacterSchema,
  CreateLocationSchema,
  CreateProjectInputSchema,
  CreatePropSchema,
  CreateSceneSchema,
  CreateShotSchema,
  CreateVideoJobSchema,
  CreateWorkflowCommentSchema,
  CreateWorkflowMilestoneSchema,
  CreateWorkflowTaskSchema,
  HeuristicAskSchema,
  LlmChatInputSchema,
  SafeIdSchema,
  ScriptAnalyzeInputSchema,
  ScriptBreakdownInputSchema,
  ScriptCommitInputSchema,
  TwinSimulateInputSchema,
  UpdateBudgetActualSchema,
  UpdateBudgetConfigSchema,
  UpdateCharacterSchema,
  UpdateLocationSchema,
  UpdateProjectSettingsSchema,
  UpdatePropSchema,
  UpdateShotSchema,
  UpdateVideoJobSchema,
  UpdateWorkflowMilestoneSchema,
  UpdateWorkflowTaskSchema,
} from './src/shared/schema.js';
import { analyzeContinuity } from './src/lib/continuityEngine.js';
import { analyzeDigitalTwin, resolveBudgetConfig } from './src/lib/digitalTwin.js';
import { analyzeScreenplayLocal, commitScriptDraft } from './src/lib/scriptParser.js';
import { buildStoryboardReport, formatStoryboardMarkdown } from './src/lib/storyboardEngine.js';
import {
  ensureAgentState,
  listLlmProviders,
  resolvePendingApproval,
  runAgentTurn,
} from './src/lib/agentOrchestrator.js';
import {
  createAndSubmitVideoJob,
  ensureVideoJobs,
  listVideoProviders,
  retryVideoJob,
} from './src/lib/videoAdapters.js';
import {
  ensureWorkflow,
  recordRevision,
  seedDefaultWorkflow,
} from './src/lib/workflowEngine.js';
import {
  buildDashboardMetrics,
  buildStructuredReport,
  REPORT_CATALOG,
  REPORT_TYPES,
  type ReportType,
} from './src/lib/reportingEngine.js';
import { newId } from './src/lib/models.js';
import { ProjectStore, ProjectStoreError } from './src/lib/projectStore.js';
import { MigrationValidationError } from './src/lib/migration.js';
import { exportProjectToExcelBuffer } from './src/lib/spreadsheet.js';
import {
  analyzeScreenplayDraftWithLlm,
  auditProjectWithLlm,
  breakdownScriptWithLlm,
  formatGeminiError,
} from './src/lib/llmAgent.js';
import { log } from './src/lib/logger.js';
import { createRateLimiter } from './src/lib/rateLimit.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';

const store = new ProjectStore();

function parseBody<T>(schema: ZodType<T>, req: Request, res: Response): T | null {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = result.error.issues.map(
      (i) => `${i.path.join('.') || 'body'}: ${i.message}`,
    );
    res.status(400).json({ error: 'Invalid request payload', details });
    return null;
  }
  return result.data;
}

function parseId(value: unknown, res: Response, label = 'id'): string | null {
  const parsed = SafeIdSchema.safeParse(value);
  if (!parsed.success) {
    res.status(400).json({ error: `Invalid ${label}` });
    return null;
  }
  return parsed.data;
}

function handleStoreError(err: unknown, res: Response): void {
  if (err instanceof ProjectStoreError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof MigrationValidationError) {
    res.status(400).json({ error: err.message, details: err.details });
    return;
  }
  log('error', 'unhandled_route_error', {
    error: err instanceof Error ? err.message : String(err),
  });
  res.status(500).json({ error: 'Internal server error' });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '5mb' }));

  const generalApiLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 180,
    label: 'api',
  });
  const llmLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 20,
    label: 'llm',
  });
  const importLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 20,
    label: 'import',
  });

  app.use('/api', generalApiLimiter);

  // Catch malformed JSON payloads cleanly
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err.type === 'entity.parse.failed' || err.status === 400) {
      res.status(400).json({ error: 'Malformed JSON body.' });
      return;
    }
    next(err);
  });

  // --- Core State & Multi-Project CRUD ---
  app.get('/api/state', (_req: Request, res: Response) => {
    res.json(store.getStatePayload());
  });

  app.get('/api/projects', (_req: Request, res: Response) => {
    const state = store.getStatePayload();
    res.json({ projects: state.projects, activeProjectId: state.activeProjectId });
  });

  app.post('/api/projects', (req: Request, res: Response) => {
    const body = parseBody(CreateProjectInputSchema, req, res);
    if (!body) return;
    try {
      store.createProject(body);
      res.status(201).json(store.getStatePayload());
    } catch (err) {
      handleStoreError(err, res);
    }
  });

  app.post('/api/projects/:id/select', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'project id');
    if (!id) return;
    try {
      store.selectProject(id);
      res.json(store.getStatePayload());
    } catch (err) {
      handleStoreError(err, res);
    }
  });

  app.post('/api/projects/:id/duplicate', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'project id');
    if (!id) return;
    try {
      store.duplicateProject(id);
      res.status(201).json(store.getStatePayload());
    } catch (err) {
      handleStoreError(err, res);
    }
  });

  app.delete('/api/projects/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'project id');
    if (!id) return;
    try {
      store.deleteProject(id);
      res.json(store.getStatePayload());
    } catch (err) {
      handleStoreError(err, res);
    }
  });

  app.post('/api/projects/import', importLimiter, (req: Request, res: Response) => {
    try {
      const payload = req.body?.project ?? req.body;
      const result = store.importProject(payload);
      log('info', 'project_imported', {
        id: result.project.id,
        title: result.project.title,
        renamedId: result.renamedId,
      });
      res.status(201).json({
        ...store.getStatePayload(),
        importedProjectId: result.project.id,
        renamedId: result.renamedId,
      });
    } catch (err) {
      handleStoreError(err, res);
    }
  });

  // --- Full Multi-Project Backup & Restore ---
  app.get('/api/backup/export', (_req: Request, res: Response) => {
    const bundle = store.exportBackupBundle();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="CinemaTwin_Backup_${new Date().toISOString().slice(0, 10)}.json"`,
    );
    res.send(JSON.stringify(bundle, null, 2));
  });

  app.post('/api/backup/restore', importLimiter, (req: Request, res: Response) => {
    try {
      const result = store.restoreBackupBundle(req.body);
      log('info', 'backup_restored', { count: result.restoredCount });
      res.json({
        ...store.getStatePayload(),
        restoredCount: result.restoredCount,
      });
    } catch (err) {
      handleStoreError(err, res);
    }
  });

  // --- Backward-Compatible Project Endpoints ---
  app.post('/api/project/reset', (_req: Request, res: Response) => {
    try {
      store.resetDemoProject();
      res.json(store.getStatePayload());
    } catch (err) {
      handleStoreError(err, res);
    }
  });

  app.post('/api/project/new', (req: Request, res: Response) => {
    const body = parseBody(CreateProjectInputSchema, req, res);
    if (!body) return;
    try {
      store.createProject(body);
      res.status(201).json(store.getStatePayload());
    } catch (err) {
      handleStoreError(err, res);
    }
  });

  app.put('/api/project/settings', (req: Request, res: Response) => {
    const body = parseBody(UpdateProjectSettingsSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    if (body.title !== undefined) project.title = body.title;
    if (body.genre !== undefined) project.genre = body.genre;
    if (body.target_runtime_min !== undefined) project.target_runtime_min = body.target_runtime_min;
    if (body.resolution !== undefined) project.resolution = body.resolution;
    if (body.ai_model_tier !== undefined) project.ai_model_tier = body.ai_model_tier;
    if (body.style_notes !== undefined) project.style_notes = body.style_notes;
    if (body.num_scenes_target !== undefined) project.num_scenes_target = body.num_scenes_target;
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  // --- Cast, Character DNA, Props & Locations ---
  app.get('/api/continuity', (_req: Request, res: Response) => {
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    res.json(analyzeContinuity(store.sim.project));
  });

  app.post('/api/characters', (req: Request, res: Response) => {
    const body = parseBody(CreateCharacterSchema, req, res);
    if (!body) return;
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    store.sim.addCharacter(body.name, body.description, body.dna);
    store.sim.runSimulation();
    store.persist();
    res.status(201).json(store.getStatePayload());
  });

  app.put('/api/characters/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'character id');
    if (!id) return;
    const body = parseBody(UpdateCharacterSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const ch = project.characters.find((c) => c.id === id);
    if (!ch) {
      res.status(404).json({ error: 'Character not found' });
      return;
    }
    if (body.name !== undefined) ch.name = body.name;
    if (body.description !== undefined) ch.description = body.description;
    if (body.continuity_notes !== undefined) ch.continuity_notes = body.continuity_notes;
    if (body.appearance_consistency_score !== undefined) {
      ch.appearance_consistency_score = body.appearance_consistency_score;
    }
    if (body.dna !== undefined) ch.dna = body.dna;
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  app.delete('/api/characters/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'character id');
    if (!id) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    project.characters = project.characters.filter((c) => c.id !== id);
    for (const sc of project.scenes) {
      sc.characters = sc.characters.filter((cid) => cid !== id);
      for (const sh of sc.shots) {
        sh.characters = sh.characters.filter((cid) => cid !== id);
      }
    }
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  app.post('/api/props', (req: Request, res: Response) => {
    const body = parseBody(CreatePropSchema, req, res);
    if (!body) return;
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    store.sim.addProp(body.name, body.description, body.critical);
    store.sim.runSimulation();
    store.persist();
    res.status(201).json(store.getStatePayload());
  });

  app.put('/api/props/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'prop id');
    if (!id) return;
    const body = parseBody(UpdatePropSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const prop = project.props.find((p) => p.id === id);
    if (!prop) {
      res.status(404).json({ error: 'Prop not found' });
      return;
    }
    if (body.name !== undefined) prop.name = body.name;
    if (body.description !== undefined) prop.description = body.description;
    if (body.critical !== undefined) prop.critical = body.critical;
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  app.delete('/api/props/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'prop id');
    if (!id) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    project.props = project.props.filter((p) => p.id !== id);
    for (const sc of project.scenes) {
      sc.props = sc.props.filter((pid) => pid !== id);
      for (const sh of sc.shots) {
        sh.props = sh.props.filter((pid) => pid !== id);
      }
    }
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  app.post('/api/locations', (req: Request, res: Response) => {
    const body = parseBody(CreateLocationSchema, req, res);
    if (!body) return;
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    store.sim.addLocation(body);
    store.sim.runSimulation();
    store.persist();
    res.status(201).json(store.getStatePayload());
  });

  app.put('/api/locations/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'location id');
    if (!id) return;
    const body = parseBody(UpdateLocationSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const loc = project.locations.find((l) => l.id === id);
    if (!loc) {
      res.status(404).json({ error: 'Location not found' });
      return;
    }
    Object.assign(loc, body);
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  app.delete('/api/locations/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'location id');
    if (!id) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    project.locations = project.locations.filter((l) => l.id !== id);
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  // --- Scenes & Shots ---
  app.post('/api/scenes', (req: Request, res: Response) => {
    const body = parseBody(CreateSceneSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const nextNumber = project.scenes.reduce((max, sc) => Math.max(max, sc.number), 0) + 1;
    store.sim.addScene({
      number: body.number ?? nextNumber,
      title: body.title,
      description: body.description,
      location: body.location,
      time_of_day: body.time_of_day,
      complexity: body.complexity,
    });
    store.sim.runSimulation();
    store.persist();
    res.status(201).json(store.getStatePayload());
  });

  app.delete('/api/scenes/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'scene id');
    if (!id) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    project.scenes = project.scenes.filter((sc) => sc.id !== id);
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  app.post('/api/scenes/:sceneId/shots', (req: Request, res: Response) => {
    const sceneId = parseId(req.params.sceneId, res, 'scene id');
    if (!sceneId) return;
    const body = parseBody(CreateShotSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const scene = project.scenes.find((s) => s.id === sceneId);
    if (!scene) {
      res.status(404).json({ error: 'Scene not found' });
      return;
    }
    const nextNum = scene.shots.reduce((max, sh) => Math.max(max, sh.shot_number), 0) + 1;
    const shot = store.sim.addShot(scene, {
      shot_number: body.shot_number ?? nextNum,
      shot_type: body.shot_type,
      description: body.description,
      duration_sec: body.duration_sec,
      complexity: body.complexity,
      has_vfx: body.has_vfx,
      has_dialogue: body.has_dialogue,
      has_action: body.has_action,
      character_names: body.character_names,
      prop_names: body.prop_names,
      location: body.location || scene.location,
      lighting_notes: body.lighting_notes,
    });
    if (body.camera_notes) shot.camera_notes = body.camera_notes;
    if (body.camera_angle) shot.camera_angle = body.camera_angle;
    if (body.camera_movement) shot.camera_movement = body.camera_movement;
    if (body.lens_mm) shot.lens_mm = body.lens_mm;
    if (body.depends_on_shot_ids) shot.depends_on_shot_ids = body.depends_on_shot_ids;
    store.sim.runSimulation();
    store.persist();
    res.status(201).json(store.getStatePayload());
  });

  app.put('/api/scenes/:sceneId/shots/:shotId', (req: Request, res: Response) => {
    const sceneId = parseId(req.params.sceneId, res, 'scene id');
    const shotId = parseId(req.params.shotId, res, 'shot id');
    if (!sceneId || !shotId) return;
    const body = parseBody(UpdateShotSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const scene = project.scenes.find((s) => s.id === sceneId);
    if (!scene) {
      res.status(404).json({ error: 'Scene not found' });
      return;
    }
    const shot = scene.shots.find((sh) => sh.id === shotId);
    if (!shot) {
      res.status(404).json({ error: 'Shot not found' });
      return;
    }

    if (body.shot_type !== undefined) shot.shot_type = body.shot_type;
    if (body.complexity !== undefined) shot.complexity = body.complexity;
    if (body.description !== undefined) shot.description = body.description;
    if (body.duration_sec !== undefined) shot.duration_sec = body.duration_sec;
    if (body.has_vfx !== undefined) shot.has_vfx = body.has_vfx;
    if (body.has_dialogue !== undefined) shot.has_dialogue = body.has_dialogue;
    if (body.has_action !== undefined) shot.has_action = body.has_action;
    if (body.location !== undefined) shot.location = body.location;
    if (body.lighting_notes !== undefined) shot.lighting_notes = body.lighting_notes;
    if (body.camera_notes !== undefined) shot.camera_notes = body.camera_notes;
    if (body.camera_angle !== undefined) shot.camera_angle = body.camera_angle;
    if (body.camera_movement !== undefined) shot.camera_movement = body.camera_movement;
    if (body.lens_mm !== undefined) shot.lens_mm = body.lens_mm;
    if (body.depends_on_shot_ids !== undefined) {
      shot.depends_on_shot_ids = body.depends_on_shot_ids;
    }
    if (body.storyboard !== undefined) {
      shot.storyboard = body.storyboard;
    }
    if (body.characters !== undefined) {
      const validIds = new Set(project.characters.map((c) => c.id));
      shot.characters = body.characters.filter((cid) => validIds.has(cid));
    }
    if (body.props !== undefined) {
      const validIds = new Set(project.props.map((p) => p.id));
      shot.props = body.props.filter((pid) => validIds.has(pid));
    }

    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  app.delete('/api/scenes/:sceneId/shots/:shotId', (req: Request, res: Response) => {
    const sceneId = parseId(req.params.sceneId, res, 'scene id');
    const shotId = parseId(req.params.shotId, res, 'shot id');
    if (!sceneId || !shotId) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const scene = project.scenes.find((s) => s.id === sceneId);
    if (!scene) {
      res.status(404).json({ error: 'Scene not found' });
      return;
    }
    scene.shots = scene.shots.filter((sh) => sh.id !== shotId);
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  // --- Simulation, Digital Twin 2.0, Budget Intelligence & Agents ---
  app.post('/api/simulate', (_req: Request, res: Response) => {
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  app.get('/api/twin', (_req: Request, res: Response) => {
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    res.json(analyzeDigitalTwin(store.sim.project));
  });

  app.post('/api/twin/simulate', (req: Request, res: Response) => {
    const body = parseBody(TwinSimulateInputSchema, req, res);
    if (!body) return;
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    res.json(analyzeDigitalTwin(store.sim.project, body));
  });

  app.put('/api/budget/config', (req: Request, res: Response) => {
    const body = parseBody(UpdateBudgetConfigSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const current = resolveBudgetConfig(project);
    project.budget_config = {
      ...current,
      currency: body.currency ?? current.currency,
      exchange_rate: body.exchange_rate ?? current.exchange_rate,
      target_budget_cap:
        body.target_budget_cap === null
          ? undefined
          : (body.target_budget_cap ?? current.target_budget_cap),
      contingency_pct: body.contingency_pct ?? current.contingency_pct,
      api_usage_usd: body.api_usage_usd ?? current.api_usage_usd,
      custom_rates: body.custom_rates
        ? { ...current.custom_rates, ...body.custom_rates }
        : current.custom_rates,
      actual_costs: body.actual_costs
        ? { ...current.actual_costs, ...body.actual_costs }
        : current.actual_costs,
      gpu_nodes: body.gpu_nodes ?? current.gpu_nodes,
      retry_multiplier: body.retry_multiplier ?? current.retry_multiplier,
      monte_carlo_iterations: body.monte_carlo_iterations ?? current.monte_carlo_iterations,
      monte_carlo_seed: body.monte_carlo_seed ?? current.monte_carlo_seed,
    };
    store.sim.runSimulation();
    store.persist();
    res.json(store.getStatePayload());
  });

  app.put('/api/budget/actuals', (req: Request, res: Response) => {
    const body = parseBody(UpdateBudgetActualSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const current = resolveBudgetConfig(project);
    const nextActuals = { ...current.actual_costs };
    if (body.amount_usd === 0) {
      delete nextActuals[body.item];
    } else {
      nextActuals[body.item] = body.amount_usd;
    }
    project.budget_config = {
      ...current,
      actual_costs: nextActuals,
    };
    store.persist();
    res.json(store.getStatePayload());
  });

  app.post('/api/agent/ask', (req: Request, res: Response) => {
    const body = parseBody(HeuristicAskSchema, req, res);
    if (!body) return;
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const agent = store.sim.getAgent();
    const answer = agent.answer(body.question);
    res.json({ question: body.question, answer });
  });

  app.get('/api/agent/providers', (_req: Request, res: Response) => {
    res.json({ providers: listLlmProviders() });
  });

  app.post('/api/agent/llm-chat', llmLimiter, async (req: Request, res: Response) => {
    const body = parseBody(LlmChatInputSchema, req, res);
    if (!body) return;
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    try {
      const result = await runAgentTurn(store.sim, {
        message: body.message,
        provider: body.provider,
        agent_role: body.agent_role,
        require_approval: body.require_approval,
        history: body.history,
      });
      store.persist();
      res.json({
        answer: result.answer,
        actionsTaken: result.actionsTaken,
        queuedCount: result.queuedCount,
        provider: result.provider,
        agent_role: result.agent_role,
        state: store.getStatePayload(),
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/agent/approvals/:id/resolve', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'approval id');
    if (!id) return;
    const decision = req.body?.decision === 'approved' ? 'approved' : req.body?.decision === 'rejected' ? 'rejected' : null;
    if (!decision) {
      res.status(400).json({ error: 'decision must be "approved" or "rejected"' });
      return;
    }
    try {
      const result = resolvePendingApproval(store.sim, id, decision);
      store.persist();
      res.json({ ...result, state: store.getStatePayload() });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Approval error' });
    }
  });

  app.delete('/api/agent/history', (_req: Request, res: Response) => {
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const agentState = ensureAgentState(project);
    agentState.history = [];
    store.persist();
    res.json(store.getStatePayload());
  });

  app.post('/api/agent/llm-audit', llmLimiter, async (_req: Request, res: Response) => {
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    try {
      const audit = await auditProjectWithLlm(store.sim);
      res.json({ audit });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/agent/script-breakdown', llmLimiter, async (req: Request, res: Response) => {
    const body = parseBody(ScriptBreakdownInputSchema, req, res);
    if (!body) return;
    try {
      const generated = await breakdownScriptWithLlm(store.sim, body.concept, {
        target_runtime_min: body.target_runtime_min,
        resolution: body.resolution,
        ai_model_tier: body.ai_model_tier,
      });
      store.sim.project = generated;
      store.persist();
      res.status(201).json(store.getStatePayload());
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // --- Script Intelligence & Cinematic Storyboard ---
  app.post('/api/script/analyze', async (req: Request, res: Response) => {
    const body = parseBody(ScriptAnalyzeInputSchema, req, res);
    if (!body) return;
    if (body.mode === 'gemini') {
      try {
        const result = await analyzeScreenplayDraftWithLlm(body.text, {
          filename: body.filename,
          target_runtime_min: body.target_runtime_min,
          resolution: body.resolution,
          ai_model_tier: body.ai_model_tier,
        });
        res.json(result);
      } catch (err) {
        const { status, message } = formatGeminiError(err);
        res.status(status).json({ error: message });
      }
      return;
    }
    const result = analyzeScreenplayLocal(body.text, {
      filename: body.filename,
      target_runtime_min: body.target_runtime_min,
      resolution: body.resolution,
      ai_model_tier: body.ai_model_tier,
    });
    res.json(result);
  });

  app.post('/api/script/commit', (req: Request, res: Response) => {
    const body = parseBody(ScriptCommitInputSchema, req, res);
    if (!body) return;
    try {
      commitScriptDraft(store.sim, body.draft, body.mode);
      store.persist();
      log('info', 'script_draft_committed', {
        mode: body.mode,
        title: body.draft.title,
        scenes: body.draft.scenes.length,
      });
      res.status(201).json(store.getStatePayload());
    } catch (err) {
      handleStoreError(err, res);
    }
  });

  app.get('/api/storyboard', (_req: Request, res: Response) => {
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    res.json(buildStoryboardReport(store.sim.project));
  });

  app.get('/api/storyboard/export', (_req: Request, res: Response) => {
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const report = buildStoryboardReport(store.sim.project);
    const md = formatStoryboardMarkdown(report);
    const safeName = store.sim.project.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'Storyboard';
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}_Storyboard.md"`);
    res.send(md);
  });

  // --- Generative AI Video Provider Adapters & Job Tracking ---
  app.get('/api/video/providers', (_req: Request, res: Response) => {
    res.json({ providers: listVideoProviders() });
  });

  app.get('/api/video/jobs', (_req: Request, res: Response) => {
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    res.json({ jobs: ensureVideoJobs(store.sim.project), providers: listVideoProviders() });
  });

  app.post('/api/video/jobs', async (req: Request, res: Response) => {
    const body = parseBody(CreateVideoJobSchema, req, res);
    if (!body) return;
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    try {
      const job = await createAndSubmitVideoJob(store.sim.project, body);
      store.persist();
      res.status(201).json({ job, state: store.getStatePayload() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create video job' });
    }
  });

  app.post('/api/video/jobs/:id/retry', async (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'video job id');
    if (!id) return;
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    try {
      const job = await retryVideoJob(store.sim.project, id);
      store.persist();
      res.json({ job, state: store.getStatePayload() });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Retry failed' });
    }
  });

  app.put('/api/video/jobs/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'video job id');
    if (!id) return;
    const body = parseBody(UpdateVideoJobSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const jobs = ensureVideoJobs(project);
    const job = jobs.find((j) => j.id === id);
    if (!job) {
      res.status(404).json({ error: 'Video job not found' });
      return;
    }
    if (body.status !== undefined) job.status = body.status;
    if (body.output_url !== undefined) job.output_url = body.output_url === null ? undefined : body.output_url;
    if (body.actual_cost_usd !== undefined) job.actual_cost_usd = body.actual_cost_usd;
    if (body.error_message !== undefined) {
      job.error_message = body.error_message === null ? undefined : body.error_message;
    }
    if (body.prompt !== undefined) job.prompt = body.prompt;
    job.updated_at = new Date().toISOString();
    recordRevision(project, 'Video Pipeline', 'video', `Updated video job ${job.shot_ref} (v${job.version}) → ${job.status}.`);
    store.persist();
    res.json(store.getStatePayload());
  });

  app.delete('/api/video/jobs/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'video job id');
    if (!id) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const jobs = ensureVideoJobs(project);
    project.video_jobs = jobs.filter((j) => j.id !== id);
    store.persist();
    res.json(store.getStatePayload());
  });

  // --- Production Workflow Management ---
  app.post('/api/workflow/seed', (_req: Request, res: Response) => {
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    seedDefaultWorkflow(project);
    store.persist();
    res.status(201).json(store.getStatePayload());
  });

  app.post('/api/workflow/tasks', (req: Request, res: Response) => {
    const body = parseBody(CreateWorkflowTaskSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const wf = ensureWorkflow(project);
    const task = {
      id: newId('tsk_'),
      ...body,
      updated_at: new Date().toISOString(),
    };
    wf.tasks.unshift(task);
    recordRevision(project, body.assignee || 'Producer', 'workflow', `Added task: "${task.title}"`);
    store.persist();
    res.status(201).json(store.getStatePayload());
  });

  app.put('/api/workflow/tasks/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'task id');
    if (!id) return;
    const body = parseBody(UpdateWorkflowTaskSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const wf = ensureWorkflow(project);
    const task = wf.tasks.find((t) => t.id === id);
    if (!task) {
      res.status(404).json({ error: 'Task not found' });
      return;
    }
    Object.assign(task, body, { updated_at: new Date().toISOString() });
    recordRevision(project, task.assignee || 'Producer', 'workflow', `Updated task "${task.title}" → ${task.status}`);
    store.persist();
    res.json(store.getStatePayload());
  });

  app.delete('/api/workflow/tasks/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'task id');
    if (!id) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const wf = ensureWorkflow(project);
    wf.tasks = wf.tasks.filter((t) => t.id !== id);
    store.persist();
    res.json(store.getStatePayload());
  });

  app.post('/api/workflow/milestones', (req: Request, res: Response) => {
    const body = parseBody(CreateWorkflowMilestoneSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const wf = ensureWorkflow(project);
    wf.milestones.push({ id: newId('ms_'), ...body });
    recordRevision(project, body.owner || 'Producer', 'workflow', `Added milestone: "${body.title}" (Day ${body.target_day})`);
    store.persist();
    res.status(201).json(store.getStatePayload());
  });

  app.put('/api/workflow/milestones/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'milestone id');
    if (!id) return;
    const body = parseBody(UpdateWorkflowMilestoneSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const wf = ensureWorkflow(project);
    const ms = wf.milestones.find((m) => m.id === id);
    if (!ms) {
      res.status(404).json({ error: 'Milestone not found' });
      return;
    }
    Object.assign(ms, body);
    recordRevision(project, ms.owner || 'Producer', 'workflow', `Milestone "${ms.title}" → ${ms.status}`);
    store.persist();
    res.json(store.getStatePayload());
  });

  app.delete('/api/workflow/milestones/:id', (req: Request, res: Response) => {
    const id = parseId(req.params.id, res, 'milestone id');
    if (!id) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const wf = ensureWorkflow(project);
    wf.milestones = wf.milestones.filter((m) => m.id !== id);
    store.persist();
    res.json(store.getStatePayload());
  });

  app.post('/api/workflow/comments', (req: Request, res: Response) => {
    const body = parseBody(CreateWorkflowCommentSchema, req, res);
    if (!body) return;
    const project = store.sim.project;
    if (!project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const wf = ensureWorkflow(project);
    wf.comments.unshift({
      id: newId('cmt_'),
      ...body,
      created_at: new Date().toISOString(),
    });
    recordRevision(project, body.author, 'workflow', `Commented on ${body.entity_ref}`);
    store.persist();
    res.status(201).json(store.getStatePayload());
  });

  // --- Exports ---
  app.get('/api/export/excel', async (_req: Request, res: Response) => {
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    try {
      const buf = await exportProjectToExcelBuffer(store.sim.project, store.sim.agentReport);
      const safeName = store.sim.project.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'CinemaTwin';
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}_CinemaTwin.xlsx"`);
      res.send(buf);
    } catch (err) {
      log('error', 'excel_export_failed', {
        error: err instanceof Error ? err.message : String(err),
      });
      res.status(500).json({ error: 'Failed to generate Excel workbook' });
    }
  });

  app.get('/api/export/json', (_req: Request, res: Response) => {
    if (!store.sim.project) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const safeName = store.sim.project.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'project';
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}_state.json"`);
    res.send(JSON.stringify(store.sim.project, null, 2));
  });

  // --- Executive Dashboard & Advanced Reports ---
  app.get('/api/dashboard', (_req: Request, res: Response) => {
    if (!store.sim.project || !store.sim.agentReport) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    res.json(
      buildDashboardMetrics(store.sim.project, store.listProjects(), store.sim.agentReport),
    );
  });

  app.get('/api/reports', (_req: Request, res: Response) => {
    res.json({ reports: REPORT_CATALOG });
  });

  app.get('/api/reports/:type', (req: Request, res: Response) => {
    if (!store.sim.project || !store.sim.agentReport) {
      res.status(400).json({ error: 'No active project' });
      return;
    }
    const rawType = String(req.params.type || '').trim();
    if (!(REPORT_TYPES as readonly string[]).includes(rawType)) {
      res.status(404).json({ error: `Unknown report type "${rawType}"` });
      return;
    }
    const report = buildStructuredReport(
      store.sim.project,
      store.sim.agentReport,
      rawType as ReportType,
    );
    if (req.query.format === 'markdown') {
      const safeName = store.sim.project.title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'CinemaTwin';
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}_${rawType}.md"`);
      res.send(report.markdown);
      return;
    }
    res.json(report);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '..', 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    log('info', 'server_started', { url: 'http://0.0.0.0:3000', mode: isProduction ? 'prod' : 'dev' });
  });
}

startServer().catch((err) => {
  log('error', 'server_start_failed', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
