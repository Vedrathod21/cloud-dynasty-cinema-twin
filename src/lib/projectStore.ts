import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AgentReport,
  BackupBundle,
  ProductionProject,
  ProjectSummaryMeta,
} from '../shared/schema.js';
import { buildSampleProject } from './demoProject.js';
import { analyzeContinuity } from './continuityEngine.js';
import { analyzeDigitalTwin } from './digitalTwin.js';
import { buildStoryboardReport } from './storyboardEngine.js';
import { listLlmProviders } from './agentOrchestrator.js';
import { listVideoProviders } from './videoAdapters.js';
import { log } from './logger.js';
import { migrateProjectJson, MigrationValidationError, validateBackupBundle } from './migration.js';
import { newId } from './models.js';
import { ProductionSimulator } from './simulator.js';

interface PersistedStoreShape {
  schema_version: string;
  updated_at: string;
  active_project_id: string;
  projects: ProductionProject[];
}

export class ProjectStoreError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export class ProjectStore {
  private readonly baseDir: string;
  private readonly storePath: string;
  private projects: Map<string, ProductionProject> = new Map();
  private activeProjectId: string = '';
  public readonly sim: ProductionSimulator = new ProductionSimulator();

  constructor(storageDir?: string) {
    const defaultDir =
      process.env.DATA_DIR ||
      (process.env.VERCEL
        ? path.join(os.tmpdir(), 'cinema-twin-data')
        : path.join(process.cwd(), 'data'));
    const resolvedBase = path.resolve(storageDir ?? defaultDir);
    this.baseDir = resolvedBase;
    const candidate = path.resolve(resolvedBase, 'projects_store.json');
    if (!candidate.startsWith(this.baseDir + path.sep)) {
      throw new Error('Invalid storage path');
    }
    this.storePath = candidate;
    this.loadOrSeed();
  }

  private loadOrSeed(): void {
    try {
      if (fs.existsSync(this.storePath)) {
        const rawText = fs.readFileSync(this.storePath, 'utf-8');
        const parsed = JSON.parse(rawText) as Partial<PersistedStoreShape>;
        if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          for (const rawProj of parsed.projects) {
            const migrated = migrateProjectJson(rawProj);
            this.projects.set(migrated.id, migrated);
          }
          const active =
            typeof parsed.active_project_id === 'string' &&
            this.projects.has(parsed.active_project_id)
              ? parsed.active_project_id
              : Array.from(this.projects.keys())[0];
          this.activeProjectId = active;
          this.loadActiveIntoSimulator();
          log('info', 'store_loaded', { count: this.projects.size, active: this.activeProjectId });
          return;
        }
      }
    } catch (err) {
      log('warn', 'store_load_failed_reseeding', {
        error: err instanceof Error ? err.message : String(err),
      });
    }

    this.projects.clear();
    buildSampleProject(this.sim);
    const seeded = this.sim.runSimulation();
    this.projects.set(seeded.id, seeded);
    this.activeProjectId = seeded.id;
    this.persist();
    log('info', 'store_seeded', { active: seeded.id, title: seeded.title });
  }

  private loadActiveIntoSimulator(): void {
    const proj = this.projects.get(this.activeProjectId);
    if (!proj) {
      throw new ProjectStoreError('Active project not found', 404);
    }
    this.sim.project = proj;
    this.sim.runSimulation();
  }

  public persist(): void {
    if (this.sim.project) {
      this.projects.set(this.sim.project.id, this.sim.project);
      this.activeProjectId = this.sim.project.id;
    }

    const payload: PersistedStoreShape = {
      schema_version: '0.2.0',
      updated_at: new Date().toISOString(),
      active_project_id: this.activeProjectId,
      projects: Array.from(this.projects.values()),
    };

    try {
      fs.mkdirSync(this.baseDir, { recursive: true });
      const tmpPath = path.resolve(this.baseDir, `projects_store.${process.pid}.tmp`);
      if (!tmpPath.startsWith(this.baseDir + path.sep)) {
        throw new Error('Invalid temp storage path');
      }
      fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.storePath);
    } catch (err) {
      log('warn', 'store_persist_failed_using_memory', {
        dir: this.baseDir,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  public listProjects(): ProjectSummaryMeta[] {
    return Array.from(this.projects.values()).map((p) => ({
      id: p.id,
      title: p.title,
      genre: p.genre,
      resolution: p.resolution,
      ai_model_tier: p.ai_model_tier,
      scenes_count: p.scenes.length,
      shots_count: p.scenes.reduce((a, s) => a + s.shots.length, 0),
      total_budget: p.total_budget,
      total_gpu_hours: p.total_gpu_hours,
      total_estimated_days: p.total_estimated_days,
      risk_level: String(p.metadata.agent_risk_level ?? 'N/A'),
      created_at: p.created_at,
      version: p.version,
    }));
  }

  public getStatePayload(): {
    project: ProductionProject;
    agentReport: AgentReport;
    summary: Array<{ Metric: string; Value: string | number }>;
    projects: ProjectSummaryMeta[];
    activeProjectId: string;
    continuity: ReturnType<typeof analyzeContinuity>;
    digitalTwin: ReturnType<typeof analyzeDigitalTwin>;
    storyboard: ReturnType<typeof buildStoryboardReport>;
    llmProviders: ReturnType<typeof listLlmProviders>;
    videoProviders: ReturnType<typeof listVideoProviders>;
  } {
    if (!this.sim.project || !this.sim.agentReport) {
      this.loadActiveIntoSimulator();
    }
    return {
      project: this.sim.project!,
      agentReport: this.sim.agentReport!,
      summary: this.sim.summaryTable(),
      projects: this.listProjects(),
      activeProjectId: this.activeProjectId,
      continuity: analyzeContinuity(this.sim.project!),
      digitalTwin: analyzeDigitalTwin(this.sim.project!),
      storyboard: buildStoryboardReport(this.sim.project!),
      llmProviders: listLlmProviders(),
      videoProviders: listVideoProviders(),
    };
  }

  public selectProject(id: string): void {
    if (!this.projects.has(id)) {
      throw new ProjectStoreError(`Project "${id}" not found`, 404);
    }
    this.activeProjectId = id;
    this.loadActiveIntoSimulator();
    this.persist();
  }

  public createProject(options: {
    title: string;
    genre?: string;
    target_runtime_min?: number;
    resolution?: string;
    ai_model_tier?: string;
    style_notes?: string;
    num_scenes_target?: number;
  }): ProductionProject {
    const created = this.sim.createProject(options);
    this.sim.runSimulation();
    this.projects.set(created.id, created);
    this.activeProjectId = created.id;
    this.persist();
    return created;
  }

  public duplicateProject(id: string): ProductionProject {
    const source = this.projects.get(id);
    if (!source) {
      throw new ProjectStoreError(`Project "${id}" not found`, 404);
    }
    const clone: ProductionProject = structuredClone(source);
    clone.id = newId('proj_');
    clone.title = `${source.title} (Copy)`;
    clone.created_at = new Date().toISOString();
    this.projects.set(clone.id, clone);
    this.activeProjectId = clone.id;
    this.sim.project = clone;
    this.sim.runSimulation();
    this.persist();
    return clone;
  }

  public deleteProject(id: string): void {
    if (!this.projects.has(id)) {
      throw new ProjectStoreError(`Project "${id}" not found`, 404);
    }
    if (this.projects.size <= 1) {
      throw new ProjectStoreError('Cannot delete the only remaining project.', 400);
    }
    this.projects.delete(id);
    if (this.activeProjectId === id) {
      this.activeProjectId = Array.from(this.projects.keys())[0];
      this.loadActiveIntoSimulator();
    }
    this.persist();
  }

  public resetDemoProject(): ProductionProject {
    buildSampleProject(this.sim);
    const demo = this.sim.runSimulation();
    this.projects.set(demo.id, demo);
    this.activeProjectId = demo.id;
    this.persist();
    return demo;
  }

  public importProject(rawJson: unknown): { project: ProductionProject; renamedId: boolean } {
    const migrated = migrateProjectJson(rawJson);
    let renamedId = false;
    if (this.projects.has(migrated.id)) {
      // Preserve original ID reference in metadata while avoiding overwriting an existing project
      migrated.metadata = {
        ...migrated.metadata,
        original_imported_id: migrated.id,
      };
      migrated.id = newId('proj_');
      migrated.title = `${migrated.title} (Imported)`;
      renamedId = true;
    }
    this.projects.set(migrated.id, migrated);
    this.activeProjectId = migrated.id;
    this.sim.project = migrated;
    this.sim.runSimulation();
    this.persist();
    return { project: migrated, renamedId };
  }

  public exportBackupBundle(): BackupBundle {
    return {
      format: 'cloud-dynasty-cinema-twin-backup',
      schema_version: '0.2.0',
      exported_at: new Date().toISOString(),
      active_project_id: this.activeProjectId,
      projects: Array.from(this.projects.values()),
    };
  }

  public restoreBackupBundle(rawBundle: unknown): { restoredCount: number; activeProjectId: string } {
    const bundle = validateBackupBundle(rawBundle);
    const nextMap = new Map<string, ProductionProject>();
    for (const proj of bundle.projects) {
      const migrated = migrateProjectJson(proj);
      nextMap.set(migrated.id, migrated);
    }
    this.projects = nextMap;
    this.activeProjectId = this.projects.has(bundle.active_project_id)
      ? bundle.active_project_id
      : Array.from(this.projects.keys())[0];
    this.loadActiveIntoSimulator();
    this.persist();
    return { restoredCount: this.projects.size, activeProjectId: this.activeProjectId };
  }
}

export { MigrationValidationError };
