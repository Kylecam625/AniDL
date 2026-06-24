import { useEffect, type RefObject } from 'react';

type Rgb = readonly [number, number, number];

const VIDEO_AURA_COLORS: Record<string, Rgb> = {
  top: [255, 49, 87],
  right: [48, 136, 255],
  bottom: [124, 72, 255],
  left: [255, 214, 92],
  center: [206, 79, 166]
};

function writeColor(target: HTMLElement, name: string, color: Rgb): void {
  target.style.setProperty(`--ambient-${name}`, color.join(' '));
}

export function useVideoAmbient(
  videoRef: RefObject<HTMLVideoElement | null>,
  targetRef: RefObject<HTMLElement | null>,
  enabled: boolean
): void {
  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;

    for (const [name, color] of Object.entries(VIDEO_AURA_COLORS)) writeColor(target, name, color);
    target.dataset.ambientActive = enabled ? 'true' : 'false';
    target.dataset.ambientReady = 'true';

    return () => {
      target.dataset.ambientActive = 'false';
    };
  }, [enabled, targetRef, videoRef]);
}
