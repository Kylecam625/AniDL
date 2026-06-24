import OpenAI from 'openai';
import type { Express, NextFunction, Request, Response } from 'express';
import { createReadStream } from 'node:fs';
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import { EventEmitter } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AppStore } from './store.js';
import type {
  CaptionSegment,
  CaptionSource,
  CaptionStatus,
  CaptionTrack,
  CaptionWord,
  HistoryItem
} from './types.js';
import { CAPTIONS_DIR } from './paths.js';
import { ensureDirectory, readJson, runCommand, sanitizeError, writeJsonAtomic } from './utils.js';

const WHISPER_MODEL = 'whisper-1' as const;
const CHUNK_SECONDS = 600;
const MAX_UPLOAD_BYTES = 24 * 1024 * 1024;

export interface VerboseTranscriptionWord {
  word?: string;
  text?: string;
  start?: number;
  end?: number;
}

export interface VerboseTranscriptionSegment {
  id?: number;
  start?: number;
  end?: number;
  text?: string;
}

export interface VerboseTranscriptionResult {
  text?: string;
  language?: string;
  duration?: number;
  words?: VerboseTranscriptionWord[];
  segments?: VerboseTranscriptionSegment[];
}

export interface TranscriptionChunk {
  offsetSeconds: number;
  result: VerboseTranscriptionResult;
}

export interface MergedTranscription {
  text: string;
  durationSeconds: number;
  language?: string;
  words: CaptionWord[];
  segments: CaptionSegment[];
}

interface AudioChunk {
  filePath: string;
  offsetSeconds: number;
}

interface CaptionJob {
  progress: number;
  promise: Promise<CaptionTrack>;
}

export interface CaptionTranscriber {
  transcribe(filePath: string): Promise<VerboseTranscriptionResult>;
}

interface CaptionServiceOptions {
  store: Pick<AppStore, 'history'>;
  cache?: CaptionCache;
  ffmpegPath: () => Promise<string | null>;
  env?: NodeJS.ProcessEnv | Record<string, string | undefined>;
  transcriberFactory?: (env: NodeJS.ProcessEnv | Record<string, string | undefined>) => CaptionTranscriber;
}

function captionFileName(id: string): string {
  return `${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
}

function roundTime(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function isFiniteTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function segmentContainsWord(segment: CaptionSegment, word: CaptionWord): boolean {
  return word.end > segment.start && word.start < segment.end;
}

function findHistoryItem(store: Pick<AppStore, 'history'>, id: string): HistoryItem {
  const item = store.history.find(entry => entry.id === id);
  if (!item) throw new Error('That media item is not in AniDL history.');
  if (item.mode !== 'video') throw new Error('Captions are available for video downloads only.');
  return item;
}

export function mergeVerboseTranscriptionChunks(chunks: TranscriptionChunk[]): MergedTranscription {
  const words: CaptionWord[] = [];
  const segments: CaptionSegment[] = [];
  const textParts: string[] = [];
  let durationSeconds = 0;
  let language: string | undefined;

  chunks.forEach((chunk, chunkIndex) => {
    const chunkWords: CaptionWord[] = [];
    const text = chunk.result.text?.trim();
    if (text) textParts.push(text);
    language ??= chunk.result.language;

    for (const word of chunk.result.words ?? []) {
      const rawText = String(word.word ?? word.text ?? '').trim();
      if (!rawText || !isFiniteTimestamp(word.start) || !isFiniteTimestamp(word.end) || word.end <= word.start) continue;

      const captionWord = {
        text: rawText,
        start: roundTime(chunk.offsetSeconds + word.start),
        end: roundTime(chunk.offsetSeconds + word.end)
      };
      chunkWords.push(captionWord);
      words.push(captionWord);
      durationSeconds = Math.max(durationSeconds, captionWord.end);
    }

    for (const [segmentIndex, segment] of (chunk.result.segments ?? []).entries()) {
      if (!isFiniteTimestamp(segment.start) || !isFiniteTimestamp(segment.end) || segment.end <= segment.start) continue;
      const start = roundTime(chunk.offsetSeconds + segment.start);
      const end = roundTime(chunk.offsetSeconds + segment.end);
      const captionSegment: CaptionSegment = {
        id: segments.length,
        start,
        end,
        text: String(segment.text ?? '').trim(),
        words: []
      };
      captionSegment.words = chunkWords.filter(word => segmentContainsWord(captionSegment, word));
      if (!captionSegment.text) captionSegment.text = captionSegment.words.map(word => word.text).join(' ');
      if (!captionSegment.text) captionSegment.text = `Caption ${chunkIndex + 1}.${segmentIndex + 1}`;
      segments.push(captionSegment);
      durationSeconds = Math.max(durationSeconds, end);
    }
  });

  if (segments.length === 0 && words.length > 0) {
    segments.push({
      id: 0,
      start: words[0]?.start ?? 0,
      end: words.at(-1)?.end ?? 0,
      text: words.map(word => word.text).join(' '),
      words: [...words]
    });
  }

  return {
    text: textParts.join(' ').replace(/\s+/g, ' ').trim(),
    durationSeconds: roundTime(durationSeconds),
    language,
    words,
    segments
  };
}

export function isCaptionTrackFresh(track: CaptionTrack, item: HistoryItem, source: CaptionSource): boolean {
  return track.historyId === item.id
    && track.model === WHISPER_MODEL
    && path.resolve(track.source.filePath) === path.resolve(item.filePath)
    && track.source.size === source.size
    && track.source.mtimeMs === source.mtimeMs;
}

async function captionSourceFor(item: HistoryItem): Promise<CaptionSource> {
  const filePath = path.resolve(item.filePath);
  const info = await stat(filePath);
  if (!info.isFile()) throw new Error('The downloaded media file no longer exists.');
  return {
    filePath,
    size: info.size,
    mtimeMs: Math.round(info.mtimeMs)
  };
}

export class CaptionCache {
  constructor(private readonly directory = CAPTIONS_DIR) {}

  pathFor(id: string): string {
    return path.join(this.directory, captionFileName(id));
  }

  async readFresh(item: HistoryItem, source: CaptionSource): Promise<CaptionTrack | null> {
    const track = await readJson<CaptionTrack | null>(this.pathFor(item.id), null);
    if (!track || !isCaptionTrackFresh(track, item, source)) return null;
    return track;
  }

  async write(track: CaptionTrack): Promise<void> {
    await writeJsonAtomic(this.pathFor(track.historyId), track);
  }

  async delete(id: string): Promise<void> {
    await rm(this.pathFor(id), { force: true });
  }
}

export function createOpenAiWhisperTranscriber(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): CaptionTranscriber {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is required to generate Whisper captions.');
  }

  const client = new OpenAI({ apiKey });
  return {
    async transcribe(filePath: string): Promise<VerboseTranscriptionResult> {
      return await client.audio.transcriptions.create({
        file: createReadStream(filePath),
        model: WHISPER_MODEL,
        response_format: 'verbose_json',
        timestamp_granularities: ['word', 'segment']
      }) as VerboseTranscriptionResult;
    }
  };
}

export class CaptionService extends EventEmitter {
  private readonly cache: CaptionCache;
  private readonly env: NodeJS.ProcessEnv | Record<string, string | undefined>;
  private readonly transcriberFactory: (env: NodeJS.ProcessEnv | Record<string, string | undefined>) => CaptionTranscriber;
  private readonly jobs = new Map<string, CaptionJob>();
  private readonly failures = new Map<string, string>();

  constructor(private readonly options: CaptionServiceOptions) {
    super();
    this.cache = options.cache ?? new CaptionCache();
    this.env = options.env ?? process.env;
    this.transcriberFactory = options.transcriberFactory ?? createOpenAiWhisperTranscriber;
  }

  async getStatus(id: string): Promise<CaptionStatus> {
    const item = findHistoryItem(this.options.store, id);
    const job = this.jobs.get(item.id);
    if (job) return { id: item.id, status: 'generating', progress: job.progress };

    const source = await captionSourceFor(item);
    const track = await this.cache.readFresh(item, source);
    if (track) return { id: item.id, status: 'ready', track };

    const error = this.failures.get(item.id);
    if (error) return { id: item.id, status: 'failed', error };

    return { id: item.id, status: 'missing' };
  }

  async start(id: string): Promise<CaptionStatus> {
    const item = findHistoryItem(this.options.store, id);
    const existing = await this.getStatus(item.id);
    if (existing.status === 'ready' || existing.status === 'generating') return existing;

    let transcriber: CaptionTranscriber;
    try {
      transcriber = this.transcriberFactory(this.env);
    } catch (error) {
      const status = this.fail(item.id, error);
      this.emitStatus(status);
      return status;
    }

    this.failures.delete(item.id);
    const promise = this.generate(item, transcriber);
    this.jobs.set(item.id, { progress: 0, promise });
    const status: CaptionStatus = { id: item.id, status: 'generating', progress: 0 };
    this.emitStatus(status);

    promise.catch(() => {
      // The failure has already been captured and broadcast by generate().
    });

    return status;
  }

  async delete(id: string): Promise<CaptionStatus> {
    const item = findHistoryItem(this.options.store, id);
    await this.cache.delete(item.id);
    this.failures.delete(item.id);
    const status: CaptionStatus = { id: item.id, status: 'missing' };
    this.emitStatus(status);
    return status;
  }

  private async generate(item: HistoryItem, transcriber: CaptionTranscriber): Promise<CaptionTrack> {
    let tempRoot: string | null = null;
    try {
      const source = await captionSourceFor(item);
      const cached = await this.cache.readFresh(item, source);
      if (cached) {
        const ready: CaptionStatus = { id: item.id, status: 'ready', track: cached };
        this.emitStatus(ready);
        return cached;
      }

      tempRoot = await mkdtemp(path.join(tmpdir(), 'anidl-captions-'));
      this.updateProgress(item.id, 0.08);
      const chunks = await this.extractAudioChunks(item.filePath, tempRoot);
      this.updateProgress(item.id, 0.18);

      const results: TranscriptionChunk[] = [];
      for (const [index, chunk] of chunks.entries()) {
        const result = await transcriber.transcribe(chunk.filePath);
        results.push({ offsetSeconds: chunk.offsetSeconds, result });
        this.updateProgress(item.id, 0.18 + ((index + 1) / chunks.length) * 0.72);
      }

      const merged = mergeVerboseTranscriptionChunks(results);
      const track: CaptionTrack = {
        id: item.id,
        historyId: item.id,
        model: WHISPER_MODEL,
        generatedAt: new Date().toISOString(),
        durationSeconds: merged.durationSeconds,
        language: merged.language,
        text: merged.text,
        segments: merged.segments,
        words: merged.words,
        source
      };
      await this.cache.write(track);
      const status: CaptionStatus = { id: item.id, status: 'ready', track };
      this.emitStatus(status);
      return track;
    } catch (error) {
      const status = this.fail(item.id, error);
      this.emitStatus(status);
      throw error;
    } finally {
      this.jobs.delete(item.id);
      if (tempRoot) await rm(tempRoot, { recursive: true, force: true });
    }
  }

  private async extractAudioChunks(filePath: string, tempRoot: string): Promise<AudioChunk[]> {
    const ffmpegPath = await this.options.ffmpegPath();
    if (!ffmpegPath) throw new Error('FFmpeg is required to extract audio for captions.');

    await ensureDirectory(tempRoot);
    const outputPattern = path.join(tempRoot, 'chunk-%03d.mp3');
    const result = await runCommand(ffmpegPath, [
      '-hide_banner',
      '-y',
      '-i', filePath,
      '-vn',
      '-ac', '1',
      '-ar', '16000',
      '-b:a', '64k',
      '-f', 'segment',
      '-segment_time', String(CHUNK_SECONDS),
      '-reset_timestamps', '1',
      outputPattern
    ], {
      timeoutMs: 30 * 60_000,
      maxOutputBytes: 4 * 1024 * 1024
    });

    if (result.code !== 0) {
      const detail = result.stderr.split(/\r?\n/).map(line => line.trim()).find(Boolean);
      throw new Error(`FFmpeg could not extract audio for captions${detail ? `: ${detail}` : '.'}`);
    }

    const files = (await readdir(tempRoot))
      .filter(file => /^chunk-\d+\.mp3$/i.test(file))
      .sort();
    const chunks: AudioChunk[] = [];

    for (const [index, file] of files.entries()) {
      const chunkPath = path.join(tempRoot, file);
      const info = await stat(chunkPath);
      if (!info.isFile() || info.size === 0) continue;
      if (info.size > MAX_UPLOAD_BYTES) {
        throw new Error('A caption audio chunk exceeded OpenAI upload limit.');
      }
      chunks.push({ filePath: chunkPath, offsetSeconds: index * CHUNK_SECONDS });
    }

    if (chunks.length === 0) throw new Error('FFmpeg did not produce any caption audio chunks.');
    return chunks;
  }

  private updateProgress(id: string, progress: number): void {
    const job = this.jobs.get(id);
    if (job) job.progress = Math.max(job.progress, Math.min(0.99, progress));
    this.emitStatus({ id, status: 'generating', progress: Math.min(0.99, progress) });
  }

  private fail(id: string, error: unknown): CaptionStatus {
    const message = sanitizeError(error);
    this.failures.set(id, message);
    return { id, status: 'failed', error: message };
  }

  private emitStatus(status: CaptionStatus): void {
    this.emit('status', status);
  }
}

function handleRoute(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void fn(req, res).catch(next);
  };
}

export function registerCaptionRoutes(app: Express, service: CaptionService): void {
  app.get('/api/captions/:id', handleRoute(async (req, res) => {
    res.json(await service.getStatus(String(req.params.id)));
  }));

  app.post('/api/captions/:id', handleRoute(async (req, res) => {
    res.status(202).json(await service.start(String(req.params.id)));
  }));

  app.delete('/api/captions/:id', handleRoute(async (req, res) => {
    res.json(await service.delete(String(req.params.id)));
  }));
}
