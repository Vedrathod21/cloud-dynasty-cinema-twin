import { useEffect, useState } from 'react';
import { COMPLEXITIES, type ProductionProject } from '../types';

interface DashboardMetricsPayload {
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

interface DashboardTabProps {
  project: ProductionProject;
  onNavigate: (tab: string) => void;
}

export function DashboardTab({ project, onNavigate }: DashboardTabProps) {
  const [data, setData] = useState<DashboardMetricsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [complexityFilter, setComplexityFilter] = useState<string>('all');
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/dashboard')
      .then((res) => {
        if (!res.ok) throw new Error('Unable to load dashboard metrics');
        return res.json();
      })
      .then((json: DashboardMetricsPayload) => {
        if (active) {
          setData(json);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Dashboard load failed');
      });
    return () => {
      active = false;
    };
  }, [project]);

  if (error) {
    return (
      <div className="rounded border border-red-400/40 bg-red-950/30 p-5 text-xs text-red-200">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded border border-[#AAB7C8]/20 bg-[#080F1D] p-10 text-center text-xs uppercase tracking-widest text-[#C8A96B]">
        Synthesizing Executive Command Center…
      </div>
    );
  }

  const filteredScenes =
    complexityFilter === 'all'
      ? data.scene_breakdown
      : data.scene_breakdown.filter((s) => s.complexity === complexityFilter);
  const maxGpu = Math.max(0.1, ...filteredScenes.map((s) => s.gpu_hours));
  const selectedScene = project.scenes.find((s) => s.id === selectedSceneId);

  const gradeClass =
    data.kpis.readiness_grade === 'READY'
      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-950/30'
      : data.kpis.readiness_grade === 'CAUTION'
        ? 'text-[#C8A96B] border-[#C8A96B]/40 bg-[#C8A96B]/10'
        : 'text-red-300 border-red-400/40 bg-red-950/30';

  const ringCircumference = 2 * Math.PI * 36;
  const ringOffset = ringCircumference * (1 - data.kpis.readiness_score / 100);

  return (
    <div className="space-y-6">
      {/* Executive Command Header */}
      <section className="cd-glass-gold p-6 sm:p-7 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-3">
            <span className="cd-label text-[10px] font-medium uppercase tracking-[0.26em] text-[#C8A96B]">
              01 · Executive Command Center
            </span>
            <span className={`cd-label text-[10px] font-medium uppercase tracking-[0.14em] px-2.5 py-0.5 rounded-[8px] border ${gradeClass}`}>
              Readiness: {data.kpis.readiness_grade}
            </span>
          </div>
          <h2 className="cd-heading text-3xl sm:text-4xl font-medium tracking-[0.02em] text-[#F4F3EF]">
            {data.portfolio.active_title}
          </h2>
          <p className="text-xs sm:text-sm text-[#AAB7C8]">
            {data.portfolio.total_projects} project(s) in portfolio · Total portfolio budget $
            {data.portfolio.total_portfolio_budget_usd.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{' '}
            · Genre: {data.portfolio.active_genre}
          </p>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('script')}
              className="cd-btn-sovereign px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] whitespace-nowrap"
            >
              Open Script Studio
            </button>
            <button
              type="button"
              onClick={() => onNavigate('twin')}
              className="cd-btn-metallic px-4 py-2 text-[11px] font-medium uppercase tracking-[0.12em] whitespace-nowrap"
            >
              Simulate Digital Twin
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="cd-btn-metallic px-4 py-2 text-[11px] font-medium uppercase tracking-[0.12em] whitespace-nowrap border-[#315D91]/70 text-[#F4F3EF]"
            >
              Production Bible &amp; Reports
            </button>
          </div>
        </div>

        {/* Readiness Ring */}
        <div className="flex items-center gap-4">
          <div className="relative h-24 w-24">
            <svg viewBox="0 0 88 88" className="h-24 w-24 -rotate-90">
              <circle
                cx="44"
                cy="44"
                r="36"
                fill="none"
                stroke="#101827"
                strokeWidth="7"
              />
              <circle
                cx="44"
                cy="44"
                r="36"
                fill="none"
                stroke="#C8A96B"
                strokeWidth="7"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="butt"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-semibold text-[#F4F3EF] tabular-nums">
                {data.kpis.readiness_score}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-[#AAB7C8]">Gate</span>
            </div>
          </div>
          <div className="text-xs space-y-1">
            <div className="text-[#AAB7C8]">
              Storyboard: <span className="text-[#F4F3EF]">{data.generation_progress.storyboard_approved}/{data.generation_progress.total_shots}</span>
            </div>
            <div className="text-[#AAB7C8]">
              Video Jobs: <span className="text-[#F4F3EF]">{data.generation_progress.jobs_completed} done / {data.generation_progress.jobs_total}</span>
            </div>
            <div className="text-[#AAB7C8]">
              Approvals: <span className="text-[#C8A96B]">{data.tasks_summary.pending_approvals} pending</span>
            </div>
          </div>
        </div>
      </section>

      {/* Portfolio & KPI Matrix */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        <div className="cd-glass cd-glass-hover p-3.5">
          <div className="cd-label text-[10px] uppercase tracking-[0.18em] text-[#929CAB]">Projects</div>
          <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums mt-0.5">{data.portfolio.total_projects}</div>
        </div>
        <div className="cd-glass cd-glass-hover p-3.5">
          <div className="cd-label text-[10px] uppercase tracking-[0.18em] text-[#929CAB]">Scenes</div>
          <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums mt-0.5">{data.portfolio.active_scenes}</div>
        </div>
        <div className="cd-glass cd-glass-hover p-3.5">
          <div className="cd-label text-[10px] uppercase tracking-[0.18em] text-[#929CAB]">Shots</div>
          <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums mt-0.5">{data.portfolio.active_shots}</div>
        </div>
        <div className="cd-glass cd-glass-hover p-3.5">
          <div className="cd-label text-[10px] uppercase tracking-[0.18em] text-[#929CAB]">Budget</div>
          <div className="text-lg font-semibold text-[#C8A96B] tabular-nums mt-0.5">
            ${Math.round(data.kpis.budget_usd).toLocaleString('en-US')}
          </div>
        </div>
        <div className="cd-glass cd-glass-hover p-3.5">
          <div className="cd-label text-[10px] uppercase tracking-[0.18em] text-[#929CAB]">GPU-h</div>
          <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums mt-0.5">{data.kpis.gpu_hours.toFixed(2)}</div>
        </div>
        <div className="cd-glass cd-glass-hover p-3.5">
          <div className="cd-label text-[10px] uppercase tracking-[0.18em] text-[#929CAB]">Timeline</div>
          <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums mt-0.5">{data.kpis.estimated_days.toFixed(0)}d</div>
        </div>
        <div className="cd-glass cd-glass-hover p-3.5">
          <div className="cd-label text-[10px] uppercase tracking-[0.18em] text-[#929CAB]">Continuity</div>
          <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums mt-0.5">{data.kpis.continuity_risk.toFixed(3)}</div>
        </div>
        <div className="cd-glass cd-glass-hover p-3.5">
          <div className="cd-label text-[10px] uppercase tracking-[0.18em] text-[#929CAB]">Tasks</div>
          <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums mt-0.5">
            {data.tasks_summary.done}/{data.tasks_summary.total}
          </div>
        </div>
      </section>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Scene Compute & Complexity Drill-Down */}
        <section className="lg:col-span-7 cd-glass p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252F3D] pb-3">
            <div>
              <h3 className="cd-heading text-2xl font-medium text-[#F4F3EF]">
                Scene Compute &amp; Risk Breakdown
              </h3>
              <p className="text-xs text-[#929CAB]">Click any scene row to inspect its shot slate below.</p>
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setComplexityFilter('all')}
                className={`px-2.5 py-1 rounded-[8px] cd-label text-[10px] uppercase border transition-colors ${
                  complexityFilter === 'all'
                    ? 'border-[#C8A96B] text-[#C8A96B] bg-[#C8A96B]/10'
                    : 'border-[#252F3D] text-[#AAB7C8] hover:border-[#AAB7C8]/50'
                }`}
              >
                All
              </button>
              {COMPLEXITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setComplexityFilter(c)}
                  className={`px-2.5 py-1 rounded-[8px] cd-label text-[10px] uppercase border transition-colors ${
                    complexityFilter === c
                      ? 'border-[#C8A96B] text-[#C8A96B] bg-[#C8A96B]/10'
                      : 'border-[#252F3D] text-[#AAB7C8] hover:border-[#AAB7C8]/50'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredScenes.map((sc) => {
              const widthPct = Math.max(4, Math.round((sc.gpu_hours / maxGpu) * 100));
              const isSelected = sc.scene_id === selectedSceneId;
              return (
                <button
                  key={sc.scene_id}
                  type="button"
                  onClick={() => setSelectedSceneId(isSelected ? null : sc.scene_id)}
                  className={`w-full text-left rounded-[12px] border p-3.5 transition-colors ${
                    isSelected
                      ? 'border-[#C8A96B] bg-[#101827]'
                      : 'border-[#252F3D] bg-[#101827]/65 hover:border-[#AAB7C8]/45'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                    <div className="font-medium text-[#F4F3EF]">
                      <span className="cd-label text-[#C8A96B] mr-2">
                        S{String(sc.scene_number).padStart(2, '0')}
                      </span>
                      {sc.title}
                      <span className="ml-2 cd-label text-[10px] text-[#929CAB] uppercase">
                        {sc.complexity} · {sc.shot_count} shot(s)
                      </span>
                    </div>
                    <div className="tabular-nums text-[11px] text-[#D9E0E8]">
                      {sc.gpu_hours.toFixed(2)} GPU-h · Diff {sc.avg_difficulty.toFixed(0)} · Risk {sc.avg_continuity_risk.toFixed(2)}
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#030509] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#315D91] via-[#AAB7C8] to-[#C8A96B]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
            {filteredScenes.length === 0 && (
              <p className="text-xs text-[#929CAB] py-4 text-center">No scenes match this complexity filter.</p>
            )}
          </div>

          {selectedScene && (
            <div className="border-t border-[#252F3D] pt-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="cd-label font-medium uppercase tracking-[0.14em] text-[#D9E0E8]">
                  Drill-Down: S{String(selectedScene.number).padStart(2, '0')} {selectedScene.title}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('scenes')}
                  className="cd-nav-font text-[#C8A96B] hover:underline"
                >
                  Edit in Scenes &amp; Shots →
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {selectedScene.shots.map((sh) => (
                  <div
                    key={sh.id}
                    className="rounded-[10px] border border-[#252F3D] bg-[#030509]/80 px-3 py-2 text-[11px]"
                  >
                    <div className="flex justify-between cd-label text-[#C8A96B]">
                      <span>Sh{String(sh.shot_number).padStart(2, '0')} · {sh.shot_type}</span>
                      <span>{sh.duration_sec}s</span>
                    </div>
                    <div className="text-[#F4F3EF] mt-0.5 truncate">{sh.description}</div>
                    <div className="text-[#929CAB] mt-0.5">
                      {sh.estimated_gpu_hours.toFixed(3)}h · Risk {sh.continuity_risk.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Budget Mix, Warnings & Activity */}
        <div className="lg:col-span-5 space-y-6">
          <section className="cd-glass p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#252F3D] pb-2">
              <h3 className="cd-label text-[11px] font-medium uppercase tracking-[0.2em] text-[#D9E0E8]">
                Budget Allocation
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('budget')}
                className="cd-nav-font text-[11px] text-[#C8A96B] hover:underline"
              >
                Open Budget →
              </button>
            </div>
            <div className="space-y-2">
              {data.budget_categories.map((cat) => (
                <div key={cat.category} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#D9E0E8]">{cat.category}</span>
                    <span className="text-[#F4F3EF] tabular-nums">
                      ${cat.estimated_usd.toLocaleString('en-US', { maximumFractionDigits: 0 })} ({cat.share_pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#030509] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#315D91] to-[#6550A0]"
                      style={{ width: `${Math.max(2, Math.min(100, cat.share_pct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="cd-glass p-5 space-y-3">
            <h3 className="cd-label text-[11px] font-medium uppercase tracking-[0.2em] text-[#D9E0E8] border-b border-[#252F3D] pb-2">
              Critical Warnings ({data.critical_warnings.length})
            </h3>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {data.critical_warnings.map((w, idx) => (
                <div
                  key={idx}
                  className={`rounded-[10px] border px-3 py-2 text-xs ${
                    w.severity === 'critical'
                      ? 'border-red-400/40 bg-red-950/25 text-red-200'
                      : 'border-[#C8A96B]/35 bg-[#C8A96B]/10 text-[#F4F3EF]'
                  }`}
                >
                  <span className="cd-label uppercase text-[10px] font-semibold mr-2">[{w.source}]</span>
                  {w.message}
                </div>
              ))}
              {data.critical_warnings.length === 0 && (
                <p className="text-xs text-emerald-300">All clear — no critical warnings active.</p>
              )}
            </div>
          </section>

          <section className="cd-glass p-5 space-y-3">
            <h3 className="cd-label text-[11px] font-medium uppercase tracking-[0.2em] text-[#D9E0E8] border-b border-[#252F3D] pb-2">
              Recent Activity
            </h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
              {data.recent_activities.map((a) => (
                <div key={a.id} className="rounded bg-[#101827] border border-[#AAB7C8]/10 px-2.5 py-1.5">
                  <div className="flex justify-between text-[10px] text-[#AAB7C8]">
                    <span className="uppercase text-[#C8A96B]">{a.category} · {a.actor}</span>
                    <span>{new Date(a.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <div className="text-[#D9E0E8]">{a.summary}</div>
                </div>
              ))}
              {data.recent_activities.length === 0 && (
                <p className="text-xs text-[#AAB7C8]">
                  Activity appears here as you update tasks, queue video jobs, or review AI agent proposals.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
