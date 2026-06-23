import { useEffect, useRef } from 'react';
import { animate } from 'animejs';
import { BadgeCheck, CalendarDays, Download, Headphones, LoaderCircle, Music2, Play, Video, WandSparkles } from 'lucide-react';
import type { AudioFormat, DownloadMode, MediaMetadata, VideoFormat } from '../types';
import { compactNumber, formatBytes, formatDuration } from '../format';
import { AUDIO_FORMAT_OPTIONS, VIDEO_FORMAT_OPTIONS } from '../output-formats';
import { MediaThumb } from './MediaThumb';

interface MediaCardProps {
  metadata: MediaMetadata | null;
  mode: DownloadMode;
  quality: number | 'best';
  videoFormat: VideoFormat;
  audioFormat: AudioFormat;
  downloading: boolean;
  toolsReady: boolean;
  onModeChange: (mode: DownloadMode) => void;
  onQualityChange: (quality: number | 'best') => void;
  onVideoFormatChange: (format: VideoFormat) => void;
  onAudioFormatChange: (format: AudioFormat) => void;
  onDownload: () => void;
}

export function MediaCard({
  metadata,
  mode,
  quality,
  videoFormat,
  audioFormat,
  downloading,
  toolsReady,
  onModeChange,
  onQualityChange,
  onVideoFormatChange,
  onAudioFormatChange,
  onDownload
}: MediaCardProps) {
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!metadata || !cardRef.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animate(cardRef.current, {
      opacity: [0.35, 1],
      y: [12, 0],
      scale: [0.99, 1],
      duration: 600,
      ease: 'out(4)'
    });
  }, [metadata?.id]);

  const selectedEstimate = mode === 'audio'
    ? metadata?.estimatedAudioBytes
    : quality === 'best'
      ? metadata?.qualities.at(-1)?.estimatedBytes
      : metadata?.qualities.find(item => item.height === quality)?.estimatedBytes;
  const selectedVideoFormat = VIDEO_FORMAT_OPTIONS.find(option => option.value === videoFormat) ?? VIDEO_FORMAT_OPTIONS[0];
  const selectedAudioFormat = AUDIO_FORMAT_OPTIONS.find(option => option.value === audioFormat) ?? AUDIO_FORMAT_OPTIONS[0];

  return (
    <section ref={cardRef} className={`main-card media-card ${metadata ? 'has-media' : 'is-placeholder'}`}>
      <div className="media-preview-column">
        <div className="preview-frame">
          <MediaThumb src={metadata?.thumbnail} alt={metadata?.title ?? 'Video preview placeholder'} />
          {metadata ? (
            <>
              <span className="duration-badge">{formatDuration(metadata.durationSeconds)}</span>
              <span className="preview-play"><Play size={18} fill="currentColor" /></span>
            </>
          ) : <div className="preview-scan-line" />}
        </div>
      </div>

      <div className="media-details">
        {metadata ? (
          <>
            <span className="media-kicker"><WandSparkles size={13} /> Ready to download</span>
            <h2>{metadata.title}</h2>
            <div className="channel-row">
              <span className="avatar-dot">{metadata.channel.slice(0, 1).toUpperCase()}</span>
              <span>{metadata.channel}</span>
              {metadata.channelVerified && <BadgeCheck size={15} className="verified-icon" />}
            </div>
            <div className="media-meta-line">
              <span>{compactNumber(metadata.viewCount)} views</span>
              <i />
              <span><CalendarDays size={12} /> {metadata.uploadDate ?? 'Date unavailable'}</span>
            </div>
            <div className="media-stat-grid">
              <div><strong>{formatDuration(metadata.durationSeconds)}</strong><span>Duration</span></div>
              <div><strong>{compactNumber(metadata.viewCount)}</strong><span>Views</span></div>
            </div>
          </>
        ) : (
          <div className="placeholder-copy">
            <span className="media-kicker"><WandSparkles size={13} /> Instant format detection</span>
            <h2>Paste a YouTube link to begin.</h2>
            <p>AniDL will inspect available video qualities and audio formats without downloading anything first.</p>
            <div className="placeholder-pills"><span>MP4</span><span>M4A</span><span>MOV</span><span>FLAC</span><span>Local</span></div>
          </div>
        )}
      </div>

      <div className="format-panel">
        <div className="mode-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'video'} className={mode === 'video' ? 'is-active' : ''} onClick={() => onModeChange('video')}>
            <Video size={15} /> Video
          </button>
          <button type="button" role="tab" aria-selected={mode === 'audio'} className={mode === 'audio' ? 'is-active' : ''} onClick={() => onModeChange('audio')}>
            <Music2 size={15} /> Audio
          </button>
        </div>

        {mode === 'video' ? (
          <>
            <div className="format-select-display"><span>{selectedVideoFormat.label}</span><small>{selectedVideoFormat.detail}</small></div>
            <div className="format-choice-grid video-format-grid" aria-label="Video file type">
              {VIDEO_FORMAT_OPTIONS.map(format => (
                <button
                  type="button"
                  key={format.value}
                  className={videoFormat === format.value ? 'is-selected' : ''}
                  onClick={() => onVideoFormatChange(format.value)}
                >
                  <strong>{format.label}</strong>
                  <small>{format.badge ?? format.detail}</small>
                </button>
              ))}
            </div>
            <div className="quality-grid">
              {metadata?.qualities.map(option => (
                <button
                  type="button"
                  key={option.height}
                  className={quality === option.height ? 'is-selected' : ''}
                  onClick={() => onQualityChange(option.height)}
                >
                  {option.label}{option.hdr && <small>HDR</small>}
                </button>
              )) ?? [360, 720, 1080, 1440, 2160].map(item => <button type="button" key={item} disabled>{item >= 2160 ? '4K' : `${item}p`}</button>)}
              {metadata && <button type="button" className={quality === 'best' ? 'is-selected' : ''} onClick={() => onQualityChange('best')}>Best</button>}
            </div>
          </>
        ) : (
          <>
            <div className="format-select-display"><span>{selectedAudioFormat.label}</span><small>{selectedAudioFormat.detail}</small></div>
            <div className="format-choice-grid audio-format-grid" aria-label="Audio file type">
              {AUDIO_FORMAT_OPTIONS.map(format => (
                <button type="button" key={format.value} className={audioFormat === format.value ? 'is-selected' : ''} onClick={() => onAudioFormatChange(format.value)}>
                  {format.value === 'mp3' ? <Headphones size={14} /> : <Music2 size={14} />}
                  <strong>{format.label}</strong>
                  <small>{format.badge ?? format.detail}</small>
                </button>
              ))}
            </div>
          </>
        )}

        <div className="estimate-row"><span>Estimated size</span><strong>{formatBytes(selectedEstimate)}</strong></div>
        <button type="button" className="download-now-button" disabled={!metadata || downloading || !toolsReady} onClick={onDownload}>
          {downloading ? <LoaderCircle className="spin" size={17} /> : <Download size={17} />}
          {downloading ? 'Adding to queue' : 'Start download'}
        </button>
        <small className="permission-note">Only download media you own or have permission to save.</small>
      </div>
    </section>
  );
}
