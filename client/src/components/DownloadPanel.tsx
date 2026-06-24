import { AlertTriangle, CheckCircle2, Clock3, Download, FolderOpen, Gauge, LoaderCircle, Pause, Play, XCircle } from 'lucide-react';
import type { DownloadJob } from '../types';
import { formatBytes, formatEta, formatSpeed, qualityLabel } from '../format';
import { outputFormatLabel } from '../output-formats';
import { MediaThumb } from './MediaThumb';
import { Sparkline } from './Sparkline';

interface DownloadPanelProps {
  job: DownloadJob | null;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
  onOpenFile: (path: string) => void;
}

function statusCopy(job: DownloadJob | null): { label: string; detail: string } {
  if (!job) return { label: 'Active transfer', detail: 'Your next download will appear here.' };
  if (job.status === 'queued') return { label: 'Queued and ready', detail: 'Waiting for the current transfer to finish.' };
  if (job.status === 'downloading') {
    const fileType = outputFormatLabel(job.mode, job.videoFormat, job.audioFormat);
    return { label: 'Downloading', detail: job.mode === 'audio' ? fileType : `${qualityLabel(job.quality)} ${fileType}` };
  }
  if (job.status === 'processing') return { label: 'Merging streams', detail: 'FFmpeg is preparing the final file.' };
  if (job.status === 'paused') return { label: 'Paused', detail: 'Resume whenever you are ready.' };
  if (job.status === 'completed') return { label: 'Download complete', detail: 'The file is ready in your download folder.' };
  if (job.status === 'failed') return { label: 'Download failed', detail: job.error ?? 'Check the logs for more detail.' };
  return { label: 'Download cancelled', detail: 'No further data will be downloaded.' };
}

function stateIcon(job: DownloadJob | null) {
  if (!job) return <Gauge size={18} />;
  if (job.status === 'failed') return <AlertTriangle size={18} />;
  if (job.status === 'completed') return <CheckCircle2 size={18} />;
  if (job.status === 'queued') return <Clock3 size={18} />;
  if (job.status === 'processing') return <LoaderCircle className="spin" size={18} />;
  return <Download size={18} />;
}

export function DownloadPanel({ job, onPause, onResume, onCancel, onOpenFile }: DownloadPanelProps) {
  const progress = Math.max(0, Math.min(100, job?.progress ?? 0));
  const status = statusCopy(job);
  const isControllable = job && ['queued', 'downloading', 'processing', 'paused'].includes(job.status);
  const canPause = job && ['downloading', 'processing'].includes(job.status);
  const canReveal = job?.status === 'completed' && job.filePath;

  return (
    <section className={`active-transfer stage-surface status-${job?.status ?? 'idle'}`} aria-labelledby="active-transfer-title" aria-busy={job?.status === 'downloading' || job?.status === 'processing'}>
      <div className="transfer-media">
        {job ? <MediaThumb src={job.thumbnail} alt="" loading="lazy" /> : <div className="transfer-placeholder"><Gauge size={26} /></div>}
      </div>

      <div className="transfer-main">
        <div className="download-title-row">
          <div>
            <span className="download-state-icon">{stateIcon(job)}</span>
            <div>
              <strong id="active-transfer-title">{status.label}</strong>
              <small>{job?.title ?? status.detail}</small>
            </div>
          </div>
          <b>{progress.toFixed(progress > 0 && progress < 100 ? 1 : 0)}%</b>
        </div>

        <div
          className="master-progress"
          role="progressbar"
          aria-label={`${job?.title ?? 'Active transfer'} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <span style={{ transform: `scaleX(${progress / 100})` }}><i /></span>
        </div>

        <div className="download-facts">
          <span>Speed <strong>{formatSpeed(job?.speedBytesPerSecond ?? 0)}</strong></span>
          <span>Downloaded <strong>{formatBytes(job?.downloadedBytes)}{job?.totalBytes ? ` / ${formatBytes(job.totalBytes)}` : ''}</strong></span>
          <span>ETA <strong>{formatEta(job?.etaSeconds)}</strong></span>
        </div>

        {job?.status === 'processing' && (
          <div className="processing-merge" aria-label="Merging video and audio streams">
            <span>video stream</span><i /><span>final file</span><i /><span>audio stream</span>
          </div>
        )}

        <div className="download-graph">
          <Sparkline values={job?.speedHistory ?? [0, 0, 0]} width={680} height={56} filled series="transfer" />
        </div>

        {(job?.error || (!job && status.detail)) && (
          <div className={`download-detail-message ${job?.error ? 'is-error' : ''}`}>{job?.error ?? status.detail}</div>
        )}
      </div>

      <div className="download-actions">
        {canReveal ? (
          <button type="button" className="control-button reveal-control" onClick={() => onOpenFile(job.filePath!)}>
            <FolderOpen size={17} /> Reveal file
          </button>
        ) : job?.status === 'paused' ? (
          <button type="button" className="control-button" onClick={() => onResume(job.id)}><Play size={17} fill="currentColor" /> Resume</button>
        ) : (
          <button type="button" className="control-button" disabled={!canPause} onClick={() => job && onPause(job.id)}>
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
