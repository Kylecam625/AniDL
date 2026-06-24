import type { CaptionSegment, CaptionTrack } from './types';

const WHISPER_DOLLARS_PER_MINUTE = 0.006;

export interface ActiveCaption {
  segment: CaptionSegment;
  activeWordIndex: number | null;
}

export function findActiveCaption(track: CaptionTrack | null | undefined, currentTime: number): ActiveCaption | null {
  if (!track || !Number.isFinite(currentTime)) return null;

  const segment = track.segments.find(item => currentTime >= item.start && currentTime < item.end);
  if (!segment) return null;

  const activeWordIndex = segment.words.findIndex(word => currentTime >= word.start && currentTime < word.end);
  return {
    segment,
    activeWordIndex: activeWordIndex >= 0 ? activeWordIndex : null
  };
}

export function estimateWhisperCaptionCost(durationSeconds: number): string {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return '$0.006/min';
  const minutes = durationSeconds / 60;
  const cost = Math.max(0.01, minutes * WHISPER_DOLLARS_PER_MINUTE);
  return `$${cost.toFixed(2)}`;
}
