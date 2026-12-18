import { useState } from 'react';
import {
  REVIEW_STATUSES,
  type Character,
  type CharacterDna,
  type ContinuityReport,
  type ProductionProject,
  type Prop,
  type ReviewStatus,
} from '../types';

interface CastPropsTabProps {
  project: ProductionProject;
  continuity?: ContinuityReport;
  onAddCharacter: (payload: { name: string; description: string }) => Promise<void>;
  onUpdateCharacter: (
    id: string,
    payload: {
      name?: string;
      description?: string;
      continuity_notes?: string[];
      dna?: CharacterDna;
    },
  ) => Promise<void>;
  onDeleteCharacter: (id: string) => Promise<void>;
  onAddProp: (payload: { name: string; description: string; critical: boolean }) => Promise<void>;
  onUpdateProp: (
    id: string,
    payload: { name?: string; description?: string; critical?: boolean },
  ) => Promise<void>;
  onDeleteProp: (id: string) => Promise<void>;
}

const EMPTY_DNA: CharacterDna = {
  wardrobe: '',
  body_proportions: '',
  hairstyle: '',
  facial_features: '',
  age_appearance: '',
  voice_profile: '',
  personality: '',
  relationships: [],
  reference_urls: [],
  review_status: 'unreviewed',
  deviation_notes: '',
};

export function CastPropsTab({
  project,
  continuity,
  onAddCharacter,
  onUpdateCharacter,
  onDeleteCharacter,
  onAddProp,
  onUpdateProp,
  onDeleteProp,
}: CastPropsTabProps) {
  const [charName, setCharName] = useState('');
  const [charDesc, setCharDesc] = useState('');
  const [editingCharId, setEditingCharId] = useState<string | null>(null);
  const [dnaDraft, setDnaDraft] = useState<CharacterDna>(EMPTY_DNA);
  const [notesDraft, setNotesDraft] = useState('');
  const [refsDraft, setRefsDraft] = useState('');
  const [relTarget, setRelTarget] = useState('');
  const [relLabel, setRelLabel] = useState('');

  const [propName, setPropName] = useState('');
  const [propDesc, setPropDesc] = useState('');
  const [propCritical, setPropCritical] = useState(true);

  const charMatrixMap = new Map((continuity?.character_matrix ?? []).map((m) => [m.id, m]));
  const propMatrixMap = new Map((continuity?.prop_matrix ?? []).map((m) => [m.id, m]));
  const charNameMap = new Map(project.characters.map((c) => [c.id, c.name]));

  const startEditDna = (c: Character) => {
    setEditingCharId(c.id);
    const dna: CharacterDna = { ...EMPTY_DNA, ...(c.dna ?? {}) };
    setDnaDraft(dna);
    setNotesDraft((c.continuity_notes ?? []).join('\n'));
    setRefsDraft((dna.reference_urls ?? []).join('\n'));
    setRelTarget('');
    setRelLabel('');
  };

  const handleSaveDna = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCharId) return;
    const reference_urls = refsDraft
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const continuity_notes = notesDraft
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    await onUpdateCharacter(editingCharId, {
      continuity_notes,
      dna: { ...dnaDraft, reference_urls },
    });
    setEditingCharId(null);
  };

  const addRelationship = () => {
    if (!relTarget || !relLabel.trim()) return;
    setDnaDraft((prev) => ({
      ...prev,
      relationships: [
        ...prev.relationships.filter((r) => r.target_character_id !== relTarget),
        { target_character_id: relTarget, relation: relLabel.trim() },
      ],
    }));
    setRelTarget('');
    setRelLabel('');
  };

  const editingChar = project.characters.find((c) => c.id === editingCharId) ?? null;

  return (
    <div className="space-y-6">
      {/* Character DNA Editor Modal */}
      {editingChar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveDna}
            className="w-full max-w-2xl rounded border border-[#C8A96B]/50 bg-[#080F1D] p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-3">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
                  Character DNA — {editingChar.name}
                </h3>
                <p className="text-[11px] text-[#AAB7C8]">
                  Identity consistency is estimated heuristically — use human review status before final generation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCharId(null)}
                className="text-lg text-[#AAB7C8] hover:text-[#F4F3EF]"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Wardrobe / Costume</span>
                <input
                  type="text"
                  value={dnaDraft.wardrobe}
                  onChange={(e) => setDnaDraft({ ...dnaDraft, wardrobe: e.target.value })}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Body Proportions</span>
                <input
                  type="text"
                  value={dnaDraft.body_proportions}
                  onChange={(e) => setDnaDraft({ ...dnaDraft, body_proportions: e.target.value })}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Hairstyle</span>
                <input
                  type="text"
                  value={dnaDraft.hairstyle}
                  onChange={(e) => setDnaDraft({ ...dnaDraft, hairstyle: e.target.value })}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Facial Features</span>
                <input
                  type="text"
                  value={dnaDraft.facial_features}
                  onChange={(e) => setDnaDraft({ ...dnaDraft, facial_features: e.target.value })}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Age / Appearance</span>
                <input
                  type="text"
                  value={dnaDraft.age_appearance}
                  onChange={(e) => setDnaDraft({ ...dnaDraft, age_appearance: e.target.value })}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Voice Profile</span>
                <input
                  type="text"
                  value={dnaDraft.voice_profile}
                  onChange={(e) => setDnaDraft({ ...dnaDraft, voice_profile: e.target.value })}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Personality &amp; Behavior</span>
                <input
                  type="text"
                  value={dnaDraft.personality}
                  onChange={(e) => setDnaDraft({ ...dnaDraft, personality: e.target.value })}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Human Review Status</span>
                <select
                  value={dnaDraft.review_status}
                  onChange={(e) =>
                    setDnaDraft({ ...dnaDraft, review_status: e.target.value as ReviewStatus })
                  }
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
                >
                  {REVIEW_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#AAB7C8]">Deviation / Visual Guardrail Notes</span>
              <input
                type="text"
                value={dnaDraft.deviation_notes}
                onChange={(e) => setDnaDraft({ ...dnaDraft, deviation_notes: e.target.value })}
                placeholder="e.g., Keep cybernetic eye on LEFT side across mirror shots."
                className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Reference Image URLs (one https:// URL per line)</span>
                <textarea
                  rows={2}
                  value={refsDraft}
                  onChange={(e) => setRefsDraft(e.target.value)}
                  placeholder="https://example.com/ref-front.png"
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-[#AAB7C8]">Continuity Notes (one per line)</span>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs text-[#F4F3EF]"
                />
              </label>
            </div>

            {/* Character Relationships */}
            <div className="space-y-2 border-t border-[#AAB7C8]/15 pt-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#D9E0E8]">
                Relationships
              </div>
              <div className="flex flex-wrap gap-2">
                {dnaDraft.relationships.map((rel) => (
                  <span
                    key={rel.target_character_id}
                    className="inline-flex items-center gap-1.5 rounded border border-[#AAB7C8]/25 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                  >
                    <span>
                      {charNameMap.get(rel.target_character_id) ?? rel.target_character_id}:{' '}
                      <span className="text-[#C8A96B]">{rel.relation}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDnaDraft((prev) => ({
                          ...prev,
                          relationships: prev.relationships.filter(
                            (r) => r.target_character_id !== rel.target_character_id,
                          ),
                        }))
                      }
                      className="text-[#AAB7C8] hover:text-red-400"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              {project.characters.filter((c) => c.id !== editingChar.id).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <select
                    value={relTarget}
                    onChange={(e) => setRelTarget(e.target.value)}
                    className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                  >
                    <option value="">Select character...</option>
                    {project.characters
                      .filter((c) => c.id !== editingChar.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                  <input
                    type="text"
                    value={relLabel}
                    onChange={(e) => setRelLabel(e.target.value)}
                    placeholder="e.g., AI companion / rival"
                    className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                  />
                  <button
                    type="button"
                    onClick={addRelationship}
                    className="rounded border border-[#C8A96B]/50 px-2.5 py-1 text-xs text-[#C8A96B]"
                  >
                    + Link
                  </button>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[#AAB7C8]/20 pt-3">
              <button
                type="button"
                onClick={() => setEditingCharId(null)}
                className="rounded border border-[#AAB7C8]/30 px-3 py-1.5 text-xs text-[#D9E0E8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded bg-[#C8A96B] px-4 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82]"
              >
                Save Character DNA
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Characters & DNA Table */}
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] overflow-hidden">
        <div className="border-b border-[#AAB7C8]/20 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              Character DNA &amp; Continuity Bible ({project.characters.length})
            </h2>
            <p className="text-[11px] text-[#AAB7C8]">
              Measurable DNA completeness &amp; estimated consistency confidence (human review required).
            </p>
          </div>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!charName.trim()) return;
            await onAddCharacter({ name: charName.trim(), description: charDesc.trim() });
            setCharName('');
            setCharDesc('');
          }}
          className="border-b border-[#AAB7C8]/20 p-4 flex flex-wrap gap-2"
        >
          <input
            type="text"
            placeholder="Character name"
            required
            value={charName}
            onChange={(e) => setCharName(e.target.value)}
            className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <input
            type="text"
            placeholder="Role / short description"
            value={charDesc}
            onChange={(e) => setCharDesc(e.target.value)}
            className="flex-1 min-w-[200px] rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded border border-[#C8A96B] bg-[#C8A96B]/15 px-3 py-1.5 text-xs font-medium text-[#C8A96B] hover:bg-[#C8A96B]/25"
          >
            + Add Character
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#030509] text-left uppercase tracking-wider text-[#D9E0E8]">
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2">Character</th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2">DNA Profile</th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2 text-center">
                  Completeness
                </th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2 text-center">
                  Est. Confidence
                </th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2 text-center">
                  Review Status
                </th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2">Scenes / Shots</th>
                <th className="border-b border-[#AAB7C8]/20 px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {project.characters.map((c) => {
                const meta = charMatrixMap.get(c.id);
                const status = meta?.review_status ?? c.dna?.review_status ?? 'unreviewed';
                return (
                  <tr key={c.id} className="bg-[#101827] hover:bg-[#315D91]/20">
                    <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2.5">
                      <div className="font-semibold text-[#F4F3EF] text-sm">{c.name}</div>
                      <div className="text-[#AAB7C8]">{c.description || '—'}</div>
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-[#D9E0E8] max-w-[260px]">
                      {c.dna?.wardrobe || c.dna?.facial_features ? (
                        <div className="space-y-0.5">
                          {c.dna.wardrobe && <div className="truncate">Wardrobe: {c.dna.wardrobe}</div>}
                          {c.dna.facial_features && (
                            <div className="truncate text-[#AAB7C8]">Face: {c.dna.facial_features}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#AAB7C8]">No DNA set yet</span>
                      )}
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-center tabular-nums text-[#F4F3EF]">
                      {meta?.dna_completeness ?? 0}%
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-center tabular-nums font-semibold text-[#C8A96B]">
                      {((meta?.confidence_score ?? 0.25) * 100).toFixed(0)}%
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-center">
                      <span
                        className={`text-[11px] font-semibold uppercase ${
                          status === 'approved'
                            ? 'text-emerald-400'
                            : status === 'needs_review'
                              ? 'text-[#C8A96B]'
                              : 'text-[#AAB7C8]'
                        }`}
                      >
                        {status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-[#D9E0E8]">
                      {meta && meta.shot_count > 0
                        ? `${meta.scene_numbers.map((n) => `S${n}`).join(', ')} (${meta.shot_count} sh)`
                        : 'Unassigned'}
                    </td>
                    <td className="border-b border-[#AAB7C8]/15 px-3 py-2 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => startEditDna(c)}
                        className="rounded border border-[#C8A96B]/50 px-2 py-1 text-[11px] text-[#C8A96B] hover:bg-[#C8A96B]/15"
                      >
                        Edit DNA
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCharacter(c.id)}
                        className="text-[11px] text-[#AAB7C8] hover:text-red-400"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Props Bible & Appearance Tracker */}
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] overflow-hidden">
        <div className="border-b border-[#AAB7C8]/20 px-5 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Props Bible &amp; Continuity Tracker ({project.props.length})
          </h2>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!propName.trim()) return;
            await onAddProp({
              name: propName.trim(),
              description: propDesc.trim(),
              critical: propCritical,
            });
            setPropName('');
            setPropDesc('');
          }}
          className="border-b border-[#AAB7C8]/20 p-4 flex flex-wrap items-center gap-2"
        >
          <input
            type="text"
            placeholder="Prop name"
            required
            value={propName}
            onChange={(e) => setPropName(e.target.value)}
            className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
          />
          <input
            type="text"
            placeholder="Description"
            value={propDesc}
            onChange={(e) => setPropDesc(e.target.value)}
            className="flex-1 min-w-[200px] rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
          />
          <label className="flex items-center gap-2 text-xs text-[#D9E0E8] px-2">
            <input
              type="checkbox"
              checked={propCritical}
              onChange={(e) => setPropCritical(e.target.checked)}
              className="accent-[#C8A96B]"
            />
            Critical (+0.12 risk)
          </label>
          <button
            type="submit"
            className="rounded border border-[#C8A96B] bg-[#C8A96B]/15 px-3 py-1.5 text-xs font-medium text-[#C8A96B] hover:bg-[#C8A96B]/25"
          >
            + Add Prop
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#030509] text-left uppercase tracking-wider text-[#D9E0E8]">
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2">Prop</th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2">Description</th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2 text-center">
                  Critical
                </th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2">Appearances</th>
                <th className="border-b border-[#AAB7C8]/20 px-3 py-2 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {project.props.map((p: Prop) => {
                const pmeta = propMatrixMap.get(p.id);
                return (
                  <tr key={p.id} className="bg-[#101827] hover:bg-[#315D91]/20">
                    <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2 font-medium text-[#F4F3EF] text-sm">
                      {p.name}
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2 text-[#D9E0E8]">
                      {p.description || '—'}
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={p.critical}
                        onChange={(e) => onUpdateProp(p.id, { critical: e.target.checked })}
                        className="accent-[#C8A96B]"
                        aria-label={`Mark ${p.name} critical`}
                      />
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-[#D9E0E8]">
                      {pmeta && pmeta.shot_count > 0
                        ? `${pmeta.scene_numbers.map((n) => `S${n}`).join(', ')} (${pmeta.shot_count} sh)`
                        : 'Unassigned'}
                    </td>
                    <td className="border-b border-[#AAB7C8]/15 px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteProp(p.id)}
                        className="text-[#AAB7C8] hover:text-red-400"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
