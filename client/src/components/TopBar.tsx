import { CheckCircle2, Clapperboard, Clock3, History, ListVideo, Settings2, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import type { SocketState } from '../hooks/useSocket';
import type { Settings, SystemMetrics, ToolHealth } from '../types';
import type { VisualState } from '../app/deriveVisualState';
import { formatSpeed } from '../format';

type AppView = 'download' | 'theater';

interface TopBarProps {
  health: ToolHealth | null;
  settings: Settings | null;
  metrics: SystemMetrics | null;
  socketState: SocketState;
  visualState: VisualState;
  queueCount: number;
  historyCount: number;
  activeView: AppView;
  libraryCount: number;
  onViewChange: (view: AppView) => void;
  onOpenQueue: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
}

const socketCopy: Record<SocketState, string> = {
  connecting: 'Connecting',
  open: 'Connected',
  closed: 'Disconnected'
};

function visualStateLabel(visualState: VisualState): string {
  if (visualState === 'idle') return 'Ready';
  if (visualState === 'ready') return 'Streams ready';
  if (visualState === 'analyzing') return 'Inspecting streams';
  if (visualState === 'queued') return 'Queued';
  if (visualState === 'downloading') return 'Downloading';
  if (visualState === 'processing') return 'Processing';
  if (visualState === 'paused') return 'Paused';
  if (visualState === 'completed') return 'Complete';
  return 'Needs attention';
}

export function TopBar({
  health,
  settings,
  metrics,
  socketState,
  visualState,
  queueCount,
  historyCount,
  activeView,
  libraryCount,
  onViewChange,
  onOpenQueue,
  onOpenHistory,
  onOpenSettings
}: TopBarProps) {
  const ready = Boolean(health?.ready);
  const stateLabel = ready ? visualStateLabel(visualState) : 'Setup needs attention';
  const stateDetail = visualState === 'downloading'
    ? formatSpeed(metrics?.activeSpeedBytesPerSecond ?? 0)
    : ready
      ? 'Local engine'
      : health?.message ?? 'Checking tools';

  return (
    <header className="command-bar">
      <div className="brand-group" aria-label="AniDL local downloader">
        <div className="brand-mark" aria-label="AniDL">
          <span>Ani</span><strong>DL</strong>
        </div>
        <span className="local-badge"><ShieldCheck size={15} /> Local only</span>
      </div>

      <div className={`engine-capsule state-${visualState} ${ready ? 'is-ready' : 'is-warning'}`}>
        <span className="engine-capsule-icon">{ready ? <CheckCircle2 size={17} /> : <Clock3 size={17} />}</span>
        <span>
          <strong>{stateLabel}</strong>
          <small>{stateDetail}</small>
        </span>
      </div>

      <nav className="command-actions" aria-label="AniDL panels">
        <button type="button" className="command-button" onClick={onOpenQueue} aria-label={`Open queue, ${queueCount} active`}>
          <ListVideo size={17} />
          <span>Queue</span>
          <b>{queueCount}</b>
        </button>
        <button type="button" className="command-button" onClick={onOpenHistory} aria-label={`Open history, ${historyCount} saved`}>
          <History size={17} />
          <span>History</span>
          {historyCount > 0 && <b>{historyCount}</b>}
        </button>
        <button
          type="button"
          className={`command-button ${activeView === 'theater' ? 'is-active' : ''}`}
          onClick={() => onViewChange(activeView === 'theater' ? 'download' : 'theater')}
          aria-label={activeView === 'theater'
            ? 'Return to downloader'
            : `Open theater, ${libraryCount} saved media item${libraryCount === 1 ? '' : 's'}`}
          aria-current={activeView === 'theater' ? 'page' : undefined}
        >
          <Clapperboard size={17} />
          <span>{activeView === 'theater' ? 'Downloader' : 'Theater'}</span>
          {libraryCount > 0 && <b>{libraryCount}</b>}
        </button>
        <button type="button" className="command-button" onClick={onOpenSettings} aria-label="Open settings">
          <Settings2 size={17} />
          <span>Settings</span>
        </button>
        <div
          className={`connection-state ${socketState}`}
          role="status"
          aria-label={`Local live connection: ${socketCopy[socketState]}`}
        >
          {socketState === 'open' ? <Wifi size={16} /> : <WifiOff size={16} />}
          <span>{socketCopy[socketState]}</span>
        </div>
      </nav>
      <span className="sr-only">High speed mode is {settings?.highSpeed ? 'on' : 'off'}.</span>
    </header>
  );
}
