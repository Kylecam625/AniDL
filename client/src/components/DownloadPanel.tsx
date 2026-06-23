import { useEffect, useRef } from 'react';
import { animate } from 'animejs';
import { AlertTriangle, CheckCircle2, Clock3, Download, Gauge, LoaderCircle, Pause, Play, XCircle } from 'lucide-react';
import type { DownloadJob } from '../types';
import { formatBytes, formatEta, formatSpeed, qualityLabel } from '../format';
import { outputFormatLabel } from '../output-formats';
import { Sparkline } from './Sparkline';

interface DownloadPanelProps {
  job: DownloadJob | null;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
}

const radius = 54;
const circumference = 2 * Math.PI * radius;

function statusCopy(job: DownloadJob | null): { label: string; detail: string } {
  if (!job) return { label: 'Engine standing by', detail: 'Your next download will appear here.' };
  if (job.status === 'queued') return { label: 'Queued and ready', detail: 'Waiting for the current job to finish.' };
  if (job.status === 'downloading') {
    const fileType = outputFormatLabel(job.mode, job.videoFormat, job.audioFormat);
    return { label: 'Downloading', detail: job.mode === 'audio' ? fileType : `${qualityLabel(job.quality)} ${fileType}` };
  }
  if (job.status === 'processing') return { label: 'Merging and finishing', detail: 'FFmpeg is preparing the final file.' };
  if (job.status === 'paused') return { label: 'Download paused', detail: 'Resume whenever you are ready.' };
  if (job.status === 'completed') return { label: 'Download complete', detail: 'The file is ready in your download folder.' };
  if (job.status === 'failed') return { label: 'Download failed', detail: job.error ?? 'Check the logs for more detail.' };
  return { label: 'Download cancelled', detail: 'No further data will be downloaded.' };
}

export function DownloadPanel({ job, onPause, onResume, onCancel }: DownloadPanelProps) {
  const progressCircle = useRef<SVGCircleElement>(null);
  const progress = job?.progress ?? 0;
  const offset = circumference * (1 - progress / 100);
  const speedText = formatSpeed(job?.speedBytesPerSecond ?? 0).split(' ');
  const status = statusCopy(job);
  const isWorking = job && ['downloading', 'processing'].includes(job.status);
  const isControllable = job && ['queued', 'downloading', 'processing', 'paused'].includes(job.status);

  useEffect(() => {
    if (!progressCircle.current) return;
    animate(progressCircle.current, {
      strokeDashoffset: offset,
      duration: 620,
      ease: 'out(4)'
    });
  }, [offset]);

  return (
    <section className={`main-card download-panel ${job ? `status-${job.status}` : 'status-idle'}`}>
      <div className="speed-gauge">
        <svg viewBox="0 0 132 132" aria-hidden="true">
          <defs>
            <filter id="gaugeGlow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <circle className="gauge-track" cx="66" cy="66" r={radius} />
          <circle
            ref={progressCircle}
            className="gauge-progress"
            cx="66"
            cy="66"
            r={radius}
            strokeDasharray={circumference}
            strokeDashoffset={circumference}
            filter="url(#gaugeGlow)"
          />
          {Array.from({ length: 36 }, (_, index) => {
            const angle = index * 10;
            const long = index % 3 === 0;
            return <line key={index} className="gauge-tick" x1="66" y1={long ? 7 : 10} x2="66" y2={long ? 14 : 14} transform={`rotate(${angle} 66 66)`} />;
          })}
        </svg>
        <div className="gauge-value">
          <strong>{speedText[0]}</strong>
          <span>{speedText.slice(1).join(' ') || 'MB/s'}</span>
        </div>
        <em>{isWorking ? 'MAX' : job?.status === 'completed' ? 'DONE' : 'READY'}</em>
      </div>

      <div className="download-center">
        <div className="download-title-row">
          <div>
            <span className="download-state-icon">
              {!job ? <Gauge size={16} /> : job.status === 'failed' ? <AlertTriangle size={16} /> : job.status === 'completed' ? <CheckCircle2 size={16} /> : job.status === 'queued' ? <Clock3 size={16} /> : <Download size={16} />}
            </span>
            <div><strong>{status.label}</strong><small>{job?.title ?? status.detail}</small></div>
          </div>
          <b>{progress.toFixed(progress > 0 && progress < 100 ? 1 : 0)}%</b>
        </div>

        <div className="master-progress" aria-label={`${progress.toFixed(0)} percent`}>
          <span style={{ width: `${progress}%` }}><i /></span>
        </div>

        <div className="download-facts">
          <span>Downloaded: <strong>{formatBytes(job?.downloadedBytes)}{job?.totalBytes ? ` / ${formatBytes(job.totalBytes)}` : ''}</strong></span>
          <span>ETA: <strong>{formatEta(job?.etaSeconds)}</strong></span>
        </div>

        <div className="download-graph">
          <Sparkline values={job?.speedHistory ?? [0, 0, 0]} width={620} height={54} filled />
          <div className="graph-baseline" />
        </div>

        {(job?.error || (!job && status.detail)) && (
          <div className={`download-detail-message ${job?.error ? 'is-error' : ''}`}>{job?.error ?? status.detail}</div>
        )}
      </div>

      <div className="download-actions">
        {job?.status === 'paused' ? (
          <button type="button" className="control-button" onClick={() => onResume(job.id)}><Play size={17} fill="currentColor" /> Resume</button>
        ) : (
          <button type="button" className="control-button" disabled={!job || !['downloading', 'processing'].includes(job.status)} onClick={() => job && onPause(job.id)}>
            {job?.status === 'processing' ? <LoaderCircle className="spin" size={17} /> : <Pause size={17} fill="currentColor" />} Pause
          </button>
        )}
        <button type="button" className="control-button danger-control" disabled={!isControllable} onClick={() => job && onCancel(job.id)}>
          <XCircle size={17} /> Cancel
        </button>
      </div>
    </section>
  );
}
