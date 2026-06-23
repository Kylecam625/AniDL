import { useEffect, type RefObject } from 'react';
import { createScope, createTimeline, stagger } from 'animejs';

export function useInterfaceAnimations(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (!root.current) return;

    const scope = createScope({
      root,
      mediaQueries: {
        reduceMotion: '(prefers-reduced-motion: reduce)',
        compact: '(max-width: 900px)'
      }
    }).add(self => {
      if (self?.matches.reduceMotion) return;

      createTimeline({ defaults: { ease: 'out(4)' } })
        .add('.command-bar', { opacity: [0, 1], y: [-14, 0], duration: 520 }, 0)
        .add('.command-rail', { opacity: [0, 1], x: [-16, 0], duration: 520 }, 80)
        .add('.command-copy > *', {
          opacity: [0, 1],
          y: [16, 0],
          duration: 560,
          delay: stagger(55, { jitter: 18, seed: 7 })
        }, 130)
        .add('.url-dock', { opacity: [0, 1], y: [14, 0], scale: [0.99, 1], duration: 620 }, 250)
        .add('.stage-surface', { opacity: [0, 1], y: [18, 0], scale: [0.992, 1], duration: 650 }, 360)
        .add('.system-tray', { opacity: [0, 1], y: [14, 0], duration: 520 }, 470);
    });

    return () => scope.revert();
  }, [root]);
}
