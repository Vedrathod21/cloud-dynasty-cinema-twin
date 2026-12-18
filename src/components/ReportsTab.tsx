import { useEffect, useState } from 'react';
import type { ProductionProject } from '../types';

interface ReportCatalogItem {
  type: string;
  title: string;
  description: string;
}

interface GeneratedReportPayload {
  type: string;
  title: string;
  subtitle: string;
  project_title: string;
  generated_at: string;
  metrics: Array<{ label: string; value: string }>;
  sections: Array<{
    heading: string;
    body: string[];
    table?: { headers: string[]; rows: string[][] };
  }>;
  markdown: string;
}

interface ReportsTabProps {
  project: ProductionProject;
}

export function ReportsTab({ project }: ReportsTabProps) {
  const [catalog, setCatalog] = useState<ReportCatalogItem[]>([]);
  const [selectedType, setSelectedType] = useState<string>('production_bible');
  const [report, setReport] = useState<GeneratedReportPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/reports')
      .then((res) => res.json())
      .then((json: { reports: ReportCatalogItem[] }) => setCatalog(json.reports ?? []))
      .catch(() => setCatalog([]));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/reports/${selectedType}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to generate report');
        return res.json();
      })
      .then((json: GeneratedReportPayload) => {
        if (active) setReport(json);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Report error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedType, project]);

  const downloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}_${report.type}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Export Bar */}
      <section className="rounded border border-[#C8A96B]/40 bg-[#080F1D] p-5 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C8A96B]">
            Production Bible &amp; Reporting Center
          </h2>
          <p className="text-xs text-[#AAB7C8] mt-0.5">
            Generate printable PDF reports, Markdown briefings, structured JSON, or the preserved 6-sheet Excel workbook.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="/api/export/excel"
            className="rounded border border-[#C8A96B] bg-[#C8A96B] px-3 py-1.5 text-xs font-semibold text-[#030509] hover:bg-[#d8bc82]"
          >
            Excel (6 Sheets)
          </a>
          <a
            href="/api/export/json"
            className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs text-[#F4F3EF] hover:border-[#C8A96B]"
          >
            Project JSON
          </a>
          <a
            href="/api/backup/export"
            className="rounded border border-[#315D91] bg-[#315D91]/25 px-3 py-1.5 text-xs text-[#F4F3EF] hover:bg-[#315D91]/40"
          >
            Full Backup
          </a>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Catalog Selector */}
        <aside className="lg:col-span-4 space-y-2 print:hidden">
          {catalog.map((item) => {
            const active = selectedType === item.type;
            return (
              <button
                key={item.type}
                type="button"
                onClick={() => setSelectedType(item.type)}
                className={`w-full text-left rounded border p-3.5 transition ${
                  active
                    ? 'border-[#C8A96B] bg-[#101827]'
                    : 'border-[#AAB7C8]/20 bg-[#080F1D] hover:border-[#C8A96B]/50'
                }`}
              >
                <div className={`text-xs font-semibold ${active ? 'text-[#C8A96B]' : 'text-[#F4F3EF]'}`}>
                  {item.title}
                </div>
                <div className="text-[11px] text-[#AAB7C8] mt-0.5 leading-relaxed">
                  {item.description}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Live Report Preview (Print-ready) */}
        <article className="lg:col-span-8 print-surface rounded border border-[#AAB7C8]/25 bg-[#080F1D] p-6 space-y-5">
          {error && (
            <p className="rounded border border-red-400/40 bg-red-950/30 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}
          {loading || !report ? (
            <div className="py-16 text-center text-xs uppercase tracking-widest text-[#C8A96B]">
              Compiling Report…
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#AAB7C8]/20 pb-4">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.2em] text-[#C8A96B]">
                    Cloud Dynasty · Cinema Twin
                  </div>
                  <h3 className="text-xl font-semibold text-[#F4F3EF] mt-1">{report.title}</h3>
                  <p className="text-xs text-[#AAB7C8] mt-0.5">
                    «{report.project_title}» · Generated {new Date(report.generated_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="rounded border border-[#C8A96B] bg-[#C8A96B]/15 px-3 py-1.5 text-xs font-medium text-[#C8A96B] hover:bg-[#C8A96B]/25"
                  >
                    Print / Save PDF
                  </button>
                  <a
                    href={`/api/reports/${report.type}?format=markdown`}
                    className="rounded border border-[#315D91] bg-[#315D91]/25 px-3 py-1.5 text-xs text-[#F4F3EF]"
                  >
                    Download MD
                  </a>
                  <button
                    type="button"
                    onClick={downloadJson}
                    className="rounded border border-[#AAB7C8]/30 bg-[#101827] px-3 py-1.5 text-xs text-[#D9E0E8]"
                  >
                    Download JSON
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {report.metrics.map((m) => (
                  <div key={m.label} className="rounded border border-[#AAB7C8]/15 bg-[#101827] p-2.5">
                    <div className="text-[10px] uppercase text-[#AAB7C8]">{m.label}</div>
                    <div className="text-xs font-semibold text-[#F4F3EF] tabular-nums mt-0.5">{m.value}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-6">
                {report.sections.map((sec) => (
                  <section key={sec.heading} className="space-y-2.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C8A96B] border-b border-[#AAB7C8]/15 pb-1">
                      {sec.heading}
                    </h4>
                    {sec.body.map((line, i) => (
                      <p key={i} className="text-xs leading-relaxed text-[#D9E0E8]">
                        {line}
                      </p>
                    ))}
                    {sec.table && sec.table.rows.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px] border-collapse">
                          <thead>
                            <tr className="border-b border-[#AAB7C8]/25 text-left uppercase text-[#AAB7C8]">
                              {sec.table.headers.map((h) => (
                                <th key={h} className="py-1.5 pr-3 font-medium">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sec.table.rows.map((row, ri) => (
                              <tr key={ri} className="border-b border-[#AAB7C8]/10">
                                {row.map((cell, ci) => (
                                  <td key={ci} className="py-1.5 pr-3 text-[#F4F3EF] align-top">
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                ))}
              </div>
            </>
          )}
        </article>
      </div>
    </div>
  );
}
