import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Cpu, FolderOpen, Gauge, HardDrive, Palette, RefreshCw, Settings2, ShieldCheck, SquareTerminal, X } from 'lucide-react';
import type { Settings, ToolHealth } from '../types';
import type { StoredUiPreferences } from '../app/uiPreferences';
import { Toggle } from './Toggle';

interface SettingsPanelProps {
  settings: Settings | null;
  health: ToolHealth | null;
  open: boolean;
  uiPreferences: StoredUiPreferences;
  onClose: () => void;
  onUpdate: (patch: Partial<Settings>) => Promise<void>;
  onUiPreferencesChange: (patch: Partial<StoredUiPreferences>) => void;
  onOpenFolder: () => void;
  onOpenLogs: () => void;
  onRefreshHealth: () => void;
}

export function SettingsPanel({
  settings,
  health,
  open,
  uiPreferences,
  onClose,
  onUpdate,
  onUiPreferencesChange,
  onOpenFolder,
  onOpenLogs,
  onRefreshHealth
}: SettingsPanelProps) {
  const drawerRef = useRef<HTMLElement>(null);
  const [folder, setFolder] = useState(settings?.downloadDirectory ?? '');
  const [saving, setSaving] = useState(false);
  const cores = navigator.hardwareConcurrency || 4;

  useEffect(() => setFolder(settings?.downloadDirectory ?? ''), [settings?.downloadDirectory]);
  useEffect(() => {
    if (!open) return;
    const closeButton = drawerRef.current?.querySelector<HTMLButtonElement>('.settings-close');
    closeButton?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  const saveFolder = async () => {
    if (!folder.trim() || folder.trim() === settings?.downloadDirectory) return;
    setSaving(true);
    try { await onUpdate({ downloadDirectory: folder.trim() }); }
    finally { setSaving(false); }
  };

  return (
    <aside ref={drawerRef} className={`settings-panel drawer drawer-right ${open ? 'is-open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="settings-title" hidden={!open}>
      <div className="settings-heading">
        <div><Settings2 size={19} /><span id="settings-title">Settings</span></div>
        <button type="button" className="settings-close" onClick={onClose} aria-label="Close settings"><X size={17} /></button>
      </div>

      {!health?.ready && (
        <div className="tool-warning">
          <AlertTriangle size={16} />
          <div><strong>Setup required</strong><span>{health?.message ?? 'Checking local tools…'}</span></div>
          <button type="button" onClick={onRefreshHealth}><RefreshCw size={14} /></button>
        </div>
      )}

      <section className="settings-group">
        <h3>Download</h3>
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
      </section>

      <section className="settings-group">
        <h3>Performance</h3>
        <div className="setting-row">
          <div className="setting-copy"><Gauge size={16} /><div><strong>High speed mode</strong><span>Parallel media fragments.</span></div></div>
          <Toggle checked={settings?.highSpeed ?? true} label="High speed mode" onChange={checked => void onUpdate({ highSpeed: checked })} disabled={!settings} />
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
      </section>

      <section className="settings-group">
        <h3>Tools</h3>
        <div className="setting-row">
          <div className="setting-copy"><ShieldCheck size={16} /><div><strong>Local only</strong><span>Bound to 127.0.0.1.</span></div></div>
          <Toggle checked label="Local only" disabled />
        </div>
        <div className="setting-row">
          <div className="setting-copy"><HardDrive size={16} /><div><strong>FFmpeg</strong><span>{health?.ffmpegReady ? `Ready · ${health.ffmpegVersion ?? 'installed'}` : 'Required for merging.'}</span></div></div>
          <Toggle checked={Boolean(health?.ffmpegReady)} label="FFmpeg status" disabled />
        </div>
        <div className="setting-row">
          <div className="setting-copy"><Cpu size={16} /><div><strong>Embed metadata</strong><span>Title and chapters in files.</span></div></div>
          <Toggle checked={settings?.embedMetadata ?? true} label="Embed metadata" onChange={checked => void onUpdate({ embedMetadata: checked })} disabled={!settings} />
        </div>
        <div className="tool-version-card">
          <div><strong>yt-dlp</strong><span>{health?.ytDlpVersion ?? 'Not installed'}</span></div>
          <div><strong>Node</strong><span>{health?.nodeVersion ?? '-'}</span></div>
        </div>
        <div className="settings-actions">
          <button type="button" className="secondary-button" onClick={onRefreshHealth}><RefreshCw size={16} /> Refresh tools</button>
          <button type="button" className="secondary-button" onClick={onOpenLogs}><SquareTerminal size={16} /> Open logs</button>
        </div>
      </section>

      <section className="settings-group">
        <h3>Appearance</h3>
        <div className="setting-copy standalone-setting"><Palette size={16} /><div><strong>Effects</strong><span>Balanced is tuned for normal laptops.</span></div></div>
        <div className="segmented-row" role="group" aria-label="Effects level">
          {(['off', 'balanced', 'high'] as const).map(value => (
            <button key={value} type="button" className={uiPreferences.effectsLevel === value ? 'is-selected' : ''} aria-pressed={uiPreferences.effectsLevel === value} onClick={() => onUiPreferencesChange({ effectsLevel: value })}>
              {value}
            </button>
          ))}
        </div>
        <div className="segmented-row" role="group" aria-label="Motion preference">
          {(['system', 'reduced'] as const).map(value => (
            <button key={value} type="button" className={uiPreferences.motionMode === value ? 'is-selected' : ''} aria-pressed={uiPreferences.motionMode === value} onClick={() => onUiPreferencesChange({ motionMode: value })}>
              {value === 'system' ? 'Follow system' : 'Reduced'}
            </button>
          ))}
        </div>
        <div className="setting-row">
          <div className="setting-copy"><Gauge size={16} /><div><strong>Compact telemetry</strong><span>Keep the system tray collapsed by default.</span></div></div>
          <Toggle checked={uiPreferences.compactTelemetry} label="Compact telemetry" onChange={checked => onUiPreferencesChange({ compactTelemetry: checked })} />
        </div>
      </section>

      <p className="settings-footnote">High connection counts are fastest on strong networks, but 8-16 is usually the best balance.</p>
    </aside>
  );
}
