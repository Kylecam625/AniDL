import type { MediaMetadata, QualityOption } from './types.js';
import { Toolchain } from './toolchain.js';
import { log } from './logger.js';
import { runCommand, safeNumber, sanitizeError, validateYouTubeUrl } from './utils.js';

interface CacheEntry {
  expiresAt: number;
  metadata: MediaMetadata;
}

type RawFormat = Record<string, unknown>;
type RawInfo = Record<string, unknown> & { formats?: RawFormat[]; thumbnails?: Array<Record<string, unknown>> };

function formatDate(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{8}$/.test(value)) return null;
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
}

function labelForHeight(height: number): string {
  if (height >= 4320) return '8K';
  if (height >= 2160) return '4K';
  return `${height}p`;
}

function normalizeInfo(info: RawInfo, canonicalUrl: string): MediaMetadata {
  const formats = Array.isArray(info.formats) ? info.formats : [];
  const audioOnly = formats
    .filter(format => format.vcodec === 'none' && format.acodec !== 'none')
    .sort((a, b) => safeNumber(b.abr ?? b.tbr) - safeNumber(a.abr ?? a.tbr));
  const bestAudio = audioOnly[0];
  const bestAudioBytes = bestAudio
    ? safeNumber(bestAudio.filesize ?? bestAudio.filesize_approx, 0) || null
    : null;

  const byHeight = new Map<number, QualityOption & { score: number }>();
  for (const format of formats) {
    if (format.vcodec === 'none') continue;
    const height = Math.round(safeNumber(format.height, 0));
    if (height < 144 || height > 4320) continue;

    const fps = safeNumber(format.fps, 0) || null;
    const ownBytes = safeNumber(format.filesize ?? format.filesize_approx, 0) || null;
    const needsAudio = format.acodec === 'none';
    const estimatedBytes = ownBytes === null
      ? null
      : ownBytes + (needsAudio ? bestAudioBytes ?? 0 : 0);
    const dynamicRange = String(format.dynamic_range ?? format.format_note ?? '').toLowerCase();
    const hdr = dynamicRange.includes('hdr') || dynamicRange.includes('hlg') || dynamicRange.includes('dolby');
    const score = safeNumber(format.tbr, 0) + (fps ?? 0) * 5 + (hdr ? 500 : 0);
    const current = byHeight.get(height);

    if (!current || score > current.score) {
      byHeight.set(height, {
        height,
        label: labelForHeight(height),
        fps,
        estimatedBytes,
        hdr,
        score
      });
    }
  }

  const qualities = [...byHeight.values()]
    .sort((a, b) => a.height - b.height)
    .map(({ score: _score, ...quality }) => quality);

  const thumbnails = Array.isArray(info.thumbnails) ? info.thumbnails : [];
  const thumbnail = typeof info.thumbnail === 'string'
    ? info.thumbnail
    : [...thumbnails].reverse().find(item => typeof item.url === 'string')?.url;

  return {
    id: String(info.id ?? ''),
    url: typeof info.webpage_url === 'string' ? info.webpage_url : canonicalUrl,
    title: String(info.title ?? 'Untitled video'),
    channel: String(info.channel ?? info.uploader ?? 'Unknown channel'),
    channelVerified: Boolean(info.channel_is_verified),
    thumbnail: typeof thumbnail === 'string' ? thumbnail : '',
    durationSeconds: Math.max(0, safeNumber(info.duration, 0)),
    viewCount: info.view_count == null ? null : safeNumber(info.view_count, 0),
    uploadDate: formatDate(info.upload_date),
    description: typeof info.description === 'string' ? info.description.slice(0, 1_500) : '',
    qualities,
    estimatedAudioBytes: bestAudioBytes,
    isLive: Boolean(info.is_live) || info.live_status === 'is_live'
  };
}

function friendlyYtDlpError(stderr: string): string {
  const text = stderr.replace(/\x1b\[[0-9;]*m/g, ' ').replace(/\s+/g, ' ').trim();
  const lower = text.toLowerCase();
  if (lower.includes('sign in to confirm') || lower.includes('not a bot')) {
    return 'YouTube asked for account verification. AniDL intentionally does not import browser cookies; try a public video or wait and try again.';
  }
  if (lower.includes('private video')) return 'That video is private and cannot be downloaded without account access.';
  if (lower.includes('video unavailable')) return 'That video is unavailable in your region or has been removed.';
  if (lower.includes('age-restricted') || lower.includes('confirm your age')) return 'That video is age-restricted and requires account access.';
  if (lower.includes('copyright')) return 'YouTube reports that this video is unavailable because of a copyright restriction.';
  const match = text.match(/ERROR:\s*(.+?)(?:\[|$)/i);
  return match?.[1]?.trim().slice(0, 500) || 'YouTube could not be analyzed. Check the link and try again.';
}

export class YtDlpService {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(private readonly toolchain: Toolchain) {}

  async analyze(rawUrl: string, force = false): Promise<MediaMetadata> {
    const url = validateYouTubeUrl(rawUrl);
    const cached = this.cache.get(url);
    if (!force && cached && cached.expiresAt > Date.now()) return cached.metadata;

    const health = await this.toolchain.inspect();
    if (!health.ytDlpReady || !health.ytDlpPath) {
      throw new Error('yt-dlp is not installed yet. Run npm run setup in the AniDL folder.');
    }

    const args = [
      '--ignore-config',
      '--no-playlist',
      '--dump-single-json',
      '--skip-download',
      '--no-colors',
      '--socket-timeout', '30',
      '--extractor-retries', '3',
      '--js-runtimes', `node:${process.execPath}`
    ];
    if (health.ffmpegPath) args.push('--ffmpeg-location', health.ffmpegPath);
    args.push(url);

    await log('INFO', `Analyzing ${url}`);
    try {
      const result = await runCommand(health.ytDlpPath, args, {
        timeoutMs: 120_000,
        maxOutputBytes: 80 * 1024 * 1024
      });
      if (result.code !== 0) throw new Error(friendlyYtDlpError(result.stderr));

      const text = result.stdout.trim();
      const firstBrace = text.indexOf('{');
      const lastBrace = text.lastIndexOf('}');
      if (firstBrace < 0 || lastBrace < firstBrace) throw new Error('yt-dlp returned an unexpected metadata response.');
      const info = JSON.parse(text.slice(firstBrace, lastBrace + 1)) as RawInfo;
      const metadata = normalizeInfo(info, url);
      if (!metadata.id) throw new Error('YouTube did not return a video identifier.');
      if (metadata.isLive) throw new Error('Active livestream downloads are not supported in this version. Wait until the stream becomes a replay.');

      this.cache.set(url, { metadata, expiresAt: Date.now() + 15 * 60_000 });
      return metadata;
    } catch (error) {
      await log('ERROR', `Analyze failed: ${sanitizeError(error)}`);
      throw error;
    }
  }
}
