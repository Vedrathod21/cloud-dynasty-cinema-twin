import {
  type BudgetLine,
  Complexity,
  type ProductionProject,
  type Scene,
  type Shot,
  ShotType,
  type TimelinePhase,
  roundPy,
} from './models.js';

export const GPU_HOURS_PER_MIN: Record<string, number> = {
  'standard:720p': 0.8,
  'standard:1080p': 1.5,
  'standard:4k': 4.0,
  'pro:720p': 1.2,
  'pro:1080p': 2.5,
  'pro:4k': 7.0,
  'ultra:720p': 2.0,
  'ultra:1080p': 4.5,
  'ultra:4k': 12.0,
};

export const COMPLEXITY_MULT: Record<Complexity, number> = {
  [Complexity.LOW]: 0.7,
  [Complexity.MEDIUM]: 1.0,
  [Complexity.HIGH]: 1.6,
  [Complexity.EXTREME]: 2.5,
};

export const SHOT_TYPE_DIFFICULTY: Record<ShotType, number> = {
  [ShotType.STATIC]: 10,
  [ShotType.WIDE]: 20,
  [ShotType.MEDIUM]: 25,
  [ShotType.CLOSE_UP]: 30,
  [ShotType.EXTREME_CLOSE_UP]: 40,
  [ShotType.OVER_SHOULDER]: 35,
  [ShotType.POV]: 45,
  [ShotType.HANDHELD]: 50,
  [ShotType.TRACKING]: 60,
  [ShotType.DOLLY]: 55,
  [ShotType.CRANE]: 65,
  [ShotType.AERIAL]: 70,
};

export const COST = {
  gpu_hour_standard: 1.2,
  gpu_hour_pro: 2.5,
  gpu_hour_ultra: 4.8,
  human_producer_day: 800,
  human_editor_day: 600,
  human_vfx_artist_day: 750,
  storage_tb_month: 25,
  prompt_engineering_hour: 80,
  continuity_supervisor_day: 450,
  base_overhead: 1500,
} as const;

export function estimateShotDifficulty(shot: Shot): number {
  const base = SHOT_TYPE_DIFFICULTY[shot.shot_type] ?? 30;
  const mult = COMPLEXITY_MULT[shot.complexity] ?? 1.0;
  let score = base * mult;
  if (shot.has_vfx) score += 15;
  if (shot.has_action) score += 12;
  if (
    shot.has_dialogue &&
    (shot.shot_type === ShotType.CLOSE_UP || shot.shot_type === ShotType.EXTREME_CLOSE_UP)
  ) {
    score += 5;
  }
  if (shot.characters.length > 2) {
    score += 8 * (shot.characters.length - 2);
  }
  return Math.min(100.0, roundPy(score, 1));
}

export function estimateShotCompute(
  shot: Shot,
  resolution: string,
  modelTier: string,
): [number, number] {
  const key = `${modelTier}:${resolution}`;
  const baseGpuPerMin = GPU_HOURS_PER_MIN[key] ?? 2.0;
  let mult = COMPLEXITY_MULT[shot.complexity] ?? 1.0;
  if (shot.has_vfx) mult *= 1.4;
  if (shot.has_action) mult *= 1.25;
  const durationMin = Math.max(0.1, shot.duration_sec / 60.0);
  const gpuHours = durationMin * baseGpuPerMin * mult;
  let genTimeMin = ((gpuHours / 0.4) * 60) / 8;
  genTimeMin = Math.max(durationMin * 5, genTimeMin);
  return [roundPy(genTimeMin, 2), roundPy(gpuHours, 3)];
}

export function estimateSceneRuntime(scene: Scene): number {
  if (scene.shots.length > 0) {
    return scene.shots.reduce((acc, s) => acc + s.duration_sec, 0);
  }
  return scene.estimated_runtime_sec || 30.0;
}

export function computeContinuityRisk(
  shot: Shot,
  scene: Scene,
  project: ProductionProject,
): number {
  let risk = 0.1;
  if (shot.characters.length >= 3) risk += 0.15;
  const criticalProps = new Set(project.props.filter((p) => p.critical).map((p) => p.id));
  if (shot.props.some((pid) => criticalProps.has(pid))) risk += 0.12;
  const tod = scene.time_of_day.toLowerCase();
  if (tod.includes('night') || tod.includes('golden')) risk += 0.08;
  if (shot.has_vfx) risk += 0.1;
  if (shot.complexity === Complexity.HIGH || shot.complexity === Complexity.EXTREME) {
    risk += 0.12;
  }
  const charIds = new Set(shot.characters);
  for (const other of project.scenes) {
    if (other.id === scene.id) continue;
    if (other.characters.some((cid) => charIds.has(cid))) {
      risk += 0.05;
      break;
    }
  }
  return Math.min(1.0, roundPy(risk, 3));
}

export function estimateBudget(project: ProductionProject): BudgetLine[] {
  const lines: BudgetLine[] = [];
  const customRates = project.budget_config?.custom_rates ?? {};
  const gpuCostKey = `gpu_hour_${project.ai_model_tier}` as keyof typeof COST;
  const gpuUnit =
    (customRates[gpuCostKey as keyof typeof customRates] as number | undefined) ??
    COST[gpuCostKey] ??
    2.0;
  const producerRate = customRates.human_producer_day ?? COST.human_producer_day;
  const editorRate = customRates.human_editor_day ?? COST.human_editor_day;
  const vfxRate = customRates.human_vfx_artist_day ?? COST.human_vfx_artist_day;
  const promptRate = customRates.prompt_engineering_hour ?? COST.prompt_engineering_hour;
  const storageRate = customRates.storage_tb_month ?? COST.storage_tb_month;
  const baseOverhead = customRates.base_overhead ?? COST.base_overhead;

  const totalGpu = project.total_gpu_hours;

  lines.push({
    category: 'AI Compute',
    item: `GPU Hours (${project.ai_model_tier})`,
    quantity: totalGpu,
    unit_cost: gpuUnit,
    total: roundPy(totalGpu * gpuUnit, 2),
    notes: `Resolution: ${project.resolution}`,
    is_ai_compute: true,
  });

  const numDays = Math.max(5, project.total_estimated_days);
  lines.push({
    category: 'Human Creative',
    item: 'Producer / Showrunner',
    quantity: numDays * 0.4,
    unit_cost: producerRate,
    total: roundPy(numDays * 0.4 * producerRate, 2),
    notes: 'Oversight & creative direction',
    is_ai_compute: false,
  });
  lines.push({
    category: 'Human Creative',
    item: 'Editor / Continuity',
    quantity: numDays * 0.6,
    unit_cost: editorRate,
    total: roundPy(numDays * 0.6 * editorRate, 2),
    notes: 'Assembly + continuity supervision',
    is_ai_compute: false,
  });

  const hasVfx = project.scenes.some((sc) => sc.shots.some((s) => s.has_vfx));
  if (hasVfx) {
    lines.push({
      category: 'Human Creative',
      item: 'VFX / Look Supervisor',
      quantity: numDays * 0.3,
      unit_cost: vfxRate,
      total: roundPy(numDays * 0.3 * vfxRate, 2),
      notes: 'AI VFX quality control',
      is_ai_compute: false,
    });
  }

  const promptHours = Math.max(20, project.scenes.length * 4);
  lines.push({
    category: 'AI Operations',
    item: 'Prompt Engineering & Iteration',
    quantity: promptHours,
    unit_cost: promptRate,
    total: roundPy(promptHours * promptRate, 2),
    notes: 'Shot-level prompting, seed control, consistency passes',
    is_ai_compute: false,
  });

  const storageTb = Math.max(0.5, (project.target_runtime_min / 60) * 0.4);
  lines.push({
    category: 'Infrastructure',
    item: 'Storage & Media Management (1 month)',
    quantity: storageTb,
    unit_cost: storageRate,
    total: roundPy(storageTb * storageRate, 2),
    notes: '',
    is_ai_compute: false,
  });

  lines.push({
    category: 'Overhead',
    item: 'Project Setup & Licensing Buffer',
    quantity: 1,
    unit_cost: baseOverhead,
    total: roundPy(baseOverhead, 2),
    notes: 'Software, model access, contingency',
    is_ai_compute: false,
  });

  const apiUsageUsd = project.budget_config?.api_usage_usd ?? 0;
  if (apiUsageUsd > 0) {
    lines.push({
      category: 'API Usage',
      item: 'External AI / LLM API Usage',
      quantity: 1,
      unit_cost: roundPy(apiUsageUsd, 2),
      total: roundPy(apiUsageUsd, 2),
      notes: 'User-entered API usage tracking',
      is_ai_compute: true,
    });
  }

  const contingencyPct = project.budget_config?.contingency_pct ?? 0;
  if (contingencyPct > 0) {
    const subtotal = lines.reduce((acc, l) => acc + l.total, 0);
    const reserve = roundPy((subtotal * contingencyPct) / 100, 2);
    lines.push({
      category: 'Contingency',
      item: `Contingency Reserve (${contingencyPct}%)`,
      quantity: 1,
      unit_cost: reserve,
      total: reserve,
      notes: 'Risk buffer configured in Budget Intelligence',
      is_ai_compute: false,
    });
  }

  return lines;
}

export function estimateTimeline(project: ProductionProject): TimelinePhase[] {
  const phases: TimelinePhase[] = [];
  let day = 0;

  phases.push({
    name: 'Pre-Production & Script Lock',
    start_day: day,
    duration_days: 3,
    dependencies: [],
    status: 'planned',
    notes: 'Breakdown, character bible, style frames',
  });
  day += 3;

  phases.push({
    name: 'Character & Environment Lock',
    start_day: day,
    duration_days: 4,
    dependencies: ['Pre-Production & Script Lock'],
    status: 'planned',
    notes: '',
  });
  day += 4;

  const genDays = roundPy(Math.max(5, (project.total_gpu_hours / 24) * 1.2), 1);
  phases.push({
    name: 'Generative Production (AI)',
    start_day: roundPy(day, 1),
    duration_days: genDays,
    dependencies: ['Character & Environment Lock'],
    status: 'planned',
    notes: `~${project.total_gpu_hours.toFixed(1)} GPU-hours`,
  });
  day = roundPy(day + genDays, 1);

  phases.push({
    name: 'Continuity & Consistency Passes',
    start_day: day,
    duration_days: 4,
    dependencies: ['Generative Production (AI)'],
    status: 'planned',
    notes: '',
  });
  day = roundPy(day + 4, 1);

  phases.push({
    name: 'Editorial & Sound',
    start_day: day,
    duration_days: 5,
    dependencies: ['Continuity & Consistency Passes'],
    status: 'planned',
    notes: '',
  });
  day = roundPy(day + 5, 1);

  phases.push({
    name: 'Final QC & Delivery',
    start_day: day,
    duration_days: 2,
    dependencies: ['Editorial & Sound'],
    status: 'planned',
    notes: '',
  });

  return phases;
}
