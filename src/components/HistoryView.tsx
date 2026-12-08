import React from 'react';
import { Clock, ExternalLink, Trash2 } from 'lucide-react';
import type { IntelligenceReport } from '../types/intelligence';
import { formatDurationMs, formatTimestamp } from '../utils/formatters';

interface HistoryViewProps {
  reports: IntelligenceReport[];
  activeReportId: string | null;
  onSelectReport: (report: IntelligenceReport) => void;
  onDeleteReport: (id: string) => void;
  onClearHistory: () => void;
  onGoToWorkspace: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  reports,
  activeReportId,
  onSelectReport,
  onDeleteReport,
  onClearHistory,
  onGoToWorkspace,
}) => {
  if (reports.length === 0) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-lg rounded-xl border border-slate-800 bg-[#0F1523] p-8 text-center">
          <Clock className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h1 className="mt-4 font-display text-xl font-semibold text-slate-100">
            No Saved Reports
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Completed intelligence reports are saved locally in your browser so you can review or
            export them later.
          </p>
          <button
            type="button"
            onClick={onGoToWorkspace}
            className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            Start an Analysis
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-50">
            Analysis History
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Previously completed reports stored locally in this browser ({reports.length}{' '}
            {reports.length === 1 ? 'report' : 'reports'})
          </p>
        </div>

        <button
          type="button"
          onClick={onClearHistory}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0F1523] px-3.5 text-xs font-medium text-slate-300 transition-colors hover:border-red-900 hover:bg-red-950/30 hover:text-red-300 whitespace-nowrap shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear History</span>
        </button>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-800 bg-[#0F1523]">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
              <th className="px-5 py-3.5">Report Title</th>
              <th className="px-5 py-3.5">Modalities</th>
              <th className="px-5 py-3.5 text-right">Findings</th>
              <th className="px-5 py-3.5 text-right">Duration</th>
              <th className="px-5 py-3.5">Generated</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {reports.map((item) => {
              const mods: string[] = [];
              if (item.inputSummary.hasText) mods.push('Text');
              if (item.inputSummary.imageCount > 0) mods.push(`${item.inputSummary.imageCount} Img`);
              if (item.inputSummary.audioCount > 0) mods.push(`${item.inputSummary.audioCount} Aud`);
              if (item.inputSummary.videoCount > 0) mods.push(`${item.inputSummary.videoCount} Vid`);
              const isCurrent = item.id === activeReportId;

              return (
                <tr
                  key={item.id}
                  className={`transition-colors hover:bg-slate-800/30 ${
                    isCurrent ? 'bg-sky-500/[0.04]' : ''
                  }`}
                >
                  <td className="px-5 py-4 font-medium text-slate-100">
                    <button
                      type="button"
                      onClick={() => onSelectReport(item)}
                      className="text-left transition-colors hover:text-sky-400 focus-visible:outline-none focus-visible:underline"
                    >
                      {item.reportTitle}
                    </button>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                    {mods.join(' · ') || 'Input'}
                  </td>
                  <td className="px-5 py-4 text-right font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                    {item.observations.length} obs · {item.uncertainties.length} unc
                  </td>
                  <td className="px-5 py-4 text-right font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                    {formatDurationMs(item.processingTimeMs)}
                  </td>
                  <td className="px-5 py-4 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                    {formatTimestamp(item.createdAt)}
                  </td>
                  <td className="px-5 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectReport(item)}
                        aria-label={`Open ${item.reportTitle}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-sky-400 transition-colors hover:bg-slate-800 hover:text-sky-300"
                      >
                        <span>Open</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReport(item.id)}
                        aria-label={`Delete ${item.reportTitle}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
