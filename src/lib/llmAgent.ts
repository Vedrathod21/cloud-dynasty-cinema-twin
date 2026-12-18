import { GoogleGenAI } from '@google/genai';
import type { ScriptAnalysisResult, ScriptDraft } from '../shared/schema.js';
import { Complexity, Genre, ShotType, type ProductionProject } from './models.js';
import type { ProductionSimulator } from './simulator.js';

const MODEL = 'gemini-4-hydrogen';

export class GeminiConfigError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new GeminiConfigError(
      'GEMINI_API_KEY is not configured. Please check your Settings > Secrets panel.',
      400,
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  if (err instanceof GeminiConfigError) {
    return { status: err.status, message: err.message };
  }
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key was rejected. Please check or select a valid API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached on the API key. You can wait and retry or select a billing-enabled key in Settings > Secrets.',
    };
  }
  return { status: 500, message: raw || 'Gemini request failed.' };
}

function serializeProjectContext(project: ProductionProject): string {
  const charMap = new Map(project.characters.map((c) => [c.id, c.name]));
  const propMap = new Map(project.props.map((p) => [p.id, `${p.name}${p.critical ? ' (critical)' : ''}`]));

  return JSON.stringify(
    {
      title: project.title,
      genre: project.genre,
      target_runtime_min: project.target_runtime_min,
      resolution: project.resolution,
      ai_model_tier: project.ai_model_tier,
      style_notes: project.style_notes,
      totals: {
        budget_usd: project.total_budget,
        gpu_hours: project.total_gpu_hours,
        estimated_days: project.total_estimated_days,
        avg_difficulty: project.overall_difficulty,
        overall_continuity_risk: project.overall_continuity_risk,
        risk_level: project.metadata.agent_risk_level,
      },
      characters: project.characters.map((c) => ({ name: c.name, description: c.description })),
      props: project.props.map((p) => ({
        name: p.name,
        description: p.description,
        critical: p.critical,
      })),
      budget_lines: project.budget_lines.map((b) => ({
        category: b.category,
        item: b.item,
        qty: b.quantity,
        unit_cost: b.unit_cost,
        total: b.total,
        is_ai_compute: b.is_ai_compute,
      })),
      timeline: project.timeline.map((t) => ({
        name: t.name,
        start_day: t.start_day,
        duration_days: t.duration_days,
        notes: t.notes,
      })),
      scenes: project.scenes.map((sc) => ({
        number: sc.number,
        title: sc.title,
        location: sc.location,
        time_of_day: sc.time_of_day,
        complexity: sc.complexity,
        runtime_sec: sc.estimated_runtime_sec,
        shots: sc.shots.map((sh) => ({
          shot_number: sh.shot_number,
          type: sh.shot_type,
          description: sh.description,
          duration_sec: sh.duration_sec,
          complexity: sh.complexity,
          vfx: sh.has_vfx,
          dialogue: sh.has_dialogue,
          action: sh.has_action,
          characters: sh.characters.map((cid) => charMap.get(cid)).filter(Boolean),
          props: sh.props.map((pid) => propMap.get(pid)).filter(Boolean),
          difficulty: sh.difficulty_score,
          gpu_hours: sh.estimated_gpu_hours,
          continuity_risk: sh.continuity_risk,
          gen_time_min: sh.estimated_gen_time_min,
        })),
      })),
    },
    null,
    2,
  );
}

const AGENT_TOOLS = [
  {
    type: 'function' as const,
    name: 'update_project_settings',
    description:
      'Update film project settings such as title, genre, target_runtime_min, resolution (720p, 1080p, 4k), ai_model_tier (standard, pro, ultra), or style_notes, and automatically re-run the simulation.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        genre: { type: 'string', enum: Object.values(Genre) },
        target_runtime_min: { type: 'number' },
        resolution: { type: 'string', enum: ['720p', '1080p', '4k'] },
        ai_model_tier: { type: 'string', enum: ['standard', 'pro', 'ultra'] },
        style_notes: { type: 'string' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'add_scene',
    description: 'Add a new scene to the production spreadsheet and re-run the simulation.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        location: { type: 'string' },
        time_of_day: { type: 'string', enum: ['day', 'night', 'golden hour'] },
        complexity: { type: 'string', enum: Object.values(Complexity) },
      },
      required: ['title', 'location'],
    },
  },
  {
    type: 'function' as const,
    name: 'add_shot',
    description: 'Add a new shot to an existing scene (by scene_number) and re-run the simulation.',
    parameters: {
      type: 'object',
      properties: {
        scene_number: { type: 'integer' },
        shot_type: { type: 'string', enum: Object.values(ShotType) },
        description: { type: 'string' },
        duration_sec: { type: 'number' },
        complexity: { type: 'string', enum: Object.values(Complexity) },
        has_vfx: { type: 'boolean' },
        has_dialogue: { type: 'boolean' },
        has_action: { type: 'boolean' },
        character_names: { type: 'array', items: { type: 'string' } },
        prop_names: { type: 'array', items: { type: 'string' } },
      },
      required: ['scene_number', 'shot_type', 'description', 'duration_sec'],
    },
  },
  {
    type: 'function' as const,
    name: 'update_shot',
    description:
      'Modify an existing shot by scene_number and shot_number (e.g., lower complexity, shorten duration, toggle VFX/dialogue/action, change shot_type) and re-run the simulation.',
    parameters: {
      type: 'object',
      properties: {
        scene_number: { type: 'integer' },
        shot_number: { type: 'integer' },
        shot_type: { type: 'string', enum: Object.values(ShotType) },
        description: { type: 'string' },
        duration_sec: { type: 'number' },
        complexity: { type: 'string', enum: Object.values(Complexity) },
        has_vfx: { type: 'boolean' },
        has_dialogue: { type: 'boolean' },
        has_action: { type: 'boolean' },
      },
      required: ['scene_number', 'shot_number'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_simulation_summary',
    description: 'Fetch the current live simulation totals (budget, GPU hours, days, difficulty, continuity risk).',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
];

export function executeToolCall(
  sim: ProductionSimulator,
  name: string,
  args: Record<string, unknown>,
  actionsTaken: string[],
): Record<string, unknown> {
  if (!sim.project) {
    return { error: 'No active project' };
  }

  switch (name) {
    case 'update_project_settings': {
      const changed: string[] = [];
      if (typeof args.title === 'string' && args.title.trim()) {
        sim.project.title = args.title.trim();
        changed.push(`title="${sim.project.title}"`);
      }
      if (typeof args.genre === 'string') {
        const g = args.genre.toLowerCase();
        if ((Object.values(Genre) as string[]).includes(g)) {
          sim.project.genre = g as Genre;
          changed.push(`genre=${g}`);
        }
      }
      if (typeof args.target_runtime_min === 'number' && Number.isFinite(args.target_runtime_min)) {
        sim.project.target_runtime_min = Math.max(0.5, args.target_runtime_min);
        changed.push(`runtime=${sim.project.target_runtime_min}m`);
      }
      if (typeof args.resolution === 'string' && ['720p', '1080p', '4k'].includes(args.resolution)) {
        sim.project.resolution = args.resolution;
        changed.push(`resolution=${args.resolution}`);
      }
      if (
        typeof args.ai_model_tier === 'string' &&
        ['standard', 'pro', 'ultra'].includes(args.ai_model_tier)
      ) {
        sim.project.ai_model_tier = args.ai_model_tier;
        changed.push(`tier=${args.ai_model_tier}`);
      }
      if (typeof args.style_notes === 'string') {
        sim.project.style_notes = args.style_notes.trim();
        changed.push('style_notes');
      }
      sim.runSimulation();
      if (changed.length > 0) actionsTaken.push(`Updated project settings: ${changed.join(', ')}`);
      return {
        status: 'ok',
        changed,
        totals: {
          budget_usd: sim.project.total_budget,
          gpu_hours: sim.project.total_gpu_hours,
          estimated_days: sim.project.total_estimated_days,
          risk_level: sim.project.metadata.agent_risk_level,
        },
      };
    }

    case 'add_scene': {
      const title = typeof args.title === 'string' ? args.title.trim() : '';
      const location = typeof args.location === 'string' ? args.location.trim() : 'Studio';
      if (!title) return { error: 'Scene title required' };
      const nextNum = sim.project.scenes.reduce((m, s) => Math.max(m, s.number), 0) + 1;
      const sc = sim.addScene({
        number: nextNum,
        title,
        description: typeof args.description === 'string' ? args.description : '',
        location,
        time_of_day: typeof args.time_of_day === 'string' ? args.time_of_day : 'day',
        complexity: typeof args.complexity === 'string' ? args.complexity : 'medium',
      });
      sim.runSimulation();
      actionsTaken.push(`Added Scene ${sc.number}: "${sc.title}"`);
      return { status: 'ok', scene_number: sc.number, title: sc.title };
    }

    case 'add_shot': {
      const sceneNum = Number(args.scene_number);
      const scene = sim.project.scenes.find((s) => s.number === sceneNum);
      if (!scene) return { error: `Scene ${sceneNum} not found` };
      const nextShotNum = scene.shots.reduce((m, sh) => Math.max(m, sh.shot_number), 0) + 1;
      const sh = sim.addShot(scene, {
        shot_number: nextShotNum,
        shot_type: typeof args.shot_type === 'string' ? args.shot_type : ShotType.MEDIUM,
        description: typeof args.description === 'string' ? args.description : 'New shot',
        duration_sec: Math.max(0.5, Number(args.duration_sec) || 4),
        complexity: typeof args.complexity === 'string' ? args.complexity : 'medium',
        has_vfx: Boolean(args.has_vfx),
        has_dialogue: Boolean(args.has_dialogue),
        has_action: Boolean(args.has_action),
        character_names: Array.isArray(args.character_names)
          ? args.character_names.filter((x): x is string => typeof x === 'string')
          : [],
        prop_names: Array.isArray(args.prop_names)
          ? args.prop_names.filter((x): x is string => typeof x === 'string')
          : [],
      });
      sim.runSimulation();
      actionsTaken.push(`Added S${scene.number}/Sh${sh.shot_number}: "${sh.description}"`);
      return {
        status: 'ok',
        scene_number: scene.number,
        shot_number: sh.shot_number,
        difficulty: sh.difficulty_score,
        gpu_hours: sh.estimated_gpu_hours,
        totals: {
          budget_usd: sim.project.total_budget,
          gpu_hours: sim.project.total_gpu_hours,
        },
      };
    }

    case 'update_shot': {
      const sceneNum = Number(args.scene_number);
      const shotNum = Number(args.shot_number);
      const scene = sim.project.scenes.find((s) => s.number === sceneNum);
      if (!scene) return { error: `Scene ${sceneNum} not found` };
      const shot = scene.shots.find((sh) => sh.shot_number === shotNum);
      if (!shot) return { error: `Shot ${shotNum} not found in Scene ${sceneNum}` };
      const changed: string[] = [];
      if (typeof args.shot_type === 'string') {
        const st = args.shot_type.toLowerCase();
        if ((Object.values(ShotType) as string[]).includes(st)) {
          shot.shot_type = st as ShotType;
          changed.push(`type=${st}`);
        }
      }
      if (typeof args.complexity === 'string') {
        const c = args.complexity.toLowerCase();
        if ((Object.values(Complexity) as string[]).includes(c)) {
          shot.complexity = c as Complexity;
          changed.push(`complexity=${c}`);
        }
      }
      if (typeof args.description === 'string' && args.description.trim()) {
        shot.description = args.description.trim();
        changed.push('description');
      }
      if (typeof args.duration_sec === 'number' && Number.isFinite(args.duration_sec)) {
        shot.duration_sec = Math.max(0.5, args.duration_sec);
        changed.push(`dur=${shot.duration_sec}s`);
      }
      if (typeof args.has_vfx === 'boolean') {
        shot.has_vfx = args.has_vfx;
        changed.push(`vfx=${args.has_vfx}`);
      }
      if (typeof args.has_dialogue === 'boolean') {
        shot.has_dialogue = args.has_dialogue;
        changed.push(`dialogue=${args.has_dialogue}`);
      }
      if (typeof args.has_action === 'boolean') {
        shot.has_action = args.has_action;
        changed.push(`action=${args.has_action}`);
      }
      sim.runSimulation();
      if (changed.length > 0) {
        actionsTaken.push(`Updated S${sceneNum}/Sh${shotNum}: ${changed.join(', ')}`);
      }
      return {
        status: 'ok',
        scene_number: sceneNum,
        shot_number: shotNum,
        difficulty: shot.difficulty_score,
        gpu_hours: shot.estimated_gpu_hours,
        continuity_risk: shot.continuity_risk,
        totals: {
          budget_usd: sim.project.total_budget,
          gpu_hours: sim.project.total_gpu_hours,
          avg_difficulty: sim.project.overall_difficulty,
        },
      };
    }

    case 'get_simulation_summary': {
      return {
        title: sim.project.title,
        resolution: sim.project.resolution,
        ai_model_tier: sim.project.ai_model_tier,
        total_budget: sim.project.total_budget,
        total_gpu_hours: sim.project.total_gpu_hours,
        total_estimated_days: sim.project.total_estimated_days,
        overall_difficulty: sim.project.overall_difficulty,
        overall_continuity_risk: sim.project.overall_continuity_risk,
        risk_level: sim.project.metadata.agent_risk_level,
      };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}

export interface AskLlmOptions {
  roleInstruction?: string;
  onQueueTool?: (name: 'update_project_settings' | 'add_scene' | 'add_shot' | 'update_shot', args: Record<string, unknown>) => string;
}

export async function askLlmAgent(
  sim: ProductionSimulator,
  message: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }> = [],
  options: AskLlmOptions = {},
): Promise<{ answer: string; actionsTaken: string[]; queuedCount: number }> {
  if (!sim.project) throw new GeminiConfigError('No active project', 400);
  const ai = getClient();
  const actionsTaken: string[] = [];
  let queuedCount = 0;

  const systemInstruction = [
    'You are the Cloud Dynasty · Cinema Twin AI Production Agent — a sharp, concise film line-producer and generative cinema strategist.',
    options.roleInstruction ? `ACTIVE SPECIALIST ROLE: ${options.roleInstruction}` : '',
    'Reply in the same language the user writes in (English, Hindi, or Hinglish).',
    'You have live access to the digital twin spreadsheet state below and can use tools to propose or apply updates to project settings, scenes, and shots.',
    options.onQueueTool
      ? 'Human approval mode is ON: mutating tool calls will be queued for producer approval instead of applied immediately — inform the user clearly.'
      : 'Whenever you call a tool, explain the before/after impact using exact numbers from the tool result.',
    'Be concise, structured, and practical — reference specific scene/shot IDs (e.g., S03/Sh01) when advising.',
    '',
    'CURRENT DIGITAL TWIN STATE:',
    serializeProjectContext(sim.project),
  ]
    .filter(Boolean)
    .join('\n');

  const priorTranscript = history
    .slice(-8)
    .map((h) => `${h.role === 'user' ? 'User' : 'Agent'}: ${h.text}`)
    .join('\n');

  const userPrompt = priorTranscript
    ? `Recent conversation:\n${priorTranscript}\n\nUser: ${message}`
    : message;

  type CreateInput = Parameters<GoogleGenAI['interactions']['create']>[0]['input'];
  type StepLogEntry = Exclude<
    Extract<CreateInput, readonly unknown[]>[number],
    { type: 'audio' | 'document' | 'image' | 'text' | 'video' }
  >;

  let conversationInput: CreateInput = userPrompt;
  const stepLog: StepLogEntry[] = [
    { type: 'user_input', content: [{ type: 'text', text: userPrompt }] },
  ];

  for (let round = 0; round < 3; round++) {
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: conversationInput,
      system_instruction: systemInstruction,
      tools: AGENT_TOOLS,
      store: false,
    });

    const steps = interaction.steps ?? [];
    const fnCalls = steps.filter(
      (s): s is Extract<typeof s, { type: 'function_call' }> => s.type === 'function_call',
    );

    if (fnCalls.length === 0) {
      const text = interaction.output_text?.trim();
      return {
        answer: text || 'Simulation updated.',
        actionsTaken,
        queuedCount,
      };
    }

    const resultSteps = fnCalls.map((call) => {
      const parsedArgs =
        call.arguments && typeof call.arguments === 'object'
          ? (call.arguments as Record<string, unknown>)
          : {};

      if (
        (call.name === 'update_project_settings' ||
          call.name === 'add_scene' ||
          call.name === 'add_shot' ||
          call.name === 'update_shot') &&
        options.onQueueTool
      ) {
        const summary = options.onQueueTool(call.name, parsedArgs);
        actionsTaken.push(`Queued for approval: ${summary}`);
        queuedCount += 1;
        return {
          type: 'function_result' as const,
          call_id: call.id,
          name: call.name,
          result: JSON.stringify({
            status: 'queued_for_human_approval',
            summary,
          }),
        };
      }

      const result = executeToolCall(sim, call.name, parsedArgs, actionsTaken);
      return {
        type: 'function_result' as const,
        call_id: call.id,
        name: call.name,
        result: JSON.stringify(result),
      };
    });

    stepLog.push(...steps, ...resultSteps);
    conversationInput = stepLog;
  }

  return {
    answer:
      actionsTaken.length > 0
        ? `Processed actions:\n- ${actionsTaken.join('\n- ')}`
        : 'Completed tool execution.',
    actionsTaken,
    queuedCount,
  };
}

export interface LlmAuditResult {
  executive_verdict: string;
  key_risks: Array<{ title: string; severity: 'LOW' | 'MODERATE' | 'HIGH'; mitigation: string }>;
  cost_optimizations: Array<{ action: string; estimated_impact: string }>;
  continuity_plan: string[];
}

export async function auditProjectWithLlm(sim: ProductionSimulator): Promise<LlmAuditResult> {
  if (!sim.project) throw new GeminiConfigError('No active project', 400);
  const ai = getClient();

  const interaction = await ai.interactions.create({
    model: MODEL,
    system_instruction:
      'You are a senior AI film line producer auditing a generative cinema production digital twin. Return a crisp, actionable production audit grounded in the exact scenes, shots, budget lines, GPU-hours, and continuity risks provided.',
    input: serializeProjectContext(sim.project),
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          executive_verdict: { type: 'string' },
          key_risks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                severity: { type: 'string', enum: ['LOW', 'MODERATE', 'HIGH'] },
                mitigation: { type: 'string' },
              },
              required: ['title', 'severity', 'mitigation'],
            },
          },
          cost_optimizations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                action: { type: 'string' },
                estimated_impact: { type: 'string' },
              },
              required: ['action', 'estimated_impact'],
            },
          },
          continuity_plan: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['executive_verdict', 'key_risks', 'cost_optimizations', 'continuity_plan'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new GeminiConfigError('Model returned an empty audit.', 502);
  return JSON.parse(raw) as LlmAuditResult;
}

export async function breakdownScriptWithLlm(
  sim: ProductionSimulator,
  concept: string,
  options: { target_runtime_min?: number; resolution?: string; ai_model_tier?: string },
): Promise<ProductionProject> {
  const ai = getClient();
  const runtime = Math.max(1, Number(options.target_runtime_min) || 6);
  const resolution = ['720p', '1080p', '4k'].includes(options.resolution ?? '')
    ? (options.resolution as string)
    : '1080p';
  const tier = ['standard', 'pro', 'ultra'].includes(options.ai_model_tier ?? '')
    ? (options.ai_model_tier as string)
    : 'pro';

  const interaction = await ai.interactions.create({
    model: MODEL,
    system_instruction:
      'You are an expert assistant director and AI film line producer. Convert the user concept or script into a structured, shoot-ready production breakdown with 3-5 scenes, 3-4 shots per scene, characters, and props (mark plot-critical continuity props as critical=true).',
    input: `Concept / Script:\n${concept}\n\nTarget runtime: ${runtime} minutes.\nResolution: ${resolution}.\nAI model tier: ${tier}.`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          genre: { type: 'string', enum: Object.values(Genre) },
          style_notes: { type: 'string' },
          characters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['name', 'description'],
            },
          },
          props: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                description: { type: 'string' },
                critical: { type: 'boolean' },
              },
              required: ['name', 'description', 'critical'],
            },
          },
          scenes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                number: { type: 'integer' },
                title: { type: 'string' },
                description: { type: 'string' },
                location: { type: 'string' },
                time_of_day: { type: 'string', enum: ['day', 'night', 'golden hour'] },
                complexity: { type: 'string', enum: Object.values(Complexity) },
                shots: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      shot_number: { type: 'integer' },
                      shot_type: { type: 'string', enum: Object.values(ShotType) },
                      description: { type: 'string' },
                      duration_sec: { type: 'number' },
                      complexity: { type: 'string', enum: Object.values(Complexity) },
                      has_vfx: { type: 'boolean' },
                      has_dialogue: { type: 'boolean' },
                      has_action: { type: 'boolean' },
                      character_names: { type: 'array', items: { type: 'string' } },
                      prop_names: { type: 'array', items: { type: 'string' } },
                    },
                    required: [
                      'shot_number',
                      'shot_type',
                      'description',
                      'duration_sec',
                      'complexity',
                      'has_vfx',
                      'has_dialogue',
                      'has_action',
                    ],
                  },
                },
              },
              required: ['number', 'title', 'location', 'time_of_day', 'complexity', 'shots'],
            },
          },
        },
        required: ['title', 'genre', 'style_notes', 'characters', 'props', 'scenes'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new GeminiConfigError('Model returned an empty breakdown.', 502);

  interface BreakdownPayload {
    title: string;
    genre: string;
    style_notes: string;
    characters: Array<{ name: string; description: string }>;
    props: Array<{ name: string; description: string; critical: boolean }>;
    scenes: Array<{
      number: number;
      title: string;
      description?: string;
      location: string;
      time_of_day: string;
      complexity: string;
      shots: Array<{
        shot_number: number;
        shot_type: string;
        description: string;
        duration_sec: number;
        complexity: string;
        has_vfx: boolean;
        has_dialogue: boolean;
        has_action: boolean;
        character_names?: string[];
        prop_names?: string[];
      }>;
    }>;
  }

  const parsed = JSON.parse(raw) as BreakdownPayload;

  sim.createProject({
    title: parsed.title || 'Untitled AI Film',
    genre: parsed.genre || 'sci-fi',
    target_runtime_min: runtime,
    style_notes: parsed.style_notes || '',
    resolution,
    ai_model_tier: tier,
    num_scenes_target: parsed.scenes.length || 4,
  });

  for (const ch of parsed.characters ?? []) {
    if (ch.name?.trim()) sim.addCharacter(ch.name.trim(), ch.description || '');
  }
  for (const p of parsed.props ?? []) {
    if (p.name?.trim()) sim.addProp(p.name.trim(), p.description || '', Boolean(p.critical));
  }
  for (const scData of parsed.scenes ?? []) {
    const sc = sim.addScene({
      number: scData.number || 1,
      title: scData.title || 'Untitled Scene',
      description: scData.description || '',
      location: scData.location || 'Studio',
      time_of_day: scData.time_of_day || 'day',
      complexity: scData.complexity || 'medium',
    });
    for (const shData of scData.shots ?? []) {
      sim.addShot(sc, {
        shot_number: shData.shot_number || sc.shots.length + 1,
        shot_type: shData.shot_type || 'medium',
        description: shData.description || 'Shot',
        duration_sec: Math.max(1, Number(shData.duration_sec) || 4),
        complexity: shData.complexity || 'medium',
        has_vfx: Boolean(shData.has_vfx),
        has_dialogue: Boolean(shData.has_dialogue),
        has_action: Boolean(shData.has_action),
        character_names: shData.character_names ?? [],
        prop_names: shData.prop_names ?? [],
      });
    }
  }

  return sim.runSimulation();
}

export async function analyzeScreenplayDraftWithLlm(
  text: string,
  options: {
    filename?: string;
    target_runtime_min?: number;
    resolution?: '720p' | '1080p' | '4k';
    ai_model_tier?: 'standard' | 'pro' | 'ultra';
  },
): Promise<ScriptAnalysisResult> {
  const ai = getClient();
  const resolution = options.resolution ?? '1080p';
  const tier = options.ai_model_tier ?? 'pro';
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const lines = text.split(/\r?\n/).length;

  const interaction = await ai.interactions.create({
    model: MODEL,
    system_instruction:
      'You are an expert script supervisor and AI cinema line producer. Analyze the screenplay and return a structured breakdown draft for human review (scenes, shot lists, characters, props, plot inconsistencies/issues, and actionable improvement suggestions). Do not invent unrelated scenes.',
    input: `Screenplay text (filename: ${options.filename ?? 'pasted'}):\n\n${text.slice(0, 60000)}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          genre: { type: 'string', enum: Object.values(Genre) },
          style_notes: { type: 'string' },
          characters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['name', 'description'],
            },
          },
          props: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                description: { type: 'string' },
                critical: { type: 'boolean' },
              },
              required: ['name', 'description', 'critical'],
            },
          },
          scenes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                number: { type: 'integer' },
                title: { type: 'string' },
                description: { type: 'string' },
                location: { type: 'string' },
                time_of_day: { type: 'string', enum: ['day', 'night', 'golden hour'] },
                complexity: { type: 'string', enum: Object.values(Complexity) },
                estimated_duration_sec: { type: 'number' },
                shots: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      shot_number: { type: 'integer' },
                      shot_type: { type: 'string', enum: Object.values(ShotType) },
                      description: { type: 'string' },
                      duration_sec: { type: 'number' },
                      complexity: { type: 'string', enum: Object.values(Complexity) },
                      has_vfx: { type: 'boolean' },
                      has_dialogue: { type: 'boolean' },
                      has_action: { type: 'boolean' },
                      character_names: { type: 'array', items: { type: 'string' } },
                      prop_names: { type: 'array', items: { type: 'string' } },
                    },
                    required: [
                      'shot_number',
                      'shot_type',
                      'description',
                      'duration_sec',
                      'complexity',
                      'has_vfx',
                      'has_dialogue',
                      'has_action',
                    ],
                  },
                },
              },
              required: ['number', 'title', 'location', 'time_of_day', 'complexity', 'shots'],
            },
          },
          issues: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                severity: { type: 'string', enum: ['info', 'warning', 'critical'] },
                category: { type: 'string', enum: ['structure', 'continuity', 'character', 'pacing'] },
                message: { type: 'string' },
              },
              required: ['severity', 'category', 'message'],
            },
          },
          suggestions: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['title', 'genre', 'characters', 'props', 'scenes', 'issues', 'suggestions'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) throw new GeminiConfigError('Model returned an empty screenplay analysis.', 502);

  interface RawResult {
    title: string;
    genre: Genre;
    style_notes?: string;
    characters: Array<{ name: string; description: string }>;
    props: Array<{ name: string; description: string; critical: boolean }>;
    scenes: Array<{
      number: number;
      title: string;
      description?: string;
      location: string;
      time_of_day: string;
      complexity: Complexity;
      estimated_duration_sec?: number;
      shots: Array<{
        shot_number: number;
        shot_type: ShotType;
        description: string;
        duration_sec: number;
        complexity: Complexity;
        has_vfx: boolean;
        has_dialogue: boolean;
        has_action: boolean;
        character_names?: string[];
        prop_names?: string[];
      }>;
    }>;
    issues: Array<{
      severity: 'info' | 'warning' | 'critical';
      category: 'structure' | 'continuity' | 'character' | 'pacing';
      message: string;
    }>;
    suggestions: string[];
  }

  const parsed = JSON.parse(raw) as RawResult;
  const totalSec = parsed.scenes.reduce(
    (acc, s) =>
      acc +
      (s.estimated_duration_sec ?? s.shots.reduce((sa, sh) => sa + (sh.duration_sec || 4), 0)),
    0,
  );

  const draft: ScriptDraft = {
    title: parsed.title || 'Analyzed Screenplay',
    genre: parsed.genre || Genre.DRAMA,
    style_notes: parsed.style_notes || '',
    resolution,
    ai_model_tier: tier,
    target_runtime_min: options.target_runtime_min ?? Math.max(1, Number((totalSec / 60).toFixed(1))),
    characters: parsed.characters ?? [],
    props: parsed.props ?? [],
    scenes: (parsed.scenes ?? []).map((sc, idx) => ({
      number: sc.number || idx + 1,
      title: sc.title || `Scene ${idx + 1}`,
      description: sc.description || '',
      location: sc.location || 'Studio Stage',
      time_of_day: sc.time_of_day || 'day',
      complexity: sc.complexity || Complexity.MEDIUM,
      estimated_duration_sec: Math.max(5, sc.estimated_duration_sec ?? 20),
      dialogue_lines: sc.shots.filter((sh) => sh.has_dialogue).length,
      action_lines: sc.shots.filter((sh) => sh.has_action).length,
      shots: (sc.shots ?? []).map((sh, sidx) => ({
        shot_number: sh.shot_number || sidx + 1,
        shot_type: sh.shot_type || ShotType.MEDIUM,
        description: sh.description || 'Shot',
        duration_sec: Math.max(0.5, sh.duration_sec || 4),
        complexity: sh.complexity || Complexity.MEDIUM,
        has_vfx: Boolean(sh.has_vfx),
        has_dialogue: Boolean(sh.has_dialogue),
        has_action: Boolean(sh.has_action),
        character_names: sh.character_names ?? [],
        prop_names: sh.prop_names ?? [],
      })),
    })),
  };

  return {
    source: 'gemini',
    filename: options.filename,
    stats: {
      lines,
      words,
      estimated_pages: Number(Math.max(0.2, lines / 50).toFixed(1)),
      scenes_detected: draft.scenes.length,
      characters_detected: draft.characters.length,
      dialogue_blocks: draft.scenes.reduce((a, s) => a + s.dialogue_lines, 0),
      action_blocks: draft.scenes.reduce((a, s) => a + s.action_lines, 0),
      estimated_runtime_min: Number((totalSec / 60).toFixed(2)),
    },
    draft,
    issues: parsed.issues ?? [],
    suggestions: parsed.suggestions ?? [],
  };
}
