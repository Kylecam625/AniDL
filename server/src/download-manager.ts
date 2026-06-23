import { EventEmitter } from 'node:events';
import { spawn, type ChildProcessByStdio } from 'node:child_process';
import type { Readable } from 'node:stream';
import path from 'node:path';
import type { AppStore } from './store.js';
import type { DownloadJob, DownloadRequest, HistoryItem, JobStatus } from './types.js';
import type { Toolchain } from './toolchain.js';
import type { YtDlpService } from './ytdlp.js';
import { log } from './logger.js';
import { clamp, ensureDirectory, newId, safeNumber, sanitizeError, splitLines, validateYouTubeUrl } from './utils.js';

const TERMINAL_STATUSES = new Set<JobStatus>(['completed', 'failed', 'cancelled']);

function humanDownloadError(lines: string[], code: number | null): string {
  const text = lines.join(' ').replace(/\x1b\[[0-9;]*m/g, ' ').replace(/\s+/g, ' ').trim();
  const lower = text.toLowerCase();
  if (lower.includes('sign in to confirm') || lower.includes('not a bot')) {
    return 'YouTube requested account verification. Try a public video or wait before retrying.';
  }
  if (lower.includes('requested format is not available')) {
    return 'That quality is no longer available. Analyze the link again and choose another quality.';
  }
  if (lower.includes('no space left')) return 'The destination drive does not have enough free space.';
  if (lower.includes('permission denied')) return 'AniDL does not have permission to write to the selected download folder.';
  const match = text.match(/ERROR:\s*(.+?)(?=(?:WARNING:|ERROR:|$))/i);
  return match?.[1]?.trim().slice(0, 600) || `Download failed${code == null ? '' : ` (exit code ${code})`}.`;
}

function qualityEstimate(metadata: Awaited<ReturnType<YtDlpService['analyze']>>, request: DownloadRequest): number | null {
  if (request.mode === 'audio') return metadata.estimatedAudioBytes;
  if (request.quality === 'best') return metadata.qualities.at(-1)?.estimatedBytes ?? null;
  return metadata.qualities.find(option => option.height === request.quality)?.estimatedBytes ?? null;
}

export class DownloadManager extends EventEmitter {
  private readonly jobs = new Map<string, DownloadJob>();
  private readonly processes = new Map<string, ChildProcessByStdio<null, Readable, Readable>>();
  private readonly cancelled = new Set<string>();
  private draining = false;

  constructor(
    private readonly store: AppStore,
    private readonly toolchain: Toolchain,
    private readonly ytDlp: YtDlpService
  ) {
    super();
  }

  listJobs(): DownloadJob[] {
    return [...this.jobs.values()]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map(job => ({ ...job, speedHistory: [...job.speedHistory] }));
  }

  getActiveSpeed(): number {
    return [...this.jobs.values()]
      .filter(job => job.status === 'downloading')
      .reduce((sum, job) => sum + job.speedBytesPerSecond, 0);
  }

  getCounts(): { active: number; queued: number } {
    const values = [...this.jobs.values()];
    return {
      active: values.filter(job => ['downloading', 'processing', 'paused'].includes(job.status)).length,
      queued: values.filter(job => job.status === 'queued').length
    };
  }

  private changed(): void {
    this.emit('change', this.listJobs());
  }

  async enqueue(input: DownloadRequest): Promise<DownloadJob> {
    const request: DownloadRequest = {
      url: validateYouTubeUrl(input.url),
      mode: input.mode === 'audio' ? 'audio' : 'video',
      quality: input.quality === 'best' ? 'best' : Math.max(144, Math.round(Number(input.quality))),
      audioFormat: ['mp3', 'm4a', 'opus'].includes(input.audioFormat) ? input.audioFormat : 'mp3'
    };

    const metadata = await this.ytDlp.analyze(request.url);
    if (request.mode === 'video' && request.quality !== 'best' && !metadata.qualities.some(item => item.height === request.quality)) {
      throw new Error('The selected quality is not available for this video.');
    }

    const now = new Date().toISOString();
    const totalBytes = qualityEstimate(metadata, request);
    const job: DownloadJob = {
      id: newId('dl'),
      url: request.url,
      videoId: metadata.id,
      title: metadata.title,
      channel: metadata.channel,
      thumbnail: metadata.thumbnail,
      mode: request.mode,
      quality: request.quality,
      audioFormat: request.audioFormat,
      status: 'queued',
      progress: 0,
      downloadedBytes: 0,
      totalBytes,
      speedBytesPerSecond: 0,
      etaSeconds: null,
      filePath: null,
      error: null,
      createdAt: now,
      startedAt: null,
      completedAt: null,
      speedHistory: []
    };

    this.jobs.set(job.id, job);
    this.changed();
    void log('INFO', `Queued ${job.mode} download ${job.id}: ${job.title}`);
    void this.drain();
    return { ...job };
  }

  async pause(id: string): Promise<DownloadJob> {
    const job = this.requireJob(id);
    if (job.status !== 'downloading' && job.status !== 'processing') throw new Error('Only an active download can be paused.');
    if (process.platform === 'win32') throw new Error('Process pausing is unavailable on Windows. Cancel the download instead.');
    const child = this.processes.get(id);
    if (!child || !child.kill('SIGSTOP')) throw new Error('The download process could not be paused.');
    job.status = 'paused';
    job.speedBytesPerSecond = 0;
    this.changed();
    return { ...job };
  }

  async resume(id: string): Promise<DownloadJob> {
    const job = this.requireJob(id);
    if (job.status !== 'paused') throw new Error('That download is not paused.');
    const child = this.processes.get(id);
    if (!child || !child.kill('SIGCONT')) throw new Error('The download process could not be resumed.');
    job.status = 'downloading';
    this.changed();
    return { ...job };
  }

  async cancel(id: string): Promise<DownloadJob> {
    const job = this.requireJob(id);
    if (TERMINAL_STATUSES.has(job.status)) return { ...job };
    this.cancelled.add(id);

    const child = this.processes.get(id);
    if (child) {
      child.kill('SIGTERM');
      setTimeout(() => {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      }, 2_000).unref();
    } else {
      job.status = 'cancelled';
      job.completedAt = new Date().toISOString();
      this.changed();
      void this.drain();
    }
    return { ...job };
  }

  clearFinished(): void {
    for (const [id, job] of this.jobs) {
      if (TERMINAL_STATUSES.has(job.status)) this.jobs.delete(id);
    }
    this.changed();
  }

  async shutdown(): Promise<void> {
    for (const [id, child] of this.processes) {
      this.cancelled.add(id);
      child.kill('SIGTERM');
    }
  }

  private requireJob(id: string): DownloadJob {
    const job = this.jobs.get(id);
    if (!job) throw new Error('Download job not found.');
    return job;
  }

  private async drain(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      const hasActive = [...this.jobs.values()].some(job => ['downloading', 'processing', 'paused'].includes(job.status));
      if (hasActive) return;
      const next = [...this.jobs.values()]
        .filter(job => job.status === 'queued')
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))[0];
      if (next) {
        try {
          await this.run(next);
        } catch (error) {
          next.status = 'failed';
          next.error = sanitizeError(error);
          next.completedAt = new Date().toISOString();
          next.speedBytesPerSecond = 0;
          next.etaSeconds = null;
          this.changed();
          void log('ERROR', `${next.id} could not start: ${next.error}`);
          setTimeout(() => void this.drain(), 50).unref();
        }
      }
    } finally {
      this.draining = false;
    }
  }

  private buildArgs(job: DownloadJob, ffmpegPath: string): string[] {
    const settings = this.store.settings;
    const tempDirectory = path.join(settings.downloadDirectory, '.anidl-temp');
    const fragments = settings.highSpeed ? settings.concurrentFragments : Math.min(4, settings.concurrentFragments);
    const args = [
      '--ignore-config',
      '--no-playlist',
      '--newline',
      '--no-colors',
      '--progress',
      '--progress-delta', '0.25',
      '--progress-template', 'download:ANIDL_PROGRESS:%(progress)j',
      '--progress-template', 'postprocess:ANIDL_POST:%(progress)j',
      '--print', 'after_move:ANIDL_FILE:%(filepath)s',
      '--paths', settings.downloadDirectory,
      '--paths', `temp:${tempDirectory}`,
      '--output', settings.filenameTemplate,
      '--windows-filenames',
      '--trim-filenames', '180',
      '--no-mtime',
      '--continue',
      '--no-overwrites',
      '--socket-timeout', '30',
      '--retries', '10',
      '--fragment-retries', '10',
      '--retry-sleep', 'fragment:exp=1:8',
      '--concurrent-fragments', String(fragments),
      '--throttled-rate', '100K',
      '--js-runtimes', `node:${process.execPath}`,
      '--ffmpeg-location', ffmpegPath
    ];

    if (settings.embedMetadata) args.push('--embed-metadata', '--embed-chapters');

    if (job.mode === 'audio') {
      args.push(
        '--format', 'ba[ext=m4a]/ba/b',
        '--extract-audio',
        '--audio-format', job.audioFormat,
        '--audio-quality', '0'
      );
    } else {
      const cap = job.quality === 'best' ? '' : `[height<=${job.quality}]`;
      const selector = job.quality === 'best'
        ? 'bv*[ext=mp4]+ba[ext=m4a]/bv*+ba/b[ext=mp4]/b'
        : `bv*${cap}[ext=mp4]+ba[ext=m4a]/bv*${cap}+ba/b${cap}[ext=mp4]/b${cap}`;
      args.push(
        '--format', selector,
        '--merge-output-format', 'mp4',
        '--remux-video', 'mp4'
      );
    }

    args.push(job.url);
    return args;
  }

  private async run(job: DownloadJob): Promise<void> {
    const health = await this.toolchain.inspect(true);
    if (!health.ytDlpPath || !health.ytDlpReady) {
      job.status = 'failed';
      job.error = 'yt-dlp is not installed. Run npm run setup.';
      job.completedAt = new Date().toISOString();
      this.changed();
      setTimeout(() => void this.drain(), 50).unref();
      return;
    }
    if (!health.ffmpegPath || !health.ffmpegReady) {
      job.status = 'failed';
      job.error = 'FFmpeg is not available. Re-run npm install.';
      job.completedAt = new Date().toISOString();
      this.changed();
      setTimeout(() => void this.drain(), 50).unref();
      return;
    }

    await ensureDirectory(this.store.settings.downloadDirectory);
    await ensureDirectory(path.join(this.store.settings.downloadDirectory, '.anidl-temp'));

    job.status = 'downloading';
    job.startedAt = new Date().toISOString();
    job.error = null;
    this.changed();

    const args = this.buildArgs(job, health.ffmpegPath);
    await log('INFO', `Starting ${job.id} with ${this.store.settings.concurrentFragments} fragment connections.`);

    const child = spawn(health.ytDlpPath, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      env: { ...process.env, NO_COLOR: '1' }
    });
    this.processes.set(job.id, child);

    let stdoutBuffer = '';
    let stderrBuffer = '';
    const errorLines: string[] = [];

    const handleProgress = (payload: string) => {
      try {
        const progress = JSON.parse(payload) as Record<string, unknown>;
        const downloaded = safeNumber(progress.downloaded_bytes, job.downloadedBytes);
        const total = safeNumber(progress.total_bytes ?? progress.total_bytes_estimate, job.totalBytes ?? 0) || null;
        const speed = safeNumber(progress.speed, 0);
        const etaRaw = safeNumber(progress.eta, -1);
        const status = String(progress.status ?? 'downloading');
        const percentFromText = safeNumber(String(progress._percent_str ?? '').replace('%', '').trim(), 0);
        const percent = total && total > 0 ? downloaded / total * 100 : percentFromText;

        job.downloadedBytes = Math.max(job.downloadedBytes, downloaded);
        job.totalBytes = total ?? job.totalBytes;
        job.speedBytesPerSecond = Math.max(0, speed);
        job.etaSeconds = etaRaw >= 0 ? etaRaw : null;
        job.progress = clamp(percent, 0, status === 'finished' ? 99.4 : 99.2);
        if (status === 'finished') {
          job.status = 'processing';
          job.speedBytesPerSecond = 0;
          job.etaSeconds = null;
          job.progress = Math.max(job.progress, 99.2);
        } else if (job.status !== 'paused') {
          job.status = 'downloading';
        }
        job.speedHistory.push(job.speedBytesPerSecond);
        if (job.speedHistory.length > 48) job.speedHistory.shift();
        this.changed();
      } catch {
        // Ignore malformed progress lines while preserving the download.
      }
    };

    const handleStdoutLine = (line: string) => {
      if (line.startsWith('ANIDL_PROGRESS:')) {
        handleProgress(line.slice('ANIDL_PROGRESS:'.length));
      } else if (line.startsWith('ANIDL_POST:')) {
        if (job.status !== 'paused') job.status = 'processing';
        job.progress = Math.max(job.progress, 99.3);
        job.speedBytesPerSecond = 0;
        job.etaSeconds = null;
        this.changed();
      } else if (line.startsWith('ANIDL_FILE:')) {
        job.filePath = line.slice('ANIDL_FILE:'.length).trim();
      }
    };

    const handleStderrLine = (line: string) => {
      const clean = line.trim();
      if (!clean) return;
      errorLines.push(clean);
      if (errorLines.length > 60) errorLines.shift();
      if (/ERROR:|WARNING:/i.test(clean)) void log(/ERROR:/i.test(clean) ? 'ERROR' : 'WARN', `${job.id}: ${clean}`);
    };

    child.stdout.on('data', chunk => {
      stdoutBuffer += chunk.toString();
      stdoutBuffer = splitLines(stdoutBuffer, handleStdoutLine);
    });
    child.stderr.on('data', chunk => {
      stderrBuffer += chunk.toString();
      stderrBuffer = splitLines(stderrBuffer, handleStderrLine);
    });

    child.on('error', error => {
      errorLines.push(sanitizeError(error));
    });

    child.on('close', code => {
      if (stdoutBuffer.trim()) handleStdoutLine(stdoutBuffer.trim());
      if (stderrBuffer.trim()) handleStderrLine(stderrBuffer.trim());
      this.processes.delete(job.id);
      const wasCancelled = this.cancelled.delete(job.id);
      job.speedBytesPerSecond = 0;
      job.etaSeconds = null;
      job.completedAt = new Date().toISOString();

      if (wasCancelled) {
        job.status = 'cancelled';
        job.error = null;
        void log('INFO', `Cancelled ${job.id}.`);
      } else if (code === 0) {
        job.status = 'completed';
        job.progress = 100;
        job.downloadedBytes = job.totalBytes ?? job.downloadedBytes;
        const filePath = job.filePath ?? this.store.settings.downloadDirectory;
        const historyItem: HistoryItem = {
          id: job.id,
          videoId: job.videoId,
          title: job.title,
          channel: job.channel,
          thumbnail: job.thumbnail,
          mode: job.mode,
          quality: job.quality,
          audioFormat: job.audioFormat,
          filePath,
          bytes: (job.totalBytes ?? job.downloadedBytes) || null,
          completedAt: job.completedAt
        };
        void this.store.addHistory(historyItem).then(() => this.emit('history', this.store.history));
        void log('INFO', `Completed ${job.id}: ${filePath}`);
      } else {
        job.status = 'failed';
        job.error = humanDownloadError(errorLines, code);
        void log('ERROR', `${job.id} failed: ${job.error}`);
      }

      this.changed();
      setTimeout(() => void this.drain(), 50).unref();
    });
  }
}
