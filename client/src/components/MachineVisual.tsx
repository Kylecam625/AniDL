import { useEffect, useRef, type CSSProperties } from 'react';
import { animate, createScope, svg } from 'animejs';
import { AlertTriangle, Check, Download, Link2, Pause, RadioTower, ScanSearch } from 'lucide-react';
import type { DownloadMode } from '../types';
import type { VisualState } from '../app/deriveVisualState';

interface TransmissionCoreProps {
  visualState: VisualState;
  mode: DownloadMode;
  progress?: number;
  activity?: number;
  reducedMotion: boolean;
}

function StateGlyph({ visualState }: { visualState: VisualState }) {
  if (visualState === 'analyzing') return <ScanSearch size={34} />;
  if (visualState === 'downloading' || visualState === 'queued' || visualState === 'ready') return <Download size={34} />;
  if (visualState === 'processing') return <RadioTower size={34} />;
  if (visualState === 'paused') return <Pause size={34} fill="currentColor" />;
  if (visualState === 'completed') return <Check size={36} />;
  if (visualState === 'failed') return <AlertTriangle size={34} />;
  return <Link2 size={34} />;
}

export function TransmissionCore({ visualState, mode, progress = 0, activity = 0.25, reducedMotion }: TransmissionCoreProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const clampedProgress = Math.max(0, Math.min(100, progress));
  const normalizedActivity = Math.max(0.15, Math.min(1, activity));
  const circumference = 2 * Math.PI * 78;
  const dashOffset = circumference * (1 - clampedProgress / 100);

  useEffect(() => {
    if (!rootRef.current || reducedMotion) return;
    const scope = createScope({ root: rootRef }).add(() => {
      animate('.core-ring-a', {
        rotate: visualState === 'paused' ? 0 : 360,
        duration: visualState === 'analyzing' ? 5_500 : 13_000,
        loop: true,
        ease: 'linear'
      });
      animate('.core-ring-b', {
        rotate: visualState === 'paused' ? 0 : -360,
        duration: visualState === 'analyzing' ? 4_200 : 18_000,
        loop: true,
        ease: 'linear'
      });
      if (visualState === 'analyzing' || visualState === 'downloading' || visualState === 'processing') {
        const drawables = svg.createDrawable('.core-flow-path');
        animate(drawables, { draw: ['0 0', '0 1'], duration: 950, ease: 'inOutQuad' });
        animate('.core-packet', {
          opacity: [0, 1, 0],
          translateX: [-64, 64],
          duration: visualState === 'downloading' ? 1_100 : 1_650,
          delay: (_target: unknown, index = 0) => index * 240,
          loop: true,
          ease: 'inOutSine'
        });
      }
      if (visualState === 'completed' || visualState === 'failed') {
        animate('.core-burst', { scale: [0.65, 1.22, 1], opacity: [0, 0.8, 0], duration: 820, ease: 'out(3)' });
      }
    });
    return () => scope.revert();
  }, [reducedMotion, visualState]);

  return (
    <div
      ref={rootRef}
      className={`transmission-core state-${visualState} mode-${mode}`}
      style={{ '--core-progress-offset': dashOffset, '--core-activity': normalizedActivity } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 360 360" fill="none">
        <defs>
          <linearGradient id="coreStroke" x1="80" y1="54" x2="278" y2="314" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--core-cyan)" />
            <stop offset=".5" stopColor="var(--core-accent)" />
            <stop offset="1" stopColor="var(--core-success)" />
          </linearGradient>
          <filter id="coreGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <circle className="core-halo" cx="180" cy="180" r="122" />
        <g className="core-ring-a" style={{ transformOrigin: '180px 180px' }}>
          <circle cx="180" cy="180" r="116" strokeDasharray="10 14" />
          <path d="M180 64A116 116 0 0 1 296 180" />
          <path d="M180 296A116 116 0 0 1 64 180" />
        </g>
        <g className="core-ring-b" style={{ transformOrigin: '180px 180px' }}>
          <circle cx="180" cy="180" r="92" strokeDasharray="44 14 8 14" />
          {Array.from({ length: 16 }, (_, index) => {
            const angle = index * 22.5;
            return <line key={index} x1="180" y1="76" x2="180" y2={index % 4 === 0 ? 88 : 84} transform={`rotate(${angle} 180 180)`} />;
          })}
        </g>
        <circle className="core-track" cx="180" cy="180" r="78" />
        <circle className="core-progress" cx="180" cy="180" r="78" strokeDasharray={circumference} strokeDashoffset={dashOffset} />
        <path className="core-flow-path" d="M42 180H112C132 180 138 138 180 138C222 138 228 180 248 180H318" />
        <path className="core-flow-path core-flow-path-secondary" d="M84 246H132C152 246 154 212 180 212C206 212 208 246 228 246H276" />
        <circle className="core-packet packet-one" cx="146" cy="138" r="5" />
        <circle className="core-packet packet-two" cx="214" cy="212" r="4" />
        <circle className="core-burst" cx="180" cy="180" r="64" />
      </svg>
      <div className="core-glyph"><StateGlyph visualState={visualState} /></div>
      <div className="core-label">
        <strong>{visualState === 'idle' ? 'LINK READY' : visualState.toUpperCase()}</strong>
        <span>{mode === 'audio' ? 'AUDIO STREAM' : 'VIDEO STREAM'}</span>
      </div>
    </div>
  );
}
