import type { AudioFormat, DownloadMode, VideoFormat } from './types';

export interface OutputFormatOption<T extends string> {
  value: T;
  label: string;
  detail: string;
  badge?: string;
}

export const VIDEO_FORMAT_OPTIONS: OutputFormatOption<VideoFormat>[] = [
  { value: 'mp4', label: 'MP4', detail: 'iPhone, iPad, Mac', badge: 'Apple' },
  { value: 'mov', label: 'MOV', detail: 'QuickTime / Final Cut', badge: 'Mac' },
  { value: 'mkv', label: 'MKV', detail: 'Archive quality' },
  { value: 'webm', label: 'WebM', detail: 'Web sharing' }
];

export const AUDIO_FORMAT_OPTIONS: OutputFormatOption<AudioFormat>[] = [
  { value: 'mp3', label: 'MP3', detail: 'Universal' },
  { value: 'm4a', label: 'M4A', detail: 'Apple Music', badge: 'Apple' },
  { value: 'aac', label: 'AAC', detail: 'iOS native', badge: 'Apple' },
  { value: 'alac', label: 'ALAC', detail: 'Apple lossless', badge: 'Mac' },
  { value: 'flac', label: 'FLAC', detail: 'Lossless archive' },
  { value: 'wav', label: 'WAV', detail: 'Uncompressed' },
  { value: 'opus', label: 'OPUS', detail: 'Compact web audio' }
];

function optionLabel<T extends string>(options: OutputFormatOption<T>[], value: T | undefined, fallback: T): string {
  const resolved = value ?? fallback;
  return options.find(option => option.value === resolved)?.label ?? resolved.toUpperCase();
}

export function outputFormatLabel(mode: DownloadMode, videoFormat: VideoFormat | undefined, audioFormat: AudioFormat | undefined): string {
  return mode === 'audio'
    ? optionLabel(AUDIO_FORMAT_OPTIONS, audioFormat, 'mp3')
    : optionLabel(VIDEO_FORMAT_OPTIONS, videoFormat, 'mp4');
}
