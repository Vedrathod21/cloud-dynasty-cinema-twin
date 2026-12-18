import { useState } from 'react';
import {
  CURRENCIES,
  CURRENCY_META,
  type CurrencyCode,
  type CustomRates,
  type DigitalTwinReport,
  type ProductionProject,
} from '../types';

interface BudgetTabProps {
  project: ProductionProject;
  digitalTwin?: DigitalTwinReport;
  onUpdateBudgetConfig: (patch: {
    currency?: CurrencyCode;
    exchange_rate?: number;
    target_budget_cap?: number | null;
    contingency_pct?: number;
    api_usage_usd?: number;
    custom_rates?: CustomRates;
  }) => Promise<void>;
  onUpdateActualCost: (item: string, amountUsd: number) => Promise<void>;
}

const DEFAULT_RATES_HINT = {
  gpu_hour_standard: 1.2,
  gpu_hour_pro: 2.5,
  gpu_hour_ultra: 4.8,
  human_producer_day: 800,
  human_editor_day: 600,
  human_vfx_artist_day: 750,
  prompt_engineering_hour: 80,
  storage_tb_month: 25,
  base_overhead: 1500,
};

function fmtCurrency(usd: number, currency: CurrencyCode, rate: number): string {
  const sym = CURRENCY_META[currency]?.symbol ?? '$';
  const decimals = currency === 'JPY' ? 0 : 2;
  return `${sym}${(usd * rate).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function BudgetTab({
  project,
  digitalTwin,
  onUpdateBudgetConfig,
  onUpdateActualCost,
}: BudgetTabProps) {
  const cfg = project.budget_config;
  const bi = digitalTwin?.budget_intelligence;
  const currency: CurrencyCode = bi?.currency ?? cfg?.currency ?? 'USD';
  const exchangeRate = bi?.exchange_rate ?? cfg?.exchange_rate ?? 1;
  const fmt = (usd: number) => fmtCurrency(usd, currency, exchangeRate);

  const [showRates, setShowRates] = useState(false);
  const [curDraft, setCurDraft] = useState<CurrencyCode>(currency);
  const [rateDraft, setRateDraft] = useState<string>(String(exchangeRate));
  const [capDraft, setCapDraft] = useState<string>(
    cfg?.target_budget_cap !== undefined ? String(cfg.target_budget_cap) : '',
  );
  const [contingencyDraft, setContingencyDraft] = useState<string>(String(cfg?.contingency_pct ?? 0));
  const [apiDraft, setApiDraft] = useState<string>(String(cfg?.api_usage_usd ?? 0));
  const [customRatesDraft, setCustomRatesDraft] = useState<CustomRates>(cfg?.custom_rates ?? {});
  const [saving, setSaving] = useState(false);

  const aiComputeTotal = project.budget_lines
    .filter((b) => b.is_ai_compute)
    .reduce((acc, b) => acc + b.total, 0);
  const aiShare = project.total_budget > 0 ? (aiComputeTotal / project.total_budget) * 100 : 0;
  const actualTotal = bi?.actual_total_usd ?? 0;
  const varianceTotal = bi?.variance_total_usd ?? actualTotal - project.total_budget;
  const alerts = bi?.alerts ?? [];
  const categories = bi?.category_breakdown ?? [];
  const varianceRows = bi?.variance_rows ?? [];
  const varianceByItem = new Map(varianceRows.map((r) => [r.item, r]));

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedCap = capDraft.trim() === '' ? null : Math.max(0, Number(capDraft) || 0);
      await onUpdateBudgetConfig({
        currency: curDraft,
        exchange_rate: Math.max(0.0001, Number(rateDraft) || 1),
        target_budget_cap: parsedCap,
        contingency_pct: Math.max(0, Math.min(50, Number(contingencyDraft) || 0)),
        api_usage_usd: Math.max(0, Number(apiDraft) || 0),
        custom_rates: customRatesDraft,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-4">
          <div className="text-xs uppercase tracking-wider text-[#AAB7C8]">Total Estimated</div>
          <div className="mt-1 text-2xl font-semibold text-[#C8A96B] tabular-nums">
            {fmt(project.total_budget)}
          </div>
          {bi?.target_budget_cap_usd !== null && bi?.target_budget_cap_usd !== undefined && (
            <div className="text-xs text-[#AAB7C8] mt-0.5 tabular-nums">
              {bi.cap_utilization_pct}% of {fmt(bi.target_budget_cap_usd)} cap
            </div>
          )}
        </div>
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-4">
          <div className="text-xs uppercase tracking-wider text-[#AAB7C8]">AI Compute &amp; API</div>
          <div className="mt-1 text-2xl font-semibold text-[#F4F3EF] tabular-nums">
            {fmt(aiComputeTotal)}
          </div>
          <div className="text-xs text-[#AAB7C8] mt-0.5">{aiShare.toFixed(1)}% of total</div>
        </div>
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-4">
          <div className="text-xs uppercase tracking-wider text-[#AAB7C8]">Human &amp; Operations</div>
          <div className="mt-1 text-2xl font-semibold text-[#F4F3EF] tabular-nums">
            {fmt(Math.max(0, project.total_budget - aiComputeTotal))}
          </div>
          <div className="text-xs text-[#AAB7C8] mt-0.5">{(100 - aiShare).toFixed(1)}% of total</div>
        </div>
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-4">
          <div className="text-xs uppercase tracking-wider text-[#AAB7C8]">Actual Recorded</div>
          <div className="mt-1 text-2xl font-semibold text-[#F4F3EF] tabular-nums">
            {fmt(actualTotal)}
          </div>
          <div
            className={`text-xs mt-0.5 tabular-nums ${
              actualTotal === 0
                ? 'text-[#AAB7C8]'
                : varianceTotal > 0
                  ? 'text-red-300'
                  : 'text-emerald-300'
            }`}
          >
            {actualTotal === 0
              ? 'Enter actuals inline below'
              : `Variance: ${varianceTotal > 0 ? '+' : ''}${fmt(varianceTotal)}`}
          </div>
        </div>
      </div>

      {/* Budget Alerts */}
      {alerts.length > 0 && (
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-4 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#C8A96B]">
            Budget Alerts ({alerts.length})
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {alerts.map((a, idx) => (
              <div
                key={idx}
                className={`rounded border px-3 py-2 text-xs ${
                  a.severity === 'critical'
                    ? 'border-red-400/40 bg-red-950/25 text-red-200'
                    : a.severity === 'warning'
                      ? 'border-[#C8A96B]/40 bg-[#C8A96B]/10 text-[#F4F3EF]'
                      : 'border-[#AAB7C8]/20 bg-[#101827] text-[#D9E0E8]'
                }`}
              >
                {a.message}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Currency, Cap, Contingency, API Usage & Custom Rates */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#AAB7C8]/20 pb-2.5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Budget Configuration &amp; Vendor Assumptions
          </h2>
          <button
            type="button"
            onClick={() => setShowRates((v) => !v)}
            className="text-xs text-[#C8A96B] hover:underline"
          >
            {showRates ? 'Hide Vendor Rate Overrides' : 'Customize Vendor Rates'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Currency</span>
            <select
              value={curDraft}
              onChange={(e) => {
                const code = e.target.value as CurrencyCode;
                setCurDraft(code);
                if (code === 'USD') setRateDraft('1');
              }}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-sm text-[#F4F3EF]"
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code} ({CURRENCY_META[code].symbol})
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">FX Rate (vs USD)</span>
            <input
              type="number"
              step="0.0001"
              min="0.0001"
              value={rateDraft}
              onChange={(e) => setRateDraft(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-sm text-[#F4F3EF] tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Target Cap (USD)</span>
            <input
              type="number"
              min="0"
              step="100"
              placeholder="Optional"
              value={capDraft}
              onChange={(e) => setCapDraft(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-sm text-[#F4F3EF] tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">Contingency (%)</span>
            <input
              type="number"
              min="0"
              max="50"
              step="1"
              value={contingencyDraft}
              onChange={(e) => setContingencyDraft(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-sm text-[#F4F3EF] tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#AAB7C8]">API Usage (USD)</span>
            <input
              type="number"
              min="0"
              step="10"
              value={apiDraft}
              onChange={(e) => setApiDraft(e.target.value)}
              className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-sm text-[#F4F3EF] tabular-nums"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="rounded bg-[#C8A96B] px-3 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82] disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Apply Config'}
          </button>
        </div>

        {showRates && (
          <div className="border-t border-[#AAB7C8]/15 pt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {(Object.keys(DEFAULT_RATES_HINT) as Array<keyof typeof DEFAULT_RATES_HINT>).map(
              (key) => (
                <label key={key} className="block space-y-1">
                  <span className="text-[11px] text-[#AAB7C8]">
                    {key.replaceAll('_', ' ')} (default ${DEFAULT_RATES_HINT[key]})
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder={String(DEFAULT_RATES_HINT[key])}
                    value={customRatesDraft[key] ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setCustomRatesDraft((prev) => {
                        const next = { ...prev };
                        if (raw === '') {
                          delete next[key];
                        } else {
                          next[key] = Math.max(0, Number(raw) || 0);
                        }
                        return next;
                      });
                    }}
                    className="w-full rounded border border-[#AAB7C8]/30 bg-[#101827] px-2.5 py-1.5 text-xs text-[#F4F3EF] tabular-nums"
                  />
                </label>
              ),
            )}
          </div>
        )}
      </form>

      {/* Category Breakdown */}
      {categories.length > 0 && (
        <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-5 space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B] border-b border-[#AAB7C8]/20 pb-2">
            Category Share Breakdown
          </h2>
          <div className="space-y-2.5">
            {categories.map((cat) => (
              <div key={cat.category} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#F4F3EF] font-medium">{cat.category}</span>
                  <span className="text-[#D9E0E8] tabular-nums">
                    {fmt(cat.estimated_usd)} ({cat.share_pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-2.5 rounded bg-[#101827] border border-[#AAB7C8]/15 overflow-hidden">
                  <div
                    className="h-full bg-[#315D91]"
                    style={{ width: `${Math.max(2, Math.min(100, cat.share_pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Budget Sheet with Actual vs Estimated Variance */}
      <div className="rounded border border-[#AAB7C8]/25 bg-[#080F1D] overflow-hidden">
        <div className="border-b border-[#AAB7C8]/20 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Budget Sheet &amp; Variance ({currency} — Illustrative Assumptions)
          </h2>
          <span className="text-[11px] text-[#AAB7C8]">
            Actual spend inputs are stored in USD base and converted automatically.
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#030509] text-left text-xs uppercase tracking-wider text-[#D9E0E8]">
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2.5">Category</th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-4 py-2.5">Item</th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2.5 text-right">Qty</th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2.5 text-right">
                  Unit Cost
                </th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2.5 text-right">
                  Estimated ({currency})
                </th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2.5 text-right w-36">
                  Actual (USD)
                </th>
                <th className="border-b border-r border-[#AAB7C8]/20 px-3 py-2.5 text-right">
                  Variance
                </th>
                <th className="border-b border-[#AAB7C8]/20 px-3 py-2.5 text-center">AI?</th>
              </tr>
            </thead>
            <tbody>
              {project.budget_lines.map((line, idx) => {
                const vrow = varianceByItem.get(line.item);
                const actualUsd = vrow?.actual_usd ?? 0;
                const varianceUsd = vrow?.variance_usd ?? -line.total;
                return (
                  <tr key={idx} className="bg-[#101827] hover:bg-[#315D91]/20">
                    <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2 text-[#D9E0E8] text-xs">
                      {line.category}
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-4 py-2">
                      <div className="font-medium text-[#F4F3EF]">{line.item}</div>
                      {line.notes && <div className="text-[11px] text-[#AAB7C8]">{line.notes}</div>}
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-right tabular-nums text-[#F4F3EF]">
                      {Number(line.quantity).toFixed(line.is_ai_compute ? 3 : 1)}
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-right tabular-nums text-[#D9E0E8]">
                      {fmt(line.unit_cost)}
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-right font-medium tabular-nums text-[#F4F3EF]">
                      {fmt(line.total)}
                    </td>
                    <td className="border-b border-r border-[#AAB7C8]/15 px-2 py-1.5">
                      <input
                        type="number"
                        min="0"
                        step="10"
                        key={`${line.item}-${actualUsd}`}
                        defaultValue={actualUsd > 0 ? actualUsd : ''}
                        placeholder="0.00"
                        onBlur={(e) => {
                          const parsed = e.target.value.trim() === '' ? 0 : Number(e.target.value);
                          if (Number.isFinite(parsed) && parsed >= 0 && parsed !== actualUsd) {
                            onUpdateActualCost(line.item, parsed);
                          }
                        }}
                        className="w-full rounded border border-[#AAB7C8]/25 bg-[#080F1D] px-2 py-1 text-right text-xs text-[#F4F3EF] tabular-nums focus:border-[#C8A96B] focus:outline-none"
                      />
                    </td>
                    <td
                      className={`border-b border-r border-[#AAB7C8]/15 px-3 py-2 text-right text-xs tabular-nums ${
                        actualUsd === 0
                          ? 'text-[#AAB7C8]'
                          : varianceUsd > 0
                            ? 'text-red-300 font-medium'
                            : 'text-emerald-300'
                      }`}
                    >
                      {actualUsd === 0
                        ? '—'
                        : `${varianceUsd > 0 ? '+' : ''}${fmt(varianceUsd)}`}
                    </td>
                    <td className="border-b border-[#AAB7C8]/15 px-3 py-2 text-center text-xs">
                      <span className={line.is_ai_compute ? 'font-semibold text-[#C8A96B]' : 'text-[#AAB7C8]'}>
                        {line.is_ai_compute ? 'Yes' : 'No'}
                      </span>
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#080F1D]">
                <td colSpan={4} className="border-r border-[#AAB7C8]/15 px-4 py-3 text-right font-bold text-[#C8A96B]">
                  TOTAL
                </td>
                <td className="border-r border-[#AAB7C8]/15 px-3 py-3 text-right font-bold text-[#C8A96B] tabular-nums">
                  {fmt(project.total_budget)}
                </td>
                <td className="border-r border-[#AAB7C8]/15 px-3 py-3 text-right font-bold text-[#F4F3EF] tabular-nums">
                  {fmt(actualTotal)}
                </td>
                <td
                  className={`border-r border-[#AAB7C8]/15 px-3 py-3 text-right font-bold tabular-nums text-xs ${
                    actualTotal === 0
                      ? 'text-[#AAB7C8]'
                      : varianceTotal > 0
                        ? 'text-red-300'
                        : 'text-emerald-300'
                  }`}
                >
                  {actualTotal === 0
                    ? '—'
                    : `${varianceTotal > 0 ? '+' : ''}${fmt(varianceTotal)}`}
                </td>
                <td className="px-3 py-3"></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
