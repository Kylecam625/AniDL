import type { CSSProperties } from 'react';
import {
  Captions,
  Gauge,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX
} from 'lucide-react';

interface MediaControlsProps {
  paused: boolean;
  currentTime: number;
  duration: number;
  buffered: number;
  volume: number;
  muted: boolean;
  playbackRate: number;
  isFullscreen?: boolean;
  pictureInPictureAvailable?: boolean;
  captionsEnabled?: boolean;
  captionStatus?: 'missing' | 'generating' | 'ready' | 'failed';
  onTogglePlay: () => void;
  onSeekBy: (seconds: number) => void;
  onSeekTo: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMuted: () => void;
  onPlaybackRateChange: (rate: number) => void;
  onToggleCaptions?: () => void;
  onToggleFullscreen?: () => void;
  onTogglePictureInPicture?: () => void;
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];

export function formatMediaTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const remainder = whole % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
    : `${minutes}:${String(remainder).padStart(2, '0')}`;
}

export function MediaControls({
  paused,
  currentTime,
  duration,
  buffered,
  volume,
  muted,
  playbackRate,
  isFullscreen = false,
  pictureInPictureAvailable = false,
  captionsEnabled = false,
  captionStatus,
  onTogglePlay,
  onSeekBy,
  onSeekTo,
  onVolumeChange,
  onToggleMuted,
  onPlaybackRateChange,
  onToggleCaptions,
  onToggleFullscreen,
  onTogglePictureInPicture
}: MediaControlsProps) {
  const playedPercent = duration > 0 ? currentTime / duration : 0;
  const nextRate = PLAYBACK_RATES[(PLAYBACK_RATES.indexOf(playbackRate) + 1) % PLAYBACK_RATES.length] ?? 1;

  return (
    <div className="theater-controls" onClick={event => event.stopPropagation()}>
      <div className="theater-timeline-wrap">
        <input
          className="theater-timeline"
          type="range"
          min={0}
          max={duration || 0}
          step="0.05"
          value={Math.min(currentTime, duration || 0)}
          onChange={event => onSeekTo(Number(event.currentTarget.value))}
          style={{
            '--played': `${playedPercent * 100}%`,
            '--buffered': `${buffered * 100}%`
          } as CSSProperties}
          aria-label="Seek through media"
        />
      </div>

      <div className="theater-control-row">
        <div className="theater-control-group">
          <button type="button" className="theater-control-button theater-play-button" onClick={onTogglePlay} aria-label={paused ? 'Play' : 'Pause'}>
            {paused ? <Play size={19} fill="currentColor" /> : <Pause size={19} fill="currentColor" />}
          </button>
          <button type="button" className="theater-control-button" onClick={() => onSeekBy(-10)} aria-label="Back 10 seconds">
            <RotateCcw size={17} /><span className="skip-label">10</span>
          </button>
          <button type="button" className="theater-control-button" onClick={() => onSeekBy(10)} aria-label="Forward 10 seconds">
            <RotateCw size={17} /><span className="skip-label">10</span>
          </button>
          <button type="button" className="theater-control-button" onClick={onToggleMuted} aria-label={muted ? 'Unmute' : 'Mute'}>
            {muted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <input
            className="theater-volume"
            type="range"
            min={0}
            max={1}
            step="0.01"
            value={muted ? 0 : volume}
            onChange={event => onVolumeChange(Number(event.currentTarget.value))}
            aria-label="Volume"
          />
          <span className="theater-time-display">{formatMediaTime(currentTime)} <i>/</i> {formatMediaTime(duration)}</span>
        </div>

        <div className="theater-control-group theater-control-group-end">
          {onToggleCaptions && (
            <button
              type="button"
              className={`theater-control-button ${captionsEnabled ? 'is-active' : ''}`}
              onClick={onToggleCaptions}
              aria-label={captionsEnabled ? 'Hide captions' : 'Show captions'}
              aria-pressed={captionsEnabled}
              title={captionStatus ? `Captions: ${captionStatus}` : 'Captions'}
            >
              <Captions size={18} />
            </button>
          )}
          <button
            type="button"
            className="theater-rate-button"
            onClick={() => onPlaybackRateChange(nextRate)}
            title={`Change speed to ${nextRate}×`}
            aria-label={`Playback speed ${playbackRate} times`}
          >
            <Gauge size={15} /> {playbackRate}×
          </button>
          {pictureInPictureAvailable && onTogglePictureInPicture && (
            <button type="button" className="theater-control-button" onClick={onTogglePictureInPicture} aria-label="Picture in picture">
              <PictureInPicture size={18} />
            </button>
          )}
          {onToggleFullscreen && (
            <button type="button" className="theater-control-button" onClick={onToggleFullscreen} aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}>
              {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
