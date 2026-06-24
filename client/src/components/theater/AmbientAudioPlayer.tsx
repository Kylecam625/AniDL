import { useCallback, useEffect, useRef, type KeyboardEvent } from 'react';
import { ExternalLink, Music2, Radio, Sparkles } from 'lucide-react';
import type { HistoryItem } from '../../types';
import { useMediaPlayback } from '../../hooks/useMediaPlayback';
import { MediaControls } from './MediaControls';

interface AmbientAudioPlayerProps {
  item: HistoryItem;
  src: string;
  ambientEnabled: boolean;
  onOpenExternal: () => void;
}

export function AmbientAudioPlayer({ item, src, ambientEnabled, onOpenExternal }: AmbientAudioPlayerProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const frameRef = useRef<number | null>(null);
  const playback = useMediaPlayback(audioRef, item.id);

  const ensureAudioGraph = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audioContextRef.current) {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;
      const source = context.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(context.destination);
      audioContextRef.current = context;
      analyserRef.current = analyser;
      sourceRef.current = source;
    }

    if (audioContextRef.current.state === 'suspended') await audioContextRef.current.resume();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * ratio));
      canvas.height = Math.max(1, Math.floor(rect.height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const draw = (time: number) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      context.clearRect(0, 0, width, height);

      const analyser = analyserRef.current;
      const bins = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
      if (analyser && bins) analyser.getByteFrequencyData(bins);

      const barCount = 56;
      const gap = 3;
      const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);
      let energy = 0;

      for (let index = 0; index < barCount; index += 1) {
        const frequencyIndex = bins ? Math.floor((index / barCount) * bins.length * 0.72) : 0;
        const idle = 0.14 + (Math.sin(time / 560 + index * 0.48) + 1) * 0.055;
        const normalized = bins ? (bins[frequencyIndex] ?? 0) / 255 : idle;
        const eased = Math.max(0.055, normalized * normalized * 0.88 + normalized * 0.2);
        energy += normalized;
        const barHeight = Math.max(4, eased * height * 0.72);
        const x = index * (barWidth + gap);
        const y = height - barHeight;
        const blend = index / Math.max(1, barCount - 1);
        const red = Math.round(255 - blend * 104);
        const green = Math.round(49 + blend * 172);
        const blue = Math.round(87 + blend * 129);
        const gradient = context.createLinearGradient(0, y, 0, height);
        gradient.addColorStop(0, `rgba(${red}, ${green}, ${blue}, .96)`);
        gradient.addColorStop(1, `rgba(${red}, ${green}, ${blue}, .12)`);
        context.fillStyle = gradient;
        context.beginPath();
        context.roundRect(x, y, barWidth, barHeight, Math.min(barWidth / 2, 3));
        context.fill();
      }

      const averageEnergy = energy / barCount;
      stage.style.setProperty('--audio-energy', String(Math.max(0.08, averageEnergy)));
      frameRef.current = window.requestAnimationFrame(draw);
    };

    frameRef.current = window.requestAnimationFrame(draw);
    return () => {
      observer.disconnect();
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
    };
  }, []);

  useEffect(() => () => {
    sourceRef.current?.disconnect();
    analyserRef.current?.disconnect();
    void audioContextRef.current?.close();
  }, []);

  const togglePlay = async () => {
    if (audioRef.current?.paused) await ensureAudioGraph();
    await playback.togglePlay();
  };

  const handleKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.key === ' ' || event.key.toLowerCase() === 'k') {
      event.preventDefault();
      void togglePlay();
    } else if (event.key === 'ArrowLeft') playback.seekBy(event.shiftKey ? -10 : -5);
    else if (event.key === 'ArrowRight') playback.seekBy(event.shiftKey ? 10 : 5);
    else if (event.key.toLowerCase() === 'm') playback.toggleMuted();
  };

  return (
    <div
      ref={stageRef}
      className={`ambient-audio-stage ${ambientEnabled ? 'ambient-on' : 'ambient-off'}`}
      onKeyDown={handleKeyboard}
      tabIndex={0}
      aria-label={`Audio player: ${item.title}`}
    >
      <audio ref={audioRef} src={src} preload="metadata" />
      <div className="audio-glow audio-glow-one" aria-hidden="true" />
      <div className="audio-glow audio-glow-two" aria-hidden="true" />
      <div className="audio-star-field" aria-hidden="true" />

      <div className="audio-player-body">
        <div className="audio-art-orbit">
          <div className="audio-orbit-ring audio-orbit-ring-one" />
          <div className="audio-orbit-ring audio-orbit-ring-two" />
          <div className={`audio-artwork ${playback.paused ? 'is-paused' : 'is-playing'}`}>
            <img src={item.thumbnail} alt="" />
            <div className="audio-artwork-shade" />
            <span className="audio-artwork-center"><Music2 size={22} /></span>
          </div>
        </div>

        <div className="audio-track-copy">
          <div className="audio-mode-label"><Radio size={13} /> AniDL listening room</div>
          <h2>{item.title}</h2>
          <p>{item.channel}</p>
          {ambientEnabled && <span className="audio-reactive-badge"><Sparkles size={12} /> Audio reactive</span>}
        </div>
      </div>

      <canvas ref={canvasRef} className="audio-spectrum" aria-hidden="true" />

      {playback.error ? (
        <div className="audio-error-strip">
          <span>{playback.error}</span>
          <button type="button" onClick={onOpenExternal}><ExternalLink size={14} /> Open externally</button>
        </div>
      ) : (
        <MediaControls
          paused={playback.paused}
          currentTime={playback.currentTime}
          duration={playback.duration}
          buffered={playback.buffered}
          volume={playback.volume}
          muted={playback.muted}
          playbackRate={playback.playbackRate}
          onTogglePlay={() => void togglePlay()}
          onSeekBy={playback.seekBy}
          onSeekTo={playback.seekTo}
          onVolumeChange={playback.changeVolume}
          onToggleMuted={playback.toggleMuted}
          onPlaybackRateChange={playback.changePlaybackRate}
        />
      )}
    </div>
  );
}
