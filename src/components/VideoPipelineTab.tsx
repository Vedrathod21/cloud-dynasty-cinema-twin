import { useMemo, useState } from 'react';
import {
  ASPECT_RATIOS,
  RESOLUTIONS,
  VIDEO_JOB_STATUSES,
  type AspectRatio,
  type ProductionProject,
  type StoryboardReport,
  type VideoJob,
  type VideoJobStatus,
  type VideoProviderStatus,
} from '../types';

interface VideoPipelineTabProps {
  project: ProductionProject;
  storyboard?: StoryboardReport;
  providers: VideoProviderStatus[];
  onCreateJob: (payload: {
    scene_id: string;
    shot_id: string;
    provider_id: string;
    prompt?: string;
    reference_urls: string[];
    aspect_ratio: AspectRatio;
    resolution: '720p' | '1080p' | '4k';
  }) => Promise<void>;
  onRetryJob: (jobId: string) => Promise<void>;
  onUpdateJob: (
    jobId: string,
    patch: {
      status?: VideoJobStatus;
      output_url?: string | null;
      actual_cost_usd?: number;
    },
  ) => Promise<void>;
  onDeleteJob: (jobId: string) => Promise<void>;
}

const STATUS_STYLE: Record<VideoJobStatus, string> = {
  queued: 'text-[#D9E0E8] border-[#AAB7C8]/40 bg-[#AAB7C8]/10',
  submitted: 'text-[#60a5fa] border-[#315D91] bg-[#315D91]/25',
  completed: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/30',
  failed: 'text-red-300 border-red-400/40 bg-red-950/30',
  cancelled: 'text-[#AAB7C8] border-[#AAB7C8]/25 bg-[#101827]',
};

export function VideoPipelineTab({
  project,
  storyboard,
  providers,
  onCreateJob,
  onRetryJob,
  onUpdateJob,
  onDeleteJob,
}: VideoPipelineTabProps) {
  const frames = storyboard?.frames ?? [];
  const [selectedShotId, setSelectedShotId] = useState(frames[0]?.shot_id ?? '');
  const [providerId, setProviderId] = useState(providers[0]?.id ?? 'prompt_package');
  const [customPrompt, setCustomPrompt] = useState('');
  const [refUrl, setRefUrl] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('2.39:1');
  const [resolution, setResolution] = useState<'720p' | '1080p' | '4k'>(
    (['720p', '1080p', '4k'].includes(project.resolution) ? project.resolution : '1080p') as
      | '720p'
      | '1080p'
      | '4k',
  );
  const [submitting, setSubmitting] = useState(false);

  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [editOutputUrl, setEditOutputUrl] = useState('');
  const [editActualCost, setEditActualCost] = useState('0');
  const [editStatus, setEditStatus] = useState<VideoJobStatus>('completed');

  const activeFrame = useMemo(
    () => frames.find((f) => f.shot_id === selectedShotId) ?? frames[0],
    [frames, selectedShotId],
  );
  const jobs: VideoJob[] = project.video_jobs ?? [];

  const totalEstCost = jobs.reduce((a, j) => a + j.estimated_cost_usd, 0);
  const totalActualCost = jobs.reduce((a, j) => a + j.actual_cost_usd, 0);
  const completedCount = jobs.filter((j) => j.status === 'completed').length;
  const failedCount = jobs.filter((j) => j.status === 'failed').length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFrame || submitting) return;
    setSubmitting(true);
    try {
      await onCreateJob({
        scene_id: activeFrame.scene_id,
        shot_id: activeFrame.shot_id,
        provider_id: providerId,
        prompt: customPrompt.trim() || activeFrame.visual_prompt,
        reference_urls: refUrl.trim() ? [refUrl.trim()] : activeFrame.reference_url ? [activeFrame.reference_url] : [],
        aspect_ratio: aspectRatio,
        resolution,
      });
      setCustomPrompt('');
      setRefUrl('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Header */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded border border-[#AAB7C8]/20 bg-[#080F1D] p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">Total Jobs</div>
          <div className="text-xl font-semibold text-[#F4F3EF] tabular-nums">{jobs.length}</div>
        </div>
        <div className="rounded border border-[#AAB7C8]/20 bg-[#080F1D] p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">Completed / Failed</div>
          <div className="text-xl font-semibold tabular-nums">
            <span className="text-emerald-300">{completedCount}</span>
            <span className="text-[#AAB7C8] mx-1">/</span>
            <span className="text-red-300">{failedCount}</span>
          </div>
        </div>
        <div className="rounded border border-[#AAB7C8]/20 bg-[#080F1D] p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">Est. Dispatch Cost</div>
          <div className="text-xl font-semibold text-[#C8A96B] tabular-nums">
            ${totalEstCost.toFixed(2)}
          </div>
        </div>
        <div className="rounded border border-[#AAB7C8]/20 bg-[#080F1D] p-4">
          <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">Recorded Actual Cost</div>
          <div className="text-xl font-semibold text-[#F4F3EF] tabular-nums">
            ${totalActualCost.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Adapter Registry */}
      <section className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
        <div className="border-b border-[#AAB7C8]/15 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Video Generation Provider Adapters
          </h2>
          <p className="text-xs text-[#AAB7C8]">
            Credentials stay exclusively in server environment variables (Settings &gt; Secrets). Jobs never fabricate rendered video files.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {providers.map((p) => (
            <div
              key={p.id}
              className="rounded border border-[#AAB7C8]/20 bg-[#101827] p-3.5 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-semibold text-[#F4F3EF]">{p.label}</div>
                <span
                  className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 border ${
                    p.configured
                      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-950/30'
                      : 'text-[#C8A96B] border-[#C8A96B]/40 bg-[#C8A96B]/10'
                  }`}
                >
                  {p.configured ? 'Configured' : 'Not Configured'}
                </span>
              </div>
              <div className="text-[11px] text-[#AAB7C8]">
                {p.env_var ? `Env: ${p.env_var}` : 'Local / Dry-Run'} · ${p.cost_per_sec_usd.toFixed(2)}/s ·{' '}
                {p.supported_resolutions.join(', ')}
              </div>
              <p className="text-[11px] text-[#D9E0E8]/85 leading-relaxed">{p.notes}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Queue Shot Job */}
      <form
        onSubmit={handleSubmit}
        className="rounded border border-[#C8A96B]/40 bg-[#080F1D] p-5 space-y-4"
      >
        <div className="border-b border-[#AAB7C8]/15 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Queue Shot Generation Job
          </h2>
          <p className="text-xs text-[#AAB7C8]">
            Pre-loads Character DNA-aware prompts from the Storyboard engine. Use Dry-Run to prepare prompt packages before live rendering.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <label className="space-y-1 md:col-span-2">
            <span className="text-[11px] text-[#AAB7C8]">Shot</span>
            <select
              value={activeFrame?.shot_id ?? ''}
              onChange={(e) => setSelectedShotId(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
            >
              {frames.map((f) => (
                <option key={f.shot_id} value={f.shot_id}>
                  {f.shot_ref} — {f.shot_type} ({f.duration_sec}s) · {f.description.slice(0, 55)}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#AAB7C8]">Provider Adapter</span>
            <select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] text-[#AAB7C8]">Ratio</span>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1.5 text-xs text-[#F4F3EF]"
              >
                {ASPECT_RATIOS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[#AAB7C8]">Res</span>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as '720p' | '1080p' | '4k')}
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1.5 text-xs text-[#F4F3EF]"
              >
                {RESOLUTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] text-[#AAB7C8]">
            Prompt Override (leave blank to use Storyboard prompt)
          </span>
          <textarea
            rows={2}
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder={activeFrame?.visual_prompt || 'Enter generation prompt...'}
            className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
        </label>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="flex-1 min-w-[240px] space-y-1">
            <span className="text-[11px] text-[#AAB7C8]">Reference Image URL (optional https://)</span>
            <input
              type="url"
              value={refUrl}
              onChange={(e) => setRefUrl(e.target.value)}
              placeholder={activeFrame?.reference_url || 'https://...'}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs text-[#F4F3EF]"
            />
          </label>
          <button
            type="submit"
            disabled={submitting || !activeFrame}
            className="rounded bg-[#C8A96B] px-4 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
          >
            {submitting ? 'Dispatching…' : 'Create Video Job'}
          </button>
        </div>
      </form>

      {/* Job Queue Ledger */}
      <section className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-[#AAB7C8]/15 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#D9E0E8]">
            Job Queue &amp; Version History
          </h2>
          <span className="text-xs text-[#AAB7C8]">{jobs.length} job(s)</span>
        </div>

        {jobs.length === 0 ? (
          <p className="text-xs text-[#AAB7C8] py-6 text-center">
            No video generation jobs queued yet. Select a shot above to build a dry-run prompt package or dispatch to a configured provider.
          </p>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => {
              const isEditing = editingJobId === job.id;
              return (
                <div
                  key={job.id}
                  className="rounded border border-[#AAB7C8]/20 bg-[#101827] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#C8A96B]">
                        {job.shot_ref}
                      </span>
                      <span className="text-xs text-[#F4F3EF]">v{job.version}</span>
                      <span className="text-[11px] text-[#AAB7C8]">
                        {job.provider_id} · {job.resolution} · {job.aspect_ratio} · {job.duration_sec}s
                      </span>
                      <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 border ${STATUS_STYLE[job.status]}`}>
                        {job.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#AAB7C8] tabular-nums">
                        Est ${job.estimated_cost_usd.toFixed(2)} · Actual ${job.actual_cost_usd.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRetryJob(job.id)}
                        className="rounded border border-[#C8A96B]/40 px-2 py-0.5 text-[11px] text-[#C8A96B] hover:bg-[#C8A96B]/15"
                      >
                        Retry (v{job.version + 1})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingJobId(null);
                          } else {
                            setEditingJobId(job.id);
                            setEditOutputUrl(job.output_url ?? '');
                            setEditActualCost(String(job.actual_cost_usd));
                            setEditStatus(job.status);
                          }
                        }}
                        className="rounded border border-[#AAB7C8]/30 px-2 py-0.5 text-[11px] text-[#D9E0E8] hover:border-[#C8A96B]"
                      >
                        {isEditing ? 'Close' : 'Update'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteJob(job.id)}
                        className="rounded border border-red-400/30 px-2 py-0.5 text-[11px] text-red-300 hover:bg-red-950/40"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#D9E0E8] leading-relaxed">{job.prompt}</p>

                  {job.error_message && (
                    <div className="rounded border border-red-400/35 bg-red-950/25 px-3 py-1.5 text-xs text-red-200">
                      {job.error_message}
                    </div>
                  )}

                  {job.output_url && (
                    <div className="text-xs text-emerald-300 break-all">
                      Asset URL: {job.output_url}
                    </div>
                  )}

                  {isEditing && (
                    <div className="border-t border-[#AAB7C8]/15 pt-3 grid grid-cols-1 gap-3 md:grid-cols-4">
                      <label className="space-y-1">
                        <span className="text-[11px] text-[#AAB7C8]">Status</span>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as VideoJobStatus)}
                          className="w-full rounded border border-[#AAB7C8]/30 bg-[#080F1D] px-2 py-1 text-xs text-[#F4F3EF]"
                        >
                          {VIDEO_JOB_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 md:col-span-2">
                        <span className="text-[11px] text-[#AAB7C8]">Rendered Output URL (https://)</span>
                        <input
                          type="url"
                          value={editOutputUrl}
                          onChange={(e) => setEditOutputUrl(e.target.value)}
                          placeholder="https://cdn.example.com/render.mp4"
                          className="w-full rounded border border-[#AAB7C8]/30 bg-[#080F1D] px-2 py-1 text-xs text-[#F4F3EF]"
                        />
                      </label>
                      <div className="flex items-end gap-2">
                        <label className="flex-1 space-y-1">
                          <span className="text-[11px] text-[#AAB7C8]">Actual USD</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={editActualCost}
                            onChange={(e) => setEditActualCost(e.target.value)}
                            className="w-full rounded border border-[#AAB7C8]/30 bg-[#080F1D] px-2 py-1 text-xs text-[#F4F3EF]"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            await onUpdateJob(job.id, {
                              status: editStatus,
                              output_url: editOutputUrl.trim() ? editOutputUrl.trim() : null,
                              actual_cost_usd: Math.max(0, Number(editActualCost) || 0),
                            });
                            setEditingJobId(null);
                          }}
                          className="rounded bg-[#C8A96B] px-3 py-1 text-xs font-semibold text-[#030509]"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
