import { useEffect, useState } from 'react';
import { AlertTriangle, Cpu, FolderOpen, Gauge, HardDrive, RefreshCw, Settings2, ShieldCheck, SquareTerminal, X } from 'lucide-react';
import type { Settings, ToolHealth } from '../types';
import { Toggle } from './Toggle';

interface SettingsPanelProps {
  settings: Settings | null;
  health: ToolHealth | null;
  mobileOpen: boolean;
  onClose: () => void;
  onUpdate: (patch: Partial<Settings>) => Promise<void>;
  onOpenFolder: () => void;
  onOpenLogs: () => void;
  onRefreshHealth: () => void;
}

export function SettingsPanel({ settings, health, mobileOpen, onClose, onUpdate, onOpenFolder, onOpenLogs, onRefreshHealth }: SettingsPanelProps) {
  const [folder, setFolder] = useState(settings?.downloadDirectory ?? '');
  const [saving, setSaving] = useState(false);
  const cores = navigator.hardwareConcurrency || 4;

  useEffect(() => setFolder(settings?.downloadDirectory ?? ''), [settings?.downloadDirectory]);

  const saveFolder = async () => {
    if (!folder.trim() || folder.trim() === settings?.downloadDirectory) return;
    setSaving(true);
    try { await onUpdate({ downloadDirectory: folder.trim() }); }
    finally { setSaving(false); }
  };

  return (
    <aside className={`settings-panel main-card ${mobileOpen ? 'is-mobile-open' : ''}`}>
      <div className="settings-heading">
        <div><Settings2 size={17} /><span>Settings</span></div>
        <button type="button" className="settings-close" onClick={onClose} aria-label="Close settings"><X size={17} /></button>
      </div>

      {!health?.ready && (
        <div className="tool-warning">
          <AlertTriangle size={16} />
          <div><strong>Setup required</strong><span>{health?.message ?? 'Checking local tools…'}</span></div>
          <button type="button" onClick={onRefreshHealth}><RefreshCw size={14} /></button>
        </div>
      )}

      <div className="setting-row">
        <div className="setting-copy"><ShieldCheck size={15} /><div><strong>Local only</strong><span>Bound to 127.0.0.1.</span></div></div>
        <Toggle checked label="Local only" disabled />
      </div>
      <div className="setting-row">
        <div className="setting-copy"><HardDrive size={15} /><div><strong>FFmpeg</strong><span>{health?.ffmpegReady ? `Ready · ${health.ffmpegVersion ?? 'installed'}` : 'Required for merging.'}</span></div></div>
        <Toggle checked={Boolean(health?.ffmpegReady)} label="FFmpeg status" disabled />
      </div>
      <div className="setting-row">
        <div className="setting-copy"><Gauge size={15} /><div><strong>High speed mode</strong><span>Parallel media fragments.</span></div></div>
        <Toggle checked={settings?.highSpeed ?? true} label="High speed mode" onChange={checked => void onUpdate({ highSpeed: checked })} disabled={!settings} />
      </div>
      <div className="setting-row">
        <div className="setting-copy"><Cpu size={15} /><div><strong>Embed metadata</strong><span>Title and chapters in files.</span></div></div>
        <Toggle checked={settings?.embedMetadata ?? true} label="Embed metadata" onChange={checked => void onUpdate({ embedMetadata: checked })} disabled={!settings} />
      </div>

      <div className="setting-select-row">
        <label><span>CPU threads</span><select value={cores} disabled><option>{cores}</option></select></label>
        <label>
          <span>Connections</span>
          <select value={settings?.concurrentFragments ?? 16} onChange={event => void onUpdate({ concurrentFragments: Number(event.target.value) })} disabled={!settings}>
            {[1, 2, 4, 8, 16, 24, 32].map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
      </div>

      <div className="folder-setting">
        <label htmlFor="download-folder">Download folder</label>
        <div>
          <input
            id="download-folder"
            value={folder}
            onChange={event => setFolder(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') void saveFolder(); }}
            spellCheck={false}
          />
          <button type="button" onClick={() => void saveFolder()} disabled={saving || !folder.trim()}>{saving ? <RefreshCw className="spin" size={15} /> : 'Save'}</button>
          <button type="button" onClick={onOpenFolder} aria-label="Open download folder"><FolderOpen size={16} /></button>
        </div>
      </div>

      <div className="tool-version-card">
        <div><strong>yt-dlp</strong><span>{health?.ytDlpVersion ?? 'Not installed'}</span></div>
        <div><strong>Node</strong><span>{health?.nodeVersion ?? '—'}</span></div>
      </div>

      <button type="button" className="logs-button" onClick={onOpenLogs}><SquareTerminal size={16} /> Open logs</button>
      <p className="settings-footnote">High connection counts are fastest on strong networks, but 8–16 is usually the best balance.</p>
    </aside>
  );
}
