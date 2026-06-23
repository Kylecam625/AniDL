import { Check, Cpu, HardDrive, Network, WifiOff } from 'lucide-react';
import type { SocketState } from '../hooks/useSocket';
import type { SystemMetrics, ToolHealth } from '../types';
import { formatSpeed } from '../format';
import { Sparkline } from './Sparkline';

interface StatusBarProps {
  metrics: SystemMetrics | null;
  health: ToolHealth | null;
  socketState: SocketState;
  cpuHistory: number[];
  speedHistory: number[];
}

export function StatusBar({ metrics, health, socketState, cpuHistory, speedHistory }: StatusBarProps) {
  return (
    <footer className="status-bar main-card">
      <div className="status-segment">
        <Cpu size={18} />
        <span><small>System load</small><strong>{(metrics?.cpuPercent ?? 0).toFixed(0)}%</strong></span>
        <Sparkline values={cpuHistory} width={155} height={28} />
      </div>
      <div className="status-segment cyan-segment">
        <Network size={18} />
        <span><small>Network</small><strong>{formatSpeed(metrics?.activeSpeedBytesPerSecond ?? 0)}</strong></span>
        <Sparkline values={speedHistory} width={155} height={28} />
      </div>
      <div className="status-segment">
        <HardDrive size={18} />
        <span><small>Disk write</small><strong>{formatSpeed(metrics?.diskWriteBytesPerSecond ?? 0)}</strong></span>
        <Sparkline values={speedHistory} width={155} height={28} />
      </div>
      <div className={`health-summary ${health?.ready ? 'is-ready' : 'is-warning'}`}>
        <span className="health-icon">{socketState === 'open' ? <Check size={21} /> : <WifiOff size={19} />}</span>
        <div><strong>{health?.ready ? 'Everything is up to date' : 'Local setup needs attention'}</strong><small>{socketState === 'open' ? health?.message ?? 'Connected to AniDL.' : 'Reconnecting to the local service…'}</small></div>
      </div>
    </footer>
  );
}
