import { CircleDot, Settings2, ShieldCheck, Zap } from 'lucide-react';
import type { SocketState } from '../hooks/useSocket';
import type { Settings, ToolHealth } from '../types';

interface TopBarProps {
  health: ToolHealth | null;
  settings: Settings | null;
  socketState: SocketState;
  onToggleSettings: () => void;
}

export function TopBar({ health, settings, socketState, onToggleSettings }: TopBarProps) {
  return (
    <header className="topbar panel-edge">
      <div className="brand-group">
        <div className="brand-mark" aria-label="AniDL">
          <span>Ani</span><strong>DL</strong>
        </div>
        <span className="local-badge"><ShieldCheck size={13} /> Local only</span>
      </div>
      <div className="topbar-status">
        <div className={`status-chip ${health?.ffmpegReady ? 'is-ready' : 'is-warning'}`}>
          <CircleDot className="status-pulse" size={13} />
          <span>ffmpeg</span>
          <strong>{health?.ffmpegReady ? 'READY' : 'MISSING'}</strong>
        </div>
        <div className={`status-chip ${settings?.highSpeed ? 'is-hot' : ''}`}>
          <Zap size={13} />
          <span>High speed mode</span>
          <strong>{settings?.highSpeed ? 'ON' : 'OFF'}</strong>
        </div>
        <div className={`connection-dot ${socketState}`} title={`Live connection: ${socketState}`} />
        <button type="button" className="icon-button mobile-settings-button" onClick={onToggleSettings} aria-label="Open settings">
          <Settings2 size={18} />
        </button>
      </div>
    </header>
  );
}
