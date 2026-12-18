import { useState } from 'react';
import type { ContinuityReport, LocationProfile, ProductionProject } from '../types';

interface LocationsTabProps {
  project: ProductionProject;
  continuity?: ContinuityReport;
  onAddLocation: (payload: Omit<LocationProfile, 'id'>) => Promise<void>;
  onUpdateLocation: (id: string, payload: Partial<Omit<LocationProfile, 'id'>>) => Promise<void>;
  onDeleteLocation: (id: string) => Promise<void>;
}

const EMPTY_FORM: Omit<LocationProfile, 'id'> = {
  name: '',
  description: '',
  set_design: '',
  weather_atmosphere: '',
  default_time_of_day: 'night',
  lighting_profile: '',
  palette: '',
  reference_urls: [],
  consistency_notes: [],
};

export function LocationsTab({
  project,
  continuity,
  onAddLocation,
  onUpdateLocation,
  onDeleteLocation,
}: LocationsTabProps) {
  const [form, setForm] = useState<Omit<LocationProfile, 'id'>>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [refsText, setRefsText] = useState('');
  const [notesText, setNotesText] = useState('');

  const startEdit = (loc: LocationProfile) => {
    setEditingId(loc.id);
    setForm({
      name: loc.name,
      description: loc.description,
      set_design: loc.set_design,
      weather_atmosphere: loc.weather_atmosphere,
      default_time_of_day: loc.default_time_of_day,
      lighting_profile: loc.lighting_profile,
      palette: loc.palette,
      reference_urls: loc.reference_urls,
      consistency_notes: loc.consistency_notes,
    });
    setRefsText(loc.reference_urls.join('\n'));
    setNotesText(loc.consistency_notes.join('\n'));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setRefsText('');
    setNotesText('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = {
      ...form,
      name: form.name.trim(),
      reference_urls: refsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      consistency_notes: notesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    if (editingId) {
      await onUpdateLocation(editingId, payload);
    } else {
      await onAddLocation(payload);
    }
    resetForm();
  };

  const warnings = continuity?.warnings ?? [];
  const unlinked = continuity?.unlinked_locations ?? [];

  return (
    <div className="space-y-6">
      {/* Continuity Warnings Summary */}
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#AAB7C8]/20 pb-2.5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Live Continuity &amp; Environment Warnings ({warnings.length})
          </h2>
          {unlinked.length > 0 && (
            <span className="text-xs text-[#C8A96B]">
              Unprofiled scene locations: {unlinked.join(', ')}
            </span>
          )}
        </div>

        {warnings.length === 0 ? (
          <p className="text-xs text-[#AAB7C8]">No continuity hazards detected across current profiles.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {warnings.map((w, idx) => (
              <div
                key={idx}
                className={`rounded border px-3 py-2 text-xs ${
                  w.severity === 'critical'
                    ? 'border-red-400/40 bg-red-950/25 text-red-200'
                    : w.severity === 'warning'
                      ? 'border-[#C8A96B]/40 bg-[#C8A96B]/10 text-[#F4F3EF]'
                      : 'border-[#AAB7C8]/20 bg-[#101827] text-[#D9E0E8]'
                }`}
              >
                <span className="uppercase font-semibold mr-2 text-[10px] tracking-wider">
                  [{w.category}]
                </span>
                {w.message}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Location Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded border border-[#C8A96B]/35 bg-[#080F1D] p-5 space-y-3"
      >
        <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            {editingId ? 'Edit Location Profile' : 'Add Location Profile'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-[#AAB7C8] hover:text-[#F4F3EF]"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Location Name</span>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Freighter Bridge"
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Default Time of Day</span>
            <select
              value={form.default_time_of_day}
              onChange={(e) => setForm({ ...form, default_time_of_day: e.target.value })}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
            >
              <option value="day">day</option>
              <option value="night">night</option>
              <option value="golden hour">golden hour</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Weather / Atmosphere</span>
            <input
              type="text"
              value={form.weather_atmosphere}
              onChange={(e) => setForm({ ...form, weather_atmosphere: e.target.value })}
              placeholder="e.g., Low haze, dust motes"
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs text-[#AAB7C8]">Set Design</span>
            <input
              type="text"
              value={form.set_design}
              onChange={(e) => setForm({ ...form, set_design: e.target.value })}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Color Palette</span>
            <input
              type="text"
              value={form.palette}
              onChange={(e) => setForm({ ...form, palette: e.target.value })}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
            />
          </label>
          <label className="block space-y-1 sm:col-span-3">
            <span className="text-xs text-[#AAB7C8]">Lighting Profile</span>
            <input
              type="text"
              value={form.lighting_profile}
              onChange={(e) => setForm({ ...form, lighting_profile: e.target.value })}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-sm text-[#F4F3EF]"
            />
          </label>
          <label className="block space-y-1 sm:col-span-1">
            <span className="text-xs text-[#AAB7C8]">Reference URLs (https://, one/line)</span>
            <textarea
              rows={2}
              value={refsText}
              onChange={(e) => setRefsText(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs text-[#F4F3EF]"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs text-[#AAB7C8]">Consistency Notes (one/line)</span>
            <textarea
              rows={2}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs text-[#F4F3EF]"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded bg-[#C8A96B] px-4 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82]"
          >
            {editingId ? 'Save Changes' : '+ Add Location'}
          </button>
        </div>
      </form>

      {/* Location Library Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {project.locations.map((loc) => {
          const matchedScenes = project.scenes.filter(
            (s) => s.location.trim().toLowerCase() === loc.name.trim().toLowerCase(),
          );
          return (
            <div
              key={loc.id}
              className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F4F3EF]">{loc.name}</h3>
                    <div className="text-[11px] text-[#C8A96B]">
                      Default: {loc.default_time_of_day} · {matchedScenes.length} scene(s)
                    </div>
                  </div>
                  <div className="flex gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => startEdit(loc)}
                      className="text-[#C8A96B] hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLocation(loc.id)}
                      className="text-[#AAB7C8] hover:text-red-400"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                {loc.set_design && (
                  <p className="text-xs text-[#D9E0E8]">
                    <span className="text-[#AAB7C8]">Set:</span> {loc.set_design}
                  </p>
                )}
                {loc.weather_atmosphere && (
                  <p className="text-xs text-[#D9E0E8]">
                    <span className="text-[#AAB7C8]">Atmosphere:</span> {loc.weather_atmosphere}
                  </p>
                )}
                {loc.lighting_profile && (
                  <p className="text-xs text-[#D9E0E8]">
                    <span className="text-[#AAB7C8]">Lighting:</span> {loc.lighting_profile}
                  </p>
                )}
                {loc.palette && (
                  <p className="text-xs text-[#AAB7C8]">Palette: {loc.palette}</p>
                )}
                {loc.consistency_notes.length > 0 && (
                  <ul className="space-y-0.5 text-[11px] text-[#C8A96B] pt-1">
                    {loc.consistency_notes.map((n, i) => (
                      <li key={i}>• {n}</li>
                    ))}
                  </ul>
                )}
              </div>
              {matchedScenes.length > 0 && (
                <div className="border-t border-[#AAB7C8]/15 pt-2 text-[11px] text-[#AAB7C8]">
                  Used in: {matchedScenes.map((s) => `S${s.number}`).join(', ')}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
