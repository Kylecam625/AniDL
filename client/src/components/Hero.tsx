import { Clipboard, Link2, LoaderCircle, LockKeyhole, Search, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import type { DownloadMode, MediaMetadata } from '../types';
import type { VisualState } from '../app/deriveVisualState';
import { TransmissionCore } from './MachineVisual';

interface HeroProps {
  url: string;
  analyzing: boolean;
  ready: boolean;
  metadata: MediaMetadata | null;
  mode: DownloadMode;
  visualState: VisualState;
  activeProgress: number;
  activity: number;
  reducedMotion: boolean;
  onUrlChange: (value: string) => void;
  onAnalyze: () => void;
  onPaste: () => void;
}

function deckCopy(visualState: VisualState): { kicker: string; title: string; body: string } {
  if (visualState === 'analyzing') {
    return {
      kicker: 'Inspecting streams',
      title: 'Scanning the source.',
      body: 'AniDL is reading metadata and preparing available video and audio options.'
    };
  }
  if (visualState === 'ready') {
    return {
      kicker: 'Streams ready',
      title: 'Choose the final file.',
      body: 'The media is inspected. Select a format, quality, and output mode below.'
    };
  }
  if (visualState === 'downloading') {
    return {
      kicker: 'Transfer active',
      title: 'The core is moving data.',
      body: 'Progress, speed, and ETA are shown in the active transfer stage.'
    };
  }
  if (visualState === 'processing') {
    return {
      kicker: 'Merging streams',
      title: 'Finalizing the output.',
      body: 'FFmpeg is joining streams and writing the completed local file.'
    };
  }
  if (visualState === 'completed') {
    return {
      kicker: 'Complete',
      title: 'The file is home.',
      body: 'Reveal the downloaded file from the transfer stage or open it from history.'
    };
  }
  if (visualState === 'failed') {
    return {
      kicker: 'Needs attention',
      title: 'The transfer stopped.',
      body: 'Review the error details, logs, or try another public video link.'
    };
  }
  return {
    kicker: 'Local media engine',
    title: 'Bring the media home.',
    body: 'Paste a public YouTube link, inspect available streams, and save the final file locally.'
  };
}

export function Hero({
  url,
  analyzing,
  ready,
  metadata,
  mode,
  visualState,
  activeProgress,
  activity,
  reducedMotion,
  onUrlChange,
  onAnalyze,
  onPaste
}: HeroProps) {
  const copy = deckCopy(visualState);

  return (
    <section className={`command-deck stage-surface state-${visualState}`} aria-labelledby="command-deck-title" aria-busy={analyzing}>
      <div className="command-copy">
        <span className="eyebrow"><Sparkles size={15} /> {copy.kicker}</span>
        <h1 id="command-deck-title">{copy.title}</h1>
        <p>{copy.body}</p>
        <div className="value-markers" aria-label="AniDL guarantees">
          <span><ShieldCheck size={15} /> Local</span>
          <span><Zap size={15} /> Original quality</span>
          <span><LockKeyhole size={15} /> Private by design</span>
        </div>
      </div>

      <TransmissionCore
        visualState={visualState}
        mode={mode}
        progress={activeProgress}
        activity={activity}
        reducedMotion={reducedMotion}
      />

      <form className="url-dock" onSubmit={event => { event.preventDefault(); onAnalyze(); }}>
        <div className="url-input-wrap">
          <Link2 size={21} />
          <label>
            <span>YouTube link</span>
            <input
              value={url}
              onChange={event => onUrlChange(event.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              autoComplete="off"
              spellCheck={false}
              aria-invalid={url.length > 0 && !/youtu\.be|youtube\.com/i.test(url)}
            />
          </label>
        </div>
        <button type="button" className="paste-button" onClick={onPaste}>
          <Clipboard size={17} /> Paste
        </button>
        <button type="submit" className={`analyze-button ${analyzing ? 'is-loading' : ''}`} disabled={!url.trim() || analyzing || !ready}>
          {analyzing ? <LoaderCircle className="spin" size={19} /> : ready ? <Zap size={19} fill="currentColor" /> : <Search size={19} />}
          <span>{analyzing ? 'Analyzing' : metadata ? 'Analyze again' : ready ? 'Analyze' : 'Setup required'}</span>
        </button>
      </form>
    </section>
  );
}
