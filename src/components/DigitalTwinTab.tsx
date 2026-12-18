import { useState } from 'react';
import {
  CURRENCY_META,
  type CurrencyCode,
  type DigitalTwinReport,
  type ProductionProject,
} from '../types';

interface DigitalTwinTabProps {
  project: ProductionProject;
  digitalTwin?: DigitalTwinReport;
  onSimulateWhatIf: (overrides: {
    gpu_nodes: number;
    retry_multiplier: number;
    iterations: number;
    seed: number;
  }) => Promise<DigitalTwinReport>;
  onSaveAssumptions: (patch: {
    gpu_nodes: number;
    retry_multiplier: number;
    monte_carlo_iterations: number;
    monte_carlo_seed: number;
  }) => Promise<void>;
}

function formatMoney(usd: number, currency: CurrencyCode, rate: number): string {
  const sym = CURRENCY_META[currency]?.symbol ?? '$';
  const val = usd * rate;
  const decimals = currency === 'JPY' ? 0 : 2;
  return `${sym}${val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function DigitalTwinTab({
  project,
  digitalTwin,
  onSimulateWhatIf,
  onSaveAssumptions,
}: DigitalTwinTabProps) {
  const [previewTwin, setPreviewTwin] = useState<DigitalTwinReport | null>(null);
  const report = previewTwin ?? digitalTwin;

  const [gpuNodes, setGpuNodes] = useState<number>(report?.assumptions.gpu_nodes ?? 4);
  const [retryMult, setRetryMult] = useState<number>(report?.assumptions.retry_multiplier ?? 1.2);
  const [iterations, setIterations] = useState<number>(report?.assumptions.iterations ?? 1000);
  const [seed, setSeed] = useState<number>(report?.assumptions.seed ?? 42);
  const [running, setRunning] = useState(false);

  if (!report) {
    return (
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-6 text-sm text-[#AAB7C8]">
        Run a simulation to view Digital Twin 2.0 scenarios, Monte Carlo risk spread, and wave scheduling.
      </div>
    );
  }

  const currency = report.budget_intelligence.currency;
  const rate = report.budget_intelligence.exchange_rate;
  const fmt = (usd: number) => formatMoney(usd, currency, rate);
  const capUsd = report.budget_intelligence.target_budget_cap_usd;

  const handleRunWhatIf = async () => {
    setRunning(true);
    try {
      const next = await onSimulateWhatIf({
        gpu_nodes: gpuNodes,
        retry_multiplier: retryMult,
        iterations,
        seed,
      });
      setPreviewTwin(next);
    } finally {
      setRunning(false);
    }
  };

  const handleSave = async () => {
    setRunning(true);
    try {
      await onSaveAssumptions({
        gpu_nodes: gpuNodes,
        retry_multiplier: retryMult,
        monte_carlo_iterations: iterations,
        monte_carlo_seed: seed,
      });
      setPreviewTwin(null);
    } finally {
      setRunning(false);
    }
  };

  const maxBudgetBin = Math.max(1, ...report.monte_carlo.budget_histogram.map((b) => b.count));
  const maxDayBin = Math.max(1, ...report.monte_carlo.timeline_histogram.map((b) => b.count));
  const maxSwing = Math.max(1, ...report.budget_sensitivity.map((s) => s.swing_usd));

  return (
    <div className="space-y-6">
      {/* Framing Disclaimer */}
      <div className="rounded border border-[#C8A96B]/35 bg-[#C8A96B]/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#F4F3EF]">
        <span>{report.disclaimer}</span>
        {previewTwin && (
          <span className="text-[#C8A96B] font-semibold uppercase tracking-wider text-[11px]">
            Viewing unsaved what-if preview
          </span>
        )}
      </div>

      {/* What-If / Monte Carlo Controls */}
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#AAB7C8]/20 pb-2.5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Simulation Assumptions &amp; What-If Controls
          </h2>
          <span className="text-xs text-[#AAB7C8]">
            {project.ai_model_tier} · {project.resolution} · {project.scenes.reduce((a, s) => a + s.shots.length, 0)} shots
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Parallel GPU Nodes</span>
            <input
              type="number"
              min={1}
              max={64}
              value={gpuNodes}
              onChange={(e) => setGpuNodes(Math.max(1, Math.min(64, Number(e.target.value) || 1)))}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF] tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Retry Multiplier</span>
            <input
              type="number"
              min={1}
              max={4}
              step={0.05}
              value={retryMult}
              onChange={(e) => setRetryMult(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF] tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Monte Carlo Trials</span>
            <input
              type="number"
              min={100}
              max={5000}
              step={100}
              value={iterations}
              onChange={(e) => setIterations(Math.max(100, Math.min(5000, Number(e.target.value) || 1000)))}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF] tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Seed</span>
            <input
              type="number"
              min={1}
              value={seed}
              onChange={(e) => setSeed(Math.max(1, Math.floor(Number(e.target.value) || 42)))}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF] tabular-nums"
            />
          </label>
          <button
            type="button"
            disabled={running}
            onClick={handleRunWhatIf}
            className="rounded border border-[#C8A96B] bg-[#C8A96B]/15 px-3 py-1.5 text-xs font-semibold text-[#C8A96B] hover:bg-[#C8A96B]/25 disabled:opacity-50"
          >
            {running ? 'Simulating…' : 'Preview What-If'}
          </button>
          <button
            type="button"
            disabled={running}
            onClick={handleSave}
            className="rounded bg-[#C8A96B] px-3 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
          >
            Save Defaults
          </button>
        </div>
      </div>

      {/* Scenario Comparison Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {report.scenarios.map((sc) => {
          const isExpected = sc.key === 'expected';
          const isWorst = sc.key === 'worst';
          const overCap = capUsd !== null && sc.total_budget_usd > capUsd;
          return (
            <div
              key={sc.key}
              className={`rounded border p-5 space-y-3 bg-[#080F1D] ${
                isExpected
                  ? 'border-[#C8A96B]/60'
                  : isWorst
                    ? 'border-red-400/35'
                    : 'border-emerald-400/35'
              }`}
            >
              <div className="flex items-center justify-between">
                <h3
                  className={`text-sm font-semibold uppercase tracking-wider ${
                    isExpected ? 'text-[#C8A96B]' : isWorst ? 'text-red-300' : 'text-emerald-300'
                  }`}
                >
                  {sc.label}
                </h3>
                <span className="text-xs font-medium tabular-nums text-[#AAB7C8]">
                  {sc.cost_delta_pct > 0 ? `+${sc.cost_delta_pct}%` : `${sc.cost_delta_pct}%`} vs base
                </span>
              </div>

              <div className="text-2xl font-semibold text-[#F4F3EF] tabular-nums">
                {fmt(sc.total_budget_usd)}
              </div>
              {overCap && (
                <div className="text-[11px] text-red-300">
                  Exceeds cap by {fmt(sc.total_budget_usd - capUsd)}
                </div>
              )}

              <div className="grid grid-cols-2 gap-y-1.5 text-xs border-t border-[#AAB7C8]/15 pt-3">
                <div className="text-[#AAB7C8]">GPU-Hours</div>
                <div className="text-right text-[#F4F3EF] tabular-nums">{sc.gpu_hours.toFixed(3)}</div>
                <div className="text-[#AAB7C8]">Total Days</div>
                <div className="text-right text-[#F4F3EF] tabular-nums">{sc.estimated_days.toFixed(1)}d</div>
                <div className="text-[#AAB7C8]">Gen Phase</div>
                <div className="text-right text-[#F4F3EF] tabular-nums">{sc.gen_days.toFixed(1)}d</div>
                <div className="text-[#AAB7C8]">Continuity Risk</div>
                <div className="text-right text-[#F4F3EF] tabular-nums">{sc.continuity_risk.toFixed(3)}</div>
                <div className="text-[#AAB7C8]">Retry / GPUs</div>
                <div className="text-right text-[#D9E0E8] tabular-nums">
                  {sc.retry_multiplier.toFixed(2)}× · {sc.gpu_nodes} GPU
                </div>
              </div>

              <p className="text-[11px] text-[#AAB7C8] leading-relaxed">{sc.notes}</p>
            </div>
          );
        })}
      </div>

      {/* Monte Carlo Risk Spread */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-2.5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              Monte Carlo Budget Distribution
            </h2>
            <span className="text-[11px] text-[#AAB7C8]">
              {report.monte_carlo.iterations} runs · seed {report.monte_carlo.seed}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <div className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2">
              <div className="text-[#AAB7C8]">P10</div>
              <div className="font-semibold text-emerald-300 tabular-nums mt-0.5">
                {fmt(report.monte_carlo.budget_usd.p10)}
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2">
              <div className="text-[#AAB7C8]">P50</div>
              <div className="font-semibold text-[#F4F3EF] tabular-nums mt-0.5">
                {fmt(report.monte_carlo.budget_usd.p50)}
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2">
              <div className="text-[#AAB7C8]">P80</div>
              <div className="font-semibold text-[#C8A96B] tabular-nums mt-0.5">
                {fmt(report.monte_carlo.budget_usd.p80)}
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2">
              <div className="text-[#AAB7C8]">P90</div>
              <div className="font-semibold text-red-300 tabular-nums mt-0.5">
                {fmt(report.monte_carlo.budget_usd.p90)}
              </div>
            </div>
          </div>

          <div className="h-36 flex items-end gap-1 pt-2 px-1">
            {report.monte_carlo.budget_histogram.map((bin, idx) => {
              const pct = Math.max(4, Math.round((bin.count / maxBudgetBin) * 100));
              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                  title={`${fmt(bin.min)} – ${fmt(bin.max)}: ${bin.count} runs`}
                >
                  <div
                    className="w-full rounded-t bg-[#C8A96B]/80 group-hover:bg-[#C8A96B] transition"
                    style={{ height: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[11px] text-[#AAB7C8] tabular-nums">
            <span>Min: {fmt(report.monte_carlo.budget_usd.min)}</span>
            <span>Mean: {fmt(report.monte_carlo.budget_usd.mean)}</span>
            <span>Max: {fmt(report.monte_carlo.budget_usd.max)}</span>
          </div>
        </div>

        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-2.5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              Monte Carlo Timeline Distribution
            </h2>
            <span className="text-[11px] text-[#AAB7C8]">
              GPU-h P50: {report.monte_carlo.gpu_hours.p50.toFixed(2)} · P90: {report.monte_carlo.gpu_hours.p90.toFixed(2)}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <div className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2">
              <div className="text-[#AAB7C8]">P10</div>
              <div className="font-semibold text-emerald-300 tabular-nums mt-0.5">
                {report.monte_carlo.timeline_days.p10.toFixed(1)}d
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2">
              <div className="text-[#AAB7C8]">P50</div>
              <div className="font-semibold text-[#F4F3EF] tabular-nums mt-0.5">
                {report.monte_carlo.timeline_days.p50.toFixed(1)}d
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2">
              <div className="text-[#AAB7C8]">P80</div>
              <div className="font-semibold text-[#C8A96B] tabular-nums mt-0.5">
                {report.monte_carlo.timeline_days.p80.toFixed(1)}d
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2">
              <div className="text-[#AAB7C8]">P90</div>
              <div className="font-semibold text-red-300 tabular-nums mt-0.5">
                {report.monte_carlo.timeline_days.p90.toFixed(1)}d
              </div>
            </div>
          </div>

          <div className="h-36 flex items-end gap-1 pt-2 px-1">
            {report.monte_carlo.timeline_histogram.map((bin, idx) => {
              const pct = Math.max(4, Math.round((bin.count / maxDayBin) * 100));
              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                  title={`${bin.min.toFixed(1)}d – ${bin.max.toFixed(1)}d: ${bin.count} runs`}
                >
                  <div
                    className="w-full rounded-t bg-[#315D91] group-hover:bg-[#497db8] transition"
                    style={{ height: `${pct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-[11px] text-[#AAB7C8] tabular-nums">
            <span>Min: {report.monte_carlo.timeline_days.min.toFixed(1)}d</span>
            <span>Mean: {report.monte_carlo.timeline_days.mean.toFixed(1)}d</span>
            <span>Max: {report.monte_carlo.timeline_days.max.toFixed(1)}d</span>
          </div>
        </div>
      </div>

      {/* Budget Sensitivity & Timeline Sensitivity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B] border-b border-[#AAB7C8]/20 pb-2.5">
            Budget Sensitivity Analysis (Swing)
          </h2>
          <div className="space-y-3">
            {report.budget_sensitivity.map((entry) => {
              const barPct = Math.max(6, Math.round((entry.swing_usd / maxSwing) * 100));
              return (
                <div key={entry.factor} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#F4F3EF]">{entry.factor}</span>
                    <span className="text-[#C8A96B] tabular-nums">
                      Δ {fmt(entry.swing_usd)}
                    </span>
                  </div>
                  <div className="h-3 rounded bg-[#101827] border border-[#AAB7C8]/15 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#315D91] to-[#C8A96B]"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-[#AAB7C8] tabular-nums">
                    <span>
                      {entry.low_label}: {fmt(entry.low_budget_usd)}
                    </span>
                    <span>
                      {entry.high_label}: {fmt(entry.high_budget_usd)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] overflow-hidden">
          <div className="border-b border-[#AAB7C8]/20 px-5 py-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              GPU Capacity &amp; Timeline Sensitivity
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#030509] text-left uppercase tracking-wider text-[#D9E0E8]">
                  <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2">GPUs</th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2 text-right">
                    Wave Wall-h
                  </th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2 text-right">
                    Gen Days
                  </th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2 text-right">
                    Total Days
                  </th>
                  <th className="border-b border-[#AAB7C8]/20 px-3 py-2 text-right">
                    Cluster Util.
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.timeline_sensitivity.map((pt) => {
                  const active = pt.gpu_nodes === report.assumptions.gpu_nodes;
                  return (
                    <tr
                      key={pt.gpu_nodes}
                      className={active ? 'bg-[#315D91]/25' : 'bg-[#101827] hover:bg-[#315D91]/15'}
                    >
                      <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2 font-semibold text-[#F4F3EF] tabular-nums">
                        {pt.gpu_nodes} {active ? ' (current)' : ''}
                      </td>
                      <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-right text-[#D9E0E8] tabular-nums">
                        {pt.wave_wall_hours.toFixed(2)}h
                      </td>
                      <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-right text-[#F4F3EF] tabular-nums">
                        {pt.gen_days.toFixed(1)}d
                      </td>
                      <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-right font-medium text-[#C8A96B] tabular-nums">
                        {pt.total_days.toFixed(1)}d
                      </td>
                      <td className="border-b border-[#AAB7C8]/15 px-3 py-2 text-right text-[#D9E0E8] tabular-nums">
                        {pt.daily_gpu_utilization_pct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Parallel Waves, Critical Path & Bottlenecks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#AAB7C8]/20 pb-2.5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              Parallel Generation Waves ({report.waves.length})
            </h2>
            {report.cycle_detected && (
              <span className="text-xs font-semibold text-red-300">Cycle detected!</span>
            )}
          </div>
          {report.critical_path.length > 0 && (
            <div className="text-xs text-[#D9E0E8] rounded border border-[#AAB7C8]/15 bg-[#101827] px-3 py-2">
              <span className="text-[#C8A96B] font-semibold mr-1.5">Critical Path:</span>
              {report.critical_path.join(' → ')}
            </div>
          )}
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {report.waves.map((w) => (
              <div
                key={w.wave}
                className="rounded border border-[#AAB7C8]/15 bg-[#101827] px-3 py-2 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F4F3EF]">
                    Wave {w.wave} ({w.shot_count} shot{w.shot_count === 1 ? '' : 's'})
                  </span>
                  <span className="text-[#AAB7C8] tabular-nums">
                    {w.total_gpu_hours.toFixed(2)} GPU-h · ~{w.estimated_wall_hours.toFixed(2)} wall-h
                  </span>
                </div>
                <div className="text-[#D9E0E8]">{w.shot_refs.join(', ')}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B] border-b border-[#AAB7C8]/20 pb-2.5">
            Detected Bottlenecks ({report.bottlenecks.length})
          </h2>
          {report.bottlenecks.length === 0 ? (
            <p className="text-xs text-[#AAB7C8]">No major production bottlenecks detected.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {report.bottlenecks.map((b, idx) => (
                <div
                  key={idx}
                  className={`rounded border px-3 py-2 text-xs space-y-0.5 ${
                    b.severity === 'critical'
                      ? 'border-red-400/40 bg-red-950/25'
                      : b.severity === 'warning'
                        ? 'border-[#C8A96B]/40 bg-[#C8A96B]/10'
                        : 'border-[#AAB7C8]/20 bg-[#101827]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F4F3EF]">{b.label}</span>
                    <span className="text-[11px] text-[#C8A96B]">{b.metric}</span>
                  </div>
                  <p className="text-[11px] text-[#D9E0E8]">{b.recommendation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
