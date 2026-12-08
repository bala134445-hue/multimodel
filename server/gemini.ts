import { GoogleGenAI, ThinkingLevel, Type, type Part } from '@google/genai';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import type { AnalysisDepth, IntelligenceReport, ModalityType } from '../src/types/intelligence.ts';

const MODEL_ID = 'gemini-4-hydrogen';
const INLINE_THRESHOLD_BYTES = 12 * 1024 * 1024; // 12 MB inline; larger files use Gemini Files API
const FILE_POLL_INTERVAL_MS = 2000;
const FILE_POLL_TIMEOUT_MS = 90000;

export interface StagedUploadFile {
  path: string;
  originalName: string;
  mimeType: string;
  size: number;
  modality: Exclude<ModalityType, 'text'>;
}

export interface MultimodalAnalyzeParams {
  textInput: string;
  files: StagedUploadFile[];
  analysisDepth: AnalysisDepth;
}

export class GeminiServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: string;

  constructor(message: string, statusCode = 500, code = 'ANALYSIS_FAILED', details?: string) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiServiceError(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets and retry.',
      503,
      'API_KEY_MISSING'
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeMimeType(mimeType: string): string {
  const lowered = mimeType.toLowerCase().trim();
  const mimeMap: Record<string, string> = {
    'audio/x-m4a': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/x-wav': 'audio/wav',
    'video/x-msvideo': 'video/avi',
    'video/quicktime': 'video/mov',
    'image/jpg': 'image/jpeg',
  };
  return mimeMap[lowered] || lowered;
}

const INTELLIGENCE_REPORT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reportTitle: {
      type: Type.STRING,
      description: 'Concise, descriptive title summarizing the subject of this multimodal intelligence report.',
    },
    executiveSummary: {
      type: Type.STRING,
      description:
        'A cohesive unified synthesis (2-4 clear paragraphs) integrating all provided modalities (text, images, audio, video) into one analytical assessment.',
    },
    modalitiesAnalyzed: {
      type: Type.ARRAY,
      description: 'One entry per provided input source summarizing what that specific source contributed.',
      items: {
        type: Type.OBJECT,
        properties: {
          modality: {
            type: Type.STRING,
            description: 'One of: text, image, audio, video.',
          },
          sourceLabel: {
            type: Type.STRING,
            description: 'The exact filename or "Text Prompt" identifying this input.',
          },
          summary: {
            type: Type.STRING,
            description: 'Concise summary of the core content extracted from this source.',
          },
        },
        required: ['modality', 'sourceLabel', 'summary'],
      },
    },
    observations: {
      type: Type.ARRAY,
      description:
        'Concrete, factual observations directly witnessed in the text, visuals, audio, or video. Grounded strictly in the provided inputs.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Short clear headline for the observation.',
          },
          detail: {
            type: Type.STRING,
            description: 'Detailed factual description of what was observed.',
          },
          sourceModality: {
            type: Type.STRING,
            description: 'Modality and filename/source where this was observed (e.g., "Image · blueprint.png").',
          },
          timestampOrLocation: {
            type: Type.STRING,
            description:
              'Specific timestamp (e.g. "00:14–00:28"), spatial area (e.g. "Upper-left foreground"), or text section reference; use "Overall" if general.',
          },
        },
        required: ['title', 'detail', 'sourceModality', 'timestampOrLocation'],
      },
    },
    importantDetails: {
      type: Type.ARRAY,
      description:
        'Extracted key facts, entities, text readouts, spoken statements, measurements, audio cues, or visual identifiers.',
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            description: 'Category such as Entity, Transcript, Visual Text, Acoustic Cue, Metric, Timeline, or Context.',
          },
          label: {
            type: Type.STRING,
            description: 'Name of the extracted detail.',
          },
          value: {
            type: Type.STRING,
            description: 'Exact extracted value, quote, or concrete description.',
          },
          significance: {
            type: Type.STRING,
            description: 'Why this detail matters to the overall analysis.',
          },
        },
        required: ['category', 'label', 'value', 'significance'],
      },
    },
    relationships: {
      type: Type.ARRAY,
      description:
        'Connections, correlations, corroborations, contradictions, or causal links identified across inputs or between elements within an input.',
      items: {
        type: Type.OBJECT,
        properties: {
          sourceA: {
            type: Type.STRING,
            description: 'First element or source involved in the relationship.',
          },
          sourceB: {
            type: Type.STRING,
            description: 'Second element or source involved in the relationship.',
          },
          connectionType: {
            type: Type.STRING,
            description:
              'Type of relationship (e.g., Corroboration, Contradiction, Temporal Sequence, Causal Link, Contextual Elaboration, Shared Entity).',
          },
          explanation: {
            type: Type.STRING,
            description: 'Clear explanation of how Source A and Source B connect based on the evidence.',
          },
        },
        required: ['sourceA', 'sourceB', 'connectionType', 'explanation'],
      },
    },
    uncertainties: {
      type: Type.ARRAY,
      description:
        'Ambiguities, obscured details, audio noise, missing context, unverified assumptions, or open questions that cannot be concluded with certainty.',
      items: {
        type: Type.OBJECT,
        properties: {
          topic: {
            type: Type.STRING,
            description: 'The specific aspect that is uncertain or incomplete.',
          },
          reason: {
            type: Type.STRING,
            description: 'Why this cannot be determined conclusively from the supplied inputs.',
          },
          impact: {
            type: Type.STRING,
            description: 'Must be exactly one of: Low, Moderate, High.',
          },
          recommendedVerification: {
            type: Type.STRING,
            description: 'Practical next step or additional evidence needed to resolve this uncertainty.',
          },
        },
        required: ['topic', 'reason', 'impact', 'recommendedVerification'],
      },
    },
    actionableTakeaways: {
      type: Type.ARRAY,
      description: 'Clear, grounded conclusions or recommended next actions based strictly on the analyzed inputs.',
      items: {
        type: Type.STRING,
      },
    },
  },
  required: [
    'reportTitle',
    'executiveSummary',
    'modalitiesAnalyzed',
    'observations',
    'importantDetails',
    'relationships',
    'uncertainties',
    'actionableTakeaways',
  ],
};

const SYSTEM_INSTRUCTION = `You are NEXUS AI, a rigorous multimodal intelligence analyst.
Your task is to analyze all provided inputs together — which may include text prompts, images, audio recordings, and video clips — and synthesize them into a single, accurate, structured intelligence report.

Analytical rules:
1. Ground every finding strictly in the provided inputs. Never fabricate facts, quotes, visual details, or audio content that are not present.
2. When multiple inputs or modalities are provided, explicitly cross-reference them: highlight where visual, spoken/audio, video, and text details corroborate, elaborate on, or contradict each other.
3. For audio and video inputs, pay close attention to spoken dialogue, tone, background acoustics, visual transitions, on-screen text, and timestamps where relevant.
4. For images, inspect composition, visible text (OCR), objects, layout, lighting/environment, and subtle indicators.
5. Clearly distinguish observed facts from interpretation. Whenever information is blurry, inaudible, off-frame, ambiguous, or missing context, document it transparently in the uncertainties section rather than guessing.
6. Write in clear, objective, human-readable analytical prose without jargon or filler. Respond exclusively using the requested JSON schema.`;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function classifyGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) {
    return err;
  }

  const rawMessage = err instanceof Error ? err.message : String(err);
  const statusMatch = rawMessage.match(/\b(400|401|403|404|413|429|500|502|503|504)\b/);
  const numericStatus =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : statusMatch
        ? Number(statusMatch[1])
        : 500;

  if (
    numericStatus === 401 ||
    numericStatus === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return new GeminiServiceError(
      'Authentication failed with the Gemini API. Please verify your API key in Settings > Secrets.',
      403,
      'GEMINI_AUTH_ERROR',
      rawMessage
    );
  }

  if (numericStatus === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return new GeminiServiceError(
      'Gemini API rate limit or quota exceeded. Wait a moment and retry, or check your quota in Settings > Secrets.',
      429,
      'GEMINI_QUOTA_EXCEEDED',
      rawMessage
    );
  }

  if (numericStatus === 404 || rawMessage.includes('NOT_FOUND')) {
    return new GeminiServiceError(
      'The configured Gemini model could not be reached. Please retry or check service availability.',
      404,
      'GEMINI_MODEL_NOT_FOUND',
      rawMessage
    );
  }

  if (numericStatus === 400 || rawMessage.includes('INVALID_ARGUMENT')) {
    return new GeminiServiceError(
      'One or more uploaded inputs could not be processed by Gemini. Verify that your media files are valid and not corrupted.',
      400,
      'GEMINI_INVALID_INPUT',
      rawMessage
    );
  }

  if (numericStatus === 413) {
    return new GeminiServiceError(
      'Combined input size exceeded the processing limit. Try uploading fewer or smaller media files.',
      413,
      'PAYLOAD_TOO_LARGE',
      rawMessage
    );
  }

  return new GeminiServiceError(
    'Multimodal analysis failed due to an upstream Gemini API error. Please try again.',
    numericStatus >= 400 && numericStatus < 600 ? numericStatus : 502,
    'GEMINI_UPSTREAM_ERROR',
    rawMessage
  );
}

async function waitForFileActive(ai: GoogleGenAI, fileName: string): Promise<string> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < FILE_POLL_TIMEOUT_MS) {
    const fileInfo = await ai.files.get({ name: fileName });
    if (fileInfo.state === 'ACTIVE') {
      if (!fileInfo.uri) {
        throw new GeminiServiceError('Uploaded media file did not return a valid URI.', 502, 'FILE_URI_MISSING');
      }
      return fileInfo.uri;
    }
    if (fileInfo.state === 'FAILED') {
      throw new GeminiServiceError(
        'Gemini could not process the uploaded media file. Ensure the file encoding is supported and not corrupted.',
        400,
        'FILE_PROCESSING_FAILED'
      );
    }
    await sleep(FILE_POLL_INTERVAL_MS);
  }
  throw new GeminiServiceError(
    'Timed out waiting for uploaded media to finish processing. Try a shorter or smaller file.',
    504,
    'FILE_PROCESSING_TIMEOUT'
  );
}

export async function runMultimodalAnalysis(params: MultimodalAnalyzeParams): Promise<IntelligenceReport> {
  const startedAt = Date.now();
  const ai = createGeminiClient();
  const uploadedRemoteFileNames: string[] = [];

  try {
    const parts: Part[] = [];
    const manifestLines: string[] = [];

    if (params.textInput.trim().length > 0) {
      manifestLines.push('- Text Input: Provided by user');
    }

    for (const file of params.files) {
      const normalizedMime = normalizeMimeType(file.mimeType);
      const label = `${file.modality.toUpperCase()} file "${file.originalName}" (${normalizedMime})`;
      manifestLines.push(`- ${label}`);

      parts.push({
        text: `[Input Source: ${label}]`,
      });

      if (file.size <= INLINE_THRESHOLD_BYTES) {
        const buffer = await fs.readFile(file.path);
        parts.push({
          inlineData: {
            mimeType: normalizedMime,
            data: buffer.toString('base64'),
          },
        });
      } else {
        const uploaded = await ai.files.upload({
          file: file.path,
          config: {
            mimeType: normalizedMime,
            displayName: file.originalName,
          },
        });

        if (!uploaded.name) {
          throw new GeminiServiceError(
            `Failed to stage "${file.originalName}" for multimodal analysis.`,
            502,
            'FILE_UPLOAD_FAILED'
          );
        }

        uploadedRemoteFileNames.push(uploaded.name);
        const activeUri =
          uploaded.state === 'ACTIVE' && uploaded.uri
            ? uploaded.uri
            : await waitForFileActive(ai, uploaded.name);

        parts.push({
          fileData: {
            fileUri: activeUri,
            mimeType: normalizedMime,
          },
        });
      }
    }

    const userPromptBlock = [
      'Analyze all attached inputs together and generate a unified NEXUS AI Intelligence Report.',
      '',
      'Input Manifest:',
      ...manifestLines,
      '',
      params.textInput.trim().length > 0
        ? `User Text Input / Questions / Context:\n"""\n${params.textInput.trim()}\n"""`
        : 'No text prompt was supplied. Perform a comprehensive multimodal intelligence analysis of all uploaded media, highlighting key observations, extracted details, cross-source relationships, and uncertainties.',
    ].join('\n');

    parts.push({ text: userPromptBlock });

    const thinkingLevel =
      params.analysisDepth === 'deep' ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM;

    let responseText: string | undefined;
    let lastError: unknown;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: MODEL_ID,
          contents: { parts },
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: INTELLIGENCE_REPORT_SCHEMA,
            thinkingConfig: {
              thinkingLevel,
            },
          },
        });
        responseText = response.text;
        lastError = undefined;
        break;
      } catch (err) {
        lastError = err;
        const classified = classifyGeminiError(err);
        const isTransient =
          classified.statusCode === 429 ||
          classified.statusCode === 500 ||
          classified.statusCode === 502 ||
          classified.statusCode === 503 ||
          classified.statusCode === 504;
        if (!isTransient || attempt === 2) {
          throw classified;
        }
        await sleep(800 * Math.pow(2, attempt));
      }
    }

    if (lastError) {
      throw classifyGeminiError(lastError);
    }

    if (!responseText || !responseText.trim()) {
      throw new GeminiServiceError(
        'Gemini returned an empty response. Try refining your inputs or re-running the analysis.',
        502,
        'EMPTY_RESPONSE'
      );
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(responseText.trim()) as Record<string, unknown>;
    } catch {
      throw new GeminiServiceError(
        'The AI response could not be parsed into a structured report. Please try running the analysis again.',
        502,
        'INVALID_JSON_OUTPUT'
      );
    }

    const imageCount = params.files.filter((f) => f.modality === 'image').length;
    const audioCount = params.files.filter((f) => f.modality === 'audio').length;
    const videoCount = params.files.filter((f) => f.modality === 'video').length;

    const validModalities = new Set<ModalityType>(['text', 'image', 'audio', 'video']);
    const validImpacts = new Set(['Low', 'Moderate', 'High']);

    const modalitiesAnalyzed = Array.isArray(parsed.modalitiesAnalyzed)
      ? parsed.modalitiesAnalyzed.map((item: Record<string, unknown>) => {
          const mod = String(item?.modality ?? 'text').toLowerCase() as ModalityType;
          return {
            modality: validModalities.has(mod) ? mod : 'text',
            sourceLabel: String(item?.sourceLabel ?? 'Source'),
            summary: String(item?.summary ?? ''),
          };
        })
      : [];

    const observations = Array.isArray(parsed.observations)
      ? parsed.observations.map((item: Record<string, unknown>) => ({
          title: String(item?.title ?? 'Observation'),
          detail: String(item?.detail ?? ''),
          sourceModality: String(item?.sourceModality ?? 'Input'),
          timestampOrLocation: String(item?.timestampOrLocation ?? 'Overall'),
        }))
      : [];

    const importantDetails = Array.isArray(parsed.importantDetails)
      ? parsed.importantDetails.map((item: Record<string, unknown>) => ({
          category: String(item?.category ?? 'Detail'),
          label: String(item?.label ?? ''),
          value: String(item?.value ?? ''),
          significance: String(item?.significance ?? ''),
        }))
      : [];

    const relationships = Array.isArray(parsed.relationships)
      ? parsed.relationships.map((item: Record<string, unknown>) => ({
          sourceA: String(item?.sourceA ?? ''),
          sourceB: String(item?.sourceB ?? ''),
          connectionType: String(item?.connectionType ?? 'Correlation'),
          explanation: String(item?.explanation ?? ''),
        }))
      : [];

    const uncertainties = Array.isArray(parsed.uncertainties)
      ? parsed.uncertainties.map((item: Record<string, unknown>) => {
          const rawImpact = String(item?.impact ?? 'Moderate');
          const impact = validImpacts.has(rawImpact)
            ? (rawImpact as 'Low' | 'Moderate' | 'High')
            : 'Moderate';
          return {
            topic: String(item?.topic ?? 'Unspecified Gap'),
            reason: String(item?.reason ?? ''),
            impact,
            recommendedVerification: String(item?.recommendedVerification ?? ''),
          };
        })
      : [];

    const actionableTakeaways = Array.isArray(parsed.actionableTakeaways)
      ? parsed.actionableTakeaways.map((entry) => String(entry)).filter(Boolean)
      : [];

    return {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      model: MODEL_ID,
      analysisDepth: params.analysisDepth,
      processingTimeMs: Date.now() - startedAt,
      inputSummary: {
        hasText: params.textInput.trim().length > 0,
        textLength: params.textInput.trim().length,
        imageCount,
        audioCount,
        videoCount,
        fileNames: params.files.map((f) => f.originalName),
      },
      reportTitle: String(parsed.reportTitle ?? 'Multimodal Intelligence Report'),
      executiveSummary: String(parsed.executiveSummary ?? ''),
      modalitiesAnalyzed,
      observations,
      importantDetails,
      relationships,
      uncertainties,
      actionableTakeaways,
    };
  } finally {
    // Clean up any large files uploaded to Gemini Files API
    await Promise.allSettled(
      uploadedRemoteFileNames.map((name) => ai.files.delete({ name }))
    );
  }
}
