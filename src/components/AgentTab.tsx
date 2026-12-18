import { useState } from 'react';
import {
  MODEL_TIERS,
  RESOLUTIONS,
  type AgentReport,
  type LlmAuditResult,
  type SimState,
} from '../types';

interface AgentTabProps {
  agentReport: AgentReport;
  onLlmChat: (
    message: string,
    history: Array<{ role: 'user' | 'assistant'; text: string }>,
  ) => Promise<{ answer: string; actionsTaken: string[]; state: SimState }>;
  onRunLlmAudit: () => Promise<LlmAuditResult>;
  onBreakdownScript: (payload: {
    concept: string;
    target_runtime_min: number;
    resolution: string;
    ai_model_tier: string;
  }) => Promise<SimState>;
  onStateUpdate: (next: SimState) => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  actions?: string[];
}

const STARTER_PROMPTS = [
  'Analyze top continuity risks & extreme shots',
  'Switch to standard tier & 720p and explain savings',
  'How do I cut GPU hours without hurting hero shots?',
  'Add a closing epilogue scene with 2 shots',
];

export function AgentTab({
  agentReport,
  onLlmChat,
  onRunLlmAudit,
  onBreakdownScript,
  onStateUpdate,
}: AgentTabProps) {
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState<ChatMessage[]>([]);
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

  const sendMessage = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || asking) return;
    setChatError(null);
    setAsking(true);
    const historyPayload = chat.map((m) => ({ role: m.role, text: m.text }));
    setChat((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    try {
      const res = await onLlmChat(trimmed, historyPayload);
      onStateUpdate(res.state);
      setChat((prev) => [
        ...prev,
        { role: 'assistant', text: res.answer, actions: res.actionsTaken },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'LLM request failed');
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
      setChat((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Generated full digital twin breakdown for «${nextState.project.title}» (${nextState.project.scenes.length} scenes, ${nextState.project.scenes.reduce((a, s) => a + s.shots.length, 0)} shots). Estimated budget: $${nextState.project.total_budget.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, ${nextState.project.total_gpu_hours.toFixed(2)} GPU-h, ${nextState.project.total_estimated_days.toFixed(1)} days.`,
        },
      ]);
      setConcept('');
    } catch (err) {
      setBreakdownError(err instanceof Error ? err.message : 'Script breakdown failed');
    } finally {
      setBreakingDown(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Script Breakdown + AI Audit + Baseline Report */}
      <div className="lg:col-span-7 space-y-6">
        {/* Script to Production Breakdown */}
        <form
          onSubmit={handleBreakdown}
          className="rounded border border-[#C8A96B]/40 bg-[#080F1D] p-5 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-2.5">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
                Script / Concept → Digital Twin
              </h2>
              <p className="text-xs text-[#AAB7C8]">
                Auto-generate characters, critical props, scenes, and shots directly into the simulator.
              </p>
            </div>
          </div>

          <textarea
            rows={3}
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="Describe your film idea or paste a short script excerpt (English or Hinglish)..."
            className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] text-[#AAB7C8]">Runtime (m)</span>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  value={runtime}
                  onChange={(e) => setRuntime(e.target.value)}
                  className="w-20 rounded border border-[#AAB7C8]/30 bg-[#101827] px-2 py-1 text-xs text-[#F4F3EF]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#AAB7C8]">Resolution</span>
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
                <span className="text-[11px] text-[#AAB7C8]">Model Tier</span>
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
              className="rounded bg-[#C8A96B] px-4 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
            >
              {breakingDown ? 'Generating Breakdown…' : 'Generate & Simulate'}
            </button>
          </div>

          {breakdownError && (
            <p className="rounded border border-red-400/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
              {breakdownError}
            </p>
          )}
        </form>

        {/* Deep LLM Audit */}
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#AAB7C8]/20 pb-2.5">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
                AI Production Audit
              </h2>
              <p className="text-xs text-[#AAB7C8]">
                Deep line-producer audit over the current scenes, budget lines, and continuity hazards.
              </p>
            </div>
            <button
              type="button"
              disabled={auditing}
              onClick={handleAudit}
              className="rounded border border-[#C8A96B] bg-[#C8A96B]/15 px-3 py-1.5 text-xs font-medium text-[#C8A96B] hover:bg-[#C8A96B]/25 disabled:opacity-50"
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
            <div className="space-y-4 text-sm">
              <p className="leading-relaxed text-[#F4F3EF]">{audit.executive_verdict}</p>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D9E0E8]">
                  Key Risks
                </h3>
                <div className="space-y-2">
                  {audit.key_risks.map((r, i) => (
                    <div
                      key={i}
                      className="rounded border border-[#AAB7C8]/15 bg-[#101827] px-3 py-2 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#F4F3EF] text-xs">{r.title}</span>
                        <span
                          className={`text-[10px] font-bold ${
                            r.severity === 'HIGH'
                              ? 'text-red-400'
                              : r.severity === 'MODERATE'
                                ? 'text-[#C8A96B]'
                                : 'text-emerald-400'
                          }`}
                        >
                          {r.severity}
                        </span>
                      </div>
                      <p className="text-xs text-[#D9E0E8]">{r.mitigation}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D9E0E8]">
                  Cost &amp; Compute Optimizations
                </h3>
                <ul className="space-y-1.5 text-xs text-[#F4F3EF]">
                  {audit.cost_optimizations.map((opt, i) => (
                    <li
                      key={i}
                      className="rounded border border-[#AAB7C8]/15 bg-[#101827] px-3 py-2 flex justify-between gap-3"
                    >
                      <span>{opt.action}</span>
                      <span className="text-[#C8A96B] font-medium whitespace-nowrap">
                        {opt.estimated_impact}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#D9E0E8]">
                  Continuity Plan
                </h3>
                <ul className="space-y-1 text-xs text-[#D9E0E8]">
                  {audit.continuity_plan.map((item, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-[#C8A96B]">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#AAB7C8]">
              Click &ldquo;Run AI Audit&rdquo; for a structured risk, cost, and continuity strategy generated from your live simulation.
            </p>
          )}
        </div>

        {/* Deterministic Heuristic Baseline */}
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#AAB7C8]/20 pb-2.5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#D9E0E8]">
              Heuristic Baseline Report
            </h2>
            <span
              className={`text-xs font-bold ${
                agentReport.overall_risk_level === 'HIGH'
                  ? 'text-red-400'
                  : agentReport.overall_risk_level === 'MODERATE'
                    ? 'text-[#C8A96B]'
                    : 'text-emerald-400'
              }`}
            >
              RISK: {agentReport.overall_risk_level}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#D9E0E8]">{agentReport.executive_summary}</p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {agentReport.findings.map((f) => (
              <div
                key={`${f.area}-${f.metric}`}
                className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2.5"
              >
                <div className="text-[11px] text-[#AAB7C8]">{f.area}</div>
                <div className="text-base font-semibold text-[#F4F3EF] tabular-nums">{f.value}</div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
              Priority Generation Order
            </h3>
            <ol className="space-y-1 text-xs font-mono text-[#D9E0E8] max-h-48 overflow-y-auto">
              {agentReport.priority_generation_order.map((entry, idx) => (
                <li
                  key={entry}
                  className="flex gap-2 rounded bg-[#101827] border border-[#AAB7C8]/10 px-2.5 py-1.5"
                >
                  <span className="text-[#C8A96B] font-semibold w-5 text-right">{idx + 1}.</span>
                  <span className="truncate">{entry}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      {/* Right: Interactive LLM Agent Chat with live tool actions */}
      <div className="lg:col-span-5 rounded border border-[#C8A96B]/35 bg-[#080F1D] p-5 flex flex-col gap-4 h-fit sticky top-4">
        <div className="border-b border-[#AAB7C8]/20 pb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            LLM Production Agent
          </h2>
          <p className="text-xs text-[#AAB7C8] mt-0.5">
            Ask in English or Hinglish. The agent inspects live metrics and can directly update settings, scenes, and shots.
          </p>
        </div>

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

        <div className="space-y-3 min-h-[280px] max-h-[500px] overflow-y-auto pr-1">
          {chat.length === 0 ? (
            <div className="rounded border border-dashed border-[#AAB7C8]/20 bg-[#101827]/50 p-5 text-xs text-[#AAB7C8] text-center space-y-2">
              <p>Try asking:</p>
              <p className="text-[#D9E0E8]">
                &ldquo;Budget kam karne ke liye kaunse shots optimize karoon?&rdquo;
              </p>
              <p className="text-[#D9E0E8]">
                &ldquo;Lower Scene 3 Shot 1 to high complexity and tell me the new GPU hours.&rdquo;
              </p>
            </div>
          ) : (
            chat.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded border p-3 space-y-1.5 ${
                  msg.role === 'user'
                    ? 'border-[#315D91]/50 bg-[#315D91]/20 ml-6'
                    : 'border-[#AAB7C8]/20 bg-[#101827] mr-4'
                }`}
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C8A96B]">
                  {msg.role === 'user' ? 'You' : 'Cinema Twin Agent'}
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
              Thinking &amp; running simulation checks…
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
            placeholder="Ask or command the production agent..."
            className="flex-1 rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-2 text-sm text-[#F4F3EF] focus:border-[#C8A96B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="rounded bg-[#C8A96B] px-4 py-2 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
