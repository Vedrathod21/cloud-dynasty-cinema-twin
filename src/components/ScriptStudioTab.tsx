import { useState } from 'react';
import {
  COMPLEXITIES,
  GENRES,
  MODEL_TIERS,
  RESOLUTIONS,
  SHOT_TYPES,
  type ScriptAnalysisResult,
  type ScriptDraft,
  type ScriptDraftScene,
  type ScriptDraftShot,
} from '../types';

interface ScriptStudioTabProps {
  onAnalyzeScript: (payload: {
    text: string;
    filename?: string;
    mode: 'local' | 'gemini';
    resolution: string;
    ai_model_tier: string;
  }) => Promise<ScriptAnalysisResult>;
  onCommitDraft: (draft: ScriptDraft, mode: 'new_project' | 'append_scenes') => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const SAMPLE_SCRIPT = `Title: Signal Beyond Europa

INT. RESEARCH STATION BRIDGE - NIGHT

Alarms blink across frosted glass consoles. A faint holographic beacon pulses over the central map table.

ELENA
(whispering)
That distress signal isn't coming from the relay. It's under the ice.

MARCUS
If we launch the drone now, the storm will shatter it before entry.

EXT. EUROPA ICE RIDGE - GOLDEN HOUR

Elena sprints across the jagged ridge carrying the glowing beacon. Wind whips ice dust past her helmet.

MARCUS (V.O.)
Elena, turn back! Hull pressure is collapsing!

INT. RESEARCH STATION BRIDGE - DAY

Silence. Sunlight cuts through a cracked viewport onto the beacon resting on the console.

ELENA
We found the black box.
`;

export function ScriptStudioTab({
  onAnalyzeScript,
  onCommitDraft,
  onNotify,
}: ScriptStudioTabProps) {
  const [text, setText] = useState('');
  const [filename, setFilename] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<'local' | 'gemini'>('local');
  const [resolution, setResolution] = useState('1080p');
  const [tier, setTier] = useState('pro');
  const [analyzing, setAnalyzing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [analysis, setAnalysis] = useState<ScriptAnalysisResult | null>(null);
  const [draft, setDraft] = useState<ScriptDraft | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.txt') && !lower.endsWith('.fountain') && !lower.endsWith('.md')) {
      onNotify(
        'Please upload a .txt, .fountain, or .md screenplay file (or paste text directly from PDF/DOCX).',
        true,
      );
      e.target.value = '';
      return;
    }
    if (file.size > 250_000) {
      onNotify('Screenplay file must be under 250 KB.', true);
      e.target.value = '';
      return;
    }
    const content = await file.text();
    setText(content);
    setFilename(file.name);
    onNotify(`Loaded screenplay «${file.name}». Click "Analyze Screenplay" to review breakdown.`);
    e.target.value = '';
  };

  const handleAnalyze = async () => {
    if (text.trim().length < 15) {
      onNotify('Paste or upload at least a few lines of screenplay text first.', true);
      return;
    }
    setAnalyzing(true);
    try {
      const result = await onAnalyzeScript({
        text,
        filename,
        mode,
        resolution,
        ai_model_tier: tier,
      });
      setAnalysis(result);
      setDraft(structuredClone(result.draft));
      onNotify(`Breakdown ready (${result.source === 'gemini' ? 'Gemini' : 'local parser'}) — review and approve below.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Screenplay analysis failed', true);
    } finally {
      setAnalyzing(false);
    }
  };

  const updateScene = (idx: number, patch: Partial<ScriptDraftScene>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const scenes = prev.scenes.map((sc, i) => (i === idx ? { ...sc, ...patch } : sc));
      return { ...prev, scenes };
    });
  };

  const updateShot = (sceneIdx: number, shotIdx: number, patch: Partial<ScriptDraftShot>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const scenes = prev.scenes.map((sc, i) => {
        if (i !== sceneIdx) return sc;
        return {
          ...sc,
          shots: sc.shots.map((sh, j) => (j === shotIdx ? { ...sh, ...patch } : sh)),
        };
      });
      return { ...prev, scenes };
    });
  };

  const removeShot = (sceneIdx: number, shotIdx: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const scenes = prev.scenes.map((sc, i) =>
        i === sceneIdx ? { ...sc, shots: sc.shots.filter((_, j) => j !== shotIdx) } : sc,
      );
      return { ...prev, scenes };
    });
  };

  const removeScene = (sceneIdx: number) => {
    setDraft((prev) => {
      if (!prev || prev.scenes.length <= 1) return prev;
      return {
        ...prev,
        scenes: prev.scenes
          .filter((_, i) => i !== sceneIdx)
          .map((sc, i) => ({ ...sc, number: i + 1 })),
      };
    });
  };

  const handleCommit = async (commitMode: 'new_project' | 'append_scenes') => {
    if (!draft) return;
    setCommitting(true);
    try {
      await onCommitDraft(draft, commitMode);
      setAnalysis(null);
      setDraft(null);
      setText('');
      setFilename(undefined);
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input / Upload Workbench */}
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#AAB7C8]/20 pb-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              Script Intelligence &amp; Breakdown Workbench
            </h2>
            <p className="text-xs text-[#AAB7C8]">
              Upload a .txt, .fountain, or .md screenplay (or paste text). Nothing is saved until you edit and approve the breakdown.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setText(SAMPLE_SCRIPT);
                setFilename('Signal_Beyond_Europa.fountain');
              }}
              className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs text-[#D9E0E8] hover:border-[#C8A96B] hover:text-[#C8A96B]"
            >
              Load Sample Script
            </button>
            <label className="cursor-pointer rounded border border-[#C8A96B]/60 bg-[#C8A96B]/10 px-3 py-1.5 text-xs font-medium text-[#C8A96B] hover:bg-[#C8A96B]/20">
              Upload Script File
              <input
                type="file"
                accept=".txt,.fountain,.md"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <textarea
          rows={10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste screenplay text using standard INT./EXT. sluglines and uppercase character cues..."
          className="w-full rounded border border-[#AAB7C8]/30 bg-[#030509] p-3 font-mono text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
        />

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-[#AAB7C8]">Analysis Mode</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'local' | 'gemini')}
                className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
              >
                <option value="local">Local Parser (Offline)</option>
                <option value="gemini">Gemini AI Breakdown</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#AAB7C8]">Resolution</span>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
              >
                {RESOLUTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#AAB7C8]">Model Tier</span>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value)}
                className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
              >
                {MODEL_TIERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            disabled={analyzing}
            onClick={handleAnalyze}
            className="rounded bg-[#C8A96B] px-5 py-2 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
          >
            {analyzing ? 'Analyzing…' : 'Analyze Screenplay'}
          </button>
        </div>
      </div>

      {/* Review & Approval Draft */}
      {analysis && draft && (
        <div className="space-y-6">
          {/* Stats & Issues */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-3">
              <div className="text-[10px] uppercase text-[#AAB7C8]">Est. Pages</div>
              <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums">
                {analysis.stats.estimated_pages}
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-3">
              <div className="text-[10px] uppercase text-[#AAB7C8]">Words</div>
              <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums">
                {analysis.stats.words}
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-3">
              <div className="text-[10px] uppercase text-[#AAB7C8]">Scenes</div>
              <div className="text-lg font-semibold text-[#C8A96B] tabular-nums">
                {draft.scenes.length}
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-3">
              <div className="text-[10px] uppercase text-[#AAB7C8]">Characters</div>
              <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums">
                {draft.characters.length}
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-3">
              <div className="text-[10px] uppercase text-[#AAB7C8]">Dialogue / Action</div>
              <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums">
                {analysis.stats.dialogue_blocks} / {analysis.stats.action_blocks}
              </div>
            </div>
            <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-3">
              <div className="text-[10px] uppercase text-[#AAB7C8]">Est. Runtime</div>
              <div className="text-lg font-semibold text-[#F4F3EF] tabular-nums">
                {analysis.stats.estimated_runtime_min}m
              </div>
            </div>
          </div>

          {(analysis.issues.length > 0 || analysis.suggestions.length > 0) && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-4 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
                  Inconsistencies &amp; Missing Info ({analysis.issues.length})
                </h3>
                {analysis.issues.length === 0 ? (
                  <p className="text-xs text-[#AAB7C8]">No structural or continuity issues flagged.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {analysis.issues.map((iss, idx) => (
                      <li
                        key={idx}
                        className={`rounded border px-2.5 py-1.5 ${
                          iss.severity === 'critical'
                            ? 'border-red-400/40 bg-red-950/25 text-red-200'
                            : iss.severity === 'warning'
                              ? 'border-[#C8A96B]/40 bg-[#C8A96B]/10 text-[#F4F3EF]'
                              : 'border-[#AAB7C8]/20 bg-[#101827] text-[#D9E0E8]'
                        }`}
                      >
                        <span className="uppercase text-[10px] font-semibold mr-2">
                          [{iss.category}]
                        </span>
                        {iss.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-4 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
                  Improvement Suggestions ({analysis.suggestions.length})
                </h3>
                <ul className="space-y-1.5 text-xs text-[#D9E0E8] list-disc pl-4">
                  {analysis.suggestions.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Editable Draft Metadata & Approval Bar */}
          <div className="rounded border border-[#C8A96B]/45 bg-[#080F1D] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#AAB7C8]/20 pb-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
                Review &amp; Approve Draft Breakdown
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={committing}
                  onClick={() => handleCommit('append_scenes')}
                  className="rounded border border-[#315D91] bg-[#315D91]/30 px-3 py-1.5 text-xs font-semibold text-[#F4F3EF] hover:bg-[#315D91]/50 disabled:opacity-50"
                >
                  Append Scenes to Active Project
                </button>
                <button
                  type="button"
                  disabled={committing}
                  onClick={() => handleCommit('new_project')}
                  className="rounded bg-[#C8A96B] px-4 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
                >
                  {committing ? 'Saving…' : 'Approve & Create Project'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs text-[#AAB7C8]">Project Title</span>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Genre</span>
                <select
                  value={draft.genre}
                  onChange={(e) =>
                    setDraft({ ...draft, genre: e.target.value as ScriptDraft['genre'] })
                  }
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                >
                  {GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Editable Draft Scenes & Shots */}
            <div className="space-y-4 pt-2">
              {draft.scenes.map((sc, sIdx) => (
                <div
                  key={`${sc.number}-${sIdx}`}
                  className="rounded border border-[#AAB7C8]/25 bg-[#101827] overflow-hidden"
                >
                  <div className="border-b border-[#AAB7C8]/20 bg-[#030509] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <span className="text-xs font-semibold text-[#C8A96B]">S{sc.number}</span>
                      <input
                        type="text"
                        value={sc.title}
                        onChange={(e) => updateScene(sIdx, { title: e.target.value })}
                        className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] px-2 py-1 text-xs text-[#F4F3EF]"
                      />
                      <select
                        value={sc.time_of_day}
                        onChange={(e) => updateScene(sIdx, { time_of_day: e.target.value })}
                        className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] px-2 py-1 text-xs text-[#F4F3EF]"
                      >
                        <option value="day">day</option>
                        <option value="night">night</option>
                        <option value="golden hour">golden hour</option>
                      </select>
                      <select
                        value={sc.complexity}
                        onChange={(e) =>
                          updateScene(sIdx, {
                            complexity: e.target.value as ScriptDraftScene['complexity'],
                          })
                        }
                        className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] px-2 py-1 text-xs text-[#F4F3EF]"
                      >
                        {COMPLEXITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    {draft.scenes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeScene(sIdx)}
                        className="text-xs text-[#AAB7C8] hover:text-red-400"
                      >
                        Remove Scene
                      </button>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#080F1D] text-[#AAB7C8] uppercase">
                          <th className="px-2 py-1.5 w-10">#</th>
                          <th className="px-2 py-1.5 w-32 text-left">Type</th>
                          <th className="px-2 py-1.5 text-left">Description</th>
                          <th className="px-2 py-1.5 w-16 text-right">Dur(s)</th>
                          <th className="px-2 py-1.5 w-10">VFX</th>
                          <th className="px-2 py-1.5 w-10">Dlg</th>
                          <th className="px-2 py-1.5 w-10">Act</th>
                          <th className="px-2 py-1.5 w-8"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {sc.shots.map((sh, shIdx) => (
                          <tr key={shIdx} className="border-t border-[#AAB7C8]/15">
                            <td className="px-2 py-1.5 text-center text-[#D9E0E8]">
                              {sh.shot_number}
                            </td>
                            <td className="px-2 py-1">
                              <select
                                value={sh.shot_type}
                                onChange={(e) =>
                                  updateShot(sIdx, shIdx, {
                                    shot_type: e.target.value as ScriptDraftShot['shot_type'],
                                  })
                                }
                                className="w-full rounded border border-[#AAB7C8]/20 bg-[#080F1D] px-1 py-0.5 text-[#F4F3EF]"
                              >
                                {SHOT_TYPES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-1">
                              <input
                                type="text"
                                value={sh.description}
                                onChange={(e) =>
                                  updateShot(sIdx, shIdx, { description: e.target.value })
                                }
                                className="w-full bg-transparent text-[#F4F3EF] focus:bg-[#080F1D] px-1 py-0.5 rounded focus:outline-none"
                              />
                            </td>
                            <td className="px-2 py-1">
                              <input
                                type="number"
                                min="0.5"
                                step="0.5"
                                value={sh.duration_sec}
                                onChange={(e) =>
                                  updateShot(sIdx, shIdx, {
                                    duration_sec: Math.max(0.5, Number(e.target.value) || 1),
                                  })
                                }
                                className="w-full rounded border border-[#AAB7C8]/20 bg-[#080F1D] px-1 py-0.5 text-right text-[#F4F3EF]"
                              />
                            </td>
                            <td className="px-1 py-1 text-center">
                              <input
                                type="checkbox"
                                checked={sh.has_vfx}
                                onChange={(e) =>
                                  updateShot(sIdx, shIdx, { has_vfx: e.target.checked })
                                }
                                className="accent-[#C8A96B]"
                              />
                            </td>
                            <td className="px-1 py-1 text-center">
                              <input
                                type="checkbox"
                                checked={sh.has_dialogue}
                                onChange={(e) =>
                                  updateShot(sIdx, shIdx, { has_dialogue: e.target.checked })
                                }
                                className="accent-[#C8A96B]"
                              />
                            </td>
                            <td className="px-1 py-1 text-center">
                              <input
                                type="checkbox"
                                checked={sh.has_action}
                                onChange={(e) =>
                                  updateShot(sIdx, shIdx, { has_action: e.target.checked })
                                }
                                className="accent-[#C8A96B]"
                              />
                            </td>
                            <td className="px-1 py-1 text-center">
                              <button
                                type="button"
                                onClick={() => removeShot(sIdx, shIdx)}
                                className="text-[#AAB7C8] hover:text-red-400"
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            {/* Draft Cast & Props Preview */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 pt-2">
              <div className="rounded border border-[#AAB7C8]/20 bg-[#101827] p-3 space-y-1.5 text-xs">
                <div className="font-semibold uppercase tracking-wider text-[#C8A96B]">
                  Detected Characters ({draft.characters.length})
                </div>
                <p className="text-[#D9E0E8]">
                  {draft.characters.map((c) => c.name).join(', ') || 'None'}
                </p>
              </div>
              <div className="rounded border border-[#AAB7C8]/20 bg-[#101827] p-3 space-y-1.5 text-xs">
                <div className="font-semibold uppercase tracking-wider text-[#C8A96B]">
                  Detected Props ({draft.props.length})
                </div>
                <p className="text-[#D9E0E8]">
                  {draft.props.map((p) => `${p.name}${p.critical ? ' *' : ''}`).join(', ') || 'None'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
