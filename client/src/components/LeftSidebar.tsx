import {
  AlertTriangle,
  Check,
  Clapperboard,
  Clock3,
  DownloadCloud,
  FolderOpen,
  History,
  ListVideo,
  Music2,
  Pause,
  Play,
  Settings2,
  Trash2,
  Video,
  X,
  XCircle
} from 'lucide-react';
import type { DownloadJob, HistoryItem } from '../types';
import { formatBytes, formatEta, qualityLabel, relativeTime } from '../format';
import { outputFormatLabel } from '../output-formats';
import { MediaThumb } from './MediaThumb';

interface RailProps {
  queueCount: number;
  historyCount: number;
  onOpenQueue: () => void;
  onOpenHistory: () => void;
  onOpenFolder: () => void;
  onOpenSettings: () => void;
  onOpenTheater: () => void;
}

interface QueueDrawerProps {
  open: boolean;
  jobs: DownloadJob[];
  onClose: () => void;
  onClearFinished: () => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
}

interface HistoryDrawerProps {
  open: boolean;
  history: HistoryItem[];
  onClose: () => void;
  onClearHistory: () => void;
  onOpenFile: (path: string) => void;
  onOpenFolder: () => void;
  onPlayMedia: (id: string) => void;
}

const activeStatuses = new Set(['downloading', 'processing', 'paused']);
const waitingStatuses = new Set(['queued']);
const finishedStatuses = new Set(['completed', 'failed', 'cancelled']);

function jobSubtitle(job: DownloadJob): string {
  if (job.mode === 'audio') return `${outputFormatLabel(job.mode, job.videoFormat, job.audioFormat)} audio`;
  return `${qualityLabel(job.quality)} ${outputFormatLabel(job.mode, job.videoFormat, job.audioFormat)}`;
}

function statusText(job: DownloadJob): string {
  if (job.status === 'downloading') return `${job.progress.toFixed(0)}% • ${formatEta(job.etaSeconds)}`;
  if (job.status === 'processing') return 'Processing final file';
  if (job.status === 'paused') return 'Paused';
  if (job.status === 'failed') return 'Failed';
  if (job.status === 'completed') return 'Complete';
  if (job.status === 'cancelled') return 'Cancelled';
  return 'Waiting';
}

function QueueRow({
  job,
  onPause,
  onResume,
  onCancel
}: {
  job: DownloadJob;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
}) {
  const canPause = job.status === 'downloading' || job.status === 'processing';
  const canResume = job.status === 'paused';
  const canCancel = ['queued', 'downloading', 'processing', 'paused'].includes(job.status);

  return (
    <article className={`queue-row status-${job.status}`}>
      <MediaThumb src={job.thumbnail} alt="" loading="lazy" />
      <div className="queue-row-copy">
        <strong title={job.title}>{job.title}</strong>
        <span>{jobSubtitle(job)}</span>
        <em>{statusText(job)}</em>
        <div className="queue-row-progress" role="progressbar" aria-label={`${job.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(job.progress)}>
          <span style={{ transform: `scaleX(${Math.max(0, Math.min(100, job.progress)) / 100})` }} />
        </div>
      </div>
      <div className="queue-row-actions">
        {canResume ? (
          <button type="button" onClick={() => onResume(job.id)} aria-label={`Resume ${job.title}`}><Play size={15} fill="currentColor" /></button>
        ) : (
          <button type="button" onClick={() => onPause(job.id)} disabled={!canPause} aria-label={`Pause ${job.title}`}><Pause size={15} fill="currentColor" /></button>
        )}
        <button type="button" onClick={() => onCancel(job.id)} disabled={!canCancel} aria-label={`Cancel ${job.title}`}><XCircle size={15} /></button>
      </div>
    </article>
  );
}

export function NavigationRail({ queueCount, historyCount, onOpenQueue, onOpenHistory, onOpenFolder, onOpenSettings, onOpenTheater }: RailProps) {
  return (
    <aside className="command-rail" aria-label="Quick actions">
      <button type="button" onClick={onOpenQueue} aria-label={`Open queue, ${queueCount} active`}>
        <ListVideo size={20} />
        <span>{queueCount}</span>
      </button>
      <button type="button" onClick={onOpenHistory} aria-label={`Open history, ${historyCount} saved`}>
        <History size={20} />
        {historyCount > 0 && <span>{historyCount}</span>}
      </button>
      <button type="button" onClick={onOpenTheater} aria-label={`Open theater, ${historyCount} saved media item${historyCount === 1 ? '' : 's'}`}>
        <Clapperboard size={20} />
        {historyCount > 0 && <span>{historyCount}</span>}
      </button>
      <button type="button" onClick={onOpenFolder} aria-label="Open download folder"><FolderOpen size={20} /></button>
      <button type="button" onClick={onOpenSettings} aria-label="Open settings"><Settings2 size={20} /></button>
    </aside>
  );
}

export function QueueDrawer({ open, jobs, onClose, onClearFinished, onPause, onResume, onCancel }: QueueDrawerProps) {
  const active = jobs.filter(job => activeStatuses.has(job.status));
  const waiting = jobs.filter(job => waitingStatuses.has(job.status));
  const finished = jobs.filter(job => finishedStatuses.has(job.status));

  return (
    <aside className={`drawer drawer-left ${open ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="queue-drawer-title" hidden={!open}>
      <div className="drawer-header">
        <div>
          <span className="drawer-kicker">Transfer queue</span>
          <h2 id="queue-drawer-title">Queue</h2>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close queue"><X size={18} /></button>
      </div>

      {jobs.length === 0 ? (
        <div className="drawer-empty">
          <DownloadCloud size={28} />
          <strong>Your queue is clear</strong>
          <span>Analyzed downloads will appear here when they are added.</span>
        </div>
      ) : (
        <div className="drawer-list">
          {active.length > 0 && <DrawerSection title="Active" jobs={active} onPause={onPause} onResume={onResume} onCancel={onCancel} />}
          {waiting.length > 0 && <DrawerSection title="Waiting" jobs={waiting} onPause={onPause} onResume={onResume} onCancel={onCancel} />}
          {finished.length > 0 && <DrawerSection title="Finished" jobs={finished} onPause={onPause} onResume={onResume} onCancel={onCancel} />}
        </div>
      )}

      <button type="button" className="secondary-button drawer-action" onClick={onClearFinished} disabled={finished.length === 0}>
        <Trash2 size={16} /> Clear finished
      </button>
    </aside>
  );
}

function DrawerSection({
  title,
  jobs,
  onPause,
  onResume,
  onCancel
}: {
  title: string;
  jobs: DownloadJob[];
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
}) {
  return (
    <section className="drawer-section" aria-label={title}>
      <div className="drawer-section-title">
        <span>{title}</span>
        <b>{jobs.length}</b>
      </div>
      {jobs.map(job => (
        <QueueRow key={job.id} job={job} onPause={onPause} onResume={onResume} onCancel={onCancel} />
      ))}
    </section>
  );
}

export function HistoryDrawer({ open, history, onClose, onClearHistory, onOpenFile, onOpenFolder, onPlayMedia }: HistoryDrawerProps) {
  const clear = () => {
    if (history.length === 0) return;
    if (window.confirm('Clear all saved AniDL history? Files on disk will not be deleted.')) onClearHistory();
  };

  return (
    <aside className={`drawer drawer-right ${open ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="history-drawer-title" hidden={!open}>
      <div className="drawer-header">
        <div>
          <span className="drawer-kicker">{history.length} saved download{history.length === 1 ? '' : 's'}</span>
          <h2 id="history-drawer-title">History</h2>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close history"><X size={18} /></button>
      </div>

      {history.length === 0 ? (
        <div className="drawer-empty">
          <Check size={28} />
          <strong>No saved downloads yet</strong>
          <span>Completed files will stay here for quick reveal actions.</span>
          <button type="button" className="secondary-button" onClick={onOpenFolder}><FolderOpen size={16} /> Open folder</button>
        </div>
      ) : (
        <div className="history-drawer-list">
          {history.map(item => (
            <article key={item.id} className="history-row">
              <MediaThumb src={item.thumbnail} alt="" loading="lazy" />
              <div className="history-row-copy">
                <strong title={item.title}>{item.title}</strong>
                <span>
                  {item.mode === 'audio' ? <Music2 size={14} /> : <Video size={14} />}
                  {item.mode === 'audio'
                    ? outputFormatLabel(item.mode, item.videoFormat, item.audioFormat)
                    : `${qualityLabel(item.quality)} ${outputFormatLabel(item.mode, item.videoFormat, item.audioFormat)}`}
                  {item.bytes ? ` • ${formatBytes(item.bytes)}` : ''}
                </span>
                <em>{relativeTime(item.completedAt)}</em>
              </div>
              <div className="history-row-actions">
                <button type="button" onClick={() => onPlayMedia(item.id)}><Play size={16} fill="currentColor" /> Theater</button>
                <button type="button" onClick={() => onOpenFile(item.filePath)}><FolderOpen size={16} /> Reveal</button>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="drawer-footer">
        <button type="button" className="secondary-button" onClick={clear} disabled={history.length === 0}>
          <AlertTriangle size={16} /> Clear history
        </button>
      </div>
    </aside>
  );
}
