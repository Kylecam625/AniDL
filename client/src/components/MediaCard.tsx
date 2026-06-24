import { useEffect, useRef } from 'react';
import { animate } from 'animejs';
import { BadgeCheck, CalendarDays, Check, Download, Headphones, LoaderCircle, Music2, ShieldCheck, Video, WandSparkles } from 'lucide-react';
import type { AudioFormat, DownloadMode, MediaMetadata, VideoFormat } from '../types';
import { compactNumber, formatBytes, formatDuration, qualityLabel } from '../format';
import { AUDIO_FORMAT_OPTIONS, VIDEO_FORMAT_OPTIONS } from '../output-formats';
import { MediaThumb } from './MediaThumb';

interface MediaCardProps {
  metadata: MediaMetadata;
  mode: DownloadMode;
  quality: number | 'best';
  videoFormat: VideoFormat;
  audioFormat: AudioFormat;
  downloading: boolean;
  toolsReady: boolean;
  reducedMotion: boolean;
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
  reducedMotion,
  onModeChange,
  onQualityChange,
  onVideoFormatChange,
  onAudioFormatChange,
  onDownload
}: MediaCardProps) {
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!cardRef.current || reducedMotion) return;
    animate(cardRef.current, {
      opacity: [0.35, 1],
      y: [14, 0],
      scale: [0.99, 1],
      duration: 520,
      ease: 'out(4)'
    });
  }, [metadata.id, reducedMotion]);

  const selectedEstimate = mode === 'audio'
    ? metadata.estimatedAudioBytes
    : quality === 'best'
      ? metadata.qualities.at(-1)?.estimatedBytes
      : metadata.qualities.find(item => item.height === quality)?.estimatedBytes;
  const selectedVideoFormat = VIDEO_FORMAT_OPTIONS.find(option => option.value === videoFormat) ?? VIDEO_FORMAT_OPTIONS[0];
  const selectedAudioFormat = AUDIO_FORMAT_OPTIONS.find(option => option.value === audioFormat) ?? AUDIO_FORMAT_OPTIONS[0];
  const actionLabel = mode === 'audio' ? `Download ${selectedAudioFormat.label}` : 'Download video';
  const summary = mode === 'audio'
    ? `${selectedAudioFormat.label} • audio • ${formatBytes(selectedEstimate)}`
    : `${selectedVideoFormat.label} • ${qualityLabel(quality)} • ${formatBytes(selectedEstimate)}`;

  return (
    <section ref={cardRef} className={`media-card stage-surface mode-${mode}`} aria-labelledby="media-inspector-title">
      <div className="media-inspector">
        <div className="poster-shell">
          <MediaThumb src={metadata.thumbnail} alt="" className="poster-ambience" loading="eager" priority />
          <div className="preview-frame">
            <MediaThumb src={metadata.thumbnail} alt={`${metadata.title} thumbnail`} loading="eager" priority />
            <span className="duration-badge">{formatDuration(metadata.durationSeconds)}</span>
          </div>
        </div>
        <div className="media-details">
          <span className="media-kicker"><WandSparkles size={14} /> Ready to download</span>
          <h2 id="media-inspector-title">{metadata.title}</h2>
          <div className="channel-row">
            <span className="avatar-dot">{metadata.channel.slice(0, 1).toUpperCase()}</span>
            <span>{metadata.channel}</span>
            {metadata.channelVerified && <BadgeCheck size={16} className="verified-icon" />}
          </div>
          <div className="media-meta-line">
            <span>{compactNumber(metadata.viewCount)} views</span>
            <i />
            <span><CalendarDays size={14} /> {metadata.uploadDate ?? 'Date unavailable'}</span>
            {metadata.isLive && <><i /><span>Live source</span></>}
          </div>
          <p>{metadata.description ? metadata.description.slice(0, 170) : 'No description available.'}</p>
          <div className="media-stat-grid">
            <div><strong>{formatDuration(metadata.durationSeconds)}</strong><span>Duration</span></div>
            <div><strong>{metadata.qualities.length}</strong><span>Video qualities</span></div>
            <div><strong>{formatBytes(metadata.estimatedAudioBytes)}</strong><span>Audio estimate</span></div>
          </div>
        </div>
      </div>

      <div className="output-configurator" aria-label="Output configuration">
        <div className="mode-tabs" role="group" aria-label="Output mode">
          <button type="button" aria-pressed={mode === 'video'} className={mode === 'video' ? 'is-active' : ''} onClick={() => onModeChange('video')}>
            <Video size={16} /> Video
          </button>
          <button type="button" aria-pressed={mode === 'audio'} className={mode === 'audio' ? 'is-active' : ''} onClick={() => onModeChange('audio')}>
            <Music2 size={16} /> Audio
          </button>
        </div>

        <div className="preset-row" role="group" aria-label="Quick presets">
          <button type="button" onClick={() => { onModeChange('video'); onQualityChange('best'); onVideoFormatChange('mp4'); }}>Best video</button>
          <button type="button" onClick={() => { onModeChange('video'); onQualityChange(metadata.qualities.find(item => item.height === 1080)?.height ?? metadata.qualities.at(-1)?.height ?? 'best'); onVideoFormatChange('mp4'); }}>1080p MP4</button>
          <button type="button" onClick={() => { onModeChange('audio'); onAudioFormatChange('mp3'); }}>MP3 audio</button>
          <button type="button" onClick={() => { onModeChange('audio'); onAudioFormatChange('flac'); }}>Lossless</button>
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
                  aria-pressed={videoFormat === format.value}
                  onClick={() => onVideoFormatChange(format.value)}
                >
                  {videoFormat === format.value && <Check size={14} />}
                  <strong>{format.label}</strong>
                  <small>{format.badge ?? format.detail}</small>
                </button>
              ))}
            </div>
            <div className="quality-grid" aria-label="Video quality">
              {metadata.qualities.map(option => (
                <button
                  type="button"
                  key={option.height}
                  className={quality === option.height ? 'is-selected' : ''}
                  aria-pressed={quality === option.height}
                  onClick={() => onQualityChange(option.height)}
                >
                  <strong>{option.label}</strong>
                  <small>{option.fps ? `${option.fps}fps` : 'standard'}{option.hdr ? ' • HDR' : ''}</small>
                </button>
              ))}
              <button type="button" className={quality === 'best' ? 'is-selected' : ''} aria-pressed={quality === 'best'} onClick={() => onQualityChange('best')}>
                <strong>Best</strong>
                <small>highest available</small>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="format-select-display"><span>{selectedAudioFormat.label}</span><small>{selectedAudioFormat.detail}</small></div>
            <div className="format-choice-grid audio-format-grid" aria-label="Audio file type">
              {AUDIO_FORMAT_OPTIONS.map(format => (
                <button
                  type="button"
                  key={format.value}
                  className={audioFormat === format.value ? 'is-selected' : ''}
                  aria-pressed={audioFormat === format.value}
                  onClick={() => onAudioFormatChange(format.value)}
                >
                  {format.value === 'mp3' ? <Headphones size={16} /> : <Music2 size={16} />}
                  <strong>{format.label}</strong>
                  <small>{format.badge ?? format.detail}</small>
                </button>
              ))}
            </div>
          </>
        )}

        <div className="download-summary">
          <span><ShieldCheck size={15} /> Responsible local save</span>
          <strong>{summary}</strong>
        </div>
        <button type="button" className="download-now-button" disabled={downloading || !toolsReady} onClick={onDownload}>
          {downloading ? <LoaderCircle className="spin" size={18} /> : <Download size={18} />}
          {downloading ? 'Adding to queue' : actionLabel}
        </button>
        <small className="permission-note">Only download media you own or have permission to save.</small>
      </div>
    </section>
  );
}
