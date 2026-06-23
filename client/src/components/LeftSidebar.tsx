import { Check, ChevronRight, Clock3, DownloadCloud, FolderOpen, Music2, Trash2, Video } from 'lucide-react';
import type { DownloadJob, HistoryItem } from '../types';
import { formatBytes, qualityLabel, relativeTime } from '../format';
import { outputFormatLabel } from '../output-formats';
import { MediaThumb } from './MediaThumb';

interface LeftSidebarProps {
  jobs: DownloadJob[];
  history: HistoryItem[];
  onClearFinished: () => void;
  onClearHistory: () => void;
  onOpenFile: (path: string) => void;
}

const activeStatuses = new Set(['queued', 'downloading', 'processing', 'paused', 'failed']);

function jobSubtitle(job: DownloadJob): string {
  if (job.mode === 'audio') return `${outputFormatLabel(job.mode, job.videoFormat, job.audioFormat)} • audio`;
  return `${qualityLabel(job.quality)} • ${outputFormatLabel(job.mode, job.videoFormat, job.audioFormat)}`;
}

function statusText(job: DownloadJob): string {
  if (job.status === 'downloading') return `${job.progress.toFixed(0)}%`;
  if (job.status === 'processing') return 'Finishing';
  if (job.status === 'paused') return 'Paused';
  if (job.status === 'failed') return 'Failed';
  return 'Pending';
}

export function LeftSidebar({ jobs, history, onClearFinished, onClearHistory, onOpenFile }: LeftSidebarProps) {
  const queue = jobs.filter(job => activeStatuses.has(job.status)).slice(0, 5);
  const finishedCount = jobs.filter(job => ['completed', 'failed', 'cancelled'].includes(job.status)).length;

  return (
    <aside className="left-sidebar">
      <section className="side-section queue-section">
        <div className="section-heading">
          <span>Queue</span>
          <span className="count-badge">{queue.length}</span>
        </div>
        <div className="queue-list">
          {queue.length === 0 ? (
            <div className="side-empty">
              <DownloadCloud size={23} />
              <strong>Your queue is clear</strong>
              <span>Analyzed videos appear here.</span>
            </div>
          ) : queue.map(job => (
            <article key={job.id} className={`queue-card ${job.status === 'downloading' || job.status === 'processing' ? 'is-active' : ''} ${job.status === 'failed' ? 'is-failed' : ''}`}>
              <div className="queue-thumb-wrap">
                <MediaThumb src={job.thumbnail} alt="Video thumbnail" />
                <span className="youtube-corner"><Video size={10} fill="currentColor" /></span>
              </div>
              <div className="queue-copy">
                <strong title={job.title}>{job.title}</strong>
                <span>{jobSubtitle(job)}</span>
                <div className="queue-status-row">
                  {job.status === 'downloading' ? null : <Clock3 size={12} />}
                  <em>{statusText(job)}</em>
                </div>
              </div>
              <div className="queue-progress" aria-hidden="true"><span style={{ width: `${job.progress}%` }} /></div>
            </article>
          ))}
        </div>
        <button type="button" className="secondary-button clear-button" onClick={onClearFinished} disabled={finishedCount === 0}>
          <Trash2 size={14} /> Clear completed
        </button>
      </section>

      <section className="side-section history-section">
        <div className="section-heading section-heading-accent">
          <span>History</span>
          {history.length > 0 && <button type="button" onClick={onClearHistory}>Clear</button>}
        </div>
        <div className="history-list">
          {history.length === 0 ? (
            <div className="history-empty">Completed downloads stay here.</div>
          ) : history.slice(0, 4).map(item => (
            <button key={item.id} type="button" className="history-card" onClick={() => onOpenFile(item.filePath)} title="Reveal downloaded file">
              <MediaThumb src={item.thumbnail} alt="Video thumbnail" />
              <span className="history-copy">
                <strong>{item.title}</strong>
                <small>
                  {item.mode === 'audio' ? <Music2 size={11} /> : <Video size={11} />}
                  {item.mode === 'audio' ? outputFormatLabel(item.mode, item.videoFormat, item.audioFormat) : `${qualityLabel(item.quality)} ${outputFormatLabel(item.mode, item.videoFormat, item.audioFormat)}`}
                  {item.bytes ? ` • ${formatBytes(item.bytes)}` : ''}
                </small>
              </span>
              <span className="history-meta">{relativeTime(item.completedAt)} <Check size={13} /></span>
            </button>
          ))}
        </div>
        <button type="button" className="show-history-button" disabled={history.length === 0}>
          <span><FolderOpen size={14} /> {history.length} saved download{history.length === 1 ? '' : 's'}</span>
          <ChevronRight size={15} />
        </button>
      </section>
    </aside>
  );
}
