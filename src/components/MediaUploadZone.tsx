import React, { useRef, useState } from 'react';
import { AlertCircle, Film, Image as ImageIcon, Mic, Trash2, Upload } from 'lucide-react';
import type { ModalityType, UploadedMediaItem } from '../types/intelligence';
import {
  formatBytes,
  MAX_FILES_PER_MODALITY,
  MODALITY_CONFIG,
  validateMediaFile,
} from '../utils/formatters';

interface MediaUploadZoneProps {
  modality: Exclude<ModalityType, 'text'>;
  items: UploadedMediaItem[];
  onAddFiles: (modality: Exclude<ModalityType, 'text'>, files: File[]) => void;
  onRemoveItem: (id: string) => void;
  disabled?: boolean;
}

export const MediaUploadZone: React.FC<MediaUploadZoneProps> = ({
  modality,
  items,
  onAddFiles,
  onRemoveItem,
  disabled = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>({});

  const config = MODALITY_CONFIG[modality];
  const remainingSlots = MAX_FILES_PER_MODALITY - items.length;

  const processFileList = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || disabled) return;
    setLocalError(null);

    const incoming = Array.from(fileList);
    if (incoming.length > remainingSlots) {
      setLocalError(
        `Maximum ${MAX_FILES_PER_MODALITY} ${config.shortLabel.toLowerCase()} files per analysis. You can add ${Math.max(0, remainingSlots)} more.`
      );
      return;
    }

    const validFiles: File[] = [];
    const errors: string[] = [];

    for (const file of incoming) {
      const validationError = validateMediaFile(file, modality);
      if (validationError) {
        errors.push(validationError);
      } else {
        validFiles.push(file);
      }
    }

    if (errors.length > 0) {
      setLocalError(errors[0]);
    }

    if (validFiles.length > 0) {
      onAddFiles(modality, validFiles);
    }

    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    processFileList(e.dataTransfer.files);
  };

  const ModalityIcon = modality === 'image' ? ImageIcon : modality === 'audio' ? Mic : Film;

  return (
    <section
      aria-label={config.title}
      className="flex flex-col rounded-xl border border-slate-800 bg-[#0F1523] p-5 transition-colors"
    >
      {/* Section Header */}
      <div className="flex items-start justify-between gap-4 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ModalityIcon className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-slate-100">
              {config.title}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {config.formatsLabel} <span aria-hidden="true">·</span> Up to 50 MB per file
          </p>
        </div>

        <span className="shrink-0 font-mono text-xs text-slate-400 tabular-nums">
          {items.length} / {MAX_FILES_PER_MODALITY}
        </span>
      </div>

      {/* Drop Target */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors ${
          isDragging
            ? 'border-sky-400 bg-sky-500/10'
            : 'border-slate-700/90 bg-[#0B101C] hover:border-slate-600'
        } ${disabled || remainingSlots <= 0 ? 'opacity-60' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={config.accept}
          disabled={disabled || remainingSlots <= 0}
          onChange={(e) => processFileList(e.target.files)}
          className="sr-only"
          id={`upload-${modality}`}
        />

        <Upload className="h-5 w-5 text-slate-400" aria-hidden="true" />
        <p className="mt-2.5 text-sm text-slate-300">
          Drop {config.shortLabel.toLowerCase()} files here, or{' '}
          <button
            type="button"
            disabled={disabled || remainingSlots <= 0}
            onClick={() => inputRef.current?.click()}
            className="font-medium text-sky-400 underline decoration-sky-400/40 underline-offset-4 transition-colors hover:text-sky-300 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
          >
            browse files
          </button>
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {remainingSlots > 0
            ? `${remainingSlots} ${remainingSlots === 1 ? 'slot' : 'slots'} available`
            : 'Maximum file limit reached for this modality'}
        </p>
      </div>

      {/* Inline Validation Error */}
      {localError && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-red-900/70 bg-red-950/40 px-3 py-2.5 text-xs text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          <span>{localError}</span>
        </div>
      )}

      {/* Uploaded Items List */}
      {items.length > 0 && (
        <ul className="mt-4 divide-y divide-slate-800/80 border-t border-slate-800/80">
          {items.map((item) => (
            <li key={item.id} className="py-3 first:pt-3 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  {modality === 'image' && (
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-slate-800 bg-slate-900">
                      {!brokenImageIds[item.id] ? (
                        <img
                          src={item.previewUrl}
                          alt={item.file.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImageIds((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-500">
                          <ImageIcon className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-sm font-medium text-slate-200"
                      title={item.file.name}
                    >
                      {item.file.name}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
                      {formatBytes(item.file.size)}{' '}
                      <span aria-hidden="true">·</span>{' '}
                      {item.file.type || config.shortLabel}
                    </p>

                    {modality === 'audio' && (
                      <audio
                        controls
                        preload="metadata"
                        src={item.previewUrl}
                        className="mt-2.5 h-9 w-full max-w-md"
                      />
                    )}

                    {modality === 'video' && (
                      <video
                        controls
                        preload="metadata"
                        src={item.previewUrl}
                        className="mt-2.5 max-h-40 w-full max-w-md rounded-md border border-slate-800 bg-black"
                      />
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  disabled={disabled}
                  aria-label={`Remove ${item.file.name}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
