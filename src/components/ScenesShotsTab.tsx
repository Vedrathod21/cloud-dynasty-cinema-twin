import { Fragment, useState } from 'react';
import {
  COMPLEXITIES,
  SHOT_TYPES,
  type ProductionProject,
  type Scene,
  type Shot,
} from '../types';

interface ScenesShotsTabProps {
  project: ProductionProject;
  onAddScene: (payload: {
    title: string;
    description: string;
    location: string;
    time_of_day: string;
    complexity: string;
  }) => Promise<void>;
  onDeleteScene: (sceneId: string) => Promise<void>;
  onAddShot: (sceneId: string, payload: Record<string, unknown>) => Promise<void>;
  onUpdateShot: (sceneId: string, shotId: string, patch: Record<string, unknown>) => Promise<void>;
  onDeleteShot: (sceneId: string, shotId: string) => Promise<void>;
}

interface ShotPlanningDrawerProps {
  project: ProductionProject;
  scene: Scene;
  shot: Shot;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
  onClose: () => void;
}

function ShotPlanningDrawer({
  project,
  scene,
  shot,
  onSave,
  onClose,
}: ShotPlanningDrawerProps) {
  const [selectedChars, setSelectedChars] = useState<string[]>(shot.characters);
  const [selectedProps, setSelectedProps] = useState<string[]>(shot.props);
  const [cameraAngle, setCameraAngle] = useState(shot.camera_angle ?? '');
  const [cameraMovement, setCameraMovement] = useState(shot.camera_movement ?? '');
  const [lensMm, setLensMm] = useState(shot.lens_mm ?? '');
  const [cameraNotes, setCameraNotes] = useState(shot.camera_notes ?? '');
  const [lightingNotes, setLightingNotes] = useState(shot.lighting_notes ?? '');
  const [location, setLocation] = useState(shot.location || scene.location);
  const [dependsOn, setDependsOn] = useState<string[]>(shot.depends_on_shot_ids ?? []);
  const [saving, setSaving] = useState(false);

  const toggleItem = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const otherShots = project.scenes.flatMap((sc) =>
    sc.shots
      .filter((other) => other.id !== shot.id)
      .map((other) => ({
        id: other.id,
        label: `S${sc.number}/Sh${other.shot_number}`,
        desc: other.description,
      })),
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        characters: selectedChars,
        props: selectedProps,
        camera_angle: cameraAngle.trim() || undefined,
        camera_movement: cameraMovement.trim() || undefined,
        lens_mm: lensMm.trim() || undefined,
        camera_notes: cameraNotes,
        lighting_notes: lightingNotes,
        location: location.trim(),
        depends_on_shot_ids: dependsOn,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-[#080F1D] border-t border-[#C8A96B]/30 px-4 py-4 space-y-4">
      {/* Computed Planning Indicators */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#AAB7C8]/20 bg-[#030509] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <span className="text-[#AAB7C8] mr-1.5">Lip-Sync Load:</span>
            <span
              className={`font-semibold tabular-nums ${
                (shot.lip_sync_score ?? 0) >= 75 ? 'text-[#C8A96B]' : 'text-[#F4F3EF]'
              }`}
            >
              {shot.lip_sync_score ?? 0} / 100
            </span>
          </div>
          <div>
            <span className="text-[#AAB7C8] mr-1.5">Priority Score:</span>
            <span className="font-semibold tabular-nums text-[#F4F3EF]">
              {(shot.priority_score ?? 0).toFixed(1)} / 100
            </span>
          </div>
          <div>
            <span className="text-[#AAB7C8] mr-1.5">Multi-Pass Plan:</span>
            <span className="text-[#D9E0E8]">{shot.multi_pass_plan ?? '—'}</span>
          </div>
        </div>
        <span className="text-[11px] uppercase tracking-wider text-[#C8A96B]">
          S{scene.number}/Sh{shot.shot_number} Planning
        </span>
      </div>

      {/* Camera, Lens, Lighting & Location */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block space-y-1">
          <span className="text-[11px] text-[#AAB7C8]">Camera Angle</span>
          <input
            type="text"
            value={cameraAngle}
            onChange={(e) => setCameraAngle(e.target.value)}
            placeholder="e.g., Eye-level tight"
            className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] text-[#AAB7C8]">Camera Movement</span>
          <input
            type="text"
            value={cameraMovement}
            onChange={(e) => setCameraMovement(e.target.value)}
            placeholder="e.g., Slow push or locked"
            className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] text-[#AAB7C8]">Lens (mm)</span>
          <input
            type="text"
            value={lensMm}
            onChange={(e) => setLensMm(e.target.value)}
            placeholder="e.g., 50mm"
            className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] text-[#AAB7C8]">Shot Location</span>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
        </label>
        <label className="block space-y-1 sm:col-span-2">
          <span className="text-[11px] text-[#AAB7C8]">Camera Notes</span>
          <input
            type="text"
            value={cameraNotes}
            onChange={(e) => setCameraNotes(e.target.value)}
            placeholder="Framing, focus pull, stabilization notes"
            className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
        </label>
        <label className="block space-y-1 sm:col-span-2">
          <span className="text-[11px] text-[#AAB7C8]">Lighting Notes</span>
          <input
            type="text"
            value={lightingNotes}
            onChange={(e) => setLightingNotes(e.target.value)}
            placeholder="Key/fill ratio, practical lights, color temperature"
            className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
        </label>
      </div>

      {/* Inline Cast, Props & Shot Dependencies */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded border border-[#AAB7C8]/20 bg-[#101827] p-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C8A96B]">
            Characters ({selectedChars.length})
          </div>
          {project.characters.length === 0 ? (
            <p className="text-[11px] text-[#AAB7C8]">No characters defined yet.</p>
          ) : (
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {project.characters.map((ch) => (
                <label
                  key={ch.id}
                  className="inline-flex items-center gap-1.5 text-xs text-[#D9E0E8] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedChars.includes(ch.id)}
                    onChange={() => setSelectedChars((prev) => toggleItem(prev, ch.id))}
                    className="accent-[#C8A96B]"
                  />
                  <span>{ch.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="rounded border border-[#AAB7C8]/20 bg-[#101827] p-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C8A96B]">
            Props ({selectedProps.length})
          </div>
          {project.props.length === 0 ? (
            <p className="text-[11px] text-[#AAB7C8]">No props defined yet.</p>
          ) : (
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {project.props.map((p) => (
                <label
                  key={p.id}
                  className="inline-flex items-center gap-1.5 text-xs text-[#D9E0E8] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedProps.includes(p.id)}
                    onChange={() => setSelectedProps((prev) => toggleItem(prev, p.id))}
                    className="accent-[#C8A96B]"
                  />
                  <span>
                    {p.name}
                    {p.critical ? <span className="text-[#C8A96B]"> *</span> : null}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="rounded border border-[#AAB7C8]/20 bg-[#101827] p-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C8A96B]">
            Depends On Shots ({dependsOn.length})
          </div>
          {otherShots.length === 0 ? (
            <p className="text-[11px] text-[#AAB7C8]">No other shots available.</p>
          ) : (
            <div className="flex flex-wrap gap-x-3 gap-y-1.5 max-h-24 overflow-y-auto">
              {otherShots.map((other) => (
                <label
                  key={other.id}
                  title={other.desc}
                  className="inline-flex items-center gap-1.5 text-xs text-[#D9E0E8] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={dependsOn.includes(other.id)}
                    onChange={() => setDependsOn((prev) => toggleItem(prev, other.id))}
                    className="accent-[#C8A96B]"
                  />
                  <span>{other.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="rounded border border-[#AAB7C8]/30 px-3 py-1.5 text-xs text-[#D9E0E8] hover:border-[#AAB7C8]"
        >
          Close
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="rounded bg-[#C8A96B] px-4 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Shot Plan'}
        </button>
      </div>
    </div>
  );
}

export function ScenesShotsTab({
  project,
  onAddScene,
  onDeleteScene,
  onAddShot,
  onUpdateShot,
  onDeleteShot,
}: ScenesShotsTabProps) {
  const [sceneTitle, setSceneTitle] = useState('');
  const [sceneLocation, setSceneLocation] = useState('Freighter Bridge');
  const [sceneTod, setSceneTod] = useState('night');
  const [sceneComplexity, setSceneComplexity] = useState('medium');
  const [showAddScene, setShowAddScene] = useState(false);
  const [expandedShotId, setExpandedShotId] = useState<string | null>(null);

  const charMap = new Map(project.characters.map((c) => [c.id, c.name]));
  const propMap = new Map(project.props.map((p) => [p.id, p.name]));

  const handleCreateScene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sceneTitle.trim()) return;
    await onAddScene({
      title: sceneTitle.trim(),
      description: '',
      location: sceneLocation.trim() || 'Studio',
      time_of_day: sceneTod,
      complexity: sceneComplexity,
    });
    setSceneTitle('');
    setShowAddScene(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Scenes &amp; Shots Spreadsheet
          </h2>
          <p className="text-xs text-[#AAB7C8]">
            Edit any cell to recalculate difficulty, GPU-hours, continuity risk, budget, and timeline. Click &ldquo;Plan&rdquo; on a shot for camera, lighting, cast, props, and dependencies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddScene((v) => !v)}
          className="rounded border border-[#C8A96B] bg-[#C8A96B]/15 px-3 py-1.5 text-xs font-medium text-[#C8A96B] transition hover:bg-[#C8A96B]/25"
        >
          {showAddScene ? 'Cancel' : '+ Add Scene'}
        </button>
      </div>

      {showAddScene && (
        <form
          onSubmit={handleCreateScene}
          className="rounded border border-[#C8A96B]/40 bg-[#080F1D] p-4 grid grid-cols-1 gap-3 sm:grid-cols-5 items-end"
        >
          <label className="sm:col-span-2 block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Scene Title</span>
            <input
              type="text"
              required
              value={sceneTitle}
              onChange={(e) => setSceneTitle(e.target.value)}
              placeholder="e.g., Orbital Docking"
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Location</span>
            <input
              type="text"
              value={sceneLocation}
              onChange={(e) => setSceneLocation(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-xs text-[#AAB7C8]">Time</span>
              <select
                value={sceneTod}
                onChange={(e) => setSceneTod(e.target.value)}
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1.5 text-sm text-[#F4F3EF]"
              >
                <option value="day">day</option>
                <option value="night">night</option>
                <option value="golden hour">golden hour</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#AAB7C8]">Complexity</span>
              <select
                value={sceneComplexity}
                onChange={(e) => setSceneComplexity(e.target.value)}
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1.5 text-sm text-[#F4F3EF]"
              >
                {COMPLEXITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="submit"
            className="rounded bg-[#C8A96B] px-3 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82]"
          >
            Create Scene
          </button>
        </form>
      )}

      {project.scenes.map((scene: Scene) => (
        <div
          key={scene.id}
          className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] overflow-hidden"
        >
          <div className="border-b border-[#AAB7C8]/20 bg-[#080F1D] px-4 py-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-[#C8A96B]">
                  SCENE {String(scene.number).padStart(2, '0')}
                </span>
                <h3 className="text-sm font-semibold text-[#F4F3EF]">{scene.title}</h3>
                <span className="text-xs text-[#AAB7C8]">
                  {scene.location} · {scene.time_of_day} · {scene.complexity} ·{' '}
                  {scene.estimated_runtime_sec.toFixed(1)}s
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onAddShot(scene.id, {
                      shot_type: 'medium',
                      description: 'New shot description',
                      duration_sec: 4,
                      complexity: 'medium',
                    })
                  }
                  className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1 text-xs text-[#D9E0E8] hover:border-[#C8A96B] hover:text-[#C8A96B]"
                >
                  + Shot
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteScene(scene.id)}
                  className="rounded border border-red-400/30 bg-[#101827] px-2.5 py-1 text-xs text-red-300 hover:bg-red-950/50"
                >
                  Delete Scene
                </button>
              </div>
            </div>
            {scene.risk_flags.length > 0 && (
              <div className="text-[11px] text-[#C8A96B]">
                Risk Flags: {scene.risk_flags.join(' · ')}
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#030509] text-[#D9E0E8] uppercase tracking-wider">
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-10">#</th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-36">Type</th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 min-w-[220px]">
                    Description
                  </th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-20">Dur (s)</th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-24">Complexity</th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-12">VFX</th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-12">Dlg</th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-12">Act</th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 min-w-[140px]">
                    Cast &amp; Props
                  </th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-16 text-right">
                    Diff
                  </th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-16 text-right">
                    GPU-h
                  </th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-16 text-right">
                    Risk
                  </th>
                  <th className="border-b border-r border-[#AAB7C8]/20 px-2 py-2 w-20 text-right">
                    Gen (m)
                  </th>
                  <th className="border-b border-[#AAB7C8]/20 px-2 py-2 w-24"></th>
                </tr>
              </thead>
              <tbody>
                {scene.shots.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="px-4 py-4 text-center text-[#AAB7C8]">
                      No shots in this scene yet. Click &ldquo;+ Shot&rdquo; to add one.
                    </td>
                  </tr>
                ) : (
                  scene.shots.map((sh: Shot) => {
                    const isExpanded = expandedShotId === sh.id;
                    return (
                      <Fragment key={sh.id}>
                        <tr className="bg-[#101827] hover:bg-[#315D91]/20">
                          <td className="border-b border-r border-[#AAB7C8]/15 px-2 py-1.5 text-center text-[#D9E0E8] tabular-nums">
                            {sh.shot_number}
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-1.5 py-1">
                            <select
                              value={sh.shot_type}
                              onChange={(e) =>
                                onUpdateShot(scene.id, sh.id, { shot_type: e.target.value })
                              }
                              className="w-full rounded bg-[#080F1D] px-1.5 py-1 text-[#F4F3EF] border border-[#AAB7C8]/20"
                            >
                              {SHOT_TYPES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-2 py-1">
                            <input
                              type="text"
                              defaultValue={sh.description}
                              onBlur={(e) => {
                                if (e.target.value !== sh.description) {
                                  onUpdateShot(scene.id, sh.id, { description: e.target.value });
                                }
                              }}
                              className="w-full bg-transparent text-[#F4F3EF] focus:bg-[#080F1D] focus:outline-none px-1 py-0.5 rounded"
                            />
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-1.5 py-1">
                            <input
                              type="number"
                              step="0.5"
                              min="0.5"
                              defaultValue={sh.duration_sec}
                              onBlur={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val) && val > 0 && val !== sh.duration_sec) {
                                  onUpdateShot(scene.id, sh.id, { duration_sec: val });
                                }
                              }}
                              className="w-full rounded bg-[#080F1D] px-1.5 py-1 text-right text-[#F4F3EF] border border-[#AAB7C8]/20 tabular-nums"
                            />
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-1.5 py-1">
                            <select
                              value={sh.complexity}
                              onChange={(e) =>
                                onUpdateShot(scene.id, sh.id, { complexity: e.target.value })
                              }
                              className="w-full rounded bg-[#080F1D] px-1.5 py-1 text-[#F4F3EF] border border-[#AAB7C8]/20"
                            >
                              {COMPLEXITIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-1 py-1 text-center">
                            <input
                              type="checkbox"
                              checked={sh.has_vfx}
                              onChange={(e) =>
                                onUpdateShot(scene.id, sh.id, { has_vfx: e.target.checked })
                              }
                              className="accent-[#C8A96B]"
                            />
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-1 py-1 text-center">
                            <input
                              type="checkbox"
                              checked={sh.has_dialogue}
                              onChange={(e) =>
                                onUpdateShot(scene.id, sh.id, { has_dialogue: e.target.checked })
                              }
                              className="accent-[#C8A96B]"
                            />
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-1 py-1 text-center">
                            <input
                              type="checkbox"
                              checked={sh.has_action}
                              onChange={(e) =>
                                onUpdateShot(scene.id, sh.id, { has_action: e.target.checked })
                              }
                              className="accent-[#C8A96B]"
                            />
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-2 py-1 text-[#AAB7C8] truncate max-w-[180px]">
                            {[
                              ...sh.characters.map((cid) => charMap.get(cid)).filter(Boolean),
                              ...sh.props.map((pid) => propMap.get(pid)).filter(Boolean),
                            ].join(', ') || '—'}
                          </td>
                          <td
                            className={`border-b border-r border-[#AAB7C8]/15 px-2 py-1 text-right font-medium tabular-nums ${
                              sh.difficulty_score >= 75
                                ? 'text-red-400'
                                : sh.difficulty_score >= 50
                                  ? 'text-[#C8A96B]'
                                  : 'text-[#F4F3EF]'
                            }`}
                          >
                            {sh.difficulty_score.toFixed(1)}
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-2 py-1 text-right text-[#F4F3EF] tabular-nums">
                            {sh.estimated_gpu_hours.toFixed(3)}
                          </td>
                          <td
                            className={`border-b border-r border-[#AAB7C8]/15 px-2 py-1 text-right font-medium tabular-nums ${
                              sh.continuity_risk >= 0.45 ? 'text-[#C8A96B]' : 'text-[#D9E0E8]'
                            }`}
                          >
                            {sh.continuity_risk.toFixed(2)}
                          </td>
                          <td className="border-b border-r border-[#AAB7C8]/15 px-2 py-1 text-right text-[#D9E0E8] tabular-nums">
                            {sh.estimated_gen_time_min.toFixed(2)}
                          </td>
                          <td className="border-b border-[#AAB7C8]/15 px-1.5 py-1 text-center whitespace-nowrap space-x-1">
                            <button
                              type="button"
                              onClick={() => setExpandedShotId(isExpanded ? null : sh.id)}
                              className={`rounded border px-2 py-0.5 text-[11px] transition ${
                                isExpanded
                                  ? 'border-[#C8A96B] bg-[#C8A96B]/20 text-[#C8A96B]'
                                  : 'border-[#AAB7C8]/30 text-[#D9E0E8] hover:border-[#C8A96B] hover:text-[#C8A96B]'
                              }`}
                            >
                              {isExpanded ? 'Close' : 'Plan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteShot(scene.id, sh.id)}
                              title="Delete shot"
                              className="text-[#AAB7C8] hover:text-red-400 px-1"
                            >
                              ×
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={14} className="p-0 border-b border-[#AAB7C8]/25">
                              <ShotPlanningDrawer
                                key={`${sh.id}-${sh.characters.join(',')}-${sh.props.join(',')}-${sh.depends_on_shot_ids.join(',')}`}
                                project={project}
                                scene={scene}
                                shot={sh}
                                onSave={async (patch) => {
                                  await onUpdateShot(scene.id, sh.id, patch);
                                }}
                                onClose={() => setExpandedShotId(null)}
                              />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
