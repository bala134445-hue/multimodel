export type ModalityType = 'text' | 'image' | 'audio' | 'video';

export type AnalysisDepth = 'standard' | 'deep';

export type UncertaintyImpact = 'Low' | 'Moderate' | 'High';

export interface ModalityContribution {
  modality: ModalityType;
  sourceLabel: string;
  summary: string;
}

export interface ReportObservation {
  title: string;
  detail: string;
  sourceModality: string;
  timestampOrLocation: string;
}

export interface ImportantDetail {
  category: string;
  label: string;
  value: string;
  significance: string;
}

export interface CrossModalRelationship {
  sourceA: string;
  sourceB: string;
  connectionType: string;
  explanation: string;
}

export interface ReportUncertainty {
  topic: string;
  reason: string;
  impact: UncertaintyImpact;
  recommendedVerification: string;
}

export interface IntelligenceReport {
  id: string;
  createdAt: string;
  model: string;
  analysisDepth: AnalysisDepth;
  processingTimeMs: number;
  inputSummary: {
    hasText: boolean;
    textLength: number;
    imageCount: number;
    audioCount: number;
    videoCount: number;
    fileNames: string[];
  };
  reportTitle: string;
  executiveSummary: string;
  modalitiesAnalyzed: ModalityContribution[];
  observations: ReportObservation[];
  importantDetails: ImportantDetail[];
  relationships: CrossModalRelationship[];
  uncertainties: ReportUncertainty[];
  actionableTakeaways: string[];
}

export interface UploadedMediaItem {
  id: string;
  file: File;
  modality: Exclude<ModalityType, 'text'>;
  previewUrl: string;
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: string;
}
