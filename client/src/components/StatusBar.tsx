import { Check, ChevronDown, ChevronUp, Cpu, FolderOpen, HardDrive, Network, SquareTerminal, WifiOff } from 'lucide-react';
import type { SocketState } from '../hooks/useSocket';
import type { Settings, SystemMetrics, ToolHealth } from '../types';
import type { VisualState } from '../app/deriveVisualState';
import { formatSpeed } from '../format';
import { Sparkline } from './Sparkline';

interface StatusBarProps {
  metrics: SystemMetrics | null;
  health: ToolHealth | null;
  settings: Settings | null;
  socketState: SocketState;
  visualState: VisualState;
  expanded: boolean;
  cpuHistory: number[];
  speedHistory: number[];
  diskHistory: number[];
  onToggle: () => void;
  onOpenFolder: () => void;
  onOpenLogs: () => void;
}

function stateLabel(visualState: VisualState): string {
  if (visualState === 'downloading') return 'Downloading';
  if (visualState === 'processing') return 'Processing';
  if (visualState === 'paused') return 'Paused';
  if (visualState === 'completed') return 'Complete';
  if (visualState === 'failed') return 'Needs attention';
  if (visualState === 'queued') return 'Queued';
  return 'Download engine ready';
}

export function StatusBar({
  metrics,
  health,
  settings,
  socketState,
  visualState,
  expanded,
  cpuHistory,
  speedHistory,
  diskHistory,
  onToggle,
  onOpenFolder,
  onOpenLogs
}: StatusBarProps) {
  const ready = Boolean(health?.ready);
  const active = metrics?.activeDownloads ?? 0;
  const queued = metrics?.queuedDownloads ?? 0;
  const summary = ready ? stateLabel(visualState) : 'Setup needs attention';

  return (
    <section className={`system-tray stage-surface ${expanded ? 'is-expanded' : ''}`} aria-labelledby="system-tray-title">
      <button type="button" className="system-tray-summary" onClick={onToggle} aria-expanded={expanded} aria-controls="system-tray-panel">
        <span className={`health-icon ${ready ? 'is-ready' : 'is-warning'}`}>{socketState === 'open' ? <Check size={20} /> : <WifiOff size={19} />}</span>
        <span>
          <strong id="system-tray-title">{summary}</strong>
          <small>{active} active • {queued} queued • {formatSpeed(metrics?.activeSpeedBytesPerSecond ?? 0)}</small>
        </span>
        {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {expanded && (
        <div id="system-tray-panel" className="system-tray-panel">
          <div className="status-segment">
            <Cpu size={18} />
            <span><small>System load</small><strong>{(metrics?.cpuPercent ?? 0).toFixed(0)}%</strong></span>
            <Sparkline values={cpuHistory} width={160} height={34} series="cpu" />
          </div>
          <div className="status-segment cyan-segment">
            <Network size={18} />
            <span><small>Network</small><strong>{formatSpeed(metrics?.activeSpeedBytesPerSecond ?? 0)}</strong></span>
            <Sparkline values={speedHistory} width={160} height={34} series="network" />
          </div>
          <div className="status-segment">
            <HardDrive size={18} />
            <span><small>Disk write</small><strong>{formatSpeed(metrics?.diskWriteBytesPerSecond ?? 0)}</strong></span>
            <Sparkline values={diskHistory} width={160} height={34} series="disk" />
          </div>
          <div className="tool-readiness">
            <strong>{ready ? 'Local tools ready' : 'Local tools need attention'}</strong>
            <span>{health?.message ?? 'Waiting for the local service.'}</span>
            <span>Folder: {settings?.downloadDirectory ?? 'Not loaded'}</span>
            <div>
              <button type="button" onClick={onOpenFolder}><FolderOpen size={16} /> Folder</button>
              <button type="button" onClick={onOpenLogs}><SquareTerminal size={16} /> Logs</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
