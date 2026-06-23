import { Clipboard, Link2, LoaderCircle, Search, Sparkles, Zap } from 'lucide-react';
import { MachineVisual } from './MachineVisual';

interface HeroProps {
  url: string;
  analyzing: boolean;
  ready: boolean;
  onUrlChange: (value: string) => void;
  onAnalyze: () => void;
  onPaste: () => void;
}

export function Hero({ url, analyzing, ready, onUrlChange, onAnalyze, onPaste }: HeroProps) {
  return (
    <section className="hero-section">
      <MachineVisual />
      <div className="hero-copy">
        <span className="eyebrow"><Sparkles size={14} /> Anime.js 4.5 powered</span>
        <h1>Blazing fast.<br /><em>Local. Private. Yours.</em></h1>
        <p>Download media through a clean local interface. Nothing is uploaded to an AniDL server.</p>
      </div>
      <form className="url-console" onSubmit={event => { event.preventDefault(); onAnalyze(); }}>
        <div className="url-input-wrap">
          <Link2 size={20} />
          <label>
            <span>YouTube link</span>
            <input
              value={url}
              onChange={event => onUrlChange(event.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        </div>
        <button type="button" className="paste-button" onClick={onPaste}>
          <Clipboard size={16} /> Paste
        </button>
        <button type="submit" className={`analyze-button ${analyzing ? 'is-loading' : ''}`} disabled={!url.trim() || analyzing || !ready}>
          {analyzing ? <LoaderCircle className="spin" size={19} /> : ready ? <Zap size={19} fill="currentColor" /> : <Search size={19} />}
          <span>{analyzing ? 'Analyzing' : ready ? 'Analyze' : 'Setup required'}</span>
        </button>
      </form>
    </section>
  );
}
