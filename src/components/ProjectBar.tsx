import { useRef, useState } from 'react';
import {
  GENRES,
  MODEL_TIERS,
  RESOLUTIONS,
  type ProjectSummaryMeta,
} from '../types';

interface ProjectBarProps {
  projects: ProjectSummaryMeta[];
  activeProjectId: string;
  busy: boolean;
  onSelectProject: (id: string) => Promise<void>;
  onCreateProject: (payload: {
    title: string;
    genre: string;
    target_runtime_min: number;
    resolution: string;
    ai_model_tier: string;
    style_notes: string;
  }) => Promise<void>;
  onDuplicateProject: (id: string) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onImportProjectJson: (jsonObj: unknown) => Promise<void>;
  onRestoreBackupJson: (jsonObj: unknown) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function ProjectBar({
  projects,
  activeProjectId,
  busy,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProjectJson,
  onRestoreBackupJson,
  onNotify,
}: ProjectBarProps) {
  const [showNewModal, setShowNewModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<unknown | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newGenre, setNewGenre] = useState<string>('sci-fi');
  const [newRuntime, setNewRuntime] = useState('10');
  const [newResolution, setNewResolution] = useState<string>('1080p');
  const [newTier, setNewTier] = useState<string>('pro');
  const [newStyleNotes, setNewStyleNotes] = useState('');

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const activeMeta = projects.find((p) => p.id === activeProjectId);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await onCreateProject({
      title: newTitle.trim(),
      genre: newGenre,
      target_runtime_min: Number(newRuntime) || 10,
      resolution: newResolution,
      ai_model_tier: newTier,
      style_notes: newStyleNotes.trim(),
    });
    setNewTitle('');
    setNewStyleNotes('');
    setShowNewModal(false);
  };

  const readJsonFile = async (file: File): Promise<unknown> => {
    const text = await file.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error('Selected file is not valid JSON.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onNotify('Project JSON file exceeds 5 MB limit.', true);
      return;
    }
    try {
      const parsed = await readJsonFile(file);
      await onImportProjectJson(parsed);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Import failed', true);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onNotify('Backup file exceeds 5 MB limit.', true);
      return;
    }
    try {
      const parsed = await readJsonFile(file);
      setPendingRestore(parsed);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not read backup file', true);
    }
  };

  return (
    <>
      <div className="border-t border-[#252F3D]/80 bg-[#050A14]/75 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="cd-label text-[10px] uppercase tracking-[0.2em] text-[#929CAB]">Project</span>
            <select
              aria-label="Active project"
              value={activeProjectId}
              disabled={busy}
              onChange={(e) => onSelectProject(e.target.value)}
              className="rounded-[10px] border border-[#252F3D] bg-[#101827]/90 px-2.5 py-1 text-xs font-medium text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none max-w-[260px]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.scenes_count}s / {p.shots_count}sh · {p.risk_level})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowNewModal(true)}
              className="rounded-[10px] border border-[#C8A96B]/55 bg-[#C8A96B]/10 px-2.5 py-1 cd-nav-font text-[11px] font-medium text-[#C8A96B] hover:bg-[#C8A96B]/20 whitespace-nowrap disabled:opacity-50"
            >
              + New
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDuplicateProject(activeProjectId)}
              className="rounded-[10px] border border-[#252F3D] bg-[#101827]/80 px-2.5 py-1 cd-nav-font text-[11px] text-[#D9E0E8] hover:border-[#C8A96B]/60 whitespace-nowrap disabled:opacity-50"
            >
              Duplicate
            </button>
            <button
              type="button"
              disabled={busy || projects.length <= 1}
              onClick={() => setConfirmDelete(true)}
              className="rounded-[10px] border border-red-400/30 bg-[#101827]/80 px-2.5 py-1 cd-nav-font text-[11px] text-red-300 hover:bg-red-950/40 whitespace-nowrap disabled:opacity-40"
            >
              Delete
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => importInputRef.current?.click()}
              className="rounded-[10px] border border-[#252F3D] bg-[#101827]/80 px-2.5 py-1 cd-nav-font text-[11px] text-[#D9E0E8] hover:border-[#C8A96B]/60 hover:text-[#C8A96B] whitespace-nowrap disabled:opacity-50"
            >
              Import JSON
            </button>
            <a
              href="/api/backup/export"
              className="rounded-[10px] border border-[#252F3D] bg-[#101827]/80 px-2.5 py-1 cd-nav-font text-[11px] text-[#D9E0E8] hover:border-[#C8A96B]/60 hover:text-[#C8A96B] whitespace-nowrap"
            >
              Backup All ({projects.length})
            </a>
            <button
              type="button"
              disabled={busy}
              onClick={() => restoreInputRef.current?.click()}
              className="rounded-[10px] border border-[#252F3D] bg-[#101827]/80 px-2.5 py-1 cd-nav-font text-[11px] text-[#D9E0E8] hover:border-[#C8A96B]/60 hover:text-[#C8A96B] whitespace-nowrap disabled:opacity-50"
            >
              Restore Backup
            </button>
          </div>
        </div>
      </div>

      {/* New Project Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-md rounded border border-[#C8A96B]/50 bg-[#080F1D] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-2">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
                Create New Project
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="text-sm text-[#AAB7C8] hover:text-[#F4F3EF]"
              >
                ×
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#AAB7C8]">Title</span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Horizon Protocol"
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Genre</span>
                <select
                  value={newGenre}
                  onChange={(e) => setNewGenre(e.target.value)}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-2 text-sm text-[#F4F3EF]"
                >
                  {GENRES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Target Runtime (m)</span>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={newRuntime}
                  onChange={(e) => setNewRuntime(e.target.value)}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-2 text-sm text-[#F4F3EF]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Resolution</span>
                <select
                  value={newResolution}
                  onChange={(e) => setNewResolution(e.target.value)}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-2 text-sm text-[#F4F3EF]"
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
                  value={newTier}
                  onChange={(e) => setNewTier(e.target.value)}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-2 text-sm text-[#F4F3EF]"
                >
                  {MODEL_TIERS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#AAB7C8]">Style Notes</span>
              <textarea
                rows={2}
                value={newStyleNotes}
                onChange={(e) => setNewStyleNotes(e.target.value)}
                placeholder="Visual direction, lens style, palette..."
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded border border-[#AAB7C8]/30 px-3 py-1.5 text-xs text-[#D9E0E8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded bg-[#C8A96B] px-4 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
              >
                Create Project
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Dialog */}
      {confirmDelete && activeMeta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded border border-red-400/40 bg-[#080F1D] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-red-300">Delete Project?</h3>
            <p className="text-xs text-[#D9E0E8]">
              This will permanently remove «{activeMeta.title}» from your local workspace. Consider exporting a JSON backup first.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded border border-[#AAB7C8]/30 px-3 py-1.5 text-xs text-[#D9E0E8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setConfirmDelete(false);
                  await onDeleteProject(activeProjectId);
                }}
                className="rounded bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Restore Dialog */}
      {pendingRestore !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded border border-[#C8A96B]/50 bg-[#080F1D] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#C8A96B]">Restore Full Backup?</h3>
            <p className="text-xs text-[#D9E0E8]">
              Restoring a backup replaces the current workspace project list with the projects inside the selected backup bundle.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="rounded border border-[#AAB7C8]/30 px-3 py-1.5 text-xs text-[#D9E0E8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const data = pendingRestore;
                  setPendingRestore(null);
                  await onRestoreBackupJson(data);
                }}
                className="rounded bg-[#C8A96B] px-3 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
              >
                Restore Backup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
