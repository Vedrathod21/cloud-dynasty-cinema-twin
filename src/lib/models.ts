import crypto from 'node:crypto';
import { Genre, type ProductionProject } from '../shared/schema.js';

export {
  Genre,
  ShotType,
  Complexity,
  type Character,
  type CharacterDna,
  type LocationProfile,
  type Prop,
  type Shot,
  type Scene,
  type BudgetLine,
  type TimelinePhase,
  type ProductionProject,
  type AgentFinding,
  type AgentReport,
  type BackupBundle,
  type ProjectSummaryMeta,
} from '../shared/schema.js';

export function newId(prefix = ''): string {
  return `${prefix}${crypto.randomBytes(4).toString('hex')}`;
}

export function roundPy(value: number, decimals = 0): number {
  const factor = Math.pow(10, decimals);
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const diff = scaled - floor;
  let rounded: number;
  if (Math.abs(diff - 0.5) < 1e-12) {
    rounded = floor % 2 === 0 ? floor : floor + 1;
  } else {
    rounded = Math.round(scaled);
  }
  return rounded / factor;
}

export function createDefaultProject(overrides?: Partial<ProductionProject>): ProductionProject {
  return {
    id: newId('proj_'),
    title: 'Untitled Project',
    genre: Genre.SCI_FI,
    target_runtime_min: 12.0,
    style_notes: '',
    resolution: '1080p',
    ai_model_tier: 'pro',
    num_scenes_target: 8,
    scenes: [],
    characters: [],
    props: [],
    locations: [],
    budget_lines: [],
    timeline: [],
    total_budget: 0.0,
    total_gpu_hours: 0.0,
    total_estimated_days: 0.0,
    overall_continuity_risk: 0.0,
    overall_difficulty: 0.0,
    created_at: new Date().toISOString(),
    brand: 'Cloud Dynasty · Cinema Twin',
    version: '0.1.0',
    metadata: {},
    ...overrides,
  };
}
