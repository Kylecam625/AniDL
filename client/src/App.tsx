import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { api } from './api';
import { useSocket } from './hooks/useSocket';
import { useInterfaceAnimations } from './hooks/useInterfaceAnimations';
import { useMotionPreferences } from './hooks/useMotionPreferences';
import { deriveVisualState, selectVisualJob } from './app/deriveVisualState';
import type {
  AppSnapshot,
  AudioFormat,
  CaptionStatus,
  DownloadJob,
  DownloadMode,
  HistoryItem,
  MediaMetadata,
  Settings,
  SystemMetrics,
  ToastMessage,
  ToolHealth,
  VideoFormat
} from './types';
import { BackgroundFX } from './components/BackgroundFX';
import { TopBar } from './components/TopBar';
import { HistoryDrawer, NavigationRail, QueueDrawer } from './components/LeftSidebar';
import { Hero } from './components/Hero';
import { MediaCard } from './components/MediaCard';
import { DownloadPanel } from './components/DownloadPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { StatusBar } from './components/StatusBar';
import { TheaterMode } from './components/TheaterMode';
import { Toasts } from './components/Toasts';

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
type AppView = 'download' | 'theater';

function viewFromHash(): AppView {
  return window.location.hash.startsWith('#theater') ? 'theater' : 'download';
}

export default function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const toastSequence = useRef(0);
  const [booted, setBooted] = useState(false);
  const [jobs, setJobs] = useState<DownloadJob[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [health, setHealth] = useState<ToolHealth | null>(null);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [captionStatuses, setCaptionStatuses] = useState<Record<string, CaptionStatus>>({});
  const [cpuHistory, setCpuHistory] = useState<number[]>([0]);
  const [speedHistory, setSpeedHistory] = useState<number[]>([0]);
  const [diskHistory, setDiskHistory] = useState<number[]>([0]);
  const [url, setUrl] = useState('');
  const [metadata, setMetadata] = useState<MediaMetadata | null>(null);
  const [mode, setMode] = useState<DownloadMode>('video');
  const [quality, setQuality] = useState<number | 'best'>(1080);
  const [videoFormat, setVideoFormat] = useState<VideoFormat>('mp4');
  const [audioFormat, setAudioFormat] = useState<AudioFormat>('mp3');
  const [analyzing, setAnalyzing] = useState(false);
  const [queuing, setQueuing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [systemTrayOpen, setSystemTrayOpen] = useState(false);
  const [view, setView] = useState<AppView>(viewFromHash);
  const [theaterItemId, setTheaterItemId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const { preferences, reducedMotion, updatePreferences } = useMotionPreferences();

  useInterfaceAnimations(rootRef);

  const pushToast = useCallback((title: string, detail = '', kind: ToastMessage['kind'] = 'info') => {
    const id = ++toastSequence.current;
    setToasts(current => [...current, { id, title, detail, kind }].slice(-4));
    window.setTimeout(() => setToasts(current => current.filter(item => item.id !== id)), 5_500);
  }, []);

  const applyMetrics = useCallback((next: SystemMetrics) => {
    setMetrics(next);
    setCpuHistory(values => [...values, next.cpuPercent].slice(-45));
    setSpeedHistory(values => [...values, next.activeSpeedBytesPerSecond].slice(-45));
    setDiskHistory(values => [...values, next.diskWriteBytesPerSecond].slice(-45));
  }, []);

  const applySnapshot = useCallback((snapshot: AppSnapshot) => {
    setJobs(snapshot.jobs);
    setHistory(snapshot.history);
    setSettings(snapshot.settings);
    setHealth(snapshot.health);
    applyMetrics(snapshot.metrics);
    setBooted(true);
  }, [applyMetrics]);

  const socketState = useSocket((type, payload) => {
    if (type === 'snapshot') applySnapshot(payload as AppSnapshot);
    else if (type === 'jobs') setJobs(payload as DownloadJob[]);
    else if (type === 'history') setHistory(payload as HistoryItem[]);
    else if (type === 'settings') setSettings(payload as Settings);
    else if (type === 'health') setHealth(payload as ToolHealth);
    else if (type === 'metrics') applyMetrics(payload as SystemMetrics);
    else if (type === 'captions') {
      const status = payload as CaptionStatus;
      setCaptionStatuses(current => ({ ...current, [status.id]: status }));
    }
  });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      let lastError: unknown;
      for (let attempt = 0; attempt < 8 && !cancelled; attempt += 1) {
        try {
          const snapshot = await api.bootstrap();
          if (!cancelled) applySnapshot(snapshot);
          return;
        } catch (error) {
          lastError = error;
          await pause(450 + attempt * 180);
        }
      }
      if (!cancelled) {
        setBooted(true);
        pushToast('Local service is not responding', lastError instanceof Error ? lastError.message : 'Start the AniDL server with npm run dev.', 'error');
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [applySnapshot, pushToast]);

  useEffect(() => {
    const onHashChange = () => {
      const nextView = viewFromHash();
      setView(nextView);
      if (nextView === 'theater') {
        setQueueOpen(false);
        setHistoryOpen(false);
        setSettingsOpen(false);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const selectedJob = useMemo(() => selectVisualJob(jobs), [jobs]);
  const visualState = useMemo(() => deriveVisualState({ analyzing, metadata, selectedJob }), [analyzing, metadata, selectedJob]);
  const activeQueueCount = useMemo(() => jobs.filter(job => ['queued', 'downloading', 'processing', 'paused', 'failed'].includes(job.status)).length, [jobs]);
  const rollingPeakSpeed = useMemo(() => Math.max(...speedHistory, metrics?.activeSpeedBytesPerSecond ?? 0, 1), [metrics?.activeSpeedBytesPerSecond, speedHistory]);
  const activity = Math.max(0.15, Math.min(1, (metrics?.activeSpeedBytesPerSecond ?? selectedJob?.speedBytesPerSecond ?? 0) / rollingPeakSpeed));

  const rememberFocus = () => {
    lastFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  };

  const restoreFocus = () => {
    window.setTimeout(() => lastFocusRef.current?.focus(), 0);
  };

  const closeDrawers = useCallback(() => {
    setQueueOpen(false);
    setHistoryOpen(false);
    setSettingsOpen(false);
    restoreFocus();
  }, []);

  const changeView = useCallback((nextView: AppView) => {
    setView(nextView);
    setQueueOpen(false);
    setHistoryOpen(false);
    setSettingsOpen(false);
    const nextHash = nextView === 'theater' ? '#theater' : '#download';
    if (window.location.hash !== nextHash) window.location.hash = nextHash;
  }, []);

  const openTheater = useCallback((itemId: string | null = null) => {
    setTheaterItemId(itemId);
    changeView('theater');
  }, [changeView]);

  const openQueue = useCallback(() => {
    rememberFocus();
    setQueueOpen(true);
    setHistoryOpen(false);
    setSettingsOpen(false);
  }, []);

  const openHistory = useCallback(() => {
    rememberFocus();
    setHistoryOpen(true);
    setQueueOpen(false);
    setSettingsOpen(false);
  }, []);

  const openSettings = useCallback(() => {
    rememberFocus();
    setSettingsOpen(true);
    setQueueOpen(false);
    setHistoryOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && (queueOpen || historyOpen || settingsOpen)) closeDrawers();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeDrawers, historyOpen, queueOpen, settingsOpen]);

  const analyze = async () => {
    if (!url.trim() || analyzing) return;
    setAnalyzing(true);
    try {
      const result = await api.analyze(url);
      setMetadata(result);
      setUrl(result.url);
      const exact1080 = result.qualities.find(item => item.height === 1080);
      const bestUnder1080 = result.qualities.filter(item => item.height <= 1080).at(-1);
      const fallback = result.qualities.at(-1);
      setQuality(exact1080?.height ?? bestUnder1080?.height ?? fallback?.height ?? 'best');
      pushToast('Video analyzed', `${result.qualities.length} video qualities found.`, 'success');
    } catch (error) {
      pushToast('Could not analyze that link', error instanceof Error ? error.message : String(error), 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const pasteUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) throw new Error('Your clipboard is empty.');
      setUrl(text.trim());
      pushToast('Link pasted', 'Press Analyze when you are ready.', 'info');
    } catch (error) {
      pushToast('Clipboard access was blocked', error instanceof Error ? error.message : 'Paste the link manually.', 'error');
    }
  };

  const startDownload = async () => {
    if (!metadata || queuing) return;
    setQueuing(true);
    try {
      const job = await api.download({ url: metadata.url, mode, quality, videoFormat, audioFormat });
      setJobs(current => [job, ...current.filter(item => item.id !== job.id)]);
      pushToast('Added to the download queue', job.title, 'success');
    } catch (error) {
      pushToast('Download could not start', error instanceof Error ? error.message : String(error), 'error');
    } finally {
      setQueuing(false);
    }
  };

  const runJobAction = async (action: 'pause' | 'resume' | 'cancel', id: string) => {
    try {
      const updated = await api[action](id);
      setJobs(current => current.map(job => job.id === id ? updated : job));
    } catch (error) {
      pushToast(`Could not ${action} the download`, error instanceof Error ? error.message : String(error), 'error');
    }
  };

  const updateSettings = async (patch: Partial<Settings>) => {
    try {
      const updated = await api.updateSettings(patch);
      setSettings(updated);
    } catch (error) {
      pushToast('Settings were not saved', error instanceof Error ? error.message : String(error), 'error');
      throw error;
    }
  };

  const clearFinished = async () => {
    try {
      await api.clearFinished();
      setJobs(current => current.filter(job => !['completed', 'failed', 'cancelled'].includes(job.status)));
    } catch (error) {
      pushToast('Could not clear the queue', error instanceof Error ? error.message : String(error), 'error');
    }
  };

  const clearHistory = async () => {
    try {
      await api.clearHistory();
      setHistory([]);
      pushToast('History cleared', '', 'success');
    } catch (error) {
      pushToast('Could not clear history', error instanceof Error ? error.message : String(error), 'error');
    }
  };

  const openDownloads = async () => {
    try { await api.openDownloads(); }
    catch (error) { pushToast('Could not open the folder', error instanceof Error ? error.message : String(error), 'error'); }
  };

  const openFile = async (filePath: string) => {
    try { await api.openFile(filePath); }
    catch (error) { pushToast('Could not reveal the file', error instanceof Error ? error.message : String(error), 'error'); }
  };

  const openLogs = async () => {
    try { await api.openLogs(); }
    catch (error) { pushToast('Could not open the logs', error instanceof Error ? error.message : String(error), 'error'); }
  };

  const refreshHealth = async () => {
    try {
      const result = await api.health(true);
      setHealth(result);
      pushToast(result.ready ? 'Local tools are ready' : 'Setup still required', result.message, result.ready ? 'success' : 'error');
    } catch (error) {
      pushToast('Health check failed', error instanceof Error ? error.message : String(error), 'error');
    }
  };

  return (
    <div
      ref={rootRef}
      className={`app-root ${booted ? 'is-booted' : 'is-booting'} ${view === 'theater' ? 'is-theater' : 'is-downloader'}`}
      data-visual-state={visualState}
      data-effects={preferences.effectsLevel}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
    >
      <BackgroundFX visualState={visualState} effectsLevel={preferences.effectsLevel} reducedMotion={reducedMotion} />
      <TopBar
        health={health}
        settings={settings}
        metrics={metrics}
        socketState={socketState}
        visualState={visualState}
        queueCount={activeQueueCount}
        historyCount={history.length}
        activeView={view}
        libraryCount={history.length}
        onViewChange={nextView => nextView === 'theater' ? openTheater() : changeView('download')}
        onOpenQueue={openQueue}
        onOpenHistory={openHistory}
        onOpenSettings={openSettings}
      />

      {view === 'theater' ? (
        <TheaterMode
          history={history}
          initialItemId={theaterItemId}
          onBack={() => changeView('download')}
          onOpenFile={filePath => void openFile(filePath)}
          onOpenDownloads={() => void openDownloads()}
          captionStatuses={captionStatuses}
        />
      ) : (
        <div className="app-layout">
          <NavigationRail
            queueCount={activeQueueCount}
            historyCount={history.length}
            onOpenQueue={openQueue}
            onOpenHistory={openHistory}
            onOpenFolder={() => void openDownloads()}
            onOpenSettings={openSettings}
            onOpenTheater={() => openTheater()}
          />

          <main className="workspace">
            <Hero
              url={url}
              analyzing={analyzing}
              ready={Boolean(health?.ready)}
              metadata={metadata}
              mode={mode}
              visualState={visualState}
              activeProgress={selectedJob?.progress ?? 0}
              activity={activity}
              reducedMotion={reducedMotion}
              onUrlChange={setUrl}
              onAnalyze={() => void analyze()}
              onPaste={() => void pasteUrl()}
            />
            {metadata && (
              <MediaCard
                metadata={metadata}
                mode={mode}
                quality={quality}
                videoFormat={videoFormat}
                audioFormat={audioFormat}
                downloading={queuing}
                toolsReady={Boolean(health?.ready)}
                reducedMotion={reducedMotion}
                onModeChange={setMode}
                onQualityChange={setQuality}
                onVideoFormatChange={setVideoFormat}
                onAudioFormatChange={setAudioFormat}
                onDownload={() => void startDownload()}
              />
            )}
            <DownloadPanel
              job={selectedJob}
              onPause={id => void runJobAction('pause', id)}
              onResume={id => void runJobAction('resume', id)}
              onCancel={id => void runJobAction('cancel', id)}
              onOpenFile={filePath => void openFile(filePath)}
            />
            <StatusBar
              metrics={metrics}
              health={health}
              settings={settings}
              socketState={socketState}
              visualState={visualState}
              expanded={systemTrayOpen || !preferences.compactTelemetry}
              cpuHistory={cpuHistory}
              speedHistory={speedHistory}
              diskHistory={diskHistory}
              onToggle={() => setSystemTrayOpen(value => !value)}
              onOpenFolder={() => void openDownloads()}
              onOpenLogs={() => void openLogs()}
            />
          </main>
        </div>
      )}

      <QueueDrawer
        open={queueOpen}
        jobs={jobs}
        onClose={closeDrawers}
        onClearFinished={() => void clearFinished()}
        onPause={id => void runJobAction('pause', id)}
        onResume={id => void runJobAction('resume', id)}
        onCancel={id => void runJobAction('cancel', id)}
      />
      <HistoryDrawer
        open={historyOpen}
        history={history}
        onClose={closeDrawers}
        onClearHistory={() => void clearHistory()}
        onOpenFile={filePath => void openFile(filePath)}
        onOpenFolder={() => void openDownloads()}
        onPlayMedia={id => openTheater(id)}
      />
      <SettingsPanel
        settings={settings}
        health={health}
        open={settingsOpen}
        uiPreferences={preferences}
        onClose={closeDrawers}
        onUpdate={updateSettings}
        onUiPreferencesChange={updatePreferences}
        onOpenFolder={() => void openDownloads()}
        onOpenLogs={() => void openLogs()}
        onRefreshHealth={() => void refreshHealth()}
      />
      <Toasts toasts={toasts} onDismiss={id => setToasts(current => current.filter(item => item.id !== id))} />

      {!booted && (
        <div className="boot-overlay"><LoaderCircle className="spin" size={28} /><strong>Starting AniDL</strong><span>Connecting to the local download engine…</span></div>
      )}
      {(queueOpen || historyOpen || settingsOpen) && <button type="button" className="drawer-scrim" onClick={closeDrawers} aria-label="Close open panel" />}
    </div>
  );
}
