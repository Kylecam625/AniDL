import { access } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { ToolHealth } from './types.js';
import { LOCAL_YTDLP_PATH } from './paths.js';
import { fileExists, runCommand } from './utils.js';

let bundledFfmpegPath: string | null = null;
try {
  const module = await import('ffmpeg-static');
  bundledFfmpegPath = typeof module.default === 'string' ? module.default : null;
} catch {
  // ffmpeg-static is optional. AniDL also supports a system FFmpeg installation.
}

async function findOnPath(command: string): Promise<string | null> {
  const locator = process.platform === 'win32' ? 'where' : 'which';
  try {
    const result = await runCommand(locator, [command], { timeoutMs: 5_000, maxOutputBytes: 64_000 });
    if (result.code !== 0) return null;
    return result.stdout.split(/\r?\n/).map(line => line.trim()).find(Boolean) ?? null;
  } catch {
    return null;
  }
}

async function versionOf(command: string, args: string[], timeoutMs = 15_000): Promise<string | null> {
  try {
    const result = await runCommand(command, args, { timeoutMs, maxOutputBytes: 1_000_000 });
    if (result.code !== 0) return null;
    return result.stdout.split(/\r?\n/).map(line => line.trim()).find(Boolean) ?? null;
  } catch {
    return null;
  }
}

export class Toolchain {
  private health: ToolHealth | null = null;
  private healthAt = 0;
  private pendingInspect: Promise<ToolHealth> | null = null;

  async getYtDlpPath(): Promise<string | null> {
    const configured = process.env.YTDLP_PATH?.trim();
    if (configured && await fileExists(configured)) return configured;
    if (await fileExists(LOCAL_YTDLP_PATH)) return LOCAL_YTDLP_PATH;
    return findOnPath(process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
  }

  async getFfmpegPath(): Promise<string | null> {
    const configured = process.env.FFMPEG_PATH?.trim();
    if (configured && await fileExists(configured)) return configured;
    if (bundledFfmpegPath && await fileExists(bundledFfmpegPath)) return bundledFfmpegPath;
    return findOnPath(process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
  }

  async inspect(force = false): Promise<ToolHealth> {
    if (!force && this.health) {
      const cacheMs = this.health.ready ? 30_000 : 1_000;
      if (Date.now() - this.healthAt < cacheMs) return this.health;
    }

    if (this.pendingInspect) return this.pendingInspect;

    this.pendingInspect = this.inspectNow().finally(() => {
      this.pendingInspect = null;
    });
    return this.pendingInspect;
  }

  private async inspectNow(): Promise<ToolHealth> {
    const [ytDlpPath, ffmpegPath] = await Promise.all([this.getYtDlpPath(), this.getFfmpegPath()]);
    const [ytDlpVersion, ffmpegVersionLine] = await Promise.all([
      ytDlpPath ? versionOf(ytDlpPath, ['--version'], 30_000) : Promise.resolve(null),
      ffmpegPath ? versionOf(ffmpegPath, ['-version']) : Promise.resolve(null)
    ]);

    const ytDlpReady = Boolean(ytDlpPath && ytDlpVersion);
    const ffmpegReady = Boolean(ffmpegPath && ffmpegVersionLine);
    const ready = ytDlpReady && ffmpegReady;

    this.health = {
      ready,
      ytDlpReady,
      ytDlpVersion,
      ytDlpPath,
      ffmpegReady,
      ffmpegVersion: ffmpegVersionLine?.match(/ffmpeg version\s+([^\s]+)/i)?.[1] ?? ffmpegVersionLine,
      ffmpegPath,
      nodeVersion: process.version,
      localOnly: true,
      message: ready
        ? 'Everything is ready.'
        : !ytDlpReady
          ? 'yt-dlp is missing. Run npm run setup.'
          : 'FFmpeg is missing. Re-run npm install or set FFMPEG_PATH.'
    };
    this.healthAt = Date.now();
    return this.health;
  }
}
