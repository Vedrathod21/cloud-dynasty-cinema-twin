import { useCallback, useEffect, useState } from 'react';
import { DashboardTab } from './components/DashboardTab';
import { OverviewTab } from './components/OverviewTab';
import { ScenesShotsTab } from './components/ScenesShotsTab';
import { CastPropsTab } from './components/CastPropsTab';
import { LocationsTab } from './components/LocationsTab';
import { ScriptStudioTab } from './components/ScriptStudioTab';
import { StoryboardTab } from './components/StoryboardTab';
import { DigitalTwinTab } from './components/DigitalTwinTab';
import { BudgetTab } from './components/BudgetTab';
import { TimelineTab } from './components/TimelineTab';
import { VideoPipelineTab } from './components/VideoPipelineTab';
import { WorkflowTab } from './components/WorkflowTab';
import { AgentTab } from './components/AgentTab';
import { ReportsTab } from './components/ReportsTab';
import { ProjectBar } from './components/ProjectBar';
import type { DigitalTwinReport, ScriptAnalysisResult, SimState } from './types';

type TabKey =
  | 'dashboard'
  | 'overview'
  | 'script'
  | 'scenes'
  | 'storyboard'
  | 'cast'
  | 'locations'
  | 'twin'
  | 'budget'
  | 'timeline'
  | 'video'
  | 'workflow'
  | 'agent'
  | 'reports';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'overview', label: 'Overview' },
  { key: 'script', label: 'Script Studio' },
  { key: 'scenes', label: 'Scenes & Shots' },
  { key: 'storyboard', label: 'Storyboard' },
  { key: 'cast', label: 'Cast & Props' },
  { key: 'locations', label: 'Locations' },
  { key: 'twin', label: 'Digital Twin' },
  { key: 'budget', label: 'Budget' },
  { key: 'timeline', label: 'Timeline' },
  { key: 'video', label: 'Video' },
  { key: 'workflow', label: 'Workflow' },
  { key: 'agent', label: 'Agent' },
  { key: 'reports', label: 'Reports' },
];

const LOCAL_CACHE_KEY = 'cinema_twin_last_snapshot_v1';

export default function App() {
  const [state, setState] = useState<SimState | null>(null);
  const [tab, setTab] = useState<TabKey>('dashboard');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const notify = useCallback((msg: string, isError = false) => {
    if (isError) {
      setError(msg);
      setNotice(null);
    } else {
      setNotice(msg);
      setError(null);
      window.setTimeout(() => {
        setNotice((cur) => (cur === msg ? null : cur));
      }, 4000);
    }
  }, []);

  const applyState = useCallback((next: SimState) => {
    setState(next);
    try {
      window.localStorage.setItem(
        LOCAL_CACHE_KEY,
        JSON.stringify({
          projectId: next.activeProjectId,
          title: next.project.title,
          savedAt: new Date().toISOString(),
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const fetchJson = useCallback(async (url: string, init?: RequestInit) => {
    setError(null);
    const res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: 'Request failed' }));
      const detailText = Array.isArray(body.details) && body.details.length > 0
        ? ` (${body.details.slice(0, 3).join('; ')})`
        : '';
      throw new Error(`${body.error || `HTTP ${res.status}`}${detailText}`);
    }
    return res.json();
  }, []);

  const mutate = useCallback(
    async (url: string, init?: RequestInit, successMsg?: string) => {
      setSaving(true);
      try {
        const data: SimState = await fetchJson(url, init);
        applyState(data);
        if (successMsg) notify(successMsg);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unexpected error', true);
      } finally {
        setSaving(false);
      }
    },
    [applyState, fetchJson, notify],
  );

  useEffect(() => {
    fetchJson('/api/state')
      .then((data: SimState) => applyState(data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load simulator'))
      .finally(() => setLoading(false));
  }, [applyState, fetchJson]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#030509] text-[#F4F3EF] flex items-center justify-center">
        <div className="text-sm text-[#C8A96B] tracking-widest uppercase">
          Loading Cloud Dynasty · Cinema Twin…
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-[#030509] text-[#F4F3EF] flex items-center justify-center p-6">
        <div className="max-w-md rounded border border-red-400/40 bg-[#080F1D] p-6 space-y-3 text-center">
          <p className="text-sm text-red-300">{error || 'Unable to connect to simulator backend.'}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded border border-[#C8A96B] px-4 py-1.5 text-xs text-[#C8A96B]"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { project, agentReport, summary, projects, activeProjectId } = state;
  const totalShots = project.scenes.reduce((a, s) => a + s.shots.length, 0);

  return (
    <div className="min-h-screen bg-[#030509] text-[#F4F3EF] flex flex-col">
      {/* Header */}
      <header className="border-b border-[#AAB7C8]/20 bg-[#080F1D]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold tracking-[0.12em] text-[#C8A96B]">
              CLOUD DYNASTY · CINEMA TWIN
            </h1>
            <p className="text-xs text-[#AAB7C8]">
              Production Digital Twin — AI Film Simulator · «{project.title}»
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => mutate('/api/simulate', { method: 'POST' }, 'Simulation refreshed.')}
              className="rounded border border-[#C8A96B] bg-[#C8A96B] px-3 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
            >
              Run Simulation
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                mutate('/api/project/reset', { method: 'POST' }, 'Demo project restored.')
              }
              className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs font-medium text-[#D9E0E8] hover:border-[#C8A96B] hover:text-[#C8A96B] disabled:opacity-50"
            >
              Reset Demo
            </button>
            <a
              href="/api/export/excel"
              className="rounded border border-[#315D91] bg-[#315D91]/25 px-3 py-1.5 text-xs font-medium text-[#F4F3EF] hover:bg-[#315D91]/40"
            >
              Export Excel
            </a>
            <a
              href="/api/export/json"
              className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs font-medium text-[#D9E0E8] hover:border-[#AAB7C8]"
            >
              Export JSON
            </a>
          </div>
        </div>

        {/* Multi-Project & Backup/Import Bar */}
        <ProjectBar
          projects={projects}
          activeProjectId={activeProjectId}
          busy={saving}
          onNotify={notify}
          onSelectProject={(id) => mutate(`/api/projects/${id}/select`, { method: 'POST' })}
          onCreateProject={(payload) =>
            mutate(
              '/api/projects',
              { method: 'POST', body: JSON.stringify(payload) },
              `Created project «${payload.title}».`,
            )
          }
          onDuplicateProject={(id) =>
            mutate(`/api/projects/${id}/duplicate`, { method: 'POST' }, 'Project duplicated.')
          }
          onDeleteProject={(id) =>
            mutate(`/api/projects/${id}`, { method: 'DELETE' }, 'Project deleted.')
          }
          onImportProjectJson={async (jsonObj) => {
            setSaving(true);
            try {
              const res = await fetchJson('/api/projects/import', {
                method: 'POST',
                body: JSON.stringify(jsonObj),
              });
              applyState(res);
              notify(
                res.renamedId
                  ? `Imported «${res.project.title}» with a new ID to preserve existing project.`
                  : `Imported «${res.project.title}» preserving original ID.`,
              );
            } catch (err) {
              notify(err instanceof Error ? err.message : 'Import failed', true);
            } finally {
              setSaving(false);
            }
          }}
          onRestoreBackupJson={async (jsonObj) => {
            setSaving(true);
            try {
              const res = await fetchJson('/api/backup/restore', {
                method: 'POST',
                body: JSON.stringify(jsonObj),
              });
              applyState(res);
              notify(`Restored ${res.restoredCount} project(s) from backup.`);
            } catch (err) {
              notify(err instanceof Error ? err.message : 'Restore failed', true);
            } finally {
              setSaving(false);
            }
          }}
        />

        {/* KPI Bar */}
        <div className="border-t border-[#AAB7C8]/15 bg-[#030509]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">Total Budget</div>
              <div className="text-base font-semibold text-[#C8A96B] tabular-nums">
                ${project.total_budget.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">GPU Hours</div>
              <div className="text-base font-semibold text-[#F4F3EF] tabular-nums">
                {project.total_gpu_hours.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">Est. Days</div>
              <div className="text-base font-semibold text-[#F4F3EF] tabular-nums">
                {project.total_estimated_days.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">Avg Difficulty</div>
              <div className="text-base font-semibold text-[#F4F3EF] tabular-nums">
                {project.overall_difficulty.toFixed(1)} / 100
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">Continuity Risk</div>
              <div className="text-base font-semibold text-[#F4F3EF] tabular-nums">
                {project.overall_continuity_risk.toFixed(3)} ({agentReport.overall_risk_level})
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#AAB7C8]">Scope</div>
              <div className="text-base font-semibold text-[#F4F3EF] tabular-nums">
                {project.scenes.length} scenes · {totalShots} shots
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-t border-[#AAB7C8]/20 bg-[#080F1D]">
          <nav className="mx-auto max-w-7xl px-4 sm:px-6 flex overflow-x-auto gap-1">
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`whitespace-nowrap px-4 py-2.5 text-xs font-medium uppercase tracking-wider border-b-2 transition ${
                    active
                      ? 'border-[#C8A96B] text-[#C8A96B] bg-[#101827]/60'
                      : 'border-transparent text-[#AAB7C8] hover:text-[#F4F3EF]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6">
        {notice && (
          <div className="mb-4 rounded border border-[#C8A96B]/40 bg-[#C8A96B]/10 px-4 py-2 text-xs text-[#C8A96B]">
            {notice}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded border border-red-400/40 bg-red-950/30 px-4 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        {tab === 'dashboard' && (
          <DashboardTab
            project={project}
            onNavigate={(nextTab) => setTab(nextTab as TabKey)}
          />
        )}

        {tab === 'overview' && (
          <OverviewTab
            project={project}
            agentReport={agentReport}
            summary={summary}
            saving={saving}
            onUpdateSettings={(patch) =>
              mutate(
                '/api/project/settings',
                { method: 'PUT', body: JSON.stringify(patch) },
                'Settings saved and simulation updated.',
              )
            }
          />
        )}

        {tab === 'script' && (
          <ScriptStudioTab
            onNotify={notify}
            onAnalyzeScript={async (payload) => {
              const res: ScriptAnalysisResult = await fetchJson('/api/script/analyze', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              return res;
            }}
            onCommitDraft={async (draft, mode) => {
              await mutate(
                '/api/script/commit',
                { method: 'POST', body: JSON.stringify({ draft, mode }) },
                mode === 'new_project'
                  ? `Created project «${draft.title}» from screenplay.`
                  : `Appended ${draft.scenes.length} scene(s) to current project.`,
              );
              setTab('scenes');
            }}
          />
        )}

        {tab === 'scenes' && (
          <ScenesShotsTab
            project={project}
            onAddScene={(payload) =>
              mutate('/api/scenes', {
                method: 'POST',
                body: JSON.stringify(payload),
              })
            }
            onDeleteScene={(sceneId) =>
              mutate(`/api/scenes/${sceneId}`, { method: 'DELETE' })
            }
            onAddShot={(sceneId, payload) =>
              mutate(`/api/scenes/${sceneId}/shots`, {
                method: 'POST',
                body: JSON.stringify(payload),
              })
            }
            onUpdateShot={(sceneId, shotId, patch) =>
              mutate(`/api/scenes/${sceneId}/shots/${shotId}`, {
                method: 'PUT',
                body: JSON.stringify(patch),
              })
            }
            onDeleteShot={(sceneId, shotId) =>
              mutate(`/api/scenes/${sceneId}/shots/${shotId}`, { method: 'DELETE' })
            }
          />
        )}

        {tab === 'storyboard' && (
          <StoryboardTab
            storyboard={state.storyboard}
            onNotify={notify}
            onSaveFrame={(sceneId, shotId, storyboard) =>
              mutate(
                `/api/scenes/${sceneId}/shots/${shotId}`,
                {
                  method: 'PUT',
                  body: JSON.stringify({ storyboard }),
                },
                'Storyboard frame saved.',
              )
            }
          />
        )}

        {tab === 'cast' && (
          <CastPropsTab
            project={project}
            continuity={state.continuity}
            onAddCharacter={(payload) =>
              mutate('/api/characters', {
                method: 'POST',
                body: JSON.stringify(payload),
              })
            }
            onUpdateCharacter={(id, payload) =>
              mutate(
                `/api/characters/${id}`,
                {
                  method: 'PUT',
                  body: JSON.stringify(payload),
                },
                'Character DNA updated.',
              )
            }
            onDeleteCharacter={(id) =>
              mutate(`/api/characters/${id}`, { method: 'DELETE' })
            }
            onAddProp={(payload) =>
              mutate('/api/props', {
                method: 'POST',
                body: JSON.stringify(payload),
              })
            }
            onUpdateProp={(id, payload) =>
              mutate(`/api/props/${id}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
              })
            }
            onDeleteProp={(id) => mutate(`/api/props/${id}`, { method: 'DELETE' })}
          />
        )}

        {tab === 'locations' && (
          <LocationsTab
            project={project}
            continuity={state.continuity}
            onAddLocation={(payload) =>
              mutate(
                '/api/locations',
                {
                  method: 'POST',
                  body: JSON.stringify(payload),
                },
                `Added location «${payload.name}».`,
              )
            }
            onUpdateLocation={(id, payload) =>
              mutate(
                `/api/locations/${id}`,
                {
                  method: 'PUT',
                  body: JSON.stringify(payload),
                },
                'Location profile updated.',
              )
            }
            onDeleteLocation={(id) =>
              mutate(`/api/locations/${id}`, { method: 'DELETE' }, 'Location deleted.')
            }
          />
        )}

        {tab === 'twin' && (
          <DigitalTwinTab
            key={project.id}
            project={project}
            digitalTwin={state.digitalTwin}
            onSimulateWhatIf={async (overrides) => {
              const res: DigitalTwinReport = await fetchJson('/api/twin/simulate', {
                method: 'POST',
                body: JSON.stringify(overrides),
              });
              return res;
            }}
            onSaveAssumptions={(patch) =>
              mutate(
                '/api/budget/config',
                { method: 'PUT', body: JSON.stringify(patch) },
                'Digital Twin assumptions saved.',
              )
            }
          />
        )}

        {tab === 'budget' && (
          <BudgetTab
            key={project.id}
            project={project}
            digitalTwin={state.digitalTwin}
            onUpdateBudgetConfig={(patch) =>
              mutate(
                '/api/budget/config',
                { method: 'PUT', body: JSON.stringify(patch) },
                'Budget configuration updated.',
              )
            }
            onUpdateActualCost={(item, amount_usd) =>
              mutate('/api/budget/actuals', {
                method: 'PUT',
                body: JSON.stringify({ item, amount_usd }),
              })
            }
          />
        )}
        {tab === 'timeline' && (
          <TimelineTab project={project} digitalTwin={state.digitalTwin} />
        )}
        {tab === 'video' && (
          <VideoPipelineTab
            key={project.id}
            project={project}
            storyboard={state.storyboard}
            providers={state.videoProviders ?? []}
            onCreateJob={async (payload) => {
              const res = await fetchJson('/api/video/jobs', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              applyState(res.state);
              notify(
                res.job.status === 'failed'
                  ? res.job.error_message || 'Job failed'
                  : `Queued ${res.job.shot_ref} (v${res.job.version})`,
                res.job.status === 'failed',
              );
            }}
            onRetryJob={async (jobId) => {
              const res = await fetchJson(`/api/video/jobs/${jobId}/retry`, { method: 'POST' });
              applyState(res.state);
              notify(
                res.job.status === 'failed'
                  ? res.job.error_message || 'Retry failed'
                  : `Retried ${res.job.shot_ref} (v${res.job.version})`,
                res.job.status === 'failed',
              );
            }}
            onUpdateJob={(jobId, patch) =>
              mutate(`/api/video/jobs/${jobId}`, { method: 'PUT', body: JSON.stringify(patch) }, 'Video job updated.')
            }
            onDeleteJob={(jobId) =>
              mutate(`/api/video/jobs/${jobId}`, { method: 'DELETE' }, 'Video job removed.')
            }
          />
        )}
        {tab === 'workflow' && (
          <WorkflowTab
            project={project}
            onSeedWorkflow={() => mutate('/api/workflow/seed', { method: 'POST' }, 'Starter workflow created.')}
            onAddTask={(payload) =>
              mutate('/api/workflow/tasks', { method: 'POST', body: JSON.stringify(payload) }, 'Task added.')
            }
            onUpdateTask={(taskId, patch) =>
              mutate(`/api/workflow/tasks/${taskId}`, { method: 'PUT', body: JSON.stringify(patch) })
            }
            onDeleteTask={(taskId) => mutate(`/api/workflow/tasks/${taskId}`, { method: 'DELETE' })}
            onAddMilestone={(payload) =>
              mutate('/api/workflow/milestones', { method: 'POST', body: JSON.stringify(payload) }, 'Milestone added.')
            }
            onUpdateMilestone={(id, patch) =>
              mutate(`/api/workflow/milestones/${id}`, { method: 'PUT', body: JSON.stringify(patch) })
            }
            onDeleteMilestone={(id) => mutate(`/api/workflow/milestones/${id}`, { method: 'DELETE' })}
            onAddComment={(payload) =>
              mutate('/api/workflow/comments', { method: 'POST', body: JSON.stringify(payload) }, 'Note posted.')
            }
          />
        )}
        {tab === 'agent' && (
          <AgentTab
            project={project}
            agentReport={agentReport}
            providers={state.llmProviders ?? []}
            onStateUpdate={applyState}
            onLlmChat={async (payload) => {
              return fetchJson('/api/agent/llm-chat', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
            }}
            onResolveApproval={async (id, decision) => {
              const res = await fetchJson(`/api/agent/approvals/${id}/resolve`, {
                method: 'POST',
                body: JSON.stringify({ decision }),
              });
              notify(decision === 'approved' ? 'Agent change approved.' : 'Agent change rejected.');
              return res.state;
            }}
            onClearHistory={async () => {
              return fetchJson('/api/agent/history', { method: 'DELETE' });
            }}
            onRunLlmAudit={async () => {
              const res = await fetchJson('/api/agent/llm-audit', { method: 'POST' });
              return res.audit;
            }}
            onBreakdownScript={async (payload) => {
              return fetchJson('/api/agent/script-breakdown', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
            }}
          />
        )}
        {tab === 'reports' && <ReportsTab project={project} />}
      </main>

      <footer className="border-t border-[#AAB7C8]/15 bg-[#080F1D] py-3 text-center text-xs text-[#AAB7C8]">
        Cloud Dynasty · Cinema Twin — Beyond Boundaries. Beyond Time.
      </footer>
    </div>
  );
}
