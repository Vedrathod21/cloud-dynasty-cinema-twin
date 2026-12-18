import type {
  AgentReport,
  ProductionProject,
  ProjectSummaryMeta,
} from '../shared/schema.js';
import { analyzeContinuity } from './continuityEngine.js';
import { analyzeDigitalTwin } from './digitalTwin.js';
import { buildStoryboardReport, formatStoryboardMarkdown } from './storyboardEngine.js';
import { roundPy } from './models.js';

export const REPORT_TYPES = [
  'production_bible',
  'executive_summary',
  'character_bible',
  'scene_breakdown',
  'shot_list',
  'storyboard',
  'budget_report',
  'timeline_report',
  'continuity_report',
  'risk_analysis',
  'readiness_report',
] as const;

export type ReportType = (typeof REPORT_TYPES)[number];

export interface ReportCatalogItem {
  type: ReportType;
  title: string;
  description: string;
}

export const REPORT_CATALOG: ReportCatalogItem[] = [
  {
    type: 'production_bible',
    title: 'Master Production Bible',
    description: 'Complete consolidated brief: executive summary, cast DNA, locations, scenes, budget, schedule, and risks.',
  },
  {
    type: 'executive_summary',
    title: 'Executive Summary',
    description: 'High-level stakeholder readout with key budget, compute, schedule, and readiness metrics.',
  },
  {
    type: 'character_bible',
    title: 'Character DNA Bible',
    description: 'Character appearance profiles, wardrobe, voice notes, relationships, confidence scores, and review status.',
  },
  {
    type: 'scene_breakdown',
    title: 'Scene Breakdown',
    description: 'Scene-by-scene locations, time-of-day, complexity, runtime, and attached cast/props.',
  },
  {
    type: 'shot_list',
    title: 'Shot List Report',
    description: 'Full camera sheet with shot types, lenses, movements, VFX/dialogue/action flags, and difficulty scores.',
  },
  {
    type: 'storyboard',
    title: 'Storyboard Package',
    description: 'Visual prompts, composition notes, lighting specs, aspect ratios, and reference links.',
  },
  {
    type: 'budget_report',
    title: 'Budget Intelligence Report',
    description: 'Line items, category shares, contingency, API spend, actual vs estimated variance, and alerts.',
  },
  {
    type: 'timeline_report',
    title: 'Timeline & Wave Schedule',
    description: 'Production phases, parallel generation waves, critical path, and GPU-node sensitivity.',
  },
  {
    type: 'continuity_report',
    title: 'Continuity Audit Report',
    description: 'Character/prop appearance matrices, location mismatches, and continuity warnings.',
  },
  {
    type: 'risk_analysis',
    title: 'Risk & Monte Carlo Analysis',
    description: 'Best/Expected/Worst scenarios, P10/P50/P90 percentiles, bottlenecks, and top cost drivers.',
  },
  {
    type: 'readiness_report',
    title: 'Production Readiness Checklist',
    description: 'Go/no-go readiness score evaluating DNA sign-off, storyboard locks, locations, workflow, and budget caps.',
  },
];

export interface ReportSection {
  heading: string;
  body: string[];
  table?: { headers: string[]; rows: string[][] };
}

export interface GeneratedReport {
  type: ReportType;
  title: string;
  subtitle: string;
  project_title: string;
  generated_at: string;
  metrics: Array<{ label: string; value: string }>;
  sections: ReportSection[];
  markdown: string;
}

export interface ReadinessResult {
  score: number;
  grade: 'READY' | 'CAUTION' | 'HOLD';
  checks: Array<{ label: string; status: 'pass' | 'warn' | 'fail'; detail: string }>;
}

export function evaluateProductionReadiness(project: ProductionProject): ReadinessResult {
  const continuity = analyzeContinuity(project);
  const storyboard = buildStoryboardReport(project);
  const twin = analyzeDigitalTwin(project);
  const checks: ReadinessResult['checks'] = [];
  let score = 0;

  // 1. Style Notes (15)
  if (project.style_notes.trim().length >= 20) {
    score += 15;
    checks.push({ label: 'Visual Language Defined', status: 'pass', detail: 'Unified style notes documented.' });
  } else {
    checks.push({ label: 'Visual Language Defined', status: 'warn', detail: 'Expand project style notes in Overview for consistent visual prompting.' });
  }

  // 2. Character DNA Approval (20)
  const chars = continuity.character_matrix;
  if (chars.length === 0) {
    score += 10;
    checks.push({ label: 'Character DNA Sign-Off', status: 'warn', detail: 'No characters registered.' });
  } else {
    const approvedRatio = chars.filter((c) => c.review_status === 'approved').length / chars.length;
    score += Math.round(approvedRatio * 20);
    checks.push({
      label: 'Character DNA Sign-Off',
      status: approvedRatio >= 0.8 ? 'pass' : approvedRatio >= 0.4 ? 'warn' : 'fail',
      detail: `${chars.filter((c) => c.review_status === 'approved').length}/${chars.length} character profile(s) approved.`,
    });
  }

  // 3. Location Profiles (15)
  const totalLocs = new Set(project.scenes.map((s) => s.location.trim().toLowerCase())).size;
  if (totalLocs === 0 || continuity.unlinked_locations.length === 0) {
    score += 15;
    checks.push({ label: 'Location Profiles Linked', status: 'pass', detail: 'All scene locations have lighting/palette profiles.' });
  } else {
    const linkedRatio = Math.max(0, (totalLocs - continuity.unlinked_locations.length) / Math.max(1, totalLocs));
    score += Math.round(linkedRatio * 15);
    checks.push({
      label: 'Location Profiles Linked',
      status: linkedRatio >= 0.6 ? 'warn' : 'fail',
      detail: `${continuity.unlinked_locations.length} location(s) missing profiles: ${continuity.unlinked_locations.slice(0, 3).join(', ')}.`,
    });
  }

  // 4. Storyboard Approvals (20)
  if (storyboard.total_frames === 0) {
    checks.push({ label: 'Storyboard Approval', status: 'fail', detail: 'No shots exist yet.' });
  } else {
    const sbRatio = storyboard.approved_frames / storyboard.total_frames;
    score += Math.round(sbRatio * 20);
    checks.push({
      label: 'Storyboard Approval',
      status: sbRatio >= 0.8 ? 'pass' : sbRatio > 0 ? 'warn' : 'fail',
      detail: `${storyboard.approved_frames}/${storyboard.total_frames} storyboard frame(s) approved.`,
    });
  }

  // 5. Critical Continuity / Dependency Cycles (15)
  const criticalCont = continuity.warnings.filter((w) => w.severity === 'critical').length;
  if (criticalCont === 0 && !twin.cycle_detected) {
    score += 15;
    checks.push({ label: 'Continuity & Dependency Health', status: 'pass', detail: 'Zero critical continuity hazards or dependency cycles.' });
  } else {
    checks.push({
      label: 'Continuity & Dependency Health',
      status: 'fail',
      detail: `${criticalCont} critical continuity warning(s)${twin.cycle_detected ? ' and dependency cycle detected' : ''}.`,
    });
  }

  // 6. Budget Alerts (15)
  const critBudget = twin.budget_intelligence.alerts.filter((a) => a.severity === 'critical').length;
  if (critBudget === 0) {
    score += 15;
    checks.push({ label: 'Budget Cap Compliance', status: 'pass', detail: 'No critical budget overruns flagged.' });
  } else {
    checks.push({
      label: 'Budget Cap Compliance',
      status: 'fail',
      detail: `${critBudget} critical budget alert(s) active.`,
    });
  }

  const grade: ReadinessResult['grade'] = score >= 80 ? 'READY' : score >= 50 ? 'CAUTION' : 'HOLD';
  return { score, grade, checks };
}

function sectionToMarkdown(section: ReportSection): string {
  const lines: string[] = [`## ${section.heading}`, ''];
  for (const p of section.body) {
    lines.push(p, '');
  }
  if (section.table && section.table.rows.length > 0) {
    lines.push(`| ${section.table.headers.join(' | ')} |`);
    lines.push(`| ${section.table.headers.map(() => '---').join(' | ')} |`);
    for (const row of section.table.rows) {
      lines.push(`| ${row.map((c) => c.replaceAll('|', '\\|').replaceAll('\n', ' ')).join(' | ')} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

function fmtUsd(val: number): string {
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buildStructuredReport(
  project: ProductionProject,
  agentReport: AgentReport,
  reportType: ReportType,
): GeneratedReport {
  const continuity = analyzeContinuity(project);
  const twin = analyzeDigitalTwin(project);
  const storyboard = buildStoryboardReport(project);
  const readiness = evaluateProductionReadiness(project);
  const catalog = REPORT_CATALOG.find((r) => r.type === reportType)!;
  const totalShots = project.scenes.reduce((a, s) => a + s.shots.length, 0);

  const metrics: Array<{ label: string; value: string }> = [
    { label: 'Budget (USD)', value: fmtUsd(project.total_budget) },
    { label: 'GPU Hours', value: `${project.total_gpu_hours.toFixed(2)} h` },
    { label: 'Timeline', value: `${project.total_estimated_days.toFixed(1)} days` },
    { label: 'Scope', value: `${project.scenes.length} sc / ${totalShots} sh` },
    { label: 'Risk Level', value: agentReport.overall_risk_level },
    { label: 'Readiness', value: `${readiness.score}/100 (${readiness.grade})` },
  ];

  const charMap = new Map(project.characters.map((c) => [c.id, c.name]));
  const propMap = new Map(project.props.map((p) => [p.id, p.name]));

  const makeExecSection = (): ReportSection => ({
    heading: 'Executive Summary',
    body: [
      agentReport.executive_summary,
      `Project Format: ${project.genre} · ${project.target_runtime_min} min target · ${project.resolution} · ${project.ai_model_tier} model tier.`,
      project.style_notes ? `Visual Language: ${project.style_notes}` : 'Visual Language: Not specified yet.',
      `Illustrative estimate disclaimer: ${twin.disclaimer}`,
    ],
  });

  const makeCharSection = (): ReportSection => ({
    heading: 'Character DNA Bible',
    body: [
      'Measurable confidence scores reflect profile completeness, attached reference links, and human sign-off status. Identity consistency is never guaranteed without human visual review.',
    ],
    table: {
      headers: ['Character', 'Status', 'DNA %', 'Confidence', 'Scenes', 'Wardrobe / Cues'],
      rows: project.characters.map((c) => {
        const mx = continuity.character_matrix.find((m) => m.id === c.id);
        const cues = [c.dna?.wardrobe, c.dna?.hairstyle, c.dna?.facial_features].filter(Boolean).join('; ') || c.description;
        return [
          c.name,
          mx?.review_status ?? 'unreviewed',
          `${mx?.dna_completeness ?? 0}%`,
          mx ? mx.confidence_score.toFixed(2) : '0.00',
          mx?.scene_numbers.join(', ') || '-',
          cues.slice(0, 120),
        ];
      }),
    },
  });

  const makeSceneSection = (): ReportSection => ({
    heading: 'Scene Breakdown',
    body: [`Total scenes: ${project.scenes.length}.`],
    table: {
      headers: ['Scene', 'Location', 'Time', 'Complexity', 'Shots', 'Runtime (s)', 'Cast'],
      rows: project.scenes.map((sc) => [
        `S${String(sc.number).padStart(2, '0')} ${sc.title}`,
        sc.location,
        sc.time_of_day,
        sc.complexity,
        String(sc.shots.length),
        sc.estimated_runtime_sec.toFixed(1),
        sc.characters.map((id) => charMap.get(id)).filter(Boolean).join(', ') || '-',
      ]),
    },
  });

  const makeShotSection = (): ReportSection => ({
    heading: 'Shot List',
    body: [`Total planned shots: ${totalShots}.`],
    table: {
      headers: ['Ref', 'Type', 'Dur (s)', 'Cmplx', 'Flags', 'Lens / Move', 'Difficulty', 'GPU-h', 'Props'],
      rows: project.scenes.flatMap((sc) =>
        sc.shots.map((sh) => {
          const flags = [
            sh.has_vfx ? 'VFX' : '',
            sh.has_dialogue ? 'DLG' : '',
            sh.has_action ? 'ACT' : '',
          ]
            .filter(Boolean)
            .join('/') || '-';
          return [
            `S${String(sc.number).padStart(2, '0')}/Sh${String(sh.shot_number).padStart(2, '0')}`,
            sh.shot_type,
            sh.duration_sec.toFixed(1),
            sh.complexity,
            flags,
            `${sh.lens_mm ?? '-'} · ${sh.camera_movement ?? '-'}`,
            sh.difficulty_score.toFixed(1),
            sh.estimated_gpu_hours.toFixed(3),
            sh.props.map((id) => propMap.get(id)).filter(Boolean).join(', ') || '-',
          ];
        }),
      ),
    },
  });

  const makeBudgetSection = (): ReportSection => {
    const bi = twin.budget_intelligence;
    return {
      heading: 'Budget Intelligence',
      body: [
        `Currency: ${bi.currency} (rate ${bi.exchange_rate}) · Contingency: ${fmtUsd(bi.contingency_usd)} · API usage: ${fmtUsd(bi.api_usage_usd)} · Actual recorded: ${fmtUsd(bi.actual_total_usd)}.`,
        ...(bi.alerts.length > 0 ? bi.alerts.map((a) => `Alert [${a.severity.toUpperCase()}]: ${a.message}`) : ['No budget alerts active.']),
      ],
      table: {
        headers: ['Category', 'Estimated (USD)', 'Actual (USD)', 'Share %'],
        rows: bi.category_breakdown.map((c) => [
          c.category,
          fmtUsd(c.estimated_usd),
          fmtUsd(c.actual_usd),
          `${c.share_pct.toFixed(1)}%`,
        ]),
      },
    };
  };

  const makeTimelineSection = (): ReportSection => ({
    heading: 'Timeline & Generation Waves',
    body: [
      `Estimated total duration: ${project.total_estimated_days.toFixed(1)} days across ${project.timeline.length} phase(s) and ${twin.waves.length} parallel generation wave(s).`,
      twin.critical_path.length > 0 ? `Critical path: ${twin.critical_path.join(' → ')}` : 'Critical path: No blocking chains.',
    ],
    table: {
      headers: ['Phase', 'Start Day', 'Duration (d)', 'Status', 'Notes'],
      rows: project.timeline.map((p) => [
        p.name,
        String(p.start_day),
        String(p.duration_days),
        p.status,
        p.notes,
      ]),
    },
  });

  const makeContinuitySection = (): ReportSection => ({
    heading: 'Continuity Audit',
    body: [
      `Overall continuity risk: ${project.overall_continuity_risk.toFixed(3)}.`,
      continuity.unlinked_locations.length > 0
        ? `Unlinked locations missing profile metadata: ${continuity.unlinked_locations.join(', ')}.`
        : 'All locations are linked to environment profiles.',
    ],
    table: {
      headers: ['Severity', 'Category', 'Message'],
      rows:
        continuity.warnings.length > 0
          ? continuity.warnings.map((w) => [w.severity.toUpperCase(), w.category, w.message])
          : [['INFO', 'system', 'No continuity warnings detected.']],
    },
  });

  const makeRiskSection = (): ReportSection => ({
    heading: 'Risk Scenarios & Monte Carlo Analysis',
    body: [
      `Monte Carlo (${twin.monte_carlo.iterations} iterations, seed ${twin.monte_carlo.seed}): P10 ${fmtUsd(twin.monte_carlo.budget_usd.p10)} · P50 ${fmtUsd(twin.monte_carlo.budget_usd.p50)} · P90 ${fmtUsd(twin.monte_carlo.budget_usd.p90)}.`,
    ],
    table: {
      headers: ['Scenario', 'Budget (USD)', 'GPU-h', 'Days', 'Continuity Risk', 'Delta'],
      rows: twin.scenarios.map((s) => [
        s.label,
        fmtUsd(s.total_budget_usd),
        s.gpu_hours.toFixed(2),
        s.estimated_days.toFixed(1),
        s.continuity_risk.toFixed(3),
        `${s.cost_delta_pct >= 0 ? '+' : ''}${s.cost_delta_pct.toFixed(1)}%`,
      ]),
    },
  });

  const makeReadinessSection = (): ReportSection => ({
    heading: `Production Readiness — ${readiness.score}/100 (${readiness.grade})`,
    body: ['Pre-generation gate evaluating documentation, approvals, continuity hygiene, and budget caps.'],
    table: {
      headers: ['Check', 'Status', 'Detail'],
      rows: readiness.checks.map((c) => [c.label, c.status.toUpperCase(), c.detail]),
    },
  });

  let sections: ReportSection[] = [];
  let customMarkdown: string | null = null;

  switch (reportType) {
    case 'executive_summary':
      sections = [makeExecSection(), makeRiskSection(), makeReadinessSection()];
      break;
    case 'character_bible':
      sections = [makeCharSection()];
      break;
    case 'scene_breakdown':
      sections = [makeSceneSection()];
      break;
    case 'shot_list':
      sections = [makeShotSection()];
      break;
    case 'storyboard':
      sections = [
        {
          heading: 'Storyboard Frames',
          body: [`Frames: ${storyboard.total_frames} · Approved: ${storyboard.approved_frames} · With References: ${storyboard.with_references}.`],
          table: {
            headers: ['Ref', 'Status', 'Angle / Lens / Move', 'Lighting', 'Visual Prompt'],
            rows: storyboard.frames.map((f) => [
              f.shot_ref,
              f.frame_status,
              `${f.camera_angle} · ${f.lens_mm} · ${f.camera_movement}`,
              f.lighting_recommendation.slice(0, 80),
              f.visual_prompt.slice(0, 140),
            ]),
          },
        },
      ];
      customMarkdown = formatStoryboardMarkdown(storyboard);
      break;
    case 'budget_report':
      sections = [makeBudgetSection()];
      break;
    case 'timeline_report':
      sections = [makeTimelineSection()];
      break;
    case 'continuity_report':
      sections = [makeContinuitySection(), makeCharSection()];
      break;
    case 'risk_analysis':
      sections = [makeRiskSection(), {
        heading: 'Detected Bottlenecks',
        body: twin.bottlenecks.length === 0 ? ['No major bottlenecks flagged.'] : [],
        table:
          twin.bottlenecks.length > 0
            ? {
                headers: ['Severity', 'Type', 'Label', 'Metric', 'Recommendation'],
                rows: twin.bottlenecks.map((b) => [b.severity.toUpperCase(), b.type, b.label, b.metric, b.recommendation]),
              }
            : undefined,
      }];
      break;
    case 'readiness_report':
      sections = [makeReadinessSection()];
      break;
    case 'production_bible':
    default:
      sections = [
        makeExecSection(),
        makeReadinessSection(),
        makeCharSection(),
        makeSceneSection(),
        makeShotSection(),
        makeBudgetSection(),
        makeTimelineSection(),
        makeContinuitySection(),
        makeRiskSection(),
      ];
      break;
  }

  const generatedAt = new Date().toISOString();
  const markdown =
    customMarkdown ??
    [
      `# ${catalog.title} — ${project.title}`,
      '',
      `> Cloud Dynasty · Cinema Twin · Generated ${generatedAt.slice(0, 19).replace('T', ' ')} UTC`,
      '',
      metrics.map((m) => `**${m.label}:** ${m.value}`).join(' · '),
      '',
      ...sections.map(sectionToMarkdown),
    ].join('\n');

  return {
    type: reportType,
    title: catalog.title,
    subtitle: catalog.description,
    project_title: project.title,
    generated_at: generatedAt,
    metrics,
    sections,
    markdown,
  };
}

export interface DashboardMetrics {
  portfolio: {
    total_projects: number;
    active_title: string;
    active_genre: string;
    active_scenes: number;
    active_shots: number;
    total_portfolio_budget_usd: number;
  };
  kpis: {
    budget_usd: number;
    gpu_hours: number;
    estimated_days: number;
    overall_difficulty: number;
    continuity_risk: number;
    risk_level: 'LOW' | 'MODERATE' | 'HIGH';
    readiness_score: number;
    readiness_grade: 'READY' | 'CAUTION' | 'HOLD';
  };
  generation_progress: {
    total_shots: number;
    storyboard_approved: number;
    jobs_total: number;
    jobs_queued: number;
    jobs_completed: number;
    jobs_failed: number;
    completion_pct: number;
  };
  tasks_summary: {
    total: number;
    done: number;
    in_progress: number;
    blocked: number;
    pending_approvals: number;
  };
  scene_breakdown: Array<{
    scene_id: string;
    scene_number: number;
    title: string;
    location: string;
    time_of_day: string;
    complexity: string;
    shot_count: number;
    gpu_hours: number;
    avg_difficulty: number;
    avg_continuity_risk: number;
    vfx_shots: number;
    dialogue_shots: number;
    action_shots: number;
  }>;
  budget_categories: Array<{
    category: string;
    estimated_usd: number;
    share_pct: number;
  }>;
  critical_warnings: Array<{
    source: 'continuity' | 'budget' | 'workflow' | 'approval';
    severity: 'warning' | 'critical';
    message: string;
  }>;
  recent_activities: Array<{
    id: string;
    timestamp: string;
    actor: string;
    category: string;
    summary: string;
  }>;
}

export function buildDashboardMetrics(
  project: ProductionProject,
  allProjects: ProjectSummaryMeta[],
  agentReport: AgentReport,
): DashboardMetrics {
  const continuity = analyzeContinuity(project);
  const twin = analyzeDigitalTwin(project);
  const storyboard = buildStoryboardReport(project);
  const readiness = evaluateProductionReadiness(project);
  const jobs = project.video_jobs ?? [];
  const tasks = project.workflow?.tasks ?? [];
  const pendingApprovals = (project.pending_approvals ?? []).filter((a) => a.status === 'pending').length;

  const totalShots = project.scenes.reduce((a, s) => a + s.shots.length, 0);
  const completedShotsSet = new Set(jobs.filter((j) => j.status === 'completed').map((j) => j.shot_id));

  const sceneBreakdown = project.scenes.map((sc) => {
    const count = sc.shots.length;
    const gpu = roundPy(sc.shots.reduce((a, sh) => a + sh.estimated_gpu_hours, 0), 3);
    const avgDiff = count > 0 ? roundPy(sc.shots.reduce((a, sh) => a + sh.difficulty_score, 0) / count, 1) : 0;
    const avgRisk = count > 0 ? roundPy(sc.shots.reduce((a, sh) => a + sh.continuity_risk, 0) / count, 3) : 0;
    return {
      scene_id: sc.id,
      scene_number: sc.number,
      title: sc.title,
      location: sc.location,
      time_of_day: sc.time_of_day,
      complexity: sc.complexity,
      shot_count: count,
      gpu_hours: gpu,
      avg_difficulty: avgDiff,
      avg_continuity_risk: avgRisk,
      vfx_shots: sc.shots.filter((sh) => sh.has_vfx).length,
      dialogue_shots: sc.shots.filter((sh) => sh.has_dialogue).length,
      action_shots: sc.shots.filter((sh) => sh.has_action).length,
    };
  });

  const criticalWarnings: DashboardMetrics['critical_warnings'] = [];
  for (const w of continuity.warnings) {
    if (w.severity === 'critical' || w.severity === 'warning') {
      criticalWarnings.push({
        source: 'continuity',
        severity: w.severity,
        message: w.message,
      });
    }
  }
  for (const a of twin.budget_intelligence.alerts) {
    if (a.severity === 'critical' || a.severity === 'warning') {
      criticalWarnings.push({
        source: 'budget',
        severity: a.severity,
        message: a.message,
      });
    }
  }
  for (const t of tasks.filter((x) => x.status === 'blocked')) {
    criticalWarnings.push({
      source: 'workflow',
      severity: 'warning',
      message: `Blocked task: ${t.title}`,
    });
  }
  if (pendingApprovals > 0) {
    criticalWarnings.push({
      source: 'approval',
      severity: 'warning',
      message: `${pendingApprovals} AI agent proposal(s) awaiting producer approval.`,
    });
  }

  return {
    portfolio: {
      total_projects: Math.max(1, allProjects.length),
      active_title: project.title,
      active_genre: project.genre,
      active_scenes: project.scenes.length,
      active_shots: totalShots,
      total_portfolio_budget_usd: roundPy(
        allProjects.reduce((a, p) => a + p.total_budget, 0) || project.total_budget,
        2,
      ),
    },
    kpis: {
      budget_usd: project.total_budget,
      gpu_hours: project.total_gpu_hours,
      estimated_days: project.total_estimated_days,
      overall_difficulty: project.overall_difficulty,
      continuity_risk: project.overall_continuity_risk,
      risk_level: agentReport.overall_risk_level,
      readiness_score: readiness.score,
      readiness_grade: readiness.grade,
    },
    generation_progress: {
      total_shots: totalShots,
      storyboard_approved: storyboard.approved_frames,
      jobs_total: jobs.length,
      jobs_queued: jobs.filter((j) => j.status === 'queued' || j.status === 'submitted').length,
      jobs_completed: jobs.filter((j) => j.status === 'completed').length,
      jobs_failed: jobs.filter((j) => j.status === 'failed').length,
      completion_pct: totalShots > 0 ? roundPy((completedShotsSet.size / totalShots) * 100, 1) : 0,
    },
    tasks_summary: {
      total: tasks.length,
      done: tasks.filter((t) => t.status === 'done').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      blocked: tasks.filter((t) => t.status === 'blocked').length,
      pending_approvals: pendingApprovals,
    },
    scene_breakdown: sceneBreakdown,
    budget_categories: twin.budget_intelligence.category_breakdown.map((c) => ({
      category: c.category,
      estimated_usd: c.estimated_usd,
      share_pct: c.share_pct,
    })),
    critical_warnings: criticalWarnings.slice(0, 10),
    recent_activities: (project.workflow?.revisions ?? []).slice(0, 8),
  };
}
