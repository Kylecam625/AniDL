import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ExternalLink, LoaderCircle, Play, Sparkles } from 'lucide-react';
import type { CaptionStatus, HistoryItem } from '../../types';
import { useCaptions } from '../../hooks/useCaptions';
import { useMediaPlayback } from '../../hooks/useMediaPlayback';
import { useVideoAmbient } from '../../hooks/useVideoAmbient';
import { MediaControls } from './MediaControls';
import { TheaterCaptions } from './TheaterCaptions';

interface AmbientVideoPlayerProps {
  item: HistoryItem;
  src: string;
  ambientEnabled: boolean;
  onOpenExternal: () => void;
  captionStatus?: CaptionStatus;
}

export function AmbientVideoPlayer({ item, src, ambientEnabled, onOpenExternal, captionStatus }: AmbientVideoPlayerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<number | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [captionsEnabled, setCaptionsEnabled] = useState(() => window.localStorage.getItem('anidl:theater:captions') === '1');
  const playback = useMediaPlayback(videoRef, item.id);
  const captions = useCaptions(item.id, captionStatus);

  useVideoAmbient(videoRef, stageRef, ambientEnabled);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => () => {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
  }, []);

  const revealControls = () => {
    setControlsVisible(true);
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    if (!playback.paused) {
      hideTimer.current = window.setTimeout(() => setControlsVisible(false), 2_300);
    }
  };

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await stageRef.current?.requestFullscreen();
  };

  const togglePictureInPicture = async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    if (document.pictureInPictureElement) await document.exitPictureInPicture();
    else await video.requestPictureInPicture();
  };

  const toggleCaptions = () => {
    setCaptionsEnabled(value => {
      const next = !value;
      window.localStorage.setItem('anidl:theater:captions', next ? '1' : '0');
      return next;
    });
  };

  const handleKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === ' ' || event.key.toLowerCase() === 'k') {
      event.preventDefault();
      void playback.togglePlay();
    } else if (event.key === 'ArrowLeft') playback.seekBy(event.shiftKey ? -10 : -5);
    else if (event.key === 'ArrowRight') playback.seekBy(event.shiftKey ? 10 : 5);
    else if (event.key.toLowerCase() === 'm') playback.toggleMuted();
    else if (event.key.toLowerCase() === 'f') void toggleFullscreen();
  };

  const pipAvailable = typeof document !== 'undefined' && document.pictureInPictureEnabled;

  return (
    <div
      ref={stageRef}
      className={`ambient-video-stage ${controlsVisible || playback.paused ? 'show-controls' : 'hide-controls'}`}
      onMouseMove={revealControls}
      onMouseLeave={() => !playback.paused && setControlsVisible(false)}
      onFocus={revealControls}
      onKeyDown={handleKeyboard}
      onDoubleClick={() => void toggleFullscreen()}
      tabIndex={0}
      aria-label={`Video player: ${item.title}`}
    >
      <div className="ambient-zone ambient-zone-top" aria-hidden="true" />
      <div className="ambient-zone ambient-zone-right" aria-hidden="true" />
      <div className="ambient-zone ambient-zone-bottom" aria-hidden="true" />
      <div className="ambient-zone ambient-zone-left" aria-hidden="true" />
      <div className="ambient-zone ambient-zone-center" aria-hidden="true" />

      <div className="theater-video-shell">
        <div className="theater-video-frame" onClick={() => void playback.togglePlay()}>
          <video
            ref={videoRef}
            src={src}
            poster={item.thumbnail}
            preload="metadata"
            playsInline
            disableRemotePlayback
          />

          <div className="theater-player-vignette" aria-hidden="true" />
          {ambientEnabled && (
            <span className="ambient-live-badge"><Sparkles size={12} /> Aura glow</span>
          )}

          {playback.waiting && !playback.error && (
            <div className="theater-loading"><LoaderCircle className="spin" size={30} /><span>Buffering local media…</span></div>
          )}

          {playback.paused && !playback.error && !playback.waiting && (
            <button
              type="button"
              className="theater-center-play"
              onClick={event => {
                event.stopPropagation();
                void playback.togglePlay();
              }}
              aria-label="Play video"
            >
              <Play size={30} fill="currentColor" />
            </button>
          )}

          {playback.error && (
            <div className="theater-media-error" onClick={event => event.stopPropagation()}>
              <strong>Browser playback is unavailable</strong>
              <span>{playback.error}</span>
              <button type="button" onClick={onOpenExternal}><ExternalLink size={15} /> Open in your default player</button>
            </div>
          )}

          <div className="theater-controls-overlay">
            <MediaControls
              paused={playback.paused}
              currentTime={playback.currentTime}
              duration={playback.duration}
              buffered={playback.buffered}
              volume={playback.volume}
              muted={playback.muted}
              playbackRate={playback.playbackRate}
              isFullscreen={isFullscreen}
              pictureInPictureAvailable={pipAvailable}
              captionsEnabled={captionsEnabled}
              captionStatus={captions.status.status}
              onTogglePlay={() => void playback.togglePlay()}
              onSeekBy={playback.seekBy}
              onSeekTo={playback.seekTo}
              onVolumeChange={playback.changeVolume}
              onToggleMuted={playback.toggleMuted}
              onPlaybackRateChange={playback.changePlaybackRate}
              onToggleCaptions={toggleCaptions}
              onToggleFullscreen={() => void toggleFullscreen()}
              onTogglePictureInPicture={() => void togglePictureInPicture()}
            />
          </div>
        </div>

        <TheaterCaptions
          enabled={captionsEnabled}
          status={captions.status}
          currentTime={playback.currentTime}
          duration={playback.duration}
          loading={captions.loading}
          onGenerate={() => void captions.generate()}
          onClear={() => void captions.clear()}
        />
      </div>
    </div>
  );
}
