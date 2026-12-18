import { useState, useEffect } from 'react';
import {
  GENRES,
  MODEL_TIERS,
  RESOLUTIONS,
  type AgentReport,
  type ProductionProject,
} from '../types';

interface OverviewTabProps {
  project: ProductionProject;
  agentReport: AgentReport;
  summary: Array<{ Metric: string; Value: string | number }>;
  onUpdateSettings: (patch: Record<string, unknown>) => Promise<void>;
  saving: boolean;
}

export function OverviewTab({
  project,
  agentReport,
  summary,
  onUpdateSettings,
  saving,
}: OverviewTabProps) {
  const [title, setTitle] = useState(project.title);
  const [genre, setGenre] = useState<string>(project.genre);
  const [runtime, setRuntime] = useState(String(project.target_runtime_min));
  const [resolution, setResolution] = useState(project.resolution);
  const [tier, setTier] = useState(project.ai_model_tier);
  const [styleNotes, setStyleNotes] = useState(project.style_notes);

  useEffect(() => {
    setTitle(project.title);
    setGenre(project.genre);
    setRuntime(String(project.target_runtime_min));
    setResolution(project.resolution);
    setTier(project.ai_model_tier);
    setStyleNotes(project.style_notes);
  }, [project]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateSettings({
      title,
      genre,
      target_runtime_min: Number(runtime) || project.target_runtime_min,
      resolution,
      ai_model_tier: tier,
      style_notes: styleNotes,
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Editable Project Parameters */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-3 rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              Project Parameters
            </h2>
            <button
              type="submit"
              disabled={saving}
              className="rounded border border-[#C8A96B] bg-[#C8A96B]/15 px-3 py-1.5 text-xs font-medium text-[#C8A96B] transition hover:bg-[#C8A96B]/25 disabled:opacity-50"
            >
              {saving ? 'Simulating…' : 'Apply & Re-Simulate'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs text-[#AAB7C8]">Project Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#AAB7C8]">Genre</span>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
              >
                {GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#AAB7C8]">Target Runtime (min)</span>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={runtime}
                onChange={(e) => setRuntime(e.target.value)}
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Resolution</span>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
                >
                  {RESOLUTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Model Tier</span>
                <select
                  value={tier}
                  onChange={(e) => setTier(e.target.value)}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
                >
                  {MODEL_TIERS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Style Notes</span>
            <textarea
              rows={2}
              value={styleNotes}
              onChange={(e) => setStyleNotes(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
        </form>

        {/* Agent Executive Summary */}
        <div className="lg:col-span-2 rounded border border-[#C8A96B]/40 bg-[#080F1D] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
                Agent Executive Summary
              </h2>
              <span className="text-xs font-semibold text-[#D9E0E8]">
                Confidence: {Math.round(agentReport.confidence * 100)}%
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[#F4F3EF]">
              {agentReport.executive_summary}
            </p>
          </div>
          <div className="border-t border-[#AAB7C8]/20 pt-3 flex items-center justify-between text-xs text-[#AAB7C8]">
            <span>Overall Risk Level</span>
            <span
              className={`font-semibold ${
                agentReport.overall_risk_level === 'HIGH'
                  ? 'text-red-400'
                  : agentReport.overall_risk_level === 'MODERATE'
                    ? 'text-[#C8A96B]'
                    : 'text-emerald-400'
              }`}
            >
              {agentReport.overall_risk_level}
            </span>
          </div>
        </div>
      </div>

      {/* Spreadsheet Overview Table */}
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] overflow-hidden">
        <div className="border-b border-[#AAB7C8]/20 px-5 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Overview Sheet
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#030509] text-left text-xs uppercase tracking-wider text-[#D9E0E8]">
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2.5 w-64">Metric</th>
                <th className="border-b border-[#AAB7C8]/20 px-4 py-2.5">Value</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((row) => (
                <tr key={row.Metric} className="bg-[#101827] hover:bg-[#315D91]/20">
                  <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2 font-medium text-[#D9E0E8]">
                    {row.Metric}
                  </td>
                  <td className="border-b border-[#AAB7C8]/15 px-4 py-2 text-[#F4F3EF] tabular-nums">
                    {row.Metric.includes('Budget')
                      ? `$${Number(row.Value).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`
                      : row.Value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
