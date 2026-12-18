import { useState } from 'react';
import {
  AGENT_ROLE_META,
  AGENT_ROLES,
  MODEL_TIERS,
  RESOLUTIONS,
  type AgentReport,
  type AgentRole,
  type LlmAuditResult,
  type LlmProviderId,
  type LlmProviderStatus,
  type ProductionProject,
  type SimState,
} from '../types';

interface AgentTabProps {
  project: ProductionProject;
  agentReport: AgentReport;
  providers: LlmProviderStatus[];
  onLlmChat: (payload: {
    message: string;
    provider: LlmProviderId;
    agent_role: AgentRole;
    require_approval: boolean;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  }) => Promise<{
    answer: string;
    actionsTaken: string[];
    queuedCount: number;
    state: SimState;
  }>;
  onResolveApproval: (id: string, decision: 'approved' | 'rejected') => Promise<SimState>;
  onClearHistory: () => Promise<SimState>;
  onRunLlmAudit: () => Promise<LlmAuditResult>;
  onBreakdownScript: (payload: {
    concept: string;
    target_runtime_min: number;
    resolution: string;
    ai_model_tier: string;
  }) => Promise<SimState>;
  onStateUpdate: (next: SimState) => void;
}

const STARTER_PROMPTS = [
  'Analyze top continuity risks & extreme shots',
  'How do I cut GPU hours without hurting hero shots?',
  'Summarize budget variance and top cost driver',
  'Recommend camera & lighting strategy for hero scenes',
];

export function AgentTab({
  project,
  agentReport,
  providers,
  onLlmChat,
  onResolveApproval,
  onClearHistory,
  onRunLlmAudit,
  onBreakdownScript,
  onStateUpdate,
}: AgentTabProps) {
  const [provider, setProvider] = useState<LlmProviderId>('local_heuristic');
  const [agentRole, setAgentRole] = useState<AgentRole>('line_producer');
  const [requireApproval, setRequireApproval] = useState(true);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [audit, setAudit] = useState<LlmAuditResult | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [concept, setConcept] = useState('');
  const [runtime, setRuntime] = useState('6');
  const [resolution, setResolution] = useState('1080p');
  const [tier, setTier] = useState('pro');
  const [breakingDown, setBreakingDown] = useState(false);
  const [breakdownError, setBreakdownError] = useState<string | null>(null);

  const history = project.agent_history ?? [];
  const usage = project.agent_usage ?? {
    total_requests: 0,
    estimated_input_tokens: 0,
    estimated_output_tokens: 0,
    estimated_cost_usd: 0,
    by_provider: {},
  };
  const pendingApprovals = (project.pending_approvals ?? []).filter((a) => a.status === 'pending');
  const activeProviderMeta = providers.find((p) => p.id === provider);

  const sendMessage = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || asking) return;
    setChatError(null);
    setAsking(true);
    const historyPayload = history.slice(-10).map((m) => ({ role: m.role, text: m.text }));
    setQuestion('');
    try {
      const res = await onLlmChat({
        message: trimmed,
        provider,
        agent_role: agentRole,
        require_approval: requireApproval,
        history: historyPayload,
      });
      onStateUpdate(res.state);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Agent request failed');
    } finally {
      setAsking(false);
    }
  };

  const handleAudit = async () => {
    setAuditError(null);
    setAuditing(true);
    try {
      const result = await onRunLlmAudit();
      setAudit(result);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'AI audit failed');
    } finally {
      setAuditing(false);
    }
  };

  const handleBreakdown = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!concept.trim() || breakingDown) return;
    setBreakdownError(null);
    setBreakingDown(true);
    try {
      const nextState = await onBreakdownScript({
        concept: concept.trim(),
        target_runtime_min: Number(runtime) || 6,
        resolution,
        ai_model_tier: tier,
      });
      onStateUpdate(nextState);
      setAudit(null);
      setConcept('');
    } catch (err) {
      setBreakdownError(err instanceof Error ? err.message : 'Script breakdown failed');
    } finally {
      setBreakingDown(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Approvals + Script Breakdown + AI Audit + Baseline Report */}
      <div className="lg:col-span-6 space-y-6">
        {/* Pending Human Approvals */}
        {pendingApprovals.length > 0 && (
          <div className="rounded border border-[#C8A96B] bg-[#C8A96B]/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
                Pending Producer Approvals ({pendingApprovals.length})
              </h2>
            </div>
            <div className="space-y-2">
              {pendingApprovals.map((apr) => (
                <div
                  key={apr.id}
                  className="rounded border border-[#C8A96B]/40 bg-[#080F1D] p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-medium text-[#F4F3EF]">{apr.summary}</div>
                    <div className="text-[10px] text-[#AAB7C8] uppercase">
                      {AGENT_ROLE_META[apr.agent_role]?.label ?? apr.agent_role} · {apr.tool_name}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => onStateUpdate(await onResolveApproval(apr.id, 'approved'))}
                      className="rounded bg-[#C8A96B] px-2.5 py-1 text-[11px] font-semibold text-[#030509]"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => onStateUpdate(await onResolveApproval(apr.id, 'rejected'))}
                      className="rounded border border-red-400/40 px-2.5 py-1 text-[11px] text-red-300"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Usage & Provider Status */}
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#AAB7C8]/15 pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#D9E0E8]">
              Agent Usage &amp; Provider Registry
            </h2>
            <span className="text-[11px] text-[#C8A96B] tabular-nums">
              {usage.total_requests} req · ~{(usage.estimated_input_tokens + usage.estimated_output_tokens).toLocaleString()} tok · ~${usage.estimated_cost_usd.toFixed(4)}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {providers.map((p) => (
              <div
                key={p.id}
                className="rounded border border-[#AAB7C8]/15 bg-[#101827] px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#F4F3EF] truncate">{p.label}</div>
                  <div className="text-[10px] text-[#AAB7C8]">{p.model_hint}</div>
                </div>
                <span
                  className={`text-[9px] font-semibold uppercase px-1.5 py-0.5 border whitespace-nowrap ${
                    p.configured
                      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-950/30'
                      : 'text-[#C8A96B] border-[#C8A96B]/40 bg-[#C8A96B]/10'
                  }`}
                >
                  {p.configured ? 'Ready' : 'No Key'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Script to Production Breakdown */}
        <form
          onSubmit={handleBreakdown}
          className="rounded border border-[#C8A96B]/40 bg-[#080F1D] p-5 space-y-3"
        >
          <div className="border-b border-[#AAB7C8]/20 pb-2.5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              Concept → Digital Twin (Gemini)
            </h2>
            <p className="text-xs text-[#AAB7C8]">
              Generate characters, props, scenes, and shots directly from a short pitch.
            </p>
          </div>
          <textarea
            rows={2}
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="Describe your film idea (English or Hinglish)..."
            className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <label className="block space-y-1">
                <span className="text-[11px] text-[#AAB7C8]">Runtime (m)</span>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  value={runtime}
                  onChange={(e) => setRuntime(e.target.value)}
                  className="w-16 rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#AAB7C8]">Res</span>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                >
                  {RESOLUTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#AAB7C8]">Tier</span>
                <select
                  value={tier}
                  onChange={(e) => setTier(e.target.value)}
                  className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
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
              type="submit"
              disabled={breakingDown || !concept.trim()}
              className="rounded bg-[#C8A96B] px-3 py-1.5 text-xs font-semibold text-[#030509] disabled:opacity-50"
            >
              {breakingDown ? 'Generating…' : 'Generate & Simulate'}
            </button>
          </div>
          {breakdownError && (
            <p className="rounded border border-red-400/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
              {breakdownError}
            </p>
          )}
        </form>

        {/* Deep LLM Audit */}
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#AAB7C8]/20 pb-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              AI Production Audit
            </h2>
            <button
              type="button"
              disabled={auditing}
              onClick={handleAudit}
              className="rounded border border-[#C8A96B] bg-[#C8A96B]/15 px-3 py-1 text-xs font-medium text-[#C8A96B] disabled:opacity-50"
            >
              {auditing ? 'Auditing…' : audit ? 'Re-Run Audit' : 'Run AI Audit'}
            </button>
          </div>
          {auditError && (
            <p className="rounded border border-red-400/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
              {auditError}
            </p>
          )}
          {audit ? (
            <div className="space-y-3 text-xs">
              <p className="text-[#F4F3EF] leading-relaxed">{audit.executive_verdict}</p>
              <div className="space-y-1.5">
                {audit.key_risks.map((r, i) => (
                  <div key={i} className="rounded border border-[#AAB7C8]/15 bg-[#101827] px-3 py-2">
                    <div className="flex justify-between">
                      <span className="font-medium text-[#F4F3EF]">{r.title}</span>
                      <span className="text-[10px] font-bold text-[#C8A96B]">{r.severity}</span>
                    </div>
                    <p className="text-[#D9E0E8] mt-0.5">{r.mitigation}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#AAB7C8]">
              Requires GEMINI_API_KEY in Settings &gt; Secrets for a deep JSON production audit.
            </p>
          )}
        </div>

        {/* Deterministic Heuristic Baseline */}
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#D9E0E8]">
              Heuristic Baseline Report
            </h2>
            <span className="text-xs font-bold text-[#C8A96B]">
              RISK: {agentReport.overall_risk_level}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#D9E0E8]">{agentReport.executive_summary}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {agentReport.findings.map((f) => (
              <div key={`${f.area}-${f.metric}`} className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2">
                <div className="text-[10px] text-[#AAB7C8]">{f.area}</div>
                <div className="text-sm font-semibold text-[#F4F3EF] tabular-nums">{f.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Multi-Provider Specialist Agent Console */}
      <div className="lg:col-span-6 rounded border border-[#C8A96B]/35 bg-[#080F1D] p-5 flex flex-col gap-4 h-fit sticky top-4">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#AAB7C8]/20 pb-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
              AI Production Agent Console
            </h2>
            <p className="text-xs text-[#AAB7C8] mt-0.5">
              {AGENT_ROLE_META[agentRole].focus}
            </p>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={async () => onStateUpdate(await onClearHistory())}
              className="text-[11px] text-[#AAB7C8] hover:text-red-300"
            >
              Clear History
            </button>
          )}
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-[#AAB7C8]">Provider</span>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as LlmProviderId)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} {p.configured ? '✓' : '(No Key)'}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-[#AAB7C8]">Specialist Role</span>
            <select
              value={agentRole}
              onChange={(e) => setAgentRole(e.target.value as AgentRole)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF]"
            >
              {AGENT_ROLES.map((r) => (
                <option key={r} value={r}>
                  {AGENT_ROLE_META[r].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#D9E0E8]">
          <input
            type="checkbox"
            checked={requireApproval}
            onChange={(e) => setRequireApproval(e.target.checked)}
            className="accent-[#C8A96B]"
          />
          <span>Require producer approval before applying agent edits</span>
        </label>

        {activeProviderMeta && !activeProviderMeta.configured && (
          <div className="rounded border border-[#C8A96B]/40 bg-[#C8A96B]/10 px-3 py-2 text-xs text-[#C8A96B]">
            {activeProviderMeta.notes}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={asking}
              onClick={() => sendMessage(prompt)}
              className="rounded border border-[#AAB7C8]/25 bg-[#101827] px-2.5 py-1 text-[11px] text-[#D9E0E8] hover:border-[#C8A96B] hover:text-[#C8A96B] disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="space-y-3 min-h-[280px] max-h-[460px] overflow-y-auto pr-1">
          {history.length === 0 ? (
            <div className="rounded border border-dashed border-[#AAB7C8]/20 bg-[#101827]/50 p-5 text-xs text-[#AAB7C8] text-center space-y-1.5">
              <p>Conversation history is saved per project.</p>
              <p className="text-[#D9E0E8]">
                Switch roles anytime to consult the Budget Optimizer, Continuity Supervisor, or Risk Analyst offline.
              </p>
            </div>
          ) : (
            history.map((msg) => (
              <div
                key={msg.id}
                className={`rounded border p-3 space-y-1.5 ${
                  msg.role === 'user'
                    ? 'border-[#315D91]/50 bg-[#315D91]/20 ml-6'
                    : 'border-[#AAB7C8]/20 bg-[#101827] mr-4'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-[#C8A96B]">
                  <span>
                    {msg.role === 'user'
                      ? 'You'
                      : `${msg.agent_role ? AGENT_ROLE_META[msg.agent_role].label : 'Agent'} (${msg.provider ?? 'gemini'})`}
                  </span>
                  {msg.estimated_tokens ? (
                    <span className="text-[#AAB7C8] font-normal">~{msg.estimated_tokens} tok</span>
                  ) : null}
                </div>
                <div className="text-xs whitespace-pre-wrap leading-relaxed text-[#F4F3EF]">
                  {msg.text}
                </div>
                {msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-[#AAB7C8]/15 space-y-1">
                    {msg.actions.map((act, i) => (
                      <div key={i} className="text-[11px] text-[#C8A96B] font-mono">
                        ✓ {act}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
          {asking && (
            <div className="rounded border border-[#AAB7C8]/20 bg-[#101827] p-3 mr-4 text-xs text-[#AAB7C8]">
              Running {AGENT_ROLE_META[agentRole].label} analysis…
            </div>
          )}
        </div>

        {chatError && (
          <p className="rounded border border-red-400/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
            {chatError}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(question);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask the ${AGENT_ROLE_META[agentRole].label}...`}
            className="flex-1 rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="rounded bg-[#C8A96B] px-4 py-2 text-xs font-semibold text-[#030509] disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
