'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { Scene, SCENE_DESCRIPTION, TEXT_CUE, type Theme } from '@/components/skyline/scene';
import { useTheme } from '@/lib/theme';

// 60fps, with a little slack so a 60Hz display never drops every other frame.
const FRAME_MS = 1000 / 60 - 2;

/** CSS pixels per art pixel. Phones get finer pixels so more of the scene fits. */
function pixelSize(width: number) {
  if (width < 640) return 2;
  if (width < 1700) return 3;
  return 4;
}

/**
 * Canvas pixels per CSS pixel. On a HiDPI screen the canvas is drawn at device
 * resolution, so moving sprites step half a CSS pixel at a time and glide
 * instead of ticking. Art pixels stay whole either way.
 */
function backingScale(cssWidth: number, cssHeight: number) {
  if ((window.devicePixelRatio || 1) < 1.5) return 1;
  return cssWidth * cssHeight * 4 <= 16_000_000 ? 2 : 1;
}

/** The theme as the page has it right now; the hook can lag a render behind on hydration. */
const pageTheme = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

/**
 * Fills its positioned parent. The scene is rebuilt when the parent changes
 * size or the theme changes; only the first build plays the entrance.
 * `onTextCue` fires once, when the entrance is ready for the page text (at
 * once if there is no entrance).
 *
 * Sets `--skyline-clear` on the parent: how far, in CSS pixels, the skyline
 * rises from the bottom under the centre column, so the text can keep clear.
 */
export default function Skyline({ onTextCue }: { onTextCue?: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cueRef = useRef(onTextCue);
  cueRef.current = onTextCue;
  const rebuildRef = useRef<(() => void) | null>(null);
  const [theme] = useTheme();

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!wrap || !canvas || !ctx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let scene: Scene | null = null;
    let hasPlayedIntro = false;
    let raf = 0;
    let last = 0;
    let resizeTimer = 0;
    let cued = false;
    const cue = () => {
      if (cued) return;
      cued = true;
      cueRef.current?.();
    };

    const build = () => {
      const width = wrap.clientWidth;
      const height = wrap.clientHeight;
      if (!width || !height) return;
      const P = pixelSize(width);
      const W = Math.ceil(width / P);
      const H = Math.ceil(height / P);
      const theme = pageTheme();
      if (scene && scene.W === W && scene.H === H && scene.theme === theme) return;

      // Drawn in art pixels at full canvas resolution: the art stays blocky
      // while moving sprites can sit on any canvas pixel.
      const k = backingScale(W * P, H * P);
      canvas.width = W * P * k;
      canvas.height = H * P * k;
      canvas.style.width = `${W * P}px`;
      canvas.style.height = `${H * P}px`;
      ctx.setTransform(P * k, 0, 0, P * k, 0, 0);
      ctx.imageSmoothingEnabled = false;

      // Keep the text column (35rem, plus a margin) clear where there is sky
      // beside it. On narrow screens the text spans the width.
      const clearBand = width >= 760 ? Math.ceil(320 / P) : 0;
      const lowBand = clearBand || Math.ceil((width / 2 - 20) / P);
      const intro = !hasPlayedIntro && !reduceMotion;
      scene = new Scene(W, H, { intro, clearBand, lowBand, pixel: P * k, theme });
      hasPlayedIntro = true;
      if (!intro) cue();
      scene.render(ctx);
      wrap.dataset.ready = 'true';
      wrap.parentElement?.style.setProperty('--skyline-clear', `${(H - scene.bandTop) * P}px`);
    };
    rebuildRef.current = build;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!scene || now - last < FRAME_MS) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      scene.update(dt);
      scene.render(ctx);
      if (scene.t >= TEXT_CUE) cue();
    };

    const start = () => {
      if (reduceMotion || raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const onVisibility = () => (document.hidden ? stop() : start());

    build();
    start();
    // If the canvas never gets a size, the text must not wait on it.
    const fallback = window.setTimeout(cue, 2500);

    const observer = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(build, 120);
    });
    observer.observe(wrap);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      rebuildRef.current = null;
      observer.disconnect();
      window.clearTimeout(resizeTimer);
      window.clearTimeout(fallback);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // A theme switch repaints the finished scene before the next paint, so the
  // canvas and the page change colour in the same frame, with no entrance.
  useLayoutEffect(() => {
    rebuildRef.current?.();
  }, [theme]);

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={SCENE_DESCRIPTION}
      className="skyline absolute inset-0 overflow-hidden pointer-events-none select-none"
    >
      <canvas ref={canvasRef} className="absolute left-0 bottom-0" style={{ imageRendering: 'pixelated' }} />
    </div>
  );
}
