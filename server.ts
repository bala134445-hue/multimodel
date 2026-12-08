import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import type { AnalysisDepth, ModalityType } from './src/types/intelligence.ts';
import {
  GeminiServiceError,
  runMultimodalAnalysis,
  type StagedUploadFile,
} from './server/gemini.ts';

const PORT = 3000;
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB per file
const MAX_FILES_PER_FIELD = 6;
const MAX_TOTAL_FILES = 12;
const MAX_TEXT_LENGTH = 50000;

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/gif',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/wav',
  'audio/x-wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/aiff',
  'audio/aac',
  'audio/ogg',
  'audio/flac',
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
]);

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/mpeg',
  'video/mov',
  'video/quicktime',
  'video/avi',
  'video/x-msvideo',
  'video/x-flv',
  'video/mpg',
  'video/webm',
  'video/wmv',
  'video/3gpp',
]);

const UPLOAD_DIR = path.join(os.tmpdir(), 'nexus-ai-uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
    cb(null, `${Date.now()}-${crypto.randomBytes(12).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_TOTAL_FILES,
    fieldSize: 2 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const mime = file.mimetype.toLowerCase();
    if (file.fieldname === 'images' && ALLOWED_IMAGE_MIMES.has(mime)) {
      return cb(null, true);
    }
    if (file.fieldname === 'audio' && ALLOWED_AUDIO_MIMES.has(mime)) {
      return cb(null, true);
    }
    if (file.fieldname === 'video' && ALLOWED_VIDEO_MIMES.has(mime)) {
      return cb(null, true);
    }
    return cb(
      new GeminiServiceError(
        `Unsupported file format "${file.mimetype}" for ${file.fieldname} upload ("${file.originalname}").`,
        400,
        'UNSUPPORTED_MEDIA_TYPE'
      )
    );
  },
});

const uploadFields = upload.fields([
  { name: 'images', maxCount: MAX_FILES_PER_FIELD },
  { name: 'audio', maxCount: MAX_FILES_PER_FIELD },
  { name: 'video', maxCount: MAX_FILES_PER_FIELD },
]);

async function cleanupFiles(files: Express.Multer.File[]): Promise<void> {
  await Promise.allSettled(
    files.map((f) => {
      const resolved = path.resolve(f.path);
      if (resolved.startsWith(UPLOAD_DIR + path.sep)) {
        return fsp.unlink(resolved);
      }
      return Promise.resolve();
    })
  );
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'NEXUS AI',
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/analyze', (req: Request, res: Response, next: NextFunction) => {
    uploadFields(req, res, (err: unknown) => {
      if (!err) {
        return next();
      }
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({
            error: 'One of the uploaded files exceeds the 50 MB per-file limit.',
            code: 'FILE_TOO_LARGE',
          });
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          return res.status(400).json({
            error: 'Too many files uploaded. Maximum 6 files per modality and 12 files total.',
            code: 'FILE_LIMIT_EXCEEDED',
          });
        }
        return res.status(400).json({
          error: `Upload validation failed: ${err.message}`,
          code: 'UPLOAD_ERROR',
        });
      }
      if (err instanceof GeminiServiceError) {
        return res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
      }
      return res.status(400).json({
        error: 'Failed to process uploaded files.',
        code: 'UPLOAD_ERROR',
      });
    });
  }, async (req: Request, res: Response) => {
    const fileMap = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
    const allUploadedFiles: Express.Multer.File[] = [
      ...(fileMap.images ?? []),
      ...(fileMap.audio ?? []),
      ...(fileMap.video ?? []),
    ];

    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
      const textInput = rawText.trim();
      const rawDepth = typeof req.body?.analysisDepth === 'string' ? req.body.analysisDepth : 'deep';
      const analysisDepth: AnalysisDepth = rawDepth === 'standard' ? 'standard' : 'deep';

      if (textInput.length > MAX_TEXT_LENGTH) {
        return res.status(400).json({
          error: `Text input exceeds the maximum allowed length of ${MAX_TEXT_LENGTH.toLocaleString()} characters.`,
          code: 'TEXT_TOO_LONG',
        });
      }

      if (textInput.length === 0 && allUploadedFiles.length === 0) {
        return res.status(400).json({
          error: 'Provide at least one input (text, image, audio, or video) before running analysis.',
          code: 'EMPTY_INPUT',
        });
      }

      const toStaged = (
        list: Express.Multer.File[] | undefined,
        modality: Exclude<ModalityType, 'text'>
      ): StagedUploadFile[] =>
        (list ?? []).map((f) => ({
          path: f.path,
          originalName: f.originalname.slice(0, 200),
          mimeType: f.mimetype,
          size: f.size,
          modality,
        }));

      const stagedFiles: StagedUploadFile[] = [
        ...toStaged(fileMap.images, 'image'),
        ...toStaged(fileMap.audio, 'audio'),
        ...toStaged(fileMap.video, 'video'),
      ];

      const report = await runMultimodalAnalysis({
        textInput,
        files: stagedFiles,
        analysisDepth,
      });

      return res.status(200).json(report);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        return res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
          details: err.details,
        });
      }
      const message = err instanceof Error ? err.message : 'Unexpected server error during multimodal analysis.';
      return res.status(500).json({
        error: message,
        code: 'INTERNAL_SERVER_ERROR',
      });
    } finally {
      await cleanupFiles(allUploadedFiles);
    }
  });

  // Return clean JSON 404 for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXUS AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NEXUS AI server:', err);
  process.exit(1);
});
