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

      const timeline = createTimeline({ defaults: { ease: 'out(4)' } });
      if (root.current?.querySelector('.command-bar')) {
        timeline.add('.command-bar', { opacity: [0, 1], y: [-14, 0], duration: 520 }, 0);
      }
      if (root.current?.querySelector('.command-rail')) {
        timeline.add('.command-rail', { opacity: [0, 1], x: [-16, 0], duration: 520 }, 80);
      }
      if (root.current?.querySelector('.command-copy > *')) {
        timeline.add('.command-copy > *', {
          opacity: [0, 1],
          y: [16, 0],
          duration: 560,
          delay: stagger(55, { jitter: 18, seed: 7 })
        }, 130);
      }
      if (root.current?.querySelector('.url-dock')) {
        timeline.add('.url-dock', { opacity: [0, 1], y: [14, 0], scale: [0.99, 1], duration: 620 }, 250);
      }
      if (root.current?.querySelector('.stage-surface')) {
        timeline.add('.stage-surface', { opacity: [0, 1], y: [18, 0], scale: [0.992, 1], duration: 650 }, 360);
      }
      if (root.current?.querySelector('.system-tray')) {
        timeline.add('.system-tray', { opacity: [0, 1], y: [14, 0], duration: 520 }, 470);
      }
    });

    return () => scope.revert();
  }, [root]);
}
