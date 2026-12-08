import React from 'react';

export type ActiveTab = 'workspace' | 'report' | 'history';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  hasReport: boolean;
  historyCount: number;
  onResetSession: () => void;
  isAnalyzing: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  hasReport,
  historyCount,
  onResetSession,
  isAnalyzing,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#090D16]/95 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('workspace')}
          className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-md"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-sky-400"
          >
            <rect
              x="2.5"
              y="2.5"
              width="19"
              height="19"
              rx="4"
              stroke="currentColor"
              strokeWidth="1.75"
            />
            <path
              d="M8 16V8L16 16V8"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-display text-lg font-semibold tracking-tight text-slate-50 whitespace-nowrap">
            NEXUS AI
          </span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-6 sm:gap-8 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => onSelectTab('workspace')}
            aria-current={activeTab === 'workspace' ? 'page' : undefined}
            className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:text-sky-300 ${
              activeTab === 'workspace'
                ? 'text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Workspace
            {activeTab === 'workspace' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('report')}
            aria-current={activeTab === 'report' ? 'page' : undefined}
            className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:text-sky-300 ${
              activeTab === 'report'
                ? 'text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Intelligence Report{hasReport ? ' · Ready' : ''}
            {activeTab === 'report' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('history')}
            aria-current={activeTab === 'history' ? 'page' : undefined}
            className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:text-sky-300 ${
              activeTab === 'history'
                ? 'text-slate-50'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            History
            {historyCount > 0 && (
              <span className="ml-1.5 font-mono text-xs text-slate-500 tabular-nums">
                ({historyCount})
              </span>
            )}
            {activeTab === 'history' && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] bg-sky-400" />
            )}
          </button>
        </nav>

        {/* Zone 3: Single primary header action */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={onResetSession}
            disabled={isAnalyzing}
            className="h-10 rounded-lg border border-slate-700 bg-slate-900 px-4 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            New Session
          </button>
        </div>
      </div>
    </header>
  );
};
