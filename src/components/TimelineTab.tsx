import type { DigitalTwinReport, ProductionProject } from '../types';

interface TimelineTabProps {
  project: ProductionProject;
  digitalTwin?: DigitalTwinReport;
}

export function TimelineTab({ project, digitalTwin }: TimelineTabProps) {
  const totalDays = Math.max(1, project.total_estimated_days);

  return (
    <div className="space-y-6">
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Production Schedule ({totalDays.toFixed(1)} Days Total)
          </h2>
          <span className="text-xs text-[#AAB7C8]">Day 0 → Day {totalDays.toFixed(1)}</span>
        </div>

        <div className="space-y-3">
          {project.timeline.map((phase) => {
            const leftPct = (phase.start_day / totalDays) * 100;
            const widthPct = Math.max(3, (phase.duration_days / totalDays) * 100);
            const isGen = phase.name.includes('Generative');
            return (
              <div key={phase.name} className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center">
                <div className="sm:col-span-4 text-sm text-[#F4F3EF] truncate">{phase.name}</div>
                <div className="sm:col-span-7 relative h-7 rounded bg-[#101827] border border-[#AAB7C8]/15 overflow-hidden">
                  <div
                    className={`absolute top-0 bottom-0 flex items-center px-2 text-xs font-medium truncate ${
                      isGen
                        ? 'bg-[#C8A96B] text-[#030509]'
                        : 'bg-[#315D91] text-[#F4F3EF]'
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                    }}
                  >
                    {phase.duration_days}d
                  </div>
                </div>
                <div className="sm:col-span-1 text-right text-xs text-[#AAB7C8] tabular-nums">
                  D{phase.start_day}–D{(phase.start_day + phase.duration_days).toFixed(0)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] overflow-hidden">
        <div className="border-b border-[#AAB7C8]/20 px-5 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Timeline Sheet
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#030509] text-left text-xs uppercase tracking-wider text-[#D9E0E8]">
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2.5">Phase</th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2.5 text-right">
                  Start Day
                </th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2.5 text-right">
                  Duration (days)
                </th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2.5">Dependencies</th>
                <th className="border-b border-[#AAB7C8]/20 px-4 py-2.5">Notes</th>
              </tr>
            </thead>
            <tbody>
              {project.timeline.map((phase) => (
                <tr key={phase.name} className="bg-[#101827] hover:bg-[#315D91]/20">
                  <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2 font-medium text-[#F4F3EF]">
                    {phase.name}
                  </td>
                  <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2 text-right tabular-nums text-[#D9E0E8]">
                    {phase.start_day}
                  </td>
                  <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2 text-right tabular-nums text-[#F4F3EF]">
                    {phase.duration_days}
                  </td>
                  <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2 text-xs text-[#AAB7C8]">
                    {phase.dependencies.length > 0 ? phase.dependencies.join(', ') : '—'}
                  </td>
                  <td className="border-b border-[#AAB7C8]/15 px-4 py-2 text-xs text-[#D9E0E8]">
                    {phase.notes || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {digitalTwin && digitalTwin.waves.length > 0 && (
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#AAB7C8]/20 pb-2.5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              Parallel AI Generation Waves ({digitalTwin.assumptions.gpu_nodes} GPUs ·{' '}
              {digitalTwin.assumptions.retry_multiplier.toFixed(2)}× retry)
            </h2>
            {digitalTwin.cycle_detected && (
              <span className="text-xs font-semibold text-red-300">
                Dependency cycle detected — check Scenes &amp; Shots
              </span>
            )}
          </div>
          {digitalTwin.critical_path.length > 0 && (
            <div className="text-xs text-[#D9E0E8]">
              <span className="text-[#C8A96B] font-semibold mr-1.5">Critical Path:</span>
              {digitalTwin.critical_path.join(' → ')}
            </div>
          )}
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
            {digitalTwin.waves.map((w) => (
              <div
                key={w.wave}
                className="rounded border border-[#AAB7C8]/15 bg-[#101827] px-3 py-2 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F4F3EF]">Wave {w.wave}</span>
                  <span className="text-[#AAB7C8] tabular-nums">
                    {w.total_gpu_hours.toFixed(2)} GPU-h · ~{w.estimated_wall_hours.toFixed(1)}h wall
                  </span>
                </div>
                <div className="text-[#D9E0E8]">{w.shot_refs.join(', ')}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
