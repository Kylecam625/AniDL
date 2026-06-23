import { useEffect, type RefObject } from 'react';
import { animate, createScope, createTimeline, stagger, svg, waapi } from 'animejs';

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
        .add('.topbar', { opacity: [0, 1], y: [-18, 0], duration: 650 }, 0)
        .add('.left-sidebar', { opacity: [0, 1], x: [-28, 0], duration: 760 }, 80)
        .add('.hero-copy > *', {
          opacity: [0, 1],
          y: [20, 0],
          duration: 650,
          delay: stagger(70, { jitter: 24, seed: 7 })
        }, 130)
        .add('.url-console', { opacity: [0, 1], y: [16, 0], scale: [0.985, 1], duration: 700 }, 300)
        .add('.workspace .main-card', { opacity: [0, 1], y: [22, 0], scale: [0.985, 1], duration: 780 }, 390)
        .add('.settings-panel', { opacity: [0, 1], duration: 760 }, 190)
        .add('.status-bar', { opacity: [0, 1], y: [18, 0], duration: 680 }, 450);

      const drawables = svg.createDrawable('.circuit-draw');
      animate(drawables, {
        draw: ['0 0', '0 1'],
        duration: 1_700,
        delay: stagger(75, { jitter: 35, seed: 12 }),
        ease: 'inOutQuad'
      });

      waapi.animate('.energy-streak', {
        x: ['-35%', '145%'],
        opacity: [0, 0.95, 0],
        scaleX: [0.35, 1.35],
        duration: (_, index) => 1_600 + index * 280,
        delay: stagger(420, { jitter: 240, seed: 4 }),
        loop: true,
        ease: 'linear'
      });

      waapi.animate('.ambient-particle', {
        y: [18, -90],
        x: (_, index) => index % 2 ? [0, 18] : [0, -16],
        opacity: [0, 0.9, 0],
        scale: [0.5, 1.2, 0.2],
        duration: (_, index) => 3_800 + index * 210,
        delay: stagger(260, { jitter: 520, seed: 9 }),
        loop: true,
        ease: 'linear'
      });

      animate('.rotor-core', { rotate: 360, duration: 14_000, loop: true, ease: 'linear' });
      animate('.rotor-ring', { rotate: -360, duration: 9_000, loop: true, ease: 'linear' });
      animate('.machine-float', {
        y: [-4, 5],
        rotate: [-1.5, 1.5],
        alternate: true,
        loop: true,
        duration: 2_700,
        ease: 'inOutSine'
      });
      animate('.status-pulse', {
        opacity: [0.35, 1],
        scale: [0.8, 1.15],
        alternate: true,
        loop: true,
        duration: 1_100,
        ease: 'inOutSine'
      });
    });

    return () => scope.revert();
  }, [root]);
}
