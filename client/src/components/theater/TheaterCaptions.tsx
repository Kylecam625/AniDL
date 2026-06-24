import { Captions, LoaderCircle, RotateCcw, WandSparkles } from 'lucide-react';
import { estimateWhisperCaptionCost, findActiveCaption } from '../../captions';
import type { CaptionStatus } from '../../types';

interface TheaterCaptionsProps {
  enabled: boolean;
  status: CaptionStatus;
  currentTime: number;
  duration: number;
  loading: boolean;
  onGenerate: () => void;
  onClear: () => void;
}

export function TheaterCaptions({
  enabled,
  status,
  currentTime,
  duration,
  loading,
  onGenerate,
  onClear
}: TheaterCaptionsProps) {
  if (!enabled) return null;

  if (status.status === 'ready' && status.track) {
    const active = findActiveCaption(status.track, currentTime);
    if (!active) return null;

    return (
      <div className="theater-caption-rail" onClick={event => event.stopPropagation()}>
        <p className="theater-caption-line" aria-live="off">
          {active.segment.words.length > 0 ? active.segment.words.map((word, index) => (
            <span key={`${word.start}-${word.end}-${word.text}`} className={index === active.activeWordIndex ? 'is-active' : undefined}>
              {word.text}
            </span>
          )) : active.segment.text}
        </p>
      </div>
    );
  }

  if (status.status === 'generating') {
    const progress = Math.max(0, Math.min(99, Math.round((status.progress ?? 0) * 100)));
    return (
      <div className="theater-caption-rail theater-caption-rail-status" onClick={event => event.stopPropagation()}>
        <div className="theater-caption-status">
          <LoaderCircle className="spin" size={15} />
          <span>Generating captions {progress > 0 ? `${progress}%` : ''}</span>
        </div>
      </div>
    );
  }

  if (status.status === 'failed') {
    return (
      <div className="theater-caption-rail theater-caption-rail-status" onClick={event => event.stopPropagation()}>
        <div className="theater-caption-status is-error">
          <Captions size={15} />
          <span>{status.error ?? 'Caption generation failed.'}</span>
          <button type="button" onClick={onGenerate} disabled={loading}><RotateCcw size={14} /> Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="theater-caption-rail theater-caption-rail-status" onClick={event => event.stopPropagation()}>
      <div className="theater-caption-status">
        <Captions size={15} />
        <span>Whisper captions estimate {estimateWhisperCaptionCost(duration)}</span>
        <button type="button" onClick={onGenerate} disabled={loading}>
          <WandSparkles size={14} /> Generate
        </button>
        {status.track && <button type="button" onClick={onClear} disabled={loading}>Clear</button>}
      </div>
    </div>
  );
}
