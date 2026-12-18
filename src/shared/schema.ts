import { z } from 'zod';

export enum Genre {
  ACTION = 'action',
  DRAMA = 'drama',
  SCI_FI = 'sci-fi',
  FANTASY = 'fantasy',
  HORROR = 'horror',
  COMEDY = 'comedy',
  THRILLER = 'thriller',
  DOCUMENTARY = 'documentary',
  ANIMATION = 'animation',
  EXPERIMENTAL = 'experimental',
}

export enum ShotType {
  WIDE = 'wide',
  MEDIUM = 'medium',
  CLOSE_UP = 'close-up',
  EXTREME_CLOSE_UP = 'extreme-close-up',
  OVER_SHOULDER = 'over-shoulder',
  POV = 'pov',
  AERIAL = 'aerial',
  TRACKING = 'tracking',
  HANDHELD = 'handheld',
  STATIC = 'static',
  CRANE = 'crane',
  DOLLY = 'dolly',
}

export enum Complexity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  EXTREME = 'extreme',
}

export const GENRES = Object.values(Genre) as [Genre, ...Genre[]];
export const SHOT_TYPES = Object.values(ShotType) as [ShotType, ...ShotType[]];
export const COMPLEXITIES = Object.values(Complexity) as [Complexity, ...Complexity[]];
export const RESOLUTIONS = ['720p', '1080p', '4k'] as const;
export const MODEL_TIERS = ['standard', 'pro', 'ultra'] as const;

export const SafeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/, 'ID must contain only letters, numbers, underscores, or hyphens');

export const SafeHttpUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    'URL must start with http:// or https://',
  );

export const REVIEW_STATUSES = ['unreviewed', 'needs_review', 'approved'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const STORYBOARD_STATUSES = ['planned', 'prompt_ready', 'reference_attached', 'approved'] as const;
export type StoryboardStatus = (typeof STORYBOARD_STATUSES)[number];

export const ASPECT_RATIOS = ['2.39:1', '16:9', '1.85:1', '4:3', '9:16'] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'CAD', 'AUD'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string }> = {
  USD: { symbol: '$', label: 'US Dollar' },
  EUR: { symbol: '€', label: 'Euro' },
  GBP: { symbol: '£', label: 'British Pound' },
  INR: { symbol: '₹', label: 'Indian Rupee' },
  JPY: { symbol: '¥', label: 'Japanese Yen' },
  CAD: { symbol: 'C$', label: 'Canadian Dollar' },
  AUD: { symbol: 'A$', label: 'Australian Dollar' },
};

export const CustomRatesSchema = z.object({
  gpu_hour_standard: z.coerce.number().min(0).max(500).optional(),
  gpu_hour_pro: z.coerce.number().min(0).max(500).optional(),
  gpu_hour_ultra: z.coerce.number().min(0).max(500).optional(),
  human_producer_day: z.coerce.number().min(0).max(50000).optional(),
  human_editor_day: z.coerce.number().min(0).max(50000).optional(),
  human_vfx_artist_day: z.coerce.number().min(0).max(50000).optional(),
  prompt_engineering_hour: z.coerce.number().min(0).max(5000).optional(),
  storage_tb_month: z.coerce.number().min(0).max(5000).optional(),
  base_overhead: z.coerce.number().min(0).max(1000000).optional(),
});

export const BudgetConfigSchema = z.object({
  currency: z.enum(CURRENCIES).default('USD'),
  exchange_rate: z.coerce.number().positive().max(100000).default(1),
  target_budget_cap: z.coerce.number().min(0).max(100000000).optional(),
  contingency_pct: z.coerce.number().min(0).max(50).default(0),
  api_usage_usd: z.coerce.number().min(0).max(10000000).default(0),
  custom_rates: CustomRatesSchema.default({}),
  actual_costs: z.record(z.string().max(200), z.coerce.number().min(0).max(100000000)).default({}),
  gpu_nodes: z.coerce.number().int().min(1).max(64).default(4),
  retry_multiplier: z.coerce.number().min(1).max(4).default(1.2),
  monte_carlo_iterations: z.coerce.number().int().min(100).max(5000).default(1000),
  monte_carlo_seed: z.coerce.number().int().min(1).max(2147483647).default(42),
});

export const CharacterRelationshipSchema = z.object({
  target_character_id: z.string().max(80),
  relation: z.string().trim().min(1).max(120),
});

export const CharacterDnaSchema = z.object({
  wardrobe: z.string().max(1000).default(''),
  body_proportions: z.string().max(500).default(''),
  hairstyle: z.string().max(500).default(''),
  facial_features: z.string().max(500).default(''),
  age_appearance: z.string().max(200).default(''),
  voice_profile: z.string().max(500).default(''),
  personality: z.string().max(1000).default(''),
  relationships: z.array(CharacterRelationshipSchema).default([]),
  reference_urls: z.array(SafeHttpUrlSchema).max(20).default([]),
  review_status: z.enum(REVIEW_STATUSES).default('unreviewed'),
  deviation_notes: z.string().max(1000).default(''),
});

export const LocationProfileSchema = z.object({
  id: SafeIdSchema,
  name: z.string().trim().min(1).max(200),
  description: z.string().max(1000).default(''),
  set_design: z.string().max(1000).default(''),
  weather_atmosphere: z.string().max(300).default(''),
  default_time_of_day: z.string().max(100).default('day'),
  lighting_profile: z.string().max(500).default(''),
  palette: z.string().max(300).default(''),
  reference_urls: z.array(SafeHttpUrlSchema).max(20).default([]),
  consistency_notes: z.array(z.string().max(500)).default([]),
});

export const CharacterSchema = z.object({
  id: SafeIdSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).default(''),
  continuity_notes: z.array(z.string().max(500)).default([]),
  appearance_consistency_score: z.number().min(0).max(1).default(1.0),
  dna: CharacterDnaSchema.optional(),
});

export const PropSchema = z.object({
  id: SafeIdSchema,
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).default(''),
  critical: z.boolean().default(false),
});

export const StoryboardMetaSchema = z.object({
  composition_notes: z.string().max(1000).default(''),
  visual_prompt: z.string().max(3000).default(''),
  reference_url: SafeHttpUrlSchema.optional(),
  frame_status: z.enum(STORYBOARD_STATUSES).default('planned'),
  aspect_ratio: z.enum(ASPECT_RATIOS).default('2.39:1'),
  approved_by: z.string().max(120).optional(),
});

export const ShotSchema = z.object({
  id: SafeIdSchema,
  scene_id: SafeIdSchema,
  shot_number: z.number().int().min(1).max(10000),
  shot_type: z.nativeEnum(ShotType),
  description: z.string().max(2000).default(''),
  duration_sec: z.number().positive().max(3600),
  complexity: z.nativeEnum(Complexity),
  has_vfx: z.boolean().default(false),
  has_dialogue: z.boolean().default(false),
  has_action: z.boolean().default(false),
  characters: z.array(z.string().max(80)).default([]),
  props: z.array(z.string().max(80)).default([]),
  location: z.string().max(300).default(''),
  lighting_notes: z.string().max(1000).default(''),
  camera_notes: z.string().max(1000).default(''),
  difficulty_score: z.number().min(0).max(100).default(0),
  estimated_gen_time_min: z.number().min(0).default(0),
  estimated_gpu_hours: z.number().min(0).default(0),
  continuity_risk: z.number().min(0).max(1).default(0),
  notes: z.array(z.string().max(500)).default([]),
  camera_angle: z.string().max(120).optional(),
  camera_movement: z.string().max(120).optional(),
  lens_mm: z.string().max(60).optional(),
  depends_on_shot_ids: z.array(z.string().max(80)).default([]),
  lip_sync_score: z.number().min(0).max(100).optional(),
  priority_score: z.number().min(0).max(100).optional(),
  multi_pass_plan: z.string().max(200).optional(),
  storyboard: StoryboardMetaSchema.optional(),
});

export const SceneSchema = z.object({
  id: SafeIdSchema,
  number: z.number().int().min(1).max(10000),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).default(''),
  location: z.string().max(300).default(''),
  time_of_day: z.string().max(100).default('day'),
  estimated_runtime_sec: z.number().min(0).default(0),
  shots: z.array(ShotSchema).default([]),
  characters: z.array(z.string().max(80)).default([]),
  props: z.array(z.string().max(80)).default([]),
  complexity: z.nativeEnum(Complexity).default(Complexity.MEDIUM),
  continuity_notes: z.array(z.string().max(500)).default([]),
  risk_flags: z.array(z.string().max(300)).default([]),
});

export const BudgetLineSchema = z.object({
  category: z.string().max(120),
  item: z.string().max(200),
  quantity: z.number().min(0),
  unit_cost: z.number().min(0),
  total: z.number().min(0),
  notes: z.string().max(500).default(''),
  is_ai_compute: z.boolean().default(false),
});

export const TimelinePhaseSchema = z.object({
  name: z.string().max(200),
  start_day: z.number().min(0),
  duration_days: z.number().min(0),
  dependencies: z.array(z.string().max(200)).default([]),
  status: z.string().max(50).default('planned'),
  notes: z.string().max(500).default(''),
});

// Milestone 5: AI Agent, Video Generation Adapters & Workflow Schemas
export const LLM_PROVIDER_IDS = [
  'local_heuristic',
  'gemini',
  'openai_compatible',
  'anthropic_compatible',
] as const;
export type LlmProviderId = (typeof LLM_PROVIDER_IDS)[number];

export const AGENT_ROLES = [
  'line_producer',
  'script_analyst',
  'budget_optimizer',
  'continuity_supervisor',
  'shot_planner',
  'risk_analyst',
  'creative_director',
] as const;
export type AgentRole = (typeof AGENT_ROLES)[number];

export const AGENT_ROLE_META: Record<AgentRole, { label: string; focus: string }> = {
  line_producer: { label: 'Line Producer', focus: 'Overall production execution, schedule & trade-offs' },
  script_analyst: { label: 'Script Analyst', focus: 'Narrative structure, pacing & breakdown gaps' },
  budget_optimizer: { label: 'Budget Optimizer', focus: 'Compute tiers, vendor rates & cost reduction' },
  continuity_supervisor: { label: 'Continuity Supervisor', focus: 'Character DNA, props & location consistency' },
  shot_planner: { label: 'Shot Planner', focus: 'Camera language, dependencies & multi-pass strategy' },
  risk_analyst: { label: 'Risk Analyst', focus: 'Bottlenecks, tail risk & retry exposure' },
  creative_director: { label: 'Creative Director', focus: 'Visual tone, framing & artistic cohesion' },
};

export const AgentMessageSchema = z.object({
  id: z.string().max(80),
  role: z.enum(['user', 'assistant']),
  text: z.string().max(12000),
  provider: z.enum(LLM_PROVIDER_IDS).optional(),
  agent_role: z.enum(AGENT_ROLES).optional(),
  actions: z.array(z.string().max(500)).default([]),
  created_at: z.string().max(100),
  estimated_tokens: z.number().int().min(0).optional(),
});

export const AgentUsageStatsSchema = z.object({
  total_requests: z.number().int().min(0).default(0),
  estimated_input_tokens: z.number().int().min(0).default(0),
  estimated_output_tokens: z.number().int().min(0).default(0),
  estimated_cost_usd: z.number().min(0).default(0),
  by_provider: z.record(z.string(), z.number().int().min(0)).default({}),
});

export const PendingApprovalSchema = z.object({
  id: SafeIdSchema,
  tool_name: z.enum(['update_project_settings', 'add_scene', 'add_shot', 'update_shot']),
  summary: z.string().max(500),
  args: z.record(z.string(), z.unknown()),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  agent_role: z.enum(AGENT_ROLES).default('line_producer'),
  created_at: z.string().max(100),
  resolved_at: z.string().max(100).optional(),
});

export const VIDEO_JOB_STATUSES = ['queued', 'submitted', 'failed', 'completed', 'cancelled'] as const;
export type VideoJobStatus = (typeof VIDEO_JOB_STATUSES)[number];

export const VideoJobSchema = z.object({
  id: SafeIdSchema,
  scene_id: SafeIdSchema,
  shot_id: SafeIdSchema,
  shot_ref: z.string().max(40),
  provider_id: z.string().trim().min(1).max(80),
  prompt: z.string().trim().min(1).max(3000),
  reference_urls: z.array(SafeHttpUrlSchema).max(10).default([]),
  duration_sec: z.number().positive().max(300),
  aspect_ratio: z.enum(ASPECT_RATIOS).default('2.39:1'),
  resolution: z.enum(RESOLUTIONS).default('1080p'),
  status: z.enum(VIDEO_JOB_STATUSES).default('queued'),
  version: z.number().int().min(1).default(1),
  retry_count: z.number().int().min(0).default(0),
  estimated_cost_usd: z.number().min(0).default(0),
  actual_cost_usd: z.number().min(0).default(0),
  output_url: SafeHttpUrlSchema.optional(),
  error_message: z.string().max(1000).optional(),
  provider_job_id: z.string().max(200).optional(),
  created_at: z.string().max(100),
  updated_at: z.string().max(100),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export const WORKFLOW_PHASES = [
  'development',
  'pre_production',
  'generation',
  'vfx_post',
  'review_delivery',
] as const;
export type WorkflowPhase = (typeof WORKFLOW_PHASES)[number];

export const WORKFLOW_TASK_STATUSES = ['todo', 'in_progress', 'blocked', 'review', 'done'] as const;
export type WorkflowTaskStatus = (typeof WORKFLOW_TASK_STATUSES)[number];

export const WORKFLOW_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
export type WorkflowPriority = (typeof WORKFLOW_PRIORITIES)[number];

export const WorkflowTaskSchema = z.object({
  id: SafeIdSchema,
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1500).default(''),
  phase: z.enum(WORKFLOW_PHASES).default('pre_production'),
  status: z.enum(WORKFLOW_TASK_STATUSES).default('todo'),
  priority: z.enum(WORKFLOW_PRIORITIES).default('medium'),
  assignee: z.string().max(120).default('Unassigned'),
  due_day: z.coerce.number().min(0).max(1000).default(1),
  depends_on_task_ids: z.array(SafeIdSchema).max(20).default([]),
  linked_shot_ref: z.string().max(40).optional(),
  updated_at: z.string().max(100),
});

export const WorkflowMilestoneSchema = z.object({
  id: SafeIdSchema,
  title: z.string().trim().min(1).max(200),
  target_day: z.coerce.number().min(0).max(1000).default(1),
  status: z.enum(['upcoming', 'at_risk', 'completed']).default('upcoming'),
  owner: z.string().max(120).default('Producer'),
});

export const WorkflowCommentSchema = z.object({
  id: SafeIdSchema,
  author: z.string().trim().min(1).max(120).default('Producer'),
  entity_type: z.enum(['project', 'scene', 'shot', 'task']).default('project'),
  entity_ref: z.string().trim().min(1).max(120).default('Project'),
  text: z.string().trim().min(1).max(2000),
  created_at: z.string().max(100),
});

export const RevisionEntrySchema = z.object({
  id: SafeIdSchema,
  timestamp: z.string().max(100),
  actor: z.string().max(120),
  category: z.enum(['agent', 'workflow', 'video', 'simulation']).default('workflow'),
  summary: z.string().max(500),
});

export const ProjectWorkflowSchema = z.object({
  tasks: z.array(WorkflowTaskSchema).default([]),
  milestones: z.array(WorkflowMilestoneSchema).default([]),
  comments: z.array(WorkflowCommentSchema).default([]),
  revisions: z.array(RevisionEntrySchema).default([]),
});

export const ProductionProjectSchema = z.object({
  id: SafeIdSchema,
  title: z.string().trim().min(1).max(200),
  genre: z.nativeEnum(Genre),
  target_runtime_min: z.number().positive().max(600),
  style_notes: z.string().max(4000).default(''),
  resolution: z.string().min(1).max(20).default('1080p'),
  ai_model_tier: z.string().min(1).max(20).default('pro'),
  num_scenes_target: z.number().int().min(1).max(500).default(8),
  scenes: z.array(SceneSchema).default([]),
  characters: z.array(CharacterSchema).default([]),
  props: z.array(PropSchema).default([]),
  locations: z.array(LocationProfileSchema).default([]),
  budget_lines: z.array(BudgetLineSchema).default([]),
  budget_config: BudgetConfigSchema.optional(),
  timeline: z.array(TimelinePhaseSchema).default([]),
  total_budget: z.number().min(0).default(0),
  total_gpu_hours: z.number().min(0).default(0),
  total_estimated_days: z.number().min(0).default(0),
  overall_continuity_risk: z.number().min(0).max(1).default(0),
  overall_difficulty: z.number().min(0).max(100).default(0),
  created_at: z.string().min(1).max(100),
  brand: z.string().max(120).default('Cloud Dynasty · Cinema Twin'),
  version: z.string().max(40).default('0.2.0'),
  metadata: z.record(z.string(), z.unknown()).default({}),
  agent_history: z.array(AgentMessageSchema).optional(),
  agent_usage: AgentUsageStatsSchema.optional(),
  pending_approvals: z.array(PendingApprovalSchema).optional(),
  video_jobs: z.array(VideoJobSchema).optional(),
  workflow: ProjectWorkflowSchema.optional(),
});

export const BackupBundleSchema = z.object({
  format: z.literal('cloud-dynasty-cinema-twin-backup'),
  schema_version: z.string().min(1).max(20),
  exported_at: z.string().min(1).max(100),
  active_project_id: SafeIdSchema,
  projects: z.array(ProductionProjectSchema).min(1).max(200),
});

// API Request Validation Schemas
export const CreateProjectInputSchema = z.object({
  title: z.string().trim().min(1).max(200).default('Untitled Project'),
  genre: z.nativeEnum(Genre).default(Genre.SCI_FI),
  target_runtime_min: z.coerce.number().min(0.5).max(600).default(10),
  resolution: z.enum(RESOLUTIONS).default('1080p'),
  ai_model_tier: z.enum(MODEL_TIERS).default('pro'),
  style_notes: z.string().max(4000).default(''),
  num_scenes_target: z.coerce.number().int().min(1).max(500).default(8),
});

export const UpdateProjectSettingsSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  genre: z.nativeEnum(Genre).optional(),
  target_runtime_min: z.coerce.number().min(0.5).max(600).optional(),
  resolution: z.enum(RESOLUTIONS).optional(),
  ai_model_tier: z.enum(MODEL_TIERS).optional(),
  style_notes: z.string().max(4000).optional(),
  num_scenes_target: z.coerce.number().int().min(1).max(500).optional(),
});

export const CreateCharacterSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).default(''),
  dna: CharacterDnaSchema.optional(),
});

export const UpdateCharacterSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  continuity_notes: z.array(z.string().max(500)).max(30).optional(),
  appearance_consistency_score: z.coerce.number().min(0).max(1).optional(),
  dna: CharacterDnaSchema.optional(),
});

export const CreatePropSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(1000).default(''),
  critical: z.boolean().default(false),
});

export const UpdatePropSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  critical: z.boolean().optional(),
});

export const CreateLocationSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().max(1000).default(''),
  set_design: z.string().max(1000).default(''),
  weather_atmosphere: z.string().max(300).default(''),
  default_time_of_day: z.string().max(100).default('day'),
  lighting_profile: z.string().max(500).default(''),
  palette: z.string().max(300).default(''),
  reference_urls: z.array(SafeHttpUrlSchema).max(20).default([]),
  consistency_notes: z.array(z.string().max(500)).max(30).default([]),
});

export const UpdateLocationSchema = CreateLocationSchema.partial();

export const CreateSceneSchema = z.object({
  number: z.coerce.number().int().min(1).max(10000).optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).default(''),
  location: z.string().trim().max(300).default('Studio Stage'),
  time_of_day: z.string().trim().max(100).default('day'),
  complexity: z.nativeEnum(Complexity).default(Complexity.MEDIUM),
});

export const CreateShotSchema = z.object({
  shot_number: z.coerce.number().int().min(1).max(10000).optional(),
  shot_type: z.nativeEnum(ShotType).default(ShotType.MEDIUM),
  description: z.string().max(2000).default('New shot'),
  duration_sec: z.coerce.number().min(0.5).max(3600).default(4),
  complexity: z.nativeEnum(Complexity).default(Complexity.MEDIUM),
  has_vfx: z.boolean().default(false),
  has_dialogue: z.boolean().default(false),
  has_action: z.boolean().default(false),
  character_names: z.array(z.string().max(120)).default([]),
  prop_names: z.array(z.string().max(120)).default([]),
  location: z.string().max(300).default(''),
  lighting_notes: z.string().max(1000).default(''),
  camera_notes: z.string().max(1000).default(''),
  camera_angle: z.string().max(120).optional(),
  camera_movement: z.string().max(120).optional(),
  lens_mm: z.string().max(60).optional(),
  depends_on_shot_ids: z.array(z.string().max(80)).max(20).default([]),
});

export const UpdateShotSchema = z.object({
  shot_type: z.nativeEnum(ShotType).optional(),
  description: z.string().max(2000).optional(),
  duration_sec: z.coerce.number().min(0.5).max(3600).optional(),
  complexity: z.nativeEnum(Complexity).optional(),
  has_vfx: z.boolean().optional(),
  has_dialogue: z.boolean().optional(),
  has_action: z.boolean().optional(),
  characters: z.array(z.string().max(80)).optional(),
  props: z.array(z.string().max(80)).optional(),
  location: z.string().max(300).optional(),
  lighting_notes: z.string().max(1000).optional(),
  camera_notes: z.string().max(1000).optional(),
  camera_angle: z.string().max(120).optional(),
  camera_movement: z.string().max(120).optional(),
  lens_mm: z.string().max(60).optional(),
  depends_on_shot_ids: z.array(z.string().max(80)).max(20).optional(),
  storyboard: StoryboardMetaSchema.optional(),
});

export const LlmChatInputSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  provider: z.enum(LLM_PROVIDER_IDS).default('gemini'),
  agent_role: z.enum(AGENT_ROLES).default('line_producer'),
  require_approval: z.boolean().default(true),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(6000),
      }),
    )
    .max(20)
    .default([]),
});

export const ScriptBreakdownInputSchema = z.object({
  concept: z.string().trim().min(5).max(15000),
  target_runtime_min: z.coerce.number().min(0.5).max(180).default(6),
  resolution: z.enum(RESOLUTIONS).default('1080p'),
  ai_model_tier: z.enum(MODEL_TIERS).default('pro'),
});

export const HeuristicAskSchema = z.object({
  question: z.string().trim().max(1000).default(''),
});

export const UpdateBudgetConfigSchema = z.object({
  currency: z.enum(CURRENCIES).optional(),
  exchange_rate: z.coerce.number().positive().max(100000).optional(),
  target_budget_cap: z.coerce.number().min(0).max(100000000).nullable().optional(),
  contingency_pct: z.coerce.number().min(0).max(50).optional(),
  api_usage_usd: z.coerce.number().min(0).max(10000000).optional(),
  custom_rates: CustomRatesSchema.optional(),
  actual_costs: z.record(z.string().max(200), z.coerce.number().min(0).max(100000000)).optional(),
  gpu_nodes: z.coerce.number().int().min(1).max(64).optional(),
  retry_multiplier: z.coerce.number().min(1).max(4).optional(),
  monte_carlo_iterations: z.coerce.number().int().min(100).max(5000).optional(),
  monte_carlo_seed: z.coerce.number().int().min(1).max(2147483647).optional(),
});

export const UpdateBudgetActualSchema = z.object({
  item: z.string().trim().min(1).max(200),
  amount_usd: z.coerce.number().min(0).max(100000000),
});

export const TwinSimulateInputSchema = z.object({
  gpu_nodes: z.coerce.number().int().min(1).max(64).optional(),
  retry_multiplier: z.coerce.number().min(1).max(4).optional(),
  iterations: z.coerce.number().int().min(100).max(5000).optional(),
  seed: z.coerce.number().int().min(1).max(2147483647).optional(),
});

export const ScriptAnalyzeInputSchema = z.object({
  text: z.string().trim().min(15).max(250000),
  filename: z.string().max(200).optional(),
  mode: z.enum(['local', 'gemini']).default('local'),
  target_runtime_min: z.coerce.number().min(0.5).max(180).optional(),
  resolution: z.enum(RESOLUTIONS).default('1080p'),
  ai_model_tier: z.enum(MODEL_TIERS).default('pro'),
});

export const ScriptDraftShotSchema = z.object({
  shot_number: z.coerce.number().int().min(1).max(1000),
  shot_type: z.nativeEnum(ShotType).default(ShotType.MEDIUM),
  description: z.string().trim().min(1).max(1500),
  duration_sec: z.coerce.number().min(0.5).max(300).default(4),
  complexity: z.nativeEnum(Complexity).default(Complexity.MEDIUM),
  has_vfx: z.boolean().default(false),
  has_dialogue: z.boolean().default(false),
  has_action: z.boolean().default(false),
  character_names: z.array(z.string().max(120)).default([]),
  prop_names: z.array(z.string().max(120)).default([]),
});

export const ScriptDraftSceneSchema = z.object({
  number: z.coerce.number().int().min(1).max(500),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).default(''),
  location: z.string().trim().max(200).default('Studio Stage'),
  time_of_day: z.string().trim().max(60).default('day'),
  complexity: z.nativeEnum(Complexity).default(Complexity.MEDIUM),
  estimated_duration_sec: z.coerce.number().min(1).max(3600).default(20),
  dialogue_lines: z.coerce.number().int().min(0).max(5000).default(0),
  action_lines: z.coerce.number().int().min(0).max(5000).default(0),
  shots: z.array(ScriptDraftShotSchema).default([]),
});

export const ScriptDraftSchema = z.object({
  title: z.string().trim().min(1).max(200).default('Untitled Screenplay'),
  genre: z.nativeEnum(Genre).default(Genre.SCI_FI),
  style_notes: z.string().max(2000).default(''),
  resolution: z.enum(RESOLUTIONS).default('1080p'),
  ai_model_tier: z.enum(MODEL_TIERS).default('pro'),
  target_runtime_min: z.coerce.number().min(0.5).max(600).default(5),
  characters: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        description: z.string().max(500).default(''),
      }),
    )
    .default([]),
  props: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        description: z.string().max(500).default(''),
        critical: z.boolean().default(false),
      }),
    )
    .default([]),
  scenes: z.array(ScriptDraftSceneSchema).min(1).max(100),
});

export const ScriptCommitInputSchema = z.object({
  mode: z.enum(['new_project', 'append_scenes']).default('new_project'),
  draft: ScriptDraftSchema,
});

// Milestone 5 API Request Schemas
export const CreateVideoJobSchema = z.object({
  scene_id: SafeIdSchema,
  shot_id: SafeIdSchema,
  provider_id: z.string().trim().min(1).max(80).default('prompt_package'),
  prompt: z.string().trim().min(1).max(3000).optional(),
  reference_urls: z.array(SafeHttpUrlSchema).max(10).default([]),
  aspect_ratio: z.enum(ASPECT_RATIOS).default('2.39:1'),
  resolution: z.enum(RESOLUTIONS).default('1080p'),
});

export const UpdateVideoJobSchema = z.object({
  status: z.enum(VIDEO_JOB_STATUSES).optional(),
  output_url: SafeHttpUrlSchema.nullable().optional(),
  actual_cost_usd: z.coerce.number().min(0).max(1000000).optional(),
  error_message: z.string().max(1000).nullable().optional(),
  prompt: z.string().trim().min(1).max(3000).optional(),
});

export const CreateWorkflowTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1500).default(''),
  phase: z.enum(WORKFLOW_PHASES).default('pre_production'),
  status: z.enum(WORKFLOW_TASK_STATUSES).default('todo'),
  priority: z.enum(WORKFLOW_PRIORITIES).default('medium'),
  assignee: z.string().trim().max(120).default('Unassigned'),
  due_day: z.coerce.number().min(0).max(1000).default(1),
  depends_on_task_ids: z.array(SafeIdSchema).max(20).default([]),
  linked_shot_ref: z.string().max(40).optional(),
});

export const UpdateWorkflowTaskSchema = CreateWorkflowTaskSchema.partial();

export const CreateWorkflowMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200),
  target_day: z.coerce.number().min(0).max(1000).default(1),
  status: z.enum(['upcoming', 'at_risk', 'completed']).default('upcoming'),
  owner: z.string().trim().max(120).default('Producer'),
});

export const UpdateWorkflowMilestoneSchema = CreateWorkflowMilestoneSchema.partial();

export const CreateWorkflowCommentSchema = z.object({
  author: z.string().trim().min(1).max(120).default('Producer'),
  entity_type: z.enum(['project', 'scene', 'shot', 'task']).default('project'),
  entity_ref: z.string().trim().min(1).max(120).default('Project'),
  text: z.string().trim().min(1).max(2000),
});

export type AgentMessage = z.infer<typeof AgentMessageSchema>;
export type AgentUsageStats = z.infer<typeof AgentUsageStatsSchema>;
export type PendingApproval = z.infer<typeof PendingApprovalSchema>;
export type VideoJob = z.infer<typeof VideoJobSchema>;
export type WorkflowTask = z.infer<typeof WorkflowTaskSchema>;
export type WorkflowMilestone = z.infer<typeof WorkflowMilestoneSchema>;
export type WorkflowComment = z.infer<typeof WorkflowCommentSchema>;
export type RevisionEntry = z.infer<typeof RevisionEntrySchema>;
export type ProjectWorkflow = z.infer<typeof ProjectWorkflowSchema>;
export type StoryboardMeta = z.infer<typeof StoryboardMetaSchema>;
export type ScriptDraftShot = z.infer<typeof ScriptDraftShotSchema>;
export type ScriptDraftScene = z.infer<typeof ScriptDraftSceneSchema>;
export type ScriptDraft = z.infer<typeof ScriptDraftSchema>;
export type CustomRates = z.infer<typeof CustomRatesSchema>;
export type BudgetConfig = z.infer<typeof BudgetConfigSchema>;
export type CharacterDna = z.infer<typeof CharacterDnaSchema>;
export type LocationProfile = z.infer<typeof LocationProfileSchema>;
export type Character = z.infer<typeof CharacterSchema>;
export type Prop = z.infer<typeof PropSchema>;
export type Shot = z.infer<typeof ShotSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type BudgetLine = z.infer<typeof BudgetLineSchema>;
export type TimelinePhase = z.infer<typeof TimelinePhaseSchema>;
export type ProductionProject = z.infer<typeof ProductionProjectSchema>;
export type BackupBundle = z.infer<typeof BackupBundleSchema>;

export interface ContinuityWarning {
  severity: 'info' | 'warning' | 'critical';
  category: 'character' | 'prop' | 'location' | 'shot';
  message: string;
  sceneNumber?: number;
  shotNumber?: number;
}

export interface CharacterMatrixEntry {
  id: string;
  name: string;
  dna_completeness: number; // 0-100
  confidence_score: number; // 0-1 heuristic measurable confidence
  review_status: ReviewStatus;
  reference_count: number;
  scene_numbers: number[];
  shot_count: number;
}

export interface PropMatrixEntry {
  id: string;
  name: string;
  critical: boolean;
  scene_numbers: number[];
  shot_count: number;
}

export interface ContinuityReport {
  character_matrix: CharacterMatrixEntry[];
  prop_matrix: PropMatrixEntry[];
  warnings: ContinuityWarning[];
  unlinked_locations: string[];
}

export interface AgentFinding {
  area: string;
  metric: string;
  value: number;
  detail: string | Array<{ scene: number; shot: number; risk: number; desc: string }>;
}

export interface AgentReport {
  brand: string;
  project_title: string;
  executive_summary: string;
  findings: AgentFinding[];
  recommendations: string[];
  priority_generation_order: string[];
  overall_risk_level: 'LOW' | 'MODERATE' | 'HIGH';
  confidence: number;
}

export interface LlmAuditResult {
  executive_verdict: string;
  key_risks: Array<{ title: string; severity: 'LOW' | 'MODERATE' | 'HIGH'; mitigation: string }>;
  cost_optimizations: Array<{ action: string; estimated_impact: string }>;
  continuity_plan: string[];
}

export interface ProjectSummaryMeta {
  id: string;
  title: string;
  genre: Genre;
  resolution: string;
  ai_model_tier: string;
  scenes_count: number;
  shots_count: number;
  total_budget: number;
  total_gpu_hours: number;
  total_estimated_days: number;
  risk_level: string;
  created_at: string;
  version: string;
}

export interface ScenarioSummary {
  key: 'best' | 'expected' | 'worst';
  label: string;
  gpu_hours: number;
  total_budget_usd: number;
  estimated_days: number;
  gen_days: number;
  continuity_risk: number;
  retry_multiplier: number;
  gpu_nodes: number;
  cost_delta_pct: number;
  notes: string;
}

export interface MonteCarloStats {
  p10: number;
  p50: number;
  p80: number;
  p90: number;
  mean: number;
  min: number;
  max: number;
  std_dev: number;
}

export interface HistogramBin {
  min: number;
  max: number;
  count: number;
}

export interface SensitivityEntry {
  factor: string;
  low_label: string;
  high_label: string;
  low_budget_usd: number;
  base_budget_usd: number;
  high_budget_usd: number;
  swing_usd: number;
}

export interface TimelineSensitivityPoint {
  gpu_nodes: number;
  gen_days: number;
  total_days: number;
  wave_wall_hours: number;
  daily_gpu_utilization_pct: number;
}

export interface GenerationWave {
  wave: number;
  shot_refs: string[];
  shot_count: number;
  total_gpu_hours: number;
  estimated_wall_hours: number;
  has_bottleneck: boolean;
}

export interface BottleneckEntry {
  type: 'gpu_heavy' | 'continuity' | 'dependency_chain' | 'lip_sync' | 'cycle';
  severity: 'info' | 'warning' | 'critical';
  label: string;
  metric: string;
  recommendation: string;
}

export interface BudgetAlert {
  severity: 'info' | 'warning' | 'critical';
  message: string;
}

export interface BudgetVarianceRow {
  item: string;
  category: string;
  estimated_usd: number;
  actual_usd: number;
  variance_usd: number;
  variance_pct: number;
  is_ai_compute: boolean;
}

export interface BudgetCategorySummary {
  category: string;
  estimated_usd: number;
  actual_usd: number;
  share_pct: number;
}

export interface BudgetIntelligenceReport {
  currency: CurrencyCode;
  currency_symbol: string;
  exchange_rate: number;
  estimated_total_usd: number;
  contingency_usd: number;
  api_usage_usd: number;
  actual_total_usd: number;
  variance_total_usd: number;
  target_budget_cap_usd: number | null;
  cap_utilization_pct: number | null;
  category_breakdown: BudgetCategorySummary[];
  variance_rows: BudgetVarianceRow[];
  alerts: BudgetAlert[];
}

export interface DigitalTwinReport {
  generated_at: string;
  assumptions: {
    gpu_nodes: number;
    retry_multiplier: number;
    iterations: number;
    seed: number;
    contingency_pct: number;
    resolution: string;
    ai_model_tier: string;
  };
  scenarios: ScenarioSummary[];
  monte_carlo: {
    iterations: number;
    seed: number;
    budget_usd: MonteCarloStats;
    gpu_hours: MonteCarloStats;
    timeline_days: MonteCarloStats;
    budget_histogram: HistogramBin[];
    timeline_histogram: HistogramBin[];
  };
  budget_sensitivity: SensitivityEntry[];
  timeline_sensitivity: TimelineSensitivityPoint[];
  waves: GenerationWave[];
  critical_path: string[];
  cycle_detected: boolean;
  bottlenecks: BottleneckEntry[];
  budget_intelligence: BudgetIntelligenceReport;
  disclaimer: string;
}

export interface ScriptIssue {
  severity: 'info' | 'warning' | 'critical';
  category: 'structure' | 'continuity' | 'character' | 'pacing';
  message: string;
  sceneNumber?: number;
}

export interface ScriptAnalysisResult {
  source: 'local' | 'gemini';
  filename?: string;
  stats: {
    lines: number;
    words: number;
    estimated_pages: number;
    scenes_detected: number;
    characters_detected: number;
    dialogue_blocks: number;
    action_blocks: number;
    estimated_runtime_min: number;
  };
  draft: ScriptDraft;
  issues: ScriptIssue[];
  suggestions: string[];
}

export interface StoryboardFrame {
  scene_id: string;
  scene_number: number;
  scene_title: string;
  location: string;
  time_of_day: string;
  shot_id: string;
  shot_number: number;
  shot_ref: string;
  shot_type: ShotType;
  description: string;
  duration_sec: number;
  camera_angle: string;
  camera_movement: string;
  lens_mm: string;
  lighting_recommendation: string;
  composition_notes: string;
  visual_prompt: string;
  reference_url?: string;
  character_names: string[];
  prop_names: string[];
  difficulty_score: number;
  continuity_risk: number;
  frame_status: StoryboardStatus;
  aspect_ratio: AspectRatio;
  approved_by?: string;
}

export interface StoryboardReport {
  project_title: string;
  style_notes: string;
  total_frames: number;
  approved_frames: number;
  with_references: number;
  frames: StoryboardFrame[];
}

export interface LlmProviderStatus {
  id: LlmProviderId;
  label: string;
  env_var: string | null;
  configured: boolean;
  supports_tools: boolean;
  model_hint: string;
  notes: string;
}

export interface VideoProviderStatus {
  id: string;
  label: string;
  kind: 'planner' | 'gemini_video' | 'external_http';
  env_var: string | null;
  configured: boolean;
  requires_paid_key: boolean;
  supported_resolutions: string[];
  cost_per_sec_usd: number;
  notes: string;
}

export interface SimState {
  project: ProductionProject;
  agentReport: AgentReport;
  summary: Array<{ Metric: string; Value: string | number }>;
  projects: ProjectSummaryMeta[];
  activeProjectId: string;
  continuity?: ContinuityReport;
  digitalTwin?: DigitalTwinReport;
  storyboard?: StoryboardReport;
  llmProviders?: LlmProviderStatus[];
  videoProviders?: VideoProviderStatus[];
}
