import type { EffectsLevel } from '../app/uiPreferences';
import type { VisualState } from '../app/deriveVisualState';

interface BackgroundFXProps {
  visualState: VisualState;
  effectsLevel: EffectsLevel;
  reducedMotion: boolean;
}

export function BackgroundFX({ visualState, effectsLevel, reducedMotion }: BackgroundFXProps) {
  const particleCount = reducedMotion || effectsLevel === 'off' ? 0 : effectsLevel === 'high' ? 8 : 4;
  return (
    <div className="background-fx" data-state={visualState} data-effects={effectsLevel} aria-hidden="true">
      <div className="noise-layer" />
      <div className="grid-layer" />
      <div className="vignette-layer" />
      <div className="state-glow state-glow-primary" />
      <div className="state-glow state-glow-secondary" />
      <svg className="circuit-cluster" viewBox="0 0 620 360" fill="none">
        <path d="M42 188H154L194 148H298" />
        <path d="M298 148H390L430 108H578" />
        <path d="M92 250H212L248 286H398" />
        <path d="M360 62V114L326 148" />
        <circle cx="194" cy="148" r="4" />
        <circle cx="430" cy="108" r="4" />
        <circle cx="248" cy="286" r="4" />
      </svg>
      <div className="particle-field">
        {Array.from({ length: particleCount }, (_, index) => (
          <span key={index} className={`ambient-particle particle-${index + 1}`} />
        ))}
      </div>
    </div>
  );
}
