import {
  AGENT_ROLE_META,
  type AgentMessage,
  type AgentRole,
  type AgentUsageStats,
  type LlmProviderId,
  type LlmProviderStatus,
  type PendingApproval,
  type ProductionProject,
} from '../shared/schema.js';
import { analyzeContinuity } from './continuityEngine.js';
import { analyzeDigitalTwin } from './digitalTwin.js';
import { askLlmAgent, executeToolCall, GeminiConfigError } from './llmAgent.js';
import { newId, roundPy } from './models.js';
import type { ProductionSimulator } from './simulator.js';
import { recordRevision } from './workflowEngine.js';

const MAX_HISTORY = 40;

const ROLE_INSTRUCTIONS: Record<AgentRole, string> = {
  line_producer: 'Act as a sharp AI film line producer balancing budget, GPU-hours, schedule, and delivery quality.',
  script_analyst: 'Act as a script supervisor & analyst focusing on narrative clarity, pacing, scene runtime balance, and missing beats.',
  budget_optimizer: 'Act as a production finance optimizer focusing on model tier trade-offs, resolution savings, contingency, and vendor costs.',
  continuity_supervisor: 'Act as a continuity supervisor inspecting Character DNA completeness, props, time-of-day shifts, and lighting consistency.',
  shot_planner: 'Act as a cinematographer & 1st AD advising on shot types, lens choices, dependencies, multi-pass order, and lip-sync difficulty.',
  risk_analyst: 'Act as a risk scientist quantifying Monte Carlo tail risk, retry multipliers, extreme shots, and dependency bottlenecks.',
  creative_director: 'Act as an executive creative director guiding visual language, tone cohesion, hero frame impact, and artistic restraint.',
};

const PROVIDER_COST_PER_1K_TOKENS: Record<LlmProviderId, { input: number; output: number }> = {
  local_heuristic: { input: 0, output: 0 },
  gemini: { input: 0.0005, output: 0.0015 },
  openai_compatible: { input: 0.0025, output: 0.01 },
  anthropic_compatible: { input: 0.003, output: 0.015 },
};

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.trim().length / 4));
}

function isSafeExternalBaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function listLlmProviders(): LlmProviderStatus[] {
  return [
    {
      id: 'local_heuristic',
      label: 'Local Heuristic Engine (Offline)',
      env_var: null,
      configured: true,
      supports_tools: false,
      model_hint: 'deterministic-twin-v2',
      notes: 'Always available offline with zero API cost. Analyzes live simulation metrics across all 7 specialist roles.',
    },
    {
      id: 'gemini',
      label: 'Google Gemini (gemini-4-hydrogen)',
      env_var: 'GEMINI_API_KEY',
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      supports_tools: true,
      model_hint: 'gemini-4-hydrogen',
      notes: 'Supports live tool calls and human-approval queuing via server-side GEMINI_API_KEY.',
    },
    {
      id: 'openai_compatible',
      label: 'OpenAI-Compatible Provider',
      env_var: 'OPENAI_API_KEY',
      configured: Boolean(process.env.OPENAI_API_KEY?.trim()),
      supports_tools: false,
      model_hint: 'gpt-4o-mini / custom',
      notes: 'Configure OPENAI_API_KEY (and optional public OPENAI_BASE_URL) in Settings > Secrets.',
    },
    {
      id: 'anthropic_compatible',
      label: 'Anthropic Claude Provider',
      env_var: 'ANTHROPIC_API_KEY',
      configured: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
      supports_tools: false,
      model_hint: 'claude-3-5-sonnet',
      notes: 'Configure ANTHROPIC_API_KEY in Settings > Secrets.',
    },
  ];
}

export function ensureAgentState(project: ProductionProject): {
  history: AgentMessage[];
  usage: AgentUsageStats;
  approvals: PendingApproval[];
} {
  if (!project.agent_history) project.agent_history = [];
  if (!project.agent_usage) {
    project.agent_usage = {
      total_requests: 0,
      estimated_input_tokens: 0,
      estimated_output_tokens: 0,
      estimated_cost_usd: 0,
      by_provider: {},
    };
  }
  if (!project.pending_approvals) project.pending_approvals = [];
  return {
    history: project.agent_history,
    usage: project.agent_usage,
    approvals: project.pending_approvals,
  };
}

function recordUsage(
  project: ProductionProject,
  provider: LlmProviderId,
  inputTokens: number,
  outputTokens: number,
): void {
  const { usage } = ensureAgentState(project);
  const pricing = PROVIDER_COST_PER_1K_TOKENS[provider];
  const cost = (inputTokens / 1000) * pricing.input + (outputTokens / 1000) * pricing.output;
  usage.total_requests += 1;
  usage.estimated_input_tokens += inputTokens;
  usage.estimated_output_tokens += outputTokens;
  usage.estimated_cost_usd = roundPy(usage.estimated_cost_usd + cost, 5);
  usage.by_provider[provider] = (usage.by_provider[provider] ?? 0) + 1;
}

function summarizeProposedTool(
  toolName: PendingApproval['tool_name'],
  args: Record<string, unknown>,
): string {
  switch (toolName) {
    case 'update_project_settings': {
      const keys = Object.keys(args).map((k) => `${k}=${String(args[k])}`);
      return `Update settings (${keys.join(', ') || 'no fields'})`;
    }
    case 'add_scene':
      return `Add scene "${String(args.title ?? 'Untitled')}" at ${String(args.location ?? 'Studio')}`;
    case 'add_shot':
      return `Add ${String(args.shot_type ?? 'medium')} shot to Scene ${String(args.scene_number ?? '?')} (${String(args.duration_sec ?? 4)}s)`;
    case 'update_shot':
      return `Update Scene ${String(args.scene_number ?? '?')} Shot ${String(args.shot_number ?? '?')}`;
    default:
      return toolName;
  }
}

export function runLocalSpecialistAgent(
  sim: ProductionSimulator,
  role: AgentRole,
  message: string,
): string {
  const project = sim.project!;
  if (!sim.agentReport) sim.runSimulation();
  const report = sim.agentReport!;
  const continuity = analyzeContinuity(project);
  const twin = analyzeDigitalTwin(project);
  const q = message.trim().toLowerCase();

  const header = `[${AGENT_ROLE_META[role].label} · Offline Heuristic]`;
  const allShots = project.scenes.flatMap((sc) =>
    sc.shots.map((sh) => ({
      ref: `S${String(sc.number).padStart(2, '0')}/Sh${String(sh.shot_number).padStart(2, '0')}`,
      scene: sc,
      shot: sh,
    })),
  );
  const topGpu = [...allShots].sort((a, b) => b.shot.estimated_gpu_hours - a.shot.estimated_gpu_hours).slice(0, 3);
  const topRisk = [...allShots].sort((a, b) => b.shot.continuity_risk - a.shot.continuity_risk).slice(0, 3);

  if (role === 'budget_optimizer' || q.includes('budget') || q.includes('cost') || q.includes('save')) {
    const bi = twin.budget_intelligence;
    const topSwing = twin.budget_sensitivity[0];
    const lines = [
      `${header} Budget analysis for «${project.title}» (${project.resolution} · ${project.ai_model_tier} tier):`,
      `- Estimated total: $${project.total_budget.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${project.total_gpu_hours.toFixed(2)} GPU-h)`,
      `- Monte Carlo P50 / P90: $${twin.monte_carlo.budget_usd.p50.toLocaleString('en-US')} / $${twin.monte_carlo.budget_usd.p90.toLocaleString('en-US')}`,
      topSwing
        ? `- Biggest cost driver: ${topSwing.factor} (±$${topSwing.swing_usd.toLocaleString('en-US')} swing)`
        : '',
      topGpu.length > 0
        ? `- Highest compute shots: ${topGpu.map((s) => `${s.ref} (${s.shot.estimated_gpu_hours.toFixed(2)}h)`).join(', ')}`
        : '',
      bi.alerts.length > 0 ? `- Active budget alert: ${bi.alerts[0].message}` : '',
      'Recommendation: Draft blocking/animatics at standard tier + 720p, then upscale only locked hero shots to avoid burning retries.',
    ];
    return lines.filter(Boolean).join('\n');
  }

  if (role === 'continuity_supervisor' || q.includes('continuity') || q.includes('dna') || q.includes('prop')) {
    const unreviewed = continuity.character_matrix.filter((c) => c.review_status !== 'approved');
    const warnings = continuity.warnings.slice(0, 4);
    const lines = [
      `${header} Continuity audit for «${project.title}»:`,
      `- Overall continuity risk: ${project.overall_continuity_risk.toFixed(3)} (${report.overall_risk_level})`,
      `- Unapproved Character DNA profiles: ${unreviewed.length} / ${continuity.character_matrix.length}`,
      topRisk.length > 0
        ? `- Highest-risk shots: ${topRisk.map((s) => `${s.ref} (risk ${s.shot.continuity_risk.toFixed(2)})`).join(', ')}`
        : '',
      warnings.length > 0
        ? `- Warnings:\n${warnings.map((w) => `  • [${w.severity.toUpperCase()}] ${w.message}`).join('\n')}`
        : '- No critical continuity mismatches flagged across scenes.',
    ];
    return lines.filter(Boolean).join('\n');
  }

  if (role === 'shot_planner' || q.includes('shot') || q.includes('camera') || q.includes('lens')) {
    const heavyShots = [...allShots].sort((a, b) => b.shot.difficulty_score - a.shot.difficulty_score).slice(0, 3);
    const lines = [
      `${header} Shot planning guidance (${allShots.length} shots across ${project.scenes.length} scenes):`,
      `- Avg difficulty: ${project.overall_difficulty.toFixed(1)} / 100 | Generation waves: ${twin.waves.length}`,
      heavyShots.length > 0
        ? `- Most demanding shots: ${heavyShots.map((s) => `${s.ref} (${s.shot.shot_type}, diff ${s.shot.difficulty_score.toFixed(0)}, ${s.shot.multi_pass_plan ?? 'standard'})`).join('; ')}`
        : '',
      twin.critical_path.length > 0
        ? `- Critical path: ${twin.critical_path.join(' → ')}`
        : '- No blocking shot dependency chains detected.',
      'Tip: Lock static establishing shots first, then feed them as visual references into dialogue and action coverage.',
    ];
    return lines.filter(Boolean).join('\n');
  }

  if (role === 'risk_analyst' || q.includes('risk') || q.includes('bottleneck') || q.includes('monte')) {
    const lines = [
      `${header} Risk & bottleneck summary:`,
      `- Overall risk rating: ${report.overall_risk_level} (continuity ${project.overall_continuity_risk.toFixed(3)}, difficulty ${project.overall_difficulty.toFixed(1)}/100)`,
      `- Schedule range (Best / Expected / Worst): ${twin.scenarios.map((s) => `${s.label} ${s.estimated_days.toFixed(1)}d`).join(' | ')}`,
      twin.bottlenecks.length > 0
        ? `- Top bottlenecks:\n${twin.bottlenecks.slice(0, 3).map((b) => `  • [${b.severity.toUpperCase()}] ${b.label}: ${b.recommendation}`).join('\n')}`
        : '- No major production bottlenecks detected.',
    ];
    return lines.filter(Boolean).join('\n');
  }

  if (role === 'script_analyst') {
    const avgSceneDur = project.scenes.length
      ? project.scenes.reduce((a, s) => a + s.estimated_runtime_sec, 0) / project.scenes.length
      : 0;
    const longest = [...project.scenes].sort((a, b) => b.estimated_runtime_sec - a.estimated_runtime_sec)[0];
    return [
      `${header} Script & pacing snapshot:`,
      `- Scope: ${project.scenes.length} scenes, ${allShots.length} shots, target runtime ${project.target_runtime_min}m`,
      `- Avg scene duration: ${avgSceneDur.toFixed(1)}s`,
      longest ? `- Longest scene: Scene ${longest.number} "${longest.title}" (${longest.estimated_runtime_sec.toFixed(1)}s)` : '',
      'Tip: Use Script Studio to upload revised drafts and review continuity warnings before committing changes.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (role === 'creative_director') {
    return [
      `${header} Creative direction brief for «${project.title}» (${project.genre}):`,
      `- Style notes: ${project.style_notes || 'Not yet defined — add a unified visual language statement in Overview.'}`,
      `- Unlinked locations without palette/lighting profiles: ${continuity.unlinked_locations.length}`,
      'Recommendation: Establish consistent lens family and color palette in Locations and Storyboard before wave-1 rendering.',
    ].join('\n');
  }

  // Default: Line Producer summary via existing heuristic agent
  const baseAnswer = sim.getAgent().answer(message);
  return `${header}\n${baseAnswer}`;
}

async function callExternalOpenAiCompatible(
  systemPrompt: string,
  userMessage: string,
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      'OPENAI_API_KEY is not configured. Add it in Settings > Secrets or switch to Local Heuristic / Gemini.',
      400,
    );
  }
  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  if (!isSafeExternalBaseUrl(baseUrl)) {
    throw new GeminiConfigError('OPENAI_BASE_URL must be a valid public http(s) URL.', 400);
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new GeminiConfigError(`OpenAI-compatible provider returned HTTP ${res.status}.`, res.status === 429 ? 429 : 502);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new GeminiConfigError('Provider returned an empty reply.', 502);
    return {
      text,
      inputTokens: data.usage?.prompt_tokens ?? estimateTokens(systemPrompt + userMessage),
      outputTokens: data.usage?.completion_tokens ?? estimateTokens(text),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function callExternalAnthropic(
  systemPrompt: string,
  userMessage: string,
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      'ANTHROPIC_API_KEY is not configured. Add it in Settings > Secrets or switch to Local Heuristic / Gemini.',
      400,
    );
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new GeminiConfigError(`Anthropic provider returned HTTP ${res.status}.`, res.status === 429 ? 429 : 502);
    }
    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const text = data.content?.find((b) => b.type === 'text')?.text?.trim();
    if (!text) throw new GeminiConfigError('Anthropic returned an empty reply.', 502);
    return {
      text,
      inputTokens: data.usage?.input_tokens ?? estimateTokens(systemPrompt + userMessage),
      outputTokens: data.usage?.output_tokens ?? estimateTokens(text),
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function runAgentTurn(
  sim: ProductionSimulator,
  input: {
    message: string;
    provider: LlmProviderId;
    agent_role: AgentRole;
    require_approval: boolean;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  },
): Promise<{
  answer: string;
  actionsTaken: string[];
  queuedCount: number;
  provider: LlmProviderId;
  agent_role: AgentRole;
}> {
  const project = sim.project;
  if (!project) throw new GeminiConfigError('No active project', 400);

  const state = ensureAgentState(project);
  const roleInstruction = ROLE_INSTRUCTIONS[input.agent_role];
  const now = new Date().toISOString();

  let answer = '';
  let actionsTaken: string[] = [];
  let queuedCount = 0;
  let inTok = estimateTokens(input.message);
  let outTok = 0;

  if (input.provider === 'local_heuristic') {
    answer = runLocalSpecialistAgent(sim, input.agent_role, input.message);
    outTok = estimateTokens(answer);
  } else if (input.provider === 'gemini') {
    const res = await askLlmAgent(
      sim,
      input.message,
      input.history ?? state.history.slice(-8).map((m) => ({ role: m.role, text: m.text })),
      {
        roleInstruction,
        onQueueTool: input.require_approval
          ? (toolName, args) => {
              const summary = summarizeProposedTool(toolName, args);
              state.approvals.unshift({
                id: newId('apr_'),
                tool_name: toolName,
                summary,
                args,
                status: 'pending',
                agent_role: input.agent_role,
                created_at: new Date().toISOString(),
              });
              return summary;
            }
          : undefined,
      },
    );
    answer = res.answer;
    actionsTaken = res.actionsTaken;
    queuedCount = res.queuedCount;
    inTok = estimateTokens(input.message) + 400; // project context overhead estimate
    outTok = estimateTokens(answer);
  } else {
    const contextSummary = `Project: ${project.title} (${project.genre}), ${project.scenes.length} scenes, $${project.total_budget.toFixed(2)}, ${project.total_gpu_hours.toFixed(2)} GPU-h, ${project.total_estimated_days} days, risk ${project.overall_continuity_risk.toFixed(3)}.`;
    const systemPrompt = `You are the Cloud Dynasty Cinema Twin AI Agent. ${roleInstruction} Context: ${contextSummary}`;
    const ext =
      input.provider === 'openai_compatible'
        ? await callExternalOpenAiCompatible(systemPrompt, input.message)
        : await callExternalAnthropic(systemPrompt, input.message);
    answer = ext.text;
    inTok = ext.inputTokens;
    outTok = ext.outputTokens;
  }

  state.history.push(
    {
      id: newId('msg_'),
      role: 'user',
      text: input.message,
      provider: input.provider,
      agent_role: input.agent_role,
      actions: [],
      created_at: now,
      estimated_tokens: estimateTokens(input.message),
    },
    {
      id: newId('msg_'),
      role: 'assistant',
      text: answer,
      provider: input.provider,
      agent_role: input.agent_role,
      actions: actionsTaken,
      created_at: new Date().toISOString(),
      estimated_tokens: outTok,
    },
  );
  if (state.history.length > MAX_HISTORY) {
    state.history.splice(0, state.history.length - MAX_HISTORY);
  }

  recordUsage(project, input.provider, inTok, outTok);
  if (actionsTaken.length > 0 || queuedCount > 0) {
    recordRevision(
      project,
      AGENT_ROLE_META[input.agent_role].label,
      'agent',
      queuedCount > 0
        ? `Queued ${queuedCount} change(s) for producer approval.`
        : `Executed ${actionsTaken.length} tool action(s).`,
    );
  }

  return {
    answer,
    actionsTaken,
    queuedCount,
    provider: input.provider,
    agent_role: input.agent_role,
  };
}

export function resolvePendingApproval(
  sim: ProductionSimulator,
  approvalId: string,
  decision: 'approved' | 'rejected',
): { approval: PendingApproval; actionsTaken: string[] } {
  const project = sim.project;
  if (!project) throw new Error('No active project');
  const { approvals } = ensureAgentState(project);
  const target = approvals.find((a) => a.id === approvalId);
  if (!target) throw new Error('Pending approval not found');
  if (target.status !== 'pending') throw new Error(`Approval already ${target.status}`);

  const actionsTaken: string[] = [];
  if (decision === 'approved') {
    executeToolCall(sim, target.tool_name, target.args, actionsTaken);
  }
  target.status = decision;
  target.resolved_at = new Date().toISOString();
  recordRevision(
    project,
    'Producer',
    'agent',
    `${decision === 'approved' ? 'Approved' : 'Rejected'} agent proposal: ${target.summary}`,
  );
  return { approval: target, actionsTaken };
}
