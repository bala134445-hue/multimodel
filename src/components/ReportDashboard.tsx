import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSearch,
  Printer,
  Search,
} from 'lucide-react';
import type { IntelligenceReport, UncertaintyImpact } from '../types/intelligence';
import { formatDurationMs, formatTimestamp, reportToMarkdown } from '../utils/formatters';

type SectionFilter = 'all' | 'observations' | 'details' | 'relationships' | 'uncertainties';

interface ReportDashboardProps {
  report: IntelligenceReport | null;
  onGoToWorkspace: () => void;
}

const IMPACT_STYLE: Record<
  UncertaintyImpact,
  { textClass: string; label: string; Icon: typeof AlertTriangle }
> = {
  High: {
    textClass: 'text-red-400',
    label: 'High Impact',
    Icon: AlertCircle,
  },
  Moderate: {
    textClass: 'text-amber-400',
    label: 'Moderate Impact',
    Icon: AlertTriangle,
  },
  Low: {
    textClass: 'text-emerald-400',
    label: 'Low Impact',
    Icon: CheckCircle2,
  },
};

export const ReportDashboard: React.FC<ReportDashboardProps> = ({
  report,
  onGoToWorkspace,
}) => {
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredObservations = useMemo(() => {
    if (!report) return [];
    if (!normalizedQuery) return report.observations;
    return report.observations.filter((o) =>
      [o.title, o.detail, o.sourceModality, o.timestampOrLocation]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [report, normalizedQuery]);

  const filteredDetails = useMemo(() => {
    if (!report) return [];
    if (!normalizedQuery) return report.importantDetails;
    return report.importantDetails.filter((d) =>
      [d.category, d.label, d.value, d.significance]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [report, normalizedQuery]);

  const filteredRelationships = useMemo(() => {
    if (!report) return [];
    if (!normalizedQuery) return report.relationships;
    return report.relationships.filter((r) =>
      [r.sourceA, r.sourceB, r.connectionType, r.explanation]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [report, normalizedQuery]);

  const filteredUncertainties = useMemo(() => {
    if (!report) return [];
    if (!normalizedQuery) return report.uncertainties;
    return report.uncertainties.filter((u) =>
      [u.topic, u.reason, u.impact, u.recommendedVerification]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [report, normalizedQuery]);

  if (!report) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-lg rounded-xl border border-slate-800 bg-[#0F1523] p-8 text-center">
          <FileSearch className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h1 className="mt-4 font-display text-xl font-semibold text-slate-100">
            No Intelligence Report Yet
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Provide text, images, audio recordings, or video clips in the Workspace and run an
            analysis to generate a real multimodal intelligence report.
          </p>
          <button
            type="button"
            onClick={onGoToWorkspace}
            className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            Open Workspace
          </button>
        </div>
      </div>
    );
  }

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(reportToMarkdown(report));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = report.reportTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    link.download = `nexus-report-${slug || 'analysis'}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const inputTokens: string[] = [];
  if (report.inputSummary.hasText) inputTokens.push('Text');
  if (report.inputSummary.imageCount > 0) {
    inputTokens.push(
      `${report.inputSummary.imageCount} ${report.inputSummary.imageCount === 1 ? 'Image' : 'Images'}`
    );
  }
  if (report.inputSummary.audioCount > 0) {
    inputTokens.push(`${report.inputSummary.audioCount} Audio`);
  }
  if (report.inputSummary.videoCount > 0) {
    inputTokens.push(
      `${report.inputSummary.videoCount} ${report.inputSummary.videoCount === 1 ? 'Video' : 'Videos'}`
    );
  }

  const showSection = (key: Exclude<SectionFilter, 'all'>) =>
    sectionFilter === 'all' || sectionFilter === key;

  return (
    <article className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Report Header */}
      <header className="border-b border-slate-800/90 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
          <button
            type="button"
            onClick={onGoToWorkspace}
            className="inline-flex h-9 items-center gap-1.5 text-sm font-medium text-slate-400 transition-colors hover:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:text-sky-300"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Workspace</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0F1523] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied Markdown</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Markdown</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0F1523] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0F1523] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>
          </div>
        </div>

        <h1 className="mt-5 max-w-4xl font-display text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">
          {report.reportTitle}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 font-mono tabular-nums">
          <span>{formatTimestamp(report.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span>{inputTokens.join(', ') || 'Multimodal input'}</span>
          <span aria-hidden="true">·</span>
          <span>{report.analysisDepth === 'deep' ? 'Deep Analysis' : 'Standard Analysis'}</span>
          <span aria-hidden="true">·</span>
          <span>Completed in {formatDurationMs(report.processingTimeMs)}</span>
        </div>
      </header>

      {/* Top-Level Structural Count Strip (Real counts from returned report) */}
      <section
        aria-label="Report overview metrics"
        className="mt-6 grid grid-cols-2 divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#0F1523] sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Observations</p>
          <p className="mt-1 font-mono text-2xl font-medium text-slate-50 tabular-nums">
            {report.observations.length}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Important Details</p>
          <p className="mt-1 font-mono text-2xl font-medium text-slate-50 tabular-nums">
            {report.importantDetails.length}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Relationships</p>
          <p className="mt-1 font-mono text-2xl font-medium text-slate-50 tabular-nums">
            {report.relationships.length}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xs text-slate-400">Uncertainties</p>
          <p className="mt-1 font-mono text-2xl font-medium text-slate-50 tabular-nums">
            {report.uncertainties.length}
          </p>
        </div>
      </section>

      {/* Executive Summary & Modality Breakdown */}
      <section className="mt-8 rounded-xl border border-slate-800 bg-[#0F1523] p-6">
        <h2 className="font-display text-lg font-semibold text-slate-100">
          Executive Summary
        </h2>
        <div className="mt-3 max-w-4xl space-y-3 text-sm leading-relaxed text-slate-200 whitespace-pre-line">
          {report.executiveSummary}
        </div>

        {report.modalitiesAnalyzed.length > 0 && (
          <div className="mt-6 border-t border-slate-800/80 pt-5">
            <h3 className="text-xs font-medium text-slate-400">
              Source Contributions ({report.modalitiesAnalyzed.length})
            </h3>
            <dl className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {report.modalitiesAnalyzed.map((item, index) => (
                <div
                  key={`${item.sourceLabel}-${index}`}
                  className="border-t border-slate-800/60 pt-3"
                >
                  <dt className="flex items-center gap-2 text-xs font-medium text-slate-200">
                    <span className="capitalize text-sky-400">{item.modality}</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="truncate text-slate-300" title={item.sourceLabel}>
                      {item.sourceLabel}
                    </span>
                  </dt>
                  <dd className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {item.summary}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </section>

      {/* Interactive Filter & Search Toolbar */}
      <div className="mt-8 flex flex-col gap-4 border-b border-slate-800/80 pb-5 lg:flex-row lg:items-center lg:justify-between print:hidden">
        <div
          role="tablist"
          aria-label="Filter report sections"
          className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0F1523] p-1"
        >
          {(
            [
              { id: 'all', label: 'All Sections', count: null },
              { id: 'observations', label: 'Observations', count: report.observations.length },
              { id: 'details', label: 'Important Details', count: report.importantDetails.length },
              { id: 'relationships', label: 'Relationships', count: report.relationships.length },
              { id: 'uncertainties', label: 'Uncertainties', count: report.uncertainties.length },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={sectionFilter === tab.id}
              onClick={() => setSectionFilter(tab.id)}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                sectionFilter === tab.id
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
              {tab.count !== null && (
                <span className="ml-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter findings..."
            aria-label="Filter report findings"
            className="h-10 w-full rounded-lg border border-slate-800 bg-[#0F1523] pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400"
          />
        </div>
      </div>

      {/* Structured Report Sections */}
      <div className="mt-8 space-y-10">
        {/* 01. Observations */}
        {showSection('observations') && (
          <section aria-labelledby="section-observations">
            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="section-observations"
                className="font-display text-lg font-semibold text-slate-100"
              >
                01. Key Observations
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {filteredObservations.length}{' '}
                {filteredObservations.length === 1 ? 'finding' : 'findings'}
              </span>
            </div>

            {filteredObservations.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No observations match the current filter.
              </p>
            ) : (
              <ol className="mt-4 divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#0F1523]">
                {filteredObservations.map((obs, idx) => (
                  <li key={`${obs.title}-${idx}`} className="p-5">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                      <h3 className="text-sm font-semibold text-slate-100">
                        <span className="mr-2 font-mono text-xs text-slate-500 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        {obs.title}
                      </h3>
                      <p className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                        {obs.sourceModality} <span aria-hidden="true">·</span>{' '}
                        {obs.timestampOrLocation}
                      </p>
                    </div>
                    <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate-300">
                      {obs.detail}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        {/* 02. Important Details */}
        {showSection('details') && (
          <section aria-labelledby="section-details">
            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="section-details"
                className="font-display text-lg font-semibold text-slate-100"
              >
                02. Important Details
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {filteredDetails.length} {filteredDetails.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {filteredDetails.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No extracted details match the current filter.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-[#0F1523]">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5">Detail</th>
                      <th className="px-5 py-3.5">Extracted Value</th>
                      <th className="px-5 py-3.5">Significance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredDetails.map((detail, idx) => (
                      <tr
                        key={`${detail.label}-${idx}`}
                        className="transition-colors hover:bg-slate-800/30"
                      >
                        <td className="px-5 py-3.5 align-top font-mono text-xs text-sky-400 whitespace-nowrap">
                          {detail.category}
                        </td>
                        <td className="px-5 py-3.5 align-top font-medium text-slate-100">
                          {detail.label}
                        </td>
                        <td className="px-5 py-3.5 align-top font-mono text-xs leading-relaxed text-slate-200 tabular-nums">
                          {detail.value}
                        </td>
                        <td className="px-5 py-3.5 align-top text-xs leading-relaxed text-slate-400">
                          {detail.significance}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* 03. Cross-Modal Relationships */}
        {showSection('relationships') && (
          <section aria-labelledby="section-relationships">
            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="section-relationships"
                className="font-display text-lg font-semibold text-slate-100"
              >
                03. Relationships &amp; Cross-References
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {filteredRelationships.length}{' '}
                {filteredRelationships.length === 1 ? 'link' : 'links'}
              </span>
            </div>

            {filteredRelationships.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No relationships match the current filter.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#0F1523]">
                {filteredRelationships.map((rel, idx) => (
                  <div key={`${rel.sourceA}-${rel.sourceB}-${idx}`} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-100">
                        <span>{rel.sourceA}</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 shrink-0 text-sky-400"
                          aria-hidden="true"
                        />
                        <span>{rel.sourceB}</span>
                      </div>
                      <span className="font-mono text-xs text-sky-400">
                        {rel.connectionType}
                      </span>
                    </div>
                    <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate-300">
                      {rel.explanation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 04. Uncertainties & Verification Gaps */}
        {showSection('uncertainties') && (
          <section aria-labelledby="section-uncertainties">
            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="section-uncertainties"
                className="font-display text-lg font-semibold text-slate-100"
              >
                04. Uncertainties &amp; Verification Gaps
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {filteredUncertainties.length}{' '}
                {filteredUncertainties.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {filteredUncertainties.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No uncertainties match the current filter.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#0F1523]">
                {filteredUncertainties.map((unc, idx) => {
                  const style = IMPACT_STYLE[unc.impact] || IMPACT_STYLE.Moderate;
                  const ImpactIcon = style.Icon;
                  return (
                    <div key={`${unc.topic}-${idx}`} className="p-5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <h3 className="text-sm font-semibold text-slate-100">{unc.topic}</h3>
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono text-xs font-medium whitespace-nowrap shrink-0 ${style.textClass}`}
                        >
                          <ImpactIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{style.label}</span>
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                          <p className="text-xs font-medium text-slate-400">Reason for Uncertainty</p>
                          <p className="mt-1 text-sm leading-relaxed text-slate-300">
                            {unc.reason}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-slate-400">
                            Recommended Verification
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-slate-300">
                            {unc.recommendedVerification}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 05. Actionable Takeaways */}
        {sectionFilter === 'all' && report.actionableTakeaways.length > 0 && (
          <section aria-labelledby="section-takeaways">
            <h2
              id="section-takeaways"
              className="font-display text-lg font-semibold text-slate-100"
            >
              05. Grounded Conclusions &amp; Next Steps
            </h2>
            <ol className="mt-4 divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#0F1523]">
              {report.actionableTakeaways.map((item, idx) => (
                <li
                  key={`takeaway-${idx}`}
                  className="flex items-start gap-3 px-5 py-4 text-sm leading-relaxed text-slate-200"
                >
                  <span className="mt-0.5 font-mono text-xs text-sky-400 tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </article>
  );
};
