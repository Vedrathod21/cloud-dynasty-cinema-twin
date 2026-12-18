import { useState } from 'react';
import {
  ASPECT_RATIOS,
  STORYBOARD_STATUSES,
  type AspectRatio,
  type StoryboardFrame,
  type StoryboardMeta,
  type StoryboardReport,
  type StoryboardStatus,
} from '../types';

interface StoryboardTabProps {
  storyboard?: StoryboardReport;
  onSaveFrame: (
    sceneId: string,
    shotId: string,
    storyboard: StoryboardMeta,
  ) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function StoryboardTab({ storyboard, onSaveFrame, onNotify }: StoryboardTabProps) {
  const [sceneFilter, setSceneFilter] = useState<string>('all');
  const [editingShotId, setEditingShotId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState<{
    composition_notes: string;
    visual_prompt: string;
    reference_url: string;
    frame_status: StoryboardStatus;
    aspect_ratio: AspectRatio;
    approved_by: string;
  }>({
    composition_notes: '',
    visual_prompt: '',
    reference_url: '',
    frame_status: 'planned',
    aspect_ratio: '2.39:1',
    approved_by: '',
  });
  const [saving, setSaving] = useState(false);

  if (!storyboard || storyboard.frames.length === 0) {
    return (
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-6 text-sm text-[#AAB7C8]">
        Add scenes and shots (or import a screenplay in Script Studio) to generate storyboard frames.
      </div>
    );
  }

  const sceneOptions = Array.from(
    new Map(storyboard.frames.map((f) => [String(f.scene_number), `Scene ${f.scene_number}: ${f.scene_title}`])).entries(),
  );

  const visibleFrames =
    sceneFilter === 'all'
      ? storyboard.frames
      : storyboard.frames.filter((f) => String(f.scene_number) === sceneFilter);

  const startEdit = (frame: StoryboardFrame) => {
    setEditingShotId(frame.shot_id);
    setDraft({
      composition_notes: frame.composition_notes,
      visual_prompt: frame.visual_prompt,
      reference_url: frame.reference_url ?? '',
      frame_status: frame.frame_status,
      aspect_ratio: frame.aspect_ratio,
      approved_by: frame.approved_by ?? '',
    });
  };

  const handleSave = async (frame: StoryboardFrame) => {
    setSaving(true);
    try {
      const cleanedRef = draft.reference_url.trim();
      await onSaveFrame(frame.scene_id, frame.shot_id, {
        composition_notes: draft.composition_notes,
        visual_prompt: draft.visual_prompt,
        reference_url: cleanedRef ? cleanedRef : undefined,
        frame_status: draft.frame_status,
        aspect_ratio: draft.aspect_ratio,
        approved_by: draft.approved_by.trim() || undefined,
      });
      setEditingShotId(null);
      if (cleanedRef) {
        setBrokenImages((prev) => ({ ...prev, [frame.shot_id]: false }));
      }
    } finally {
      setSaving(false);
    }
  };

  const copyPrompt = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Visual prompt copied to clipboard.');
    } catch {
      onNotify('Could not access clipboard.', true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 flex flex-wrap items-center justify-between gap-4 print:border-0 print:bg-white print:text-black">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Cinematic Storyboard — {storyboard.project_title}
          </h2>
          <p className="text-xs text-[#AAB7C8]">
            {storyboard.total_frames} frames · {storyboard.approved_frames} approved ·{' '}
            {storyboard.with_references} with visual references attached
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <select
            value={sceneFilter}
            onChange={(e) => setSceneFilter(e.target.value)}
            className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
          >
            <option value="all">All Scenes ({storyboard.total_frames})</option>
            {sceneOptions.map(([num, label]) => (
              <option key={num} value={num}>
                {label}
              </option>
            ))}
          </select>
          <a
            href="/api/storyboard/export"
            className="rounded border border-[#315D91] bg-[#315D91]/25 px-3 py-1.5 text-xs font-medium text-[#F4F3EF] hover:bg-[#315D91]/40"
          >
            Export Markdown
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded border border-[#C8A96B] bg-[#C8A96B]/15 px-3 py-1.5 text-xs font-medium text-[#C8A96B] hover:bg-[#C8A96B]/25"
          >
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Storyboard Cards Grid */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {visibleFrames.map((frame) => {
          const isEditing = editingShotId === frame.shot_id;
          const hasValidImg = Boolean(frame.reference_url) && !brokenImages[frame.shot_id];
          return (
            <div
              key={frame.shot_id}
              className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] overflow-hidden flex flex-col break-inside-avoid"
            >
              {/* Frame Preview Slate */}
              <div className="relative bg-[#030509] border-b border-[#AAB7C8]/20 aspect-video flex items-center justify-center overflow-hidden">
                {hasValidImg ? (
                  <img
                    src={frame.reference_url}
                    alt={`${frame.shot_ref} reference`}
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [frame.shot_id]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center px-6 space-y-1.5">
                    <div className="text-xs font-semibold tracking-[0.18em] text-[#C8A96B] uppercase">
                      {frame.shot_ref} · {frame.shot_type}
                    </div>
                    <div className="text-[11px] text-[#AAB7C8]">
                      {frame.camera_angle} · {frame.lens_mm} · {frame.camera_movement}
                    </div>
                    <div className="text-[10px] text-[#AAB7C8]/70">
                      Aspect {frame.aspect_ratio} · {frame.duration_sec}s ·{' '}
                      {frame.reference_url ? 'Reference link unavailable' : 'Attach https:// reference image'}
                    </div>
                  </div>
                )}
                <div className="absolute top-2 right-2 rounded bg-[#030509]/85 border border-[#AAB7C8]/30 px-2 py-0.5 text-[10px] uppercase tracking-wider font-semibold text-[#C8A96B]">
                  {frame.frame_status.replace('_', ' ')}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 flex-1 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#F4F3EF]">
                      {frame.shot_ref} — Scene {frame.scene_number}: {frame.scene_title}
                    </div>
                    <div className="text-[#AAB7C8]">
                      {frame.location} · {frame.time_of_day} · Diff {frame.difficulty_score.toFixed(1)} · Risk{' '}
                      {frame.continuity_risk.toFixed(2)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => (isEditing ? setEditingShotId(null) : startEdit(frame))}
                    className="print:hidden rounded border border-[#C8A96B]/50 px-2 py-0.5 text-[11px] text-[#C8A96B] hover:bg-[#C8A96B]/15"
                  >
                    {isEditing ? 'Close' : 'Edit'}
                  </button>
                </div>

                <p className="text-[#F4F3EF]">{frame.description}</p>

                <div className="grid grid-cols-1 gap-1 text-[11px] text-[#D9E0E8] border-t border-[#AAB7C8]/15 pt-2">
                  <div>
                    <span className="text-[#AAB7C8]">Lighting:</span> {frame.lighting_recommendation}
                  </div>
                  <div>
                    <span className="text-[#AAB7C8]">Composition:</span> {frame.composition_notes}
                  </div>
                  {frame.character_names.length > 0 && (
                    <div>
                      <span className="text-[#AAB7C8]">Cast:</span> {frame.character_names.join(', ')}
                    </div>
                  )}
                  {frame.prop_names.length > 0 && (
                    <div>
                      <span className="text-[#AAB7C8]">Props:</span> {frame.prop_names.join(', ')}
                    </div>
                  )}
                </div>

                <div className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-[#C8A96B] font-semibold">
                      Consistent Visual Prompt
                    </span>
                    <button
                      type="button"
                      onClick={() => copyPrompt(frame.visual_prompt)}
                      className="print:hidden text-[10px] text-[#AAB7C8] hover:text-[#F4F3EF]"
                    >
                      Copy
                    </button>
                  </div>
                  <p className="text-[11px] text-[#D9E0E8] leading-relaxed">{frame.visual_prompt}</p>
                </div>

                {isEditing && (
                  <div className="border-t border-[#C8A96B]/30 pt-3 space-y-2.5 print:hidden">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[#AAB7C8]">Status</span>
                        <select
                          value={draft.frame_status}
                          onChange={(e) =>
                            setDraft({ ...draft, frame_status: e.target.value as StoryboardStatus })
                          }
                          className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                        >
                          {STORYBOARD_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.replace('_', ' ')}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[#AAB7C8]">Aspect Ratio</span>
                        <select
                          value={draft.aspect_ratio}
                          onChange={(e) =>
                            setDraft({ ...draft, aspect_ratio: e.target.value as AspectRatio })
                          }
                          className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                        >
                          {ASPECT_RATIOS.map((ar) => (
                            <option key={ar} value={ar}>
                              {ar}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#AAB7C8]">Reference Image URL (https://)</span>
                      <input
                        type="url"
                        placeholder="https://example.com/storyboard-frame.png"
                        value={draft.reference_url}
                        onChange={(e) => setDraft({ ...draft, reference_url: e.target.value })}
                        className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#AAB7C8]">Composition Notes</span>
                      <input
                        type="text"
                        value={draft.composition_notes}
                        onChange={(e) =>
                          setDraft({ ...draft, composition_notes: e.target.value })
                        }
                        className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#AAB7C8]">Visual Prompt</span>
                      <textarea
                        rows={3}
                        value={draft.visual_prompt}
                        onChange={(e) => setDraft({ ...draft, visual_prompt: e.target.value })}
                        className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#AAB7C8]">Approved By</span>
                      <input
                        type="text"
                        placeholder="Optional reviewer name"
                        value={draft.approved_by}
                        onChange={(e) => setDraft({ ...draft, approved_by: e.target.value })}
                        className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                      />
                    </label>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingShotId(null)}
                        className="rounded border border-[#AAB7C8]/30 px-3 py-1 text-xs text-[#D9E0E8]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSave(frame)}
                        className="rounded bg-[#C8A96B] px-3 py-1 text-xs font-semibold text-[#030509] disabled:opacity-50"
                      >
                        {saving ? 'Saving…' : 'Save Frame'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
