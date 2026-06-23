import type { AudioFormat, DownloadMode, DownloadRequest, VideoFormat } from './types.js';

export const VIDEO_FORMATS = ['mp4', 'mov', 'mkv', 'webm'] as const satisfies readonly VideoFormat[];
export const AUDIO_FORMATS = ['mp3', 'm4a', 'aac', 'alac', 'flac', 'wav', 'opus'] as const satisfies readonly AudioFormat[];

interface FormatRequest {
  mode: DownloadMode;
  quality: number | 'best';
  videoFormat: VideoFormat;
  audioFormat: AudioFormat;
}

function includesFormat<T extends string>(formats: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && formats.includes(value as T);
}

export function normalizeVideoFormat(value: unknown): VideoFormat {
  return includesFormat(VIDEO_FORMATS, value) ? value : 'mp4';
}

export function normalizeAudioFormat(value: unknown): AudioFormat {
  return includesFormat(AUDIO_FORMATS, value) ? value : 'mp3';
}

export function normalizeDownloadRequest(input: DownloadRequest): DownloadRequest {
  return {
    ...input,
    mode: input.mode === 'audio' ? 'audio' : 'video',
    quality: input.quality === 'best' ? 'best' : Math.max(144, Math.round(Number(input.quality))),
    videoFormat: normalizeVideoFormat(input.videoFormat),
    audioFormat: normalizeAudioFormat(input.audioFormat)
  };
}

function qualityCap(quality: number | 'best'): string {
  return quality === 'best' ? '' : `[height<=${quality}]`;
}

function videoSelector(quality: number | 'best', videoFormat: VideoFormat): string {
  const cap = qualityCap(quality);
  if (videoFormat === 'webm') return `bv*${cap}[ext=webm]+ba[ext=webm]/b${cap}[ext=webm]`;
  if (videoFormat === 'mkv') return `bv*${cap}+ba/b${cap}`;
  return `bv*${cap}[ext=mp4]+ba[ext=m4a]/b${cap}[ext=mp4]/bv*${cap}+ba/b${cap}`;
}

function audioSelector(audioFormat: AudioFormat): string {
  if (audioFormat === 'mp3') return 'ba[acodec^=mp3]/ba/b';
  if (audioFormat === 'm4a' || audioFormat === 'aac') return 'ba[ext=m4a]/ba[acodec^=aac]/ba/b';
  if (audioFormat === 'opus') return 'ba[acodec^=opus]/ba[ext=webm]/ba/b';
  return 'ba/b';
}

function videoSort(videoFormat: VideoFormat): string | null {
  if (videoFormat === 'mp4' || videoFormat === 'mov') return 'vcodec:h264,acodec:aac,res,fps';
  if (videoFormat === 'webm') return 'vcodec:vp9,acodec:opus,res,fps';
  return null;
}

export function buildFormatArgs(request: FormatRequest): string[] {
  if (request.mode === 'audio') {
    return [
      '--format', audioSelector(request.audioFormat),
      '--extract-audio',
      '--audio-format', request.audioFormat,
      '--audio-quality', '0'
    ];
  }

  const videoFormat = normalizeVideoFormat(request.videoFormat);
  const args = ['--format', videoSelector(request.quality, videoFormat)];
  const sort = videoSort(videoFormat);
  if (sort) args.push('--format-sort', sort);
  args.push('--merge-output-format', videoFormat, '--remux-video', videoFormat);
  return args;
}
