import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { animate, createScope, createTimeline, stagger } from 'animejs';
import {
  ArrowLeft,
  Clapperboard,
  ExternalLink,
  Film,
  FolderOpen,
  Library,
  Lightbulb,
  Music2,
  Search,
  SlidersHorizontal,
  Sparkles,
  Video
} from 'lucide-react';
import type { CaptionStatus, DownloadMode, HistoryItem } from '../types';
import { formatBytes, qualityLabel, relativeTime } from '../format';
import { outputFormatLabel } from '../output-formats';
import { MediaThumb } from './MediaThumb';
import { AmbientVideoPlayer } from './theater/AmbientVideoPlayer';
import { AmbientAudioPlayer } from './theater/AmbientAudioPlayer';
import '../theater.css';

interface TheaterModeProps {
  history: HistoryItem[];
  initialItemId: string | null;
  onBack: () => void;
  onOpenFile: (path: string) => void;
  onOpenDownloads: () => void;
  captionStatuses: Record<string, CaptionStatus>;
}

type LibraryFilter = 'all' | DownloadMode;

const mediaUrl = (id: string) => `/api/media/${encodeURIComponent(id)}`;

function readAmbientStrength(): number {
  const value = Number(window.localStorage.getItem('anidl:theater:ambient-strength'));
  return Number.isFinite(value) ? Math.min(Math.max(value, 0.35), 1.35) : 0.9;
}

export function TheaterMode({ history, initialItemId, onBack, onOpenFile, onOpenDownloads, captionStatuses }: TheaterModeProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    initialItemId ?? window.localStorage.getItem('anidl:theater:selected') ?? history[0]?.id ?? null
  );
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [search, setSearch] = useState('');
  const [ambientEnabled, setAmbientEnabled] = useState(() => window.localStorage.getItem('anidl:theater:ambient') !== '0');
  const [ambientStrength, setAmbientStrength] = useState(readAmbientStrength);

  useEffect(() => {
    if (initialItemId && history.some(item => item.id === initialItemId)) setSelectedId(initialItemId);
  }, [history, initialItemId]);

  useEffect(() => {
    if (selectedId && history.some(item => item.id === selectedId)) return;
    setSelectedId(history[0]?.id ?? null);
  }, [history, selectedId]);

  useEffect(() => {
    if (selectedId) window.localStorage.setItem('anidl:theater:selected', selectedId);
  }, [selectedId]);

  useEffect(() => {
    window.localStorage.setItem('anidl:theater:ambient', ambientEnabled ? '1' : '0');
  }, [ambientEnabled]);

  useEffect(() => {
    window.localStorage.setItem('anidl:theater:ambient-strength', String(ambientStrength));
  }, [ambientStrength]);

  useEffect(() => {
    if (!rootRef.current) return;
    const scope = createScope({
      root: rootRef,
      mediaQueries: { reduceMotion: '(prefers-reduced-motion: reduce)' }
    }).add(self => {
      if (self?.matches.reduceMotion) return;
      const timeline = createTimeline({ defaults: { ease: 'out(4)' } });
      if (rootRef.current?.querySelector('.theater-header > *')) {
        timeline.add('.theater-header > *', { opacity: [0, 1], y: [-12, 0], duration: 560, delay: stagger(55) }, 0);
      }
      if (rootRef.current?.querySelector('.theater-stage-card')) {
        timeline.add('.theater-stage-card', { opacity: [0, 1], y: [26, 0], scale: [0.985, 1], duration: 760 }, 120);
      }
      if (rootRef.current?.querySelector('.theater-library')) {
        timeline.add('.theater-library', { opacity: [0, 1], x: [24, 0], duration: 700 }, 180);
      }
      if (rootRef.current?.querySelector('.theater-details')) {
        timeline.add('.theater-details', { opacity: [0, 1], y: [14, 0], duration: 620 }, 360);
      }
      if (rootRef.current?.querySelector('.theater-library-card')) {
        animate('.theater-library-card', {
          opacity: [0, 1],
          x: [14, 0],
          duration: 520,
          delay: stagger(45, { start: 300 })
        });
      }
    });
    return () => scope.revert();
  }, []);

  const selected = history.find(item => item.id === selectedId) ?? null;
  const filteredHistory = useMemo(() => {
    const query = search.trim().toLowerCase();
    return history.filter(item => {
      if (filter !== 'all' && item.mode !== filter) return false;
      if (!query) return true;
      return `${item.title} ${item.channel}`.toLowerCase().includes(query);
    });
  }, [filter, history, search]);

  const style = {
    '--ambient-strength': ambientEnabled ? ambientStrength : 0
  } as CSSProperties;

  return (
    <section ref={rootRef} className="theater-mode" style={style}>
      <div className="theater-room-backdrop" style={selected ? { backgroundImage: `url(${selected.thumbnail})` } : undefined} aria-hidden="true" />
      <div className="theater-room-noise" aria-hidden="true" />

      <header className="theater-header">
        <div className="theater-heading-copy">
          <button type="button" className="theater-back-button" onClick={onBack}><ArrowLeft size={16} /> Downloader</button>
          <div>
            <span><Clapperboard size={15} /> Theater mode</span>
            <h1>Your downloads, brought to life.</h1>
          </div>
        </div>
        <div className="theater-header-actions">
          <label className="ambient-strength-control" title="Ambient light intensity">
            <Lightbulb size={15} />
            <input
              type="range"
              min={0.35}
              max={1.35}
              step={0.05}
              value={ambientStrength}
              onChange={event => setAmbientStrength(Number(event.currentTarget.value))}
              disabled={!ambientEnabled}
              aria-label="Ambient light intensity"
            />
          </label>
          <button
            type="button"
            className={`ambient-toggle ${ambientEnabled ? 'is-on' : ''}`}
            onClick={() => setAmbientEnabled(value => !value)}
            aria-pressed={ambientEnabled}
          >
            <Sparkles size={15} /> Ambient lights <span>{ambientEnabled ? 'On' : 'Off'}</span>
          </button>
          <button type="button" className="theater-folder-button" onClick={onOpenDownloads}><FolderOpen size={16} /> Open folder</button>
        </div>
      </header>

      <div className="theater-grid">
        <div className="theater-content-column">
          <div className="theater-stage-card">
            {selected ? (
              selected.mode === 'video' ? (
                <AmbientVideoPlayer
                  key={selected.id}
                  item={selected}
                  src={mediaUrl(selected.id)}
                  ambientEnabled={ambientEnabled}
                  onOpenExternal={() => onOpenFile(selected.filePath)}
                  captionStatus={captionStatuses[selected.id]}
                />
              ) : (
                <AmbientAudioPlayer
                  key={selected.id}
                  item={selected}
                  src={mediaUrl(selected.id)}
                  ambientEnabled={ambientEnabled}
                  onOpenExternal={() => onOpenFile(selected.filePath)}
                />
              )
            ) : (
              <div className="theater-empty-stage">
                <Film size={42} />
                <h2>Your theater is ready.</h2>
                <p>Download a video or audio track, then it will appear here automatically.</p>
                <button type="button" onClick={onBack}>Go to downloader</button>
              </div>
            )}
          </div>

          {selected && (
            <div className="theater-details">
              <div className="theater-title-block">
                <span className={`theater-type-badge is-${selected.mode}`}>
                  {selected.mode === 'video' ? <Video size={13} /> : <Music2 size={13} />}
                  {selected.mode}
                </span>
                <h2>{selected.title}</h2>
                <p>{selected.channel}</p>
              </div>
              <div className="theater-detail-chips">
                <span>{selected.mode === 'video' ? qualityLabel(selected.quality) : 'Audio'}</span>
                <span>{outputFormatLabel(selected.mode, selected.videoFormat, selected.audioFormat)}</span>
                {selected.bytes && <span>{formatBytes(selected.bytes)}</span>}
                <span>{relativeTime(selected.completedAt)}</span>
                <button type="button" onClick={() => onOpenFile(selected.filePath)} title="Open in your default media app">
                  <ExternalLink size={14} /> External player
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="theater-library">
          <div className="theater-library-heading">
            <div><Library size={17} /><span>Library</span><em>{history.length}</em></div>
            <SlidersHorizontal size={15} />
          </div>

          <label className="theater-search">
            <Search size={15} />
            <input value={search} onChange={event => setSearch(event.currentTarget.value)} placeholder="Search downloads" />
          </label>

          <div className="theater-filters" role="group" aria-label="Filter library">
            {(['all', 'video', 'audio'] as const).map(option => (
              <button
                key={option}
                type="button"
                className={filter === option ? 'is-active' : ''}
                onClick={() => setFilter(option)}
                aria-pressed={filter === option}
              >
                {option === 'all' ? 'All' : option === 'video' ? <><Video size={12} /> Video</> : <><Music2 size={12} /> Audio</>}
              </button>
            ))}
          </div>

          <div className="theater-library-list">
            {filteredHistory.length === 0 ? (
              <div className="theater-library-empty">No downloads match this filter.</div>
            ) : filteredHistory.map(item => (
              <button
                key={item.id}
                type="button"
                className={`theater-library-card ${selected?.id === item.id ? 'is-selected' : ''}`}
                onClick={() => setSelectedId(item.id)}
              >
                <span className="theater-library-thumb">
                  <MediaThumb src={item.thumbnail} alt="" />
                  <i>{item.mode === 'video' ? <Video size={13} /> : <Music2 size={13} />}</i>
                </span>
                <span className="theater-library-copy">
                  <strong>{item.title}</strong>
                  <small>{item.channel}</small>
                  <em>
                    {item.mode === 'video' ? qualityLabel(item.quality) : 'Audio'} · {outputFormatLabel(item.mode, item.videoFormat, item.audioFormat)}
                  </em>
                </span>
                <span className="theater-library-play"><span /></span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
