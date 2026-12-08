import React, { useEffect, useState } from 'react';
import { AlertTriangle, FileText, Loader2, Play, RotateCcw, X } from 'lucide-react';
import type { AnalysisDepth, ModalityType, UploadedMediaItem } from '../types/intelligence';
import { formatBytes } from '../utils/formatters';
import { MediaUploadZone } from './MediaUploadZone';

const MAX_TEXT_CHARS = 50000;

interface WorkspaceViewProps {
  textInput: string;
  onTextChange: (value: string) => void;
  images: UploadedMediaItem[];
  audioFiles: UploadedMediaItem[];
  videoFiles: UploadedMediaItem[];
  onAddFiles: (modality: Exclude<ModalityType, 'text'>, files: File[]) => void;
  onRemoveItem: (id: string) => void;
  analysisDepth: AnalysisDepth;
  onDepthChange: (depth: AnalysisDepth) => void;
  isAnalyzing: boolean;
  error: { message: string; code?: string; details?: string } | null;
  onDismissError: () => void;
  onAnalyze: () => void;
  onCancelAnalysis: () => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  textInput,
  onTextChange,
  images,
  audioFiles,
  videoFiles,
  onAddFiles,
  onRemoveItem,
  analysisDepth,
  onDepthChange,
  isAnalyzing,
  error,
  onDismissError,
  onAnalyze,
  onCancelAnalysis,
}) => {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showErrorDetails, setShowErrorDetails] = useState(false);

  useEffect(() => {
    if (!isAnalyzing) {
      setElapsedSeconds(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds((Date.now() - started) / 1000);
    }, 100);
    return () => window.clearInterval(timer);
  }, [isAnalyzing]);

  useEffect(() => {
    setShowErrorDetails(false);
  }, [error]);

  const totalMediaCount = images.length + audioFiles.length + videoFiles.length;
  const totalBytes = [...images, ...audioFiles, ...videoFiles].reduce(
    (sum, item) => sum + item.file.size,
    0
  );
  const hasAnyInput = textInput.trim().length > 0 || totalMediaCount > 0;

  const summaryParts: string[] = [];
  if (textInput.trim().length > 0) summaryParts.push('Text input');
  if (images.length > 0) summaryParts.push(`${images.length} ${images.length === 1 ? 'image' : 'images'}`);
  if (audioFiles.length > 0) summaryParts.push(`${audioFiles.length} audio`);
  if (videoFiles.length > 0) summaryParts.push(`${videoFiles.length} ${videoFiles.length === 1 ? 'video' : 'videos'}`);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Workspace Header */}
      <div className="flex flex-col gap-5 border-b border-slate-800/80 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">
            Multimodal Intelligence Workspace
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Combine text prompts, images, audio recordings, and video clips into a single unified
            intelligence report detailing observations, key facts, cross-modal relationships, and
            uncertainties.
          </p>
        </div>

        {/* Analysis Depth Segmented Control */}
        <div className="flex shrink-0 flex-col gap-1.5 sm:items-end">
          <span className="text-xs text-slate-400">Reasoning Depth</span>
          <div
            role="group"
            aria-label="Reasoning depth"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0F1523] p-1"
          >
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => onDepthChange('standard')}
              className={`h-8 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                analysisDepth === 'standard'
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => onDepthChange('deep')}
              className={`h-8 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                analysisDepth === 'deep'
                  ? 'bg-slate-800 text-slate-50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Deep Analysis
            </button>
          </div>
        </div>
      </div>

      {/* Error Display Banner */}
      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-900/80 bg-red-950/35 p-4 text-sm text-red-100"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
              <div>
                <p className="font-medium text-red-100">Analysis Error</p>
                <p className="mt-1 text-sm text-red-200/90">{error.message}</p>

                {(error.code || error.details) && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => setShowErrorDetails((v) => !v)}
                      className="text-xs font-medium text-red-300 underline decoration-red-400/50 underline-offset-4 hover:text-red-200"
                    >
                      {showErrorDetails ? 'Hide technical details' : 'Show technical details'}
                    </button>
                    {showErrorDetails && (
                      <pre className="mt-2 overflow-x-auto rounded-md border border-red-900/60 bg-black/40 p-3 font-mono text-xs text-red-200/80 whitespace-pre-wrap">
                        {error.code ? `Code: ${error.code}\n` : ''}
                        {error.details || ''}
                      </pre>
                    )}
                  </div>
                )}

                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onAnalyze}
                    disabled={!hasAnyInput || isAnalyzing}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-800 bg-red-950/60 px-3 text-xs font-medium text-red-100 transition-colors hover:bg-red-900/60 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry Analysis
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss error"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-red-300 transition-colors hover:bg-red-900/40 hover:text-red-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Four Separate Input Sections — 2x2 Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Section 1: Text Input */}
        <section
          aria-label="Text Input"
          className="flex flex-col rounded-xl border border-slate-800 bg-[#0F1523] p-5"
        >
          <div className="flex items-start justify-between gap-4 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-slate-100">Text Input</h2>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Questions, field notes, hypotheses, or context to evaluate alongside uploaded media
              </p>
            </div>

            {textInput.length > 0 && (
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={() => onTextChange('')}
                className="text-xs font-medium text-slate-400 transition-colors hover:text-slate-200 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            )}
          </div>

          <textarea
            id="nexus-text-input"
            value={textInput}
            onChange={(e) => onTextChange(e.target.value.slice(0, MAX_TEXT_CHARS))}
            disabled={isAnalyzing}
            rows={7}
            placeholder="Describe what you want NEXUS AI to investigate, verify, or cross-reference across your attached images, audio, and video..."
            className="min-h-[168px] w-full flex-1 resize-y rounded-lg border border-slate-800 bg-[#0B101C] px-3.5 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400 disabled:opacity-60"
          />

          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span>Optional when media files are uploaded</span>
            <span className="font-mono tabular-nums">
              {textInput.length.toLocaleString()} / {MAX_TEXT_CHARS.toLocaleString()} chars
            </span>
          </div>
        </section>

        {/* Section 2: Image Upload */}
        <MediaUploadZone
          modality="image"
          items={images}
          onAddFiles={onAddFiles}
          onRemoveItem={onRemoveItem}
          disabled={isAnalyzing}
        />

        {/* Section 3: Audio Upload */}
        <MediaUploadZone
          modality="audio"
          items={audioFiles}
          onAddFiles={onAddFiles}
          onRemoveItem={onRemoveItem}
          disabled={isAnalyzing}
        />

        {/* Section 4: Video Upload */}
        <MediaUploadZone
          modality="video"
          items={videoFiles}
          onAddFiles={onAddFiles}
          onRemoveItem={onRemoveItem}
          disabled={isAnalyzing}
        />
      </div>

      {/* Unified Analyze Action Bar */}
      <div className="mt-6 flex flex-col gap-4 rounded-xl border border-slate-800 bg-[#0F1523] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-200">
            {hasAnyInput ? 'Ready for multimodal synthesis' : 'Add at least one input to begin'}
          </p>
          <p className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
            {hasAnyInput ? (
              <>
                {summaryParts.join(' · ')}
                {totalBytes > 0 ? ` · ${formatBytes(totalBytes)} total` : ''}
              </>
            ) : (
              'Provide text, images, audio, or video in any combination'
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {isAnalyzing && (
            <button
              type="button"
              onClick={onCancelAnalysis}
              className="h-11 rounded-lg border border-slate-700 bg-slate-900 px-4 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              Cancel
            </button>
          )}

          <button
            type="button"
            onClick={onAnalyze}
            disabled={!hasAnyInput || isAnalyzing}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-sky-500 px-6 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#090D16]"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Analyzing Inputs</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Analyze Inputs</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Processing State Skeleton */}
      {isAnalyzing && (
        <section
          aria-live="polite"
          aria-label="Analysis in progress"
          className="mt-6 rounded-xl border border-slate-800 bg-[#0F1523] p-6"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800/80 pb-4">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-sky-400" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-semibold text-slate-100">
                  Generating Intelligence Report
                </h2>
                <p className="text-xs text-slate-400">
                  Uploading media and cross-referencing observations, details, relationships, and
                  uncertainties via Gemini API
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              Elapsed: {elapsedSeconds.toFixed(1)}s
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2.5">
              <div className="h-4 w-36 rounded bg-slate-800/90" />
              <div className="h-3 w-full rounded bg-slate-800/60" />
              <div className="h-3 w-5/6 rounded bg-slate-800/60" />
            </div>
            <div className="space-y-2.5">
              <div className="h-4 w-44 rounded bg-slate-800/90" />
              <div className="h-3 w-full rounded bg-slate-800/60" />
              <div className="h-3 w-4/5 rounded bg-slate-800/60" />
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
