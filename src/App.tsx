import { useCallback, useEffect, useRef, useState } from 'react';
import { HistoryView } from './components/HistoryView';
import { ReportDashboard } from './components/ReportDashboard';
import { type ActiveTab, TopBar } from './components/TopBar';
import { WorkspaceView } from './components/WorkspaceView';
import type {
  AnalysisDepth,
  ApiErrorResponse,
  IntelligenceReport,
  ModalityType,
  UploadedMediaItem,
} from './types/intelligence';

const HISTORY_STORAGE_KEY = 'nexus_ai_report_history_v1';
const MAX_SAVED_REPORTS = 20;

function loadStoredReports(): IntelligenceReport[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as IntelligenceReport[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('workspace');
  const [textInput, setTextInput] = useState('');
  const [mediaItems, setMediaItems] = useState<UploadedMediaItem[]>([]);
  const [analysisDepth, setAnalysisDepth] = useState<AnalysisDepth>('deep');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<{
    message: string;
    code?: string;
    details?: string;
  } | null>(null);
  const [currentReport, setCurrentReport] = useState<IntelligenceReport | null>(null);
  const [reportHistory, setReportHistory] = useState<IntelligenceReport[]>(loadStoredReports);

  const abortControllerRef = useRef<AbortController | null>(null);
  const mediaItemsRef = useRef<UploadedMediaItem[]>(mediaItems);
  mediaItemsRef.current = mediaItems;

  // Persist real user reports locally
  useEffect(() => {
    try {
      window.localStorage.setItem(
        HISTORY_STORAGE_KEY,
        JSON.stringify(reportHistory.slice(0, MAX_SAVED_REPORTS))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [reportHistory]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of mediaItemsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleAddFiles = useCallback(
    (modality: Exclude<ModalityType, 'text'>, files: File[]) => {
      const additions: UploadedMediaItem[] = files.map((file) => ({
        id: `${modality}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        file,
        modality,
        previewUrl: URL.createObjectURL(file),
      }));
      setMediaItems((prev) => [...prev, ...additions]);
      setError(null);
    },
    []
  );

  const handleRemoveItem = useCallback((id: string) => {
    setMediaItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const handleResetSession = useCallback(() => {
    if (isAnalyzing) return;
    for (const item of mediaItemsRef.current) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setTextInput('');
    setMediaItems([]);
    setCurrentReport(null);
    setError(null);
    setActiveTab('workspace');
  }, [isAnalyzing]);

  const handleCancelAnalysis = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsAnalyzing(false);
  }, []);

  const handleAnalyze = useCallback(async () => {
    const trimmedText = textInput.trim();
    const currentMedia = mediaItemsRef.current;

    if (trimmedText.length === 0 && currentMedia.length === 0) {
      setError({
        message: 'Provide at least one input (text, image, audio, or video) before running analysis.',
        code: 'EMPTY_INPUT',
      });
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('text', trimmedText);
      formData.append('analysisDepth', analysisDepth);

      for (const item of currentMedia) {
        if (item.modality === 'image') {
          formData.append('images', item.file);
        } else if (item.modality === 'audio') {
          formData.append('audio', item.file);
        } else if (item.modality === 'video') {
          formData.append('video', item.file);
        }
      }

      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await response.json()
        : { error: `Unexpected server response (${response.status}).` };

      if (!response.ok) {
        const apiErr = payload as ApiErrorResponse;
        setError({
          message:
            apiErr.error ||
            `Analysis request failed with status ${response.status}. Please try again.`,
          code: apiErr.code,
          details: apiErr.details,
        });
        return;
      }

      const report = payload as IntelligenceReport;
      setCurrentReport(report);
      setReportHistory((prev) => [report, ...prev.filter((r) => r.id !== report.id)].slice(0, MAX_SAVED_REPORTS));
      setActiveTab('report');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setError({
        message:
          err instanceof Error
            ? `Network error while contacting NEXUS AI server: ${err.message}`
            : 'Unable to reach the NEXUS AI analysis service. Please verify your connection and retry.',
        code: 'NETWORK_ERROR',
      });
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsAnalyzing(false);
    }
  }, [textInput, analysisDepth]);

  const handleSelectHistoryReport = useCallback((report: IntelligenceReport) => {
    setCurrentReport(report);
    setActiveTab('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDeleteHistoryReport = useCallback((id: string) => {
    setReportHistory((prev) => prev.filter((r) => r.id !== id));
    setCurrentReport((prev) => (prev?.id === id ? null : prev));
  }, []);

  const handleClearHistory = useCallback(() => {
    setReportHistory([]);
  }, []);

  const images = mediaItems.filter((item) => item.modality === 'image');
  const audioFiles = mediaItems.filter((item) => item.modality === 'audio');
  const videoFiles = mediaItems.filter((item) => item.modality === 'video');

  return (
    <div className="flex min-h-screen flex-col bg-[#090D16] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasReport={currentReport !== null}
        historyCount={reportHistory.length}
        onResetSession={handleResetSession}
        isAnalyzing={isAnalyzing}
      />

      <main className="flex-1">
        {activeTab === 'workspace' && (
          <WorkspaceView
            textInput={textInput}
            onTextChange={setTextInput}
            images={images}
            audioFiles={audioFiles}
            videoFiles={videoFiles}
            onAddFiles={handleAddFiles}
            onRemoveItem={handleRemoveItem}
            analysisDepth={analysisDepth}
            onDepthChange={setAnalysisDepth}
            isAnalyzing={isAnalyzing}
            error={error}
            onDismissError={() => setError(null)}
            onAnalyze={handleAnalyze}
            onCancelAnalysis={handleCancelAnalysis}
          />
        )}

        {activeTab === 'report' && (
          <ReportDashboard
            report={currentReport}
            onGoToWorkspace={() => setActiveTab('workspace')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            reports={reportHistory}
            activeReportId={currentReport?.id ?? null}
            onSelectReport={handleSelectHistoryReport}
            onDeleteReport={handleDeleteHistoryReport}
            onClearHistory={handleClearHistory}
            onGoToWorkspace={() => setActiveTab('workspace')}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-slate-800/80 py-6 print:hidden">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <span>NEXUS AI · Multimodal Intelligence System</span>
          <span>Text · Image · Audio · Video Unified Analysis</span>
        </div>
      </footer>
    </div>
  );
}
