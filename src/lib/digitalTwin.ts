import {
  CURRENCY_META,
  type BottleneckEntry,
  type BudgetAlert,
  type BudgetCategorySummary,
  type BudgetConfig,
  type BudgetIntelligenceReport,
  type BudgetVarianceRow,
  type DigitalTwinReport,
  type GenerationWave,
  type HistogramBin,
  type MonteCarloStats,
  type ProductionProject,
  type ScenarioSummary,
  type SensitivityEntry,
  type Shot,
  type TimelineSensitivityPoint,
} from '../shared/schema.js';
import { COST, GPU_HOURS_PER_MIN } from './compute.js';
import { roundPy } from './models.js';

export const DEFAULT_BUDGET_CONFIG: BudgetConfig = {
  currency: 'USD',
  exchange_rate: 1,
  target_budget_cap: undefined,
  contingency_pct: 0,
  api_usage_usd: 0,
  custom_rates: {},
  actual_costs: {},
  gpu_nodes: 4,
  retry_multiplier: 1.2,
  monte_carlo_iterations: 1000,
  monte_carlo_seed: 42,
};

export function resolveBudgetConfig(project: ProductionProject): BudgetConfig {
  const cfg = project.budget_config;
  if (!cfg) return { ...DEFAULT_BUDGET_CONFIG, custom_rates: {}, actual_costs: {} };
  return {
    ...DEFAULT_BUDGET_CONFIG,
    ...cfg,
    custom_rates: { ...(cfg.custom_rates ?? {}) },
    actual_costs: { ...(cfg.actual_costs ?? {}) },
  };
}

// Deterministic seeded PRNG (mulberry32)
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rng: () => number): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function computeStats(samples: number[], decimals = 2): MonteCarloStats {
  if (samples.length === 0) {
    return { p10: 0, p50: 0, p80: 0, p90: 0, mean: 0, min: 0, max: 0, std_dev: 0 };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const variance = samples.reduce((a, b) => a + (b - mean) ** 2, 0) / samples.length;
  return {
    p10: roundPy(quantile(sorted, 0.1), decimals),
    p50: roundPy(quantile(sorted, 0.5), decimals),
    p80: roundPy(quantile(sorted, 0.8), decimals),
    p90: roundPy(quantile(sorted, 0.9), decimals),
    mean: roundPy(mean, decimals),
    min: roundPy(sorted[0], decimals),
    max: roundPy(sorted[sorted.length - 1], decimals),
    std_dev: roundPy(Math.sqrt(variance), decimals),
  };
}

function buildHistogram(samples: number[], bins = 12): HistogramBin[] {
  if (samples.length === 0) return [];
  const minVal = Math.min(...samples);
  const maxVal = Math.max(...samples);
  if (maxVal <= minVal) {
    return [{ min: roundPy(minVal, 2), max: roundPy(maxVal, 2), count: samples.length }];
  }
  const width = (maxVal - minVal) / bins;
  const result: HistogramBin[] = Array.from({ length: bins }, (_, i) => ({
    min: roundPy(minVal + i * width, 2),
    max: roundPy(minVal + (i + 1) * width, 2),
    count: 0,
  }));
  for (const val of samples) {
    const idx = Math.min(bins - 1, Math.max(0, Math.floor((val - minVal) / width)));
    result[idx].count += 1;
  }
  return result;
}

interface IndexedShot {
  id: string;
  ref: string;
  shot: Shot;
  deps: string[];
}

export function buildGenerationWaves(
  project: ProductionProject,
  gpuNodes: number,
  retryMultiplier: number,
): { waves: GenerationWave[]; critical_path: string[]; cycle_detected: boolean } {
  const safeNodes = Math.max(1, gpuNodes);
  const allShots: IndexedShot[] = [];
  const validIds = new Set<string>();

  for (const sc of project.scenes) {
    for (const sh of sc.shots) {
      validIds.add(sh.id);
      allShots.push({
        id: sh.id,
        ref: `S${sc.number}/Sh${sh.shot_number}`,
        shot: sh,
        deps: [],
      });
    }
  }

  const byId = new Map<string, IndexedShot>();
  for (const item of allShots) {
    item.deps = Array.from(
      new Set((item.shot.depends_on_shot_ids ?? []).filter((d) => d !== item.id && validIds.has(d))),
    );
    byId.set(item.id, item);
  }

  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const item of allShots) {
    inDegree.set(item.id, item.deps.length);
    for (const dep of item.deps) {
      const list = dependents.get(dep) ?? [];
      list.push(item.id);
      dependents.set(dep, list);
    }
  }

  const waves: GenerationWave[] = [];
  const scheduled = new Set<string>();
  let ready = allShots.filter((s) => (inDegree.get(s.id) ?? 0) === 0);
  let waveNum = 1;

  while (ready.length > 0) {
    const waveGpu = ready.reduce((acc, s) => acc + s.shot.estimated_gpu_hours * retryMultiplier, 0);
    const maxShotGpu = ready.reduce(
      (max, s) => Math.max(max, s.shot.estimated_gpu_hours * retryMultiplier),
      0,
    );
    const wallHours = Math.max(maxShotGpu, waveGpu / safeNodes);
    const hasBottleneck = ready.some(
      (s) => s.shot.difficulty_score >= 75 || s.shot.continuity_risk >= 0.45,
    );

    waves.push({
      wave: waveNum,
      shot_refs: ready.map((s) => s.ref),
      shot_count: ready.length,
      total_gpu_hours: roundPy(waveGpu, 3),
      estimated_wall_hours: roundPy(wallHours, 2),
      has_bottleneck: hasBottleneck,
    });

    const nextReady: IndexedShot[] = [];
    for (const item of ready) {
      scheduled.add(item.id);
      for (const depId of dependents.get(item.id) ?? []) {
        const nextDeg = (inDegree.get(depId) ?? 1) - 1;
        inDegree.set(depId, nextDeg);
        if (nextDeg === 0) {
          const target = byId.get(depId);
          if (target) nextReady.push(target);
        }
      }
    }
    ready = nextReady;
    waveNum += 1;
  }

  const cycleDetected = scheduled.size < allShots.length;
  if (cycleDetected) {
    const unscheduled = allShots.filter((s) => !scheduled.has(s.id));
    const waveGpu = unscheduled.reduce(
      (acc, s) => acc + s.shot.estimated_gpu_hours * retryMultiplier,
      0,
    );
    waves.push({
      wave: waveNum,
      shot_refs: unscheduled.map((s) => `${s.ref} (cycle)`),
      shot_count: unscheduled.length,
      total_gpu_hours: roundPy(waveGpu, 3),
      estimated_wall_hours: roundPy(waveGpu / safeNodes, 2),
      has_bottleneck: true,
    });
  }

  // Compute longest GPU-hour critical path across scheduled acyclic shots
  const memoWeight = new Map<string, number>();
  const memoPrev = new Map<string, string | null>();
  const visiting = new Set<string>();

  const bestEndingAt = (id: string): number => {
    if (memoWeight.has(id)) return memoWeight.get(id)!;
    if (visiting.has(id)) return 0; // guard cycle
    visiting.add(id);
    const node = byId.get(id);
    if (!node) {
      visiting.delete(id);
      return 0;
    }
    let bestDepWeight = 0;
    let bestDepId: string | null = null;
    for (const depId of node.deps) {
      const w = bestEndingAt(depId);
      if (w > bestDepWeight) {
        bestDepWeight = w;
        bestDepId = depId;
      }
    }
    visiting.delete(id);
    const total = bestDepWeight + Math.max(0.01, node.shot.estimated_gpu_hours);
    memoWeight.set(id, total);
    memoPrev.set(id, bestDepId);
    return total;
  };

  let endId: string | null = null;
  let maxWeight = 0;
  for (const item of allShots) {
    if (!scheduled.has(item.id)) continue;
    const w = bestEndingAt(item.id);
    if (w > maxWeight) {
      maxWeight = w;
      endId = item.id;
    }
  }

  const criticalPath: string[] = [];
  let cursor = endId;
  let guard = 0;
  while (cursor && guard < allShots.length + 1) {
    const node = byId.get(cursor);
    if (node) criticalPath.unshift(node.ref);
    cursor = memoPrev.get(cursor) ?? null;
    guard += 1;
  }

  return { waves, critical_path: criticalPath, cycle_detected: cycleDetected };
}

function getEffectiveGpuRate(project: ProductionProject, cfg: BudgetConfig): number {
  const key = `gpu_hour_${project.ai_model_tier}` as keyof typeof COST;
  return (
    (cfg.custom_rates[key as keyof typeof cfg.custom_rates] as number | undefined) ??
    COST[key] ??
    2.0
  );
}

function splitBudgetComponents(project: ProductionProject) {
  let aiCompute = 0;
  let humanCreative = 0;
  let aiOps = 0;
  let infra = 0;
  let overhead = 0;
  let apiUsage = 0;
  let contingency = 0;

  for (const line of project.budget_lines) {
    if (line.category === 'AI Compute') aiCompute += line.total;
    else if (line.category === 'Human Creative') humanCreative += line.total;
    else if (line.category === 'AI Operations') aiOps += line.total;
    else if (line.category === 'Infrastructure') infra += line.total;
    else if (line.category === 'API Usage') apiUsage += line.total;
    else if (line.category === 'Contingency') contingency += line.total;
    else overhead += line.total;
  }

  return { aiCompute, humanCreative, aiOps, infra, overhead, apiUsage, contingency };
}

function buildScenarios(
  project: ProductionProject,
  cfg: BudgetConfig,
  gpuNodes: number,
  retryMultiplier: number,
): ScenarioSummary[] {
  const parts = splitBudgetComponents(project);
  const baseGpu = project.total_gpu_hours;
  const baseBudget = project.total_budget;
  const baseDays = Math.max(5, project.total_estimated_days);
  const baseGenPhase = project.timeline.find((p) => p.name.includes('Generative'));
  const baseGenDays = baseGenPhase ? baseGenPhase.duration_days : Math.max(5, (baseGpu / 24) * 1.2);
  const nonGenDays = Math.max(0, baseDays - baseGenDays);

  const retryNorm = retryMultiplier / 1.2; // 1.2 is the baseline implicit factor in compute.ts

  const makeScenario = (
    key: 'best' | 'expected' | 'worst',
    label: string,
    params: {
      retryMult: number;
      rateMult: number;
      humanMult: number;
      opsMult: number;
      riskMult: number;
      nodes: number;
      notes: string;
    },
  ): ScenarioSummary => {
    const gpuHours =
      key === 'expected' ? baseGpu : roundPy(baseGpu * (params.retryMult / 1.2), 3);
    const totalBudget =
      key === 'expected'
        ? baseBudget
        : roundPy(
            parts.aiCompute * (gpuHours / Math.max(0.001, baseGpu)) * params.rateMult +
              parts.humanCreative * params.humanMult +
              parts.aiOps * params.opsMult +
              parts.infra +
              parts.overhead +
              parts.apiUsage +
              parts.contingency * params.humanMult,
            2,
          );
    const genDays =
      key === 'expected'
        ? baseGenDays
        : roundPy(
            Math.max(
              3,
              (baseGenDays * (gpuHours / Math.max(0.001, baseGpu)) * gpuNodes) /
                Math.max(1, params.nodes),
            ),
            1,
          );
    const estimatedDays =
      key === 'expected' ? project.total_estimated_days : roundPy(nonGenDays + genDays, 1);
    const continuityRisk = Math.min(1, roundPy(project.overall_continuity_risk * params.riskMult, 3));
    const deltaPct =
      baseBudget > 0 ? roundPy(((totalBudget - baseBudget) / baseBudget) * 100, 1) : 0;

    return {
      key,
      label,
      gpu_hours: gpuHours,
      total_budget_usd: totalBudget,
      estimated_days: estimatedDays,
      gen_days: genDays,
      continuity_risk: continuityRisk,
      retry_multiplier: roundPy(params.retryMult, 2),
      gpu_nodes: params.nodes,
      cost_delta_pct: deltaPct,
      notes: params.notes,
    };
  };

  const bestRetry = Math.max(1.0, retryMultiplier * 0.8);
  const worstRetry = retryMultiplier * (1.4 + project.overall_continuity_risk * 0.5);

  return [
    makeScenario('best', 'Best-Case', {
      retryMult: bestRetry,
      rateMult: 0.9,
      humanMult: 0.88,
      opsMult: 0.82,
      riskMult: 0.82,
      nodes: Math.min(64, Math.ceil(gpuNodes * 1.5)),
      notes: 'Clean seed locks, fewer retries, 10% lower compute rate, +50% GPU parallelism.',
    }),
    makeScenario('expected', 'Expected-Case', {
      retryMult: retryMultiplier,
      rateMult: 1.0,
      humanMult: 1.0,
      opsMult: 1.0,
      riskMult: 1.0,
      nodes: gpuNodes,
      notes:
        Math.abs(retryNorm - 1) > 0.01
          ? `Baseline simulation totals (configured retry ${retryMultiplier.toFixed(2)}×, ${gpuNodes} GPUs).`
          : `Matches current simulation baseline (${gpuNodes} GPUs, ${retryMultiplier.toFixed(2)}× retry).`,
    }),
    makeScenario('worst', 'Worst-Case', {
      retryMult: worstRetry,
      rateMult: 1.2,
      humanMult: 1.25,
      opsMult: 1.35,
      riskMult: 1.25,
      nodes: Math.max(1, Math.floor(gpuNodes * 0.5)),
      notes: 'Rework from continuity drift, elevated retry rate, +20% GPU pricing, half capacity.',
    }),
  ];
}

function buildBudgetSensitivity(
  project: ProductionProject,
  cfg: BudgetConfig,
): SensitivityEntry[] {
  const baseBudget = project.total_budget;
  const parts = splitBudgetComponents(project);
  const baseGpuRate = getEffectiveGpuRate(project, cfg);

  const key = `${project.ai_model_tier}:${project.resolution}`;
  const baseGpuPerMin = GPU_HOURS_PER_MIN[key] ?? 2.0;
  const lowTierKey = `standard:720p`;
  const highTierKey = `ultra:4k`;
  const lowTierMult = (GPU_HOURS_PER_MIN[lowTierKey] ?? 0.8) / baseGpuPerMin;
  const highTierMult = (GPU_HOURS_PER_MIN[highTierKey] ?? 12.0) / baseGpuPerMin;
  const lowRateMult = (cfg.custom_rates.gpu_hour_standard ?? COST.gpu_hour_standard) / baseGpuRate;
  const highRateMult = (cfg.custom_rates.gpu_hour_ultra ?? COST.gpu_hour_ultra) / baseGpuRate;

  const entries: SensitivityEntry[] = [
    {
      factor: 'Resolution / AI Tier',
      low_label: 'standard · 720p',
      high_label: 'ultra · 4k',
      low_budget_usd: roundPy(baseBudget - parts.aiCompute + parts.aiCompute * lowTierMult * lowRateMult, 2),
      base_budget_usd: baseBudget,
      high_budget_usd: roundPy(baseBudget - parts.aiCompute + parts.aiCompute * highTierMult * highRateMult, 2),
      swing_usd: 0,
    },
    {
      factor: 'Human Creative Days',
      low_label: '-15%',
      high_label: '+25%',
      low_budget_usd: roundPy(baseBudget - parts.humanCreative * 0.15, 2),
      base_budget_usd: baseBudget,
      high_budget_usd: roundPy(baseBudget + parts.humanCreative * 0.25, 2),
      swing_usd: 0,
    },
    {
      factor: 'Prompt Ops & Iteration',
      low_label: '-20%',
      high_label: '+30%',
      low_budget_usd: roundPy(baseBudget - parts.aiOps * 0.2, 2),
      base_budget_usd: baseBudget,
      high_budget_usd: roundPy(baseBudget + parts.aiOps * 0.3, 2),
      swing_usd: 0,
    },
    {
      factor: 'Continuity Risk Rework',
      low_label: '-20% drift',
      high_label: '+35% drift',
      low_budget_usd: roundPy(baseBudget - (parts.aiCompute + parts.aiOps * 0.4) * 0.2, 2),
      base_budget_usd: baseBudget,
      high_budget_usd: roundPy(
        baseBudget + (parts.aiCompute + parts.aiOps * 0.5) * (0.35 + project.overall_continuity_risk * 0.4),
        2,
      ),
      swing_usd: 0,
    },
    {
      factor: 'GPU Compute Rate',
      low_label: '-25%',
      high_label: '+25%',
      low_budget_usd: roundPy(baseBudget - parts.aiCompute * 0.25, 2),
      base_budget_usd: baseBudget,
      high_budget_usd: roundPy(baseBudget + parts.aiCompute * 0.25, 2),
      swing_usd: 0,
    },
  ];

  for (const e of entries) {
    e.swing_usd = roundPy(Math.max(0, e.high_budget_usd - e.low_budget_usd), 2);
  }
  return entries.sort((a, b) => b.swing_usd - a.swing_usd);
}

function buildTimelineSensitivity(
  project: ProductionProject,
  retryMultiplier: number,
): TimelineSensitivityPoint[] {
  const baseDays = Math.max(5, project.total_estimated_days);
  const baseGenPhase = project.timeline.find((p) => p.name.includes('Generative'));
  const baseGenDays = baseGenPhase ? baseGenPhase.duration_days : 5;
  const nonGenDays = Math.max(0, baseDays - baseGenDays);
  const totalRetryGpu = project.total_gpu_hours * retryMultiplier;

  return [1, 2, 4, 8, 16].map((nodes) => {
    const wavePlan = buildGenerationWaves(project, nodes, retryMultiplier);
    const waveWallHours = roundPy(
      wavePlan.waves.reduce((acc, w) => acc + w.estimated_wall_hours, 0),
      2,
    );
    const rawGenDays = Math.max(1.5, waveWallHours / 8 + 1.0); // 8 active review+render hrs/day + 1d buffer
    const genDays = roundPy(rawGenDays, 1);
    const totalDays = roundPy(nonGenDays + genDays, 1);
    const capacityHours = Math.max(1, genDays * nodes * 8);
    const utilPct = roundPy(Math.min(100, (totalRetryGpu / capacityHours) * 100), 1);

    return {
      gpu_nodes: nodes,
      gen_days: genDays,
      total_days: totalDays,
      wave_wall_hours: waveWallHours,
      daily_gpu_utilization_pct: utilPct,
    };
  });
}

function detectBottlenecks(
  project: ProductionProject,
  waves: GenerationWave[],
  criticalPath: string[],
  cycleDetected: boolean,
): BottleneckEntry[] {
  const items: BottleneckEntry[] = [];

  if (cycleDetected) {
    items.push({
      type: 'cycle',
      severity: 'critical',
      label: 'Shot dependency cycle detected',
      metric: 'Circular reference',
      recommendation: 'Remove circular "Depends On Shots" links in Scenes & Shots so wave ordering resolves cleanly.',
    });
  }

  if (criticalPath.length >= 3) {
    items.push({
      type: 'dependency_chain',
      severity: 'warning',
      label: `Long dependency chain (${criticalPath.length} shots)`,
      metric: criticalPath.join(' → '),
      recommendation: 'Consider decoupling non-blocking shots or generating establishing frames early to unlock parallel waves.',
    });
  }

  const totalGpu = Math.max(0.001, project.total_gpu_hours);
  const shotsWithRefs: Array<{ ref: string; shot: Shot }> = [];
  for (const sc of project.scenes) {
    for (const sh of sc.shots) {
      shotsWithRefs.push({ ref: `S${sc.number}/Sh${sh.shot_number}`, shot: sh });
    }
  }

  const heavyShots = [...shotsWithRefs]
    .sort((a, b) => b.shot.estimated_gpu_hours - a.shot.estimated_gpu_hours)
    .slice(0, 3)
    .filter((s) => s.shot.estimated_gpu_hours / totalGpu >= 0.1);

  for (const hs of heavyShots) {
    const share = roundPy((hs.shot.estimated_gpu_hours / totalGpu) * 100, 1);
    items.push({
      type: 'gpu_heavy',
      severity: share >= 20 ? 'critical' : 'warning',
      label: `Compute hotspot: ${hs.ref}`,
      metric: `${hs.shot.estimated_gpu_hours.toFixed(3)} GPU-h (${share}%)`,
      recommendation: `Use ${hs.shot.multi_pass_plan ?? 'a low-res seed-lock preview pass'} before committing hero compute.`,
    });
  }

  const highRiskShots = shotsWithRefs.filter((s) => s.shot.continuity_risk >= 0.5);
  if (highRiskShots.length > 0) {
    items.push({
      type: 'continuity',
      severity: 'warning',
      label: `${highRiskShots.length} high continuity-risk shot(s)`,
      metric: highRiskShots
        .slice(0, 4)
        .map((s) => `${s.ref} (${s.shot.continuity_risk.toFixed(2)})`)
        .join(', '),
      recommendation: 'Approve Character DNA and lock reference frames prior to running wave 1.',
    });
  }

  const lipSyncShots = shotsWithRefs.filter((s) => (s.shot.lip_sync_score ?? 0) >= 75);
  if (lipSyncShots.length > 0) {
    items.push({
      type: 'lip_sync',
      severity: 'info',
      label: `${lipSyncShots.length} heavy lip-sync shot(s)`,
      metric: lipSyncShots
        .slice(0, 4)
        .map((s) => `${s.ref} (${s.shot.lip_sync_score})`)
        .join(', '),
      recommendation: 'Budget extra retakes or split long dialogue close-ups into shorter 3–4s cuts.',
    });
  }

  if (waves.length > 1) {
    const maxWave = waves.reduce((best, w) =>
      w.estimated_wall_hours > best.estimated_wall_hours ? w : best,
    );
    if (maxWave.estimated_wall_hours > 0 && items.length < 10) {
      items.push({
        type: 'gpu_heavy',
        severity: 'info',
        label: `Peak generation wave: Wave ${maxWave.wave}`,
        metric: `${maxWave.shot_count} shot(s) · ~${maxWave.estimated_wall_hours.toFixed(1)} wall-h`,
        recommendation: 'Monitor GPU node availability during this wave to avoid stalling downstream edits.',
      });
    }
  }

  return items;
}

export function analyzeBudgetIntelligence(
  project: ProductionProject,
  p90BudgetUsd?: number,
): BudgetIntelligenceReport {
  const cfg = resolveBudgetConfig(project);
  const meta = CURRENCY_META[cfg.currency];
  const actuals = cfg.actual_costs ?? {};

  const categoryMap = new Map<string, { estimated: number; actual: number }>();
  const varianceRows: BudgetVarianceRow[] = [];

  let contingencyUsd = 0;
  let apiUsageUsd = 0;
  let actualTotal = 0;
  let aiComputeEst = 0;

  const seenItems = new Set<string>();
  for (const line of project.budget_lines) {
    seenItems.add(line.item);
    const actualUsd = roundPy(Math.max(0, Number(actuals[line.item] ?? 0)), 2);
    const varianceUsd = roundPy(actualUsd - line.total, 2);
    const variancePct = line.total > 0 ? roundPy((varianceUsd / line.total) * 100, 1) : 0;

    if (line.category === 'Contingency') contingencyUsd += line.total;
    if (line.category === 'API Usage') apiUsageUsd += line.total;
    if (line.is_ai_compute) aiComputeEst += line.total;
    actualTotal += actualUsd;

    const bucket = categoryMap.get(line.category) ?? { estimated: 0, actual: 0 };
    bucket.estimated += line.total;
    bucket.actual += actualUsd;
    categoryMap.set(line.category, bucket);

    varianceRows.push({
      item: line.item,
      category: line.category,
      estimated_usd: roundPy(line.total, 2),
      actual_usd: actualUsd,
      variance_usd: varianceUsd,
      variance_pct: variancePct,
      is_ai_compute: line.is_ai_compute,
    });
  }

  // Include any actual costs entered for items no longer in budget_lines
  let orphanActuals = 0;
  for (const [k, v] of Object.entries(actuals)) {
    if (!seenItems.has(k) && v > 0) {
      orphanActuals += v;
      actualTotal += v;
    }
  }

  const estimatedTotal = roundPy(project.total_budget, 2);
  actualTotal = roundPy(actualTotal, 2);
  const varianceTotal = roundPy(actualTotal - estimatedTotal, 2);

  const categoryBreakdown: BudgetCategorySummary[] = Array.from(categoryMap.entries()).map(
    ([category, sums]) => ({
      category,
      estimated_usd: roundPy(sums.estimated, 2),
      actual_usd: roundPy(sums.actual, 2),
      share_pct: estimatedTotal > 0 ? roundPy((sums.estimated / estimatedTotal) * 100, 1) : 0,
    }),
  );

  const capUsd =
    typeof cfg.target_budget_cap === 'number' && cfg.target_budget_cap > 0
      ? roundPy(cfg.target_budget_cap, 2)
      : null;
  const capUtilPct =
    capUsd !== null ? roundPy((estimatedTotal / capUsd) * 100, 1) : null;

  const alerts: BudgetAlert[] = [];
  if (capUsd !== null) {
    if (estimatedTotal > capUsd) {
      alerts.push({
        severity: 'critical',
        message: `Estimated budget ($${estimatedTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}) exceeds target cap ($${capUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}) by $${roundPy(estimatedTotal - capUsd, 2).toLocaleString('en-US', { minimumFractionDigits: 2 })}.`,
      });
    } else if (estimatedTotal >= capUsd * 0.85) {
      alerts.push({
        severity: 'warning',
        message: `Estimated budget is at ${capUtilPct}% of the configured target cap.`,
      });
    }
    if (typeof p90BudgetUsd === 'number' && p90BudgetUsd > capUsd && estimatedTotal <= capUsd) {
      alerts.push({
        severity: 'warning',
        message: `Monte Carlo P90 estimate ($${p90BudgetUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}) breaches the target cap — consider adding contingency.`,
      });
    }
  }

  if (estimatedTotal > 0 && aiComputeEst / estimatedTotal >= 0.35) {
    alerts.push({
      severity: 'warning',
      message: `AI Compute & API spend represents ${roundPy((aiComputeEst / estimatedTotal) * 100, 1)}% of total estimated budget.`,
    });
  }

  if (actualTotal > estimatedTotal && actualTotal > 0) {
    alerts.push({
      severity: 'critical',
      message: `Recorded actual spend ($${actualTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}) is over total estimate by $${varianceTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`,
    });
  }

  if (orphanActuals > 0) {
    alerts.push({
      severity: 'info',
      message: `$${roundPy(orphanActuals, 2).toLocaleString('en-US', { minimumFractionDigits: 2 })} in actuals belong to historical/unmatched budget items.`,
    });
  }

  if (cfg.contingency_pct === 0 && project.overall_continuity_risk >= 0.35) {
    alerts.push({
      severity: 'info',
      message: `No contingency reserve configured while continuity risk is ${project.overall_continuity_risk.toFixed(3)} — consider a 10–15% buffer.`,
    });
  }

  return {
    currency: cfg.currency,
    currency_symbol: meta.symbol,
    exchange_rate: cfg.exchange_rate,
    estimated_total_usd: estimatedTotal,
    contingency_usd: roundPy(contingencyUsd, 2),
    api_usage_usd: roundPy(apiUsageUsd, 2),
    actual_total_usd: actualTotal,
    variance_total_usd: varianceTotal,
    target_budget_cap_usd: capUsd,
    cap_utilization_pct: capUtilPct,
    category_breakdown: categoryBreakdown,
    variance_rows: varianceRows,
    alerts,
  };
}

export function analyzeDigitalTwin(
  project: ProductionProject,
  overrides?: {
    gpu_nodes?: number;
    retry_multiplier?: number;
    iterations?: number;
    seed?: number;
  },
): DigitalTwinReport {
  const cfg = resolveBudgetConfig(project);
  const gpuNodes = Math.min(64, Math.max(1, overrides?.gpu_nodes ?? cfg.gpu_nodes));
  const retryMultiplier = Math.min(4, Math.max(1, overrides?.retry_multiplier ?? cfg.retry_multiplier));
  const iterations = Math.min(5000, Math.max(100, overrides?.iterations ?? cfg.monte_carlo_iterations));
  const seed = Math.min(2147483647, Math.max(1, overrides?.seed ?? cfg.monte_carlo_seed));

  const parts = splitBudgetComponents(project);
  const baseGpu = project.total_gpu_hours;
  const baseDays = Math.max(5, project.total_estimated_days);
  const baseGenPhase = project.timeline.find((p) => p.name.includes('Generative'));
  const baseGenDays = baseGenPhase ? baseGenPhase.duration_days : 5;
  const nonGenDays = Math.max(0, baseDays - baseGenDays);

  // Monte Carlo simulation (deterministic for a given seed)
  const rng = mulberry32(seed);
  const risk = project.overall_continuity_risk;
  const diffFactor = project.overall_difficulty / 100;

  const budgetSamples: number[] = [];
  const gpuSamples: number[] = [];
  const daySamples: number[] = [];

  for (let i = 0; i < iterations; i++) {
    // Uncertainty spreads driven by continuity risk & shot difficulty
    const retrySigma = 0.14 + risk * 0.25 + diffFactor * 0.12;
    const rateSigma = 0.08;
    const humanSigma = 0.1 + risk * 0.12;
    const opsSigma = 0.15 + risk * 0.18;

    const retryRatio = Math.max(
      0.72,
      (retryMultiplier / 1.2) * (1 + sampleNormal(rng) * retrySigma),
    );
    const rateMult = Math.max(0.75, 1 + sampleNormal(rng) * rateSigma);
    const humanMult = Math.max(0.8, 1 + sampleNormal(rng) * humanSigma);
    const opsMult = Math.max(0.75, 1 + sampleNormal(rng) * opsSigma);
    const schedSlip = Math.max(0.75, 1 + sampleNormal(rng) * (0.08 + risk * 0.15));

    const trialGpu = baseGpu * retryRatio;
    const trialBudget =
      parts.aiCompute * retryRatio * rateMult +
      parts.humanCreative * humanMult +
      parts.aiOps * opsMult +
      parts.infra +
      parts.overhead +
      parts.apiUsage +
      parts.contingency * humanMult;
    const trialGenDays = Math.max(
      2.5,
      ((baseGenDays * retryRatio * cfg.gpu_nodes) / Math.max(1, gpuNodes)) * schedSlip,
    );
    const trialDays = nonGenDays * Math.max(0.85, 1 + (humanMult - 1) * 0.6) + trialGenDays;

    gpuSamples.push(trialGpu);
    budgetSamples.push(trialBudget);
    daySamples.push(trialDays);
  }

  const budgetStats = computeStats(budgetSamples, 2);
  const gpuStats = computeStats(gpuSamples, 3);
  const dayStats = computeStats(daySamples, 1);

  const scenarios = buildScenarios(project, cfg, gpuNodes, retryMultiplier);
  const budgetSensitivity = buildBudgetSensitivity(project, cfg);
  const timelineSensitivity = buildTimelineSensitivity(project, retryMultiplier);
  const { waves, critical_path, cycle_detected } = buildGenerationWaves(
    project,
    gpuNodes,
    retryMultiplier,
  );
  const bottlenecks = detectBottlenecks(project, waves, critical_path, cycle_detected);
  const budgetIntelligence = analyzeBudgetIntelligence(project, budgetStats.p90);

  return {
    generated_at: new Date().toISOString(),
    assumptions: {
      gpu_nodes: gpuNodes,
      retry_multiplier: retryMultiplier,
      iterations,
      seed,
      contingency_pct: cfg.contingency_pct,
      resolution: project.resolution,
      ai_model_tier: project.ai_model_tier,
    },
    scenarios,
    monte_carlo: {
      iterations,
      seed,
      budget_usd: budgetStats,
      gpu_hours: gpuStats,
      timeline_days: dayStats,
      budget_histogram: buildHistogram(budgetSamples, 12),
      timeline_histogram: buildHistogram(daySamples, 12),
    },
    budget_sensitivity: budgetSensitivity,
    timeline_sensitivity: timelineSensitivity,
    waves,
    critical_path,
    cycle_detected,
    bottlenecks,
    budget_intelligence: budgetIntelligence,
    disclaimer:
      'Illustrative simulation estimates only — vendor pricing, retry counts, and render durations vary in real productions.',
  };
}
