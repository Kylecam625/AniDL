export type DownloadMode = 'video' | 'audio';
export type JobStatus = 'queued' | 'downloading' | 'processing' | 'paused' | 'completed' | 'failed' | 'cancelled';
export type VideoFormat = 'mp4' | 'mov' | 'mkv' | 'webm';
export type AudioFormat = 'mp3' | 'm4a' | 'aac' | 'alac' | 'flac' | 'wav' | 'opus';

export interface QualityOption {
  height: number;
  label: string;
  fps: number | null;
  estimatedBytes: number | null;
  hdr: boolean;
}

export interface MediaMetadata {
  id: string;
  url: string;
  title: string;
  channel: string;
  channelVerified: boolean;
  thumbnail: string;
  durationSeconds: number;
  viewCount: number | null;
  uploadDate: string | null;
  description: string;
  qualities: QualityOption[];
  estimatedAudioBytes: number | null;
  isLive: boolean;
}

export interface DownloadRequest {
  url: string;
  mode: DownloadMode;
  quality: number | 'best';
  videoFormat: VideoFormat;
  audioFormat: AudioFormat;
}

export interface DownloadJob {
  id: string;
  url: string;
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  mode: DownloadMode;
  quality: number | 'best';
  videoFormat: VideoFormat;
  audioFormat: AudioFormat;
  status: JobStatus;
  progress: number;
  downloadedBytes: number;
  totalBytes: number | null;
  speedBytesPerSecond: number;
  etaSeconds: number | null;
  filePath: string | null;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  speedHistory: number[];
}

export interface HistoryItem {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  mode: DownloadMode;
  quality: number | 'best';
  videoFormat: VideoFormat;
  audioFormat: AudioFormat;
  filePath: string;
  bytes: number | null;
  completedAt: string;
}

export interface CaptionWord {
  text: string;
  start: number;
  end: number;
}

export interface CaptionSegment {
  id: number;
  start: number;
  end: number;
  text: string;
  words: CaptionWord[];
}

export interface CaptionSource {
  filePath: string;
  size: number;
  mtimeMs: number;
}

export interface CaptionTrack {
  id: string;
  historyId: string;
  model: 'whisper-1';
  generatedAt: string;
  durationSeconds: number;
  language?: string;
  text: string;
  segments: CaptionSegment[];
  words: CaptionWord[];
  source: CaptionSource;
}

export interface CaptionStatus {
  id: string;
  status: 'missing' | 'generating' | 'ready' | 'failed';
  progress?: number;
  error?: string;
  track?: CaptionTrack;
}

export interface Settings {
  downloadDirectory: string;
  highSpeed: boolean;
  concurrentFragments: number;
  filenameTemplate: string;
  embedMetadata: boolean;
}

export interface ToolHealth {
  ready: boolean;
  ytDlpReady: boolean;
  ytDlpVersion: string | null;
  ytDlpPath: string | null;
  ffmpegReady: boolean;
  ffmpegVersion: string | null;
  ffmpegPath: string | null;
  nodeVersion: string;
  localOnly: true;
  message: string;
}

export interface SystemMetrics {
  cpuPercent: number;
  activeSpeedBytesPerSecond: number;
  diskWriteBytesPerSecond: number;
  activeDownloads: number;
  queuedDownloads: number;
  timestamp: number;
}

export interface AppSnapshot {
  jobs: DownloadJob[];
  history: HistoryItem[];
  settings: Settings;
  health: ToolHealth;
  metrics: SystemMetrics;
}
