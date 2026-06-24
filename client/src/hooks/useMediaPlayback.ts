import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

export interface MediaPlaybackController {
  paused: boolean;
  currentTime: number;
  duration: number;
  buffered: number;
  volume: number;
  muted: boolean;
  playbackRate: number;
  waiting: boolean;
  error: string | null;
  togglePlay: () => Promise<void>;
  seekBy: (seconds: number) => void;
  seekTo: (seconds: number) => void;
  changeVolume: (volume: number) => void;
  toggleMuted: () => void;
  changePlaybackRate: (rate: number) => void;
}

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(Math.max(value, minimum), maximum);

function readNumber(key: string, fallback: number): number {
  const value = Number(window.localStorage.getItem(key));
  return Number.isFinite(value) ? value : fallback;
}

export function useMediaPlayback<T extends HTMLMediaElement>(
  mediaRef: RefObject<T | null>,
  storageKey: string
): MediaPlaybackController {
  const [paused, setPaused] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolumeState] = useState(() => clamp(readNumber('anidl:theater:volume', 0.82), 0, 1));
  const [muted, setMuted] = useState(() => window.localStorage.getItem('anidl:theater:muted') === '1');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastSavedSecond = useRef(-1);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;

    const savedVolume = clamp(readNumber('anidl:theater:volume', 0.82), 0, 1);
    const savedMuted = window.localStorage.getItem('anidl:theater:muted') === '1';
    media.volume = savedVolume;
    media.muted = savedMuted;

    const updateTime = () => {
      setCurrentTime(media.currentTime || 0);
      const wholeSecond = Math.floor(media.currentTime || 0);
      if (wholeSecond !== lastSavedSecond.current && wholeSecond % 2 === 0) {
        lastSavedSecond.current = wholeSecond;
        window.localStorage.setItem(`anidl:theater:position:${storageKey}`, String(media.currentTime || 0));
      }
    };

    const updateDuration = () => {
      const nextDuration = Number.isFinite(media.duration) ? media.duration : 0;
      setDuration(nextDuration);
      const savedPosition = readNumber(`anidl:theater:position:${storageKey}`, 0);
      if (savedPosition > 2 && savedPosition < nextDuration - 5) media.currentTime = savedPosition;
    };

    const updateBuffered = () => {
      if (!media.buffered.length || !Number.isFinite(media.duration) || media.duration <= 0) {
        setBuffered(0);
        return;
      }
      const end = media.buffered.end(media.buffered.length - 1);
      setBuffered(clamp(end / media.duration, 0, 1));
    };

    const updateVolume = () => {
      setVolumeState(media.volume);
      setMuted(media.muted);
      window.localStorage.setItem('anidl:theater:volume', String(media.volume));
      window.localStorage.setItem('anidl:theater:muted', media.muted ? '1' : '0');
    };

    const onPlay = () => { setPaused(false); setWaiting(false); setError(null); };
    const onPause = () => setPaused(true);
    const onWaiting = () => setWaiting(true);
    const onCanPlay = () => setWaiting(false);
    const onRateChange = () => setPlaybackRate(media.playbackRate);
    const onError = () => {
      const code = media.error?.code;
      const detail = code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED
        ? 'This file format or codec is not supported by this browser.'
        : 'The media file could not be loaded.';
      setError(detail);
      setWaiting(false);
    };

    media.addEventListener('timeupdate', updateTime);
    media.addEventListener('durationchange', updateDuration);
    media.addEventListener('loadedmetadata', updateDuration);
    media.addEventListener('progress', updateBuffered);
    media.addEventListener('play', onPlay);
    media.addEventListener('pause', onPause);
    media.addEventListener('waiting', onWaiting);
    media.addEventListener('canplay', onCanPlay);
    media.addEventListener('playing', onCanPlay);
    media.addEventListener('volumechange', updateVolume);
    media.addEventListener('ratechange', onRateChange);
    media.addEventListener('error', onError);

    updateTime();
    updateDuration();
    updateBuffered();
    updateVolume();

    return () => {
      window.localStorage.setItem(`anidl:theater:position:${storageKey}`, String(media.currentTime || 0));
      media.removeEventListener('timeupdate', updateTime);
      media.removeEventListener('durationchange', updateDuration);
      media.removeEventListener('loadedmetadata', updateDuration);
      media.removeEventListener('progress', updateBuffered);
      media.removeEventListener('play', onPlay);
      media.removeEventListener('pause', onPause);
      media.removeEventListener('waiting', onWaiting);
      media.removeEventListener('canplay', onCanPlay);
      media.removeEventListener('playing', onCanPlay);
      media.removeEventListener('volumechange', updateVolume);
      media.removeEventListener('ratechange', onRateChange);
      media.removeEventListener('error', onError);
    };
  }, [mediaRef, storageKey]);

  const togglePlay = useCallback(async () => {
    const media = mediaRef.current;
    if (!media) return;
    if (media.paused) {
      try {
        await media.play();
      } catch (playError) {
        setError(playError instanceof Error ? playError.message : 'Playback could not start.');
      }
    } else {
      media.pause();
    }
  }, [mediaRef]);

  const seekBy = useCallback((seconds: number) => {
    const media = mediaRef.current;
    if (!media) return;
    const maximum = Number.isFinite(media.duration) ? media.duration : Number.MAX_SAFE_INTEGER;
    const nextTime = clamp(media.currentTime + seconds, 0, maximum);
    media.currentTime = nextTime;
    setCurrentTime(nextTime);
    window.localStorage.setItem(`anidl:theater:position:${storageKey}`, String(nextTime));
  }, [mediaRef, storageKey]);

  const seekTo = useCallback((seconds: number) => {
    const media = mediaRef.current;
    if (!media) return;
    const maximum = Number.isFinite(media.duration) ? media.duration : Number.MAX_SAFE_INTEGER;
    const nextTime = clamp(seconds, 0, maximum);
    media.currentTime = nextTime;
    setCurrentTime(nextTime);
    window.localStorage.setItem(`anidl:theater:position:${storageKey}`, String(nextTime));
  }, [mediaRef, storageKey]);

  const changeVolume = useCallback((nextVolume: number) => {
    const media = mediaRef.current;
    if (!media) return;
    media.volume = clamp(nextVolume, 0, 1);
    if (media.volume > 0 && media.muted) media.muted = false;
  }, [mediaRef]);

  const toggleMuted = useCallback(() => {
    const media = mediaRef.current;
    if (media) media.muted = !media.muted;
  }, [mediaRef]);

  const changePlaybackRate = useCallback((rate: number) => {
    const media = mediaRef.current;
    if (media) media.playbackRate = rate;
  }, [mediaRef]);

  return {
    paused,
    currentTime,
    duration,
    buffered,
    volume,
    muted,
    playbackRate,
    waiting,
    error,
    togglePlay,
    seekBy,
    seekTo,
    changeVolume,
    toggleMuted,
    changePlaybackRate
  };
}
