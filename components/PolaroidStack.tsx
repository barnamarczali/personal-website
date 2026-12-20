'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { PEN, PENS, PHOTOS, type Pen, type TripPhoto } from '@/lib/data/photos';

type Phase = 'closed' | 'from' | 'open' | 'annotated' | 'swap' | 'closing';
type Dir = 1 | -1;
/** A card in mid-shuffle: to the back of the pile, or (going back) from the back to the top. */
type Shuffle = { card: number; dir: Dir; reverse: boolean };

// Card proportions as fractions of its width: a square photo inside a frame
// that is thicker at the bottom, like an instant print.
const PAD = 0.06;
const PHOTO = 1 - PAD * 2;
const ASPECT = PAD + PHOTO + 0.24;

/** The open pile turns this much, so the top card goes from -4deg to -1.5deg. */
const OPEN_TURN = 2.5;
const MAX_OPEN = 344;
const ZOOM_MS = 520;
const CLOSE_MS = 380;

// The pile brings a new card to the top this often while closed, in one motion
// this long; in the open view the same motion is a little quicker.
const SHUFFLE_EVERY = 5000;
const SHUFFLE_MS = 680;
const SWAP_MS = 560;

const N = PHOTOS.length;
const wrap = (i: number) => (i + N) % N;

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The enlarged card's width, leaving room at the sides for the arrow and "me". */
function openWidth() {
  return Math.round(Math.min(MAX_OPEN, window.innerWidth * 0.62, (window.innerHeight * 0.6) / ASPECT));
}

/** The transform that puts the centred, enlarged pile exactly over the resting one. */
function restTransform(anchor: HTMLElement, width: number) {
  const r = anchor.getBoundingClientRect();
  const dx = r.left + r.width / 2 - window.innerWidth / 2;
  const dy = r.top + r.height / 2 - window.innerHeight / 2;
  return `translate3d(${dx}px, ${dy}px, 0) scale(${r.width / width})`;
}

/** A small seeded random source, so each card's handwriting is the same on every render. */
function seeded(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), h | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (v: number, d = 1) => v.toFixed(d);

/**
 * A pen arrow in the card's own pixels. It comes in from the side of the card
 * nearer Barna, a little above him, and stops just outside his head.
 */
function arrowGeometry(photo: TripPhoto, w: number, pen: Pen) {
  const { me } = photo;
  const h = w * ASPECT;
  const square = w * PHOTO;
  const side = me.x < 0.5 ? -1 : 1;
  // object-position sits at the same fractions, so the head keeps them in the square crop.
  const head = { x: w * PAD + me.x * square, y: w * PAD + me.y * square };
  const radius = me.r * square;

  // From the head towards where the arrow comes from: out to the side and up.
  const out = { x: side / Math.hypot(1, 0.55), y: -0.55 / Math.hypot(1, 0.55) };
  const stop = radius + w * 0.035;
  const end = { x: head.x + out.x * stop, y: head.y + out.y * stop };
  const tail = {
    x: side < 0 ? -w * 0.13 : w * 1.13,
    y: Math.max(h * 0.04, end.y - h * 0.2),
  };

  const { shape, wobble } = pen.arrow;
  const c1 =
    shape === 'hook'
      ? { x: tail.x + side * w * 0.14, y: tail.y + w * 0.16 }
      : { x: tail.x - side * w * 0.2, y: tail.y + w * 0.01 };
  const c2 = { x: end.x + out.x * w * (shape === 'hook' ? 0.26 : 0.18), y: end.y + out.y * w * (shape === 'hook' ? 0.26 : 0.18) };

  const rand = seeded(`${photo.src}:${pen.name}:arrow`);
  const phase = rand() * 6;
  const n = shape === 'loop' ? 48 : 24;
  const length = Math.hypot(end.x - tail.x, end.y - tail.y);
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const x = u * u * u * tail.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * end.x;
    const y = u * u * u * tail.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * end.y;
    const tx = 3 * u * u * (c1.x - tail.x) + 6 * u * t * (c2.x - c1.x) + 3 * t * t * (end.x - c2.x);
    const ty = 3 * u * u * (c1.y - tail.y) + 6 * u * t * (c2.y - c1.y) + 3 * t * t * (end.y - c2.y);
    const len = Math.hypot(tx, ty) || 1;
    const T = { x: tx / len, y: ty / len };
    // The normal that points up the page, so loops and waves sit above the line.
    const Nm = T.x * side > 0 ? { x: T.y, y: -T.x } : { x: -T.y, y: T.x };
    const fade = Math.sin(Math.PI * t);
    let along = 0;
    let across = fade * w * wobble * Math.sin(t * 9 + phase);
    if (shape === 'wave') across += fade * w * 0.032 * Math.sin(t * Math.PI * 3);
    if (shape === 'loop' && t > 0.38 && t < 0.66) {
      const a = ((t - 0.38) / 0.28) * Math.PI * 2;
      const R = Math.max(w * 0.035, length * 0.07);
      along -= R * Math.sin(a);
      across += R * (1 - Math.cos(a));
    }
    return { x: x + T.x * along + Nm.x * across, y: y + T.y * along + Nm.y * across };
  });

  let shaft = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 1; i < n; i++) {
    shaft += ` Q${f(pts[i].x)} ${f(pts[i].y)} ${f((pts[i].x + pts[i + 1].x) / 2)} ${f((pts[i].y + pts[i + 1].y) / 2)}`;
  }
  shaft += ` L${f(end.x)} ${f(end.y)}`;

  // An open V, drawn back from the tip in one flick.
  const angle = Math.atan2(out.y, out.x);
  const barb = (spread: number, len: number) => ({
    x: end.x + Math.cos(angle + spread) * w * len,
    y: end.y + Math.sin(angle + spread) * w * len,
  });
  const b1 = barb(0.5, 0.06);
  const b2 = barb(-0.45, 0.052);
  const tip = `M${f(b1.x)} ${f(b1.y)} L${f(end.x)} ${f(end.y)} L${f(b2.x)} ${f(b2.y)}`;

  return { shaft, tip, tail, side };
}

/** The place name, written on the strip by hand: each card a little differently. */
export function PenTitle({ text, seed, pen }: { text: string; seed: string; pen: Pen }) {
  const rand = seeded(`${seed}:${pen.name}`);
  const spread = (amount: number) => (rand() * 2 - 1) * amount;
  const t = pen.title;
  const tilt = spread(t.tilt);
  const lift = spread(0.06);
  const letters = Array.from(text).map((ch, i) => {
    const first = i === 0;
    const scale = 1 + spread(t.jitter.scale) + (first ? t.swash : 0);
    const rot = spread(t.jitter.rot) - (first ? 3 : 0);
    const y = spread(t.jitter.y) - (first ? 0.03 : 0);
    return (
      <span key={i} style={{ transform: `translateY(${f(y, 3)}em) rotate(${f(rot, 2)}deg) scale(${f(scale, 3)})` }}>
        {ch}
      </span>
    );
  });
  const dip = f(4 + spread(3));
  return (
    <span
      className="pen-title"
      style={{
        fontFamily: pen.font,
        color: pen.ink,
        fontSize: `${t.size}cqw`,
        letterSpacing: `${t.tracking}em`,
        transform: `translateY(${f(lift, 3)}em) rotate(${f(tilt, 2)}deg)`,
      }}
    >
      <span className="pen-letters" aria-hidden="true">
        {letters}
      </span>
      <span className="sr-only">{text}</span>
      {t.underline ? (
        <svg className="pen-underline" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
          <path d={`M${f(2 + spread(3))} ${f(5 + spread(2))} Q 50 ${dip} ${f(97 + spread(3))} ${f(3 + spread(2))}`} />
        </svg>
      ) : null}
    </span>
  );
}

function Frame({ photo, pen }: { photo: TripPhoto; pen: Pen }) {
  const { src, alt, width, height, me, place } = photo;
  return (
    <span className="polaroid-frame">
      <span className="polaroid-photo">
        <Image
          src={src}
          alt={alt}
          width={width}
          height={height}
          // One size for the resting and the open card, so opening reuses the same file.
          sizes={`${MAX_OPEN}px`}
          // Anchored on the owner, so they map to the same spot in the square crop.
          style={{ objectPosition: `${me.x * 100}% ${me.y * 100}%` }}
        />
      </span>
      <span className="polaroid-caption">
        <PenTitle text={place} seed={src} pen={pen} />
      </span>
    </span>
  );
}

/** The arrow and "me", over a card of the given width. */
function Ink({ photo, pen, width }: { photo: TripPhoto; pen: Pen; width: number }) {
  const height = Math.round(width * ASPECT);
  const arrow = arrowGeometry(photo, width, pen);
  return (
    <span className="polaroid-ink" style={{ '--stroke': `${f(pen.arrow.stroke * width, 2)}px` } as CSSProperties}>
      <svg className="polaroid-arrow" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <path className="polaroid-arrow-under polaroid-arrow-shaft" d={arrow.shaft} pathLength={1} />
        <path className="polaroid-arrow-under polaroid-arrow-tip" d={arrow.tip} pathLength={1} />
        <path className="polaroid-arrow-ink polaroid-arrow-shaft" d={arrow.shaft} pathLength={1} />
        <path className="polaroid-arrow-ink polaroid-arrow-tip" d={arrow.tip} pathLength={1} />
      </svg>
      <span
        className="polaroid-me"
        aria-hidden="true"
        style={{
          left: arrow.tail.x,
          top: arrow.tail.y,
          fontFamily: pen.font,
          fontSize: pen.me * width,
          transform: `translate(${arrow.side < 0 ? '-70%' : '-30%'}, -100%)`,
        }}
      >
        me
      </span>
    </span>
  );
}

/** All six cards in one box: the top one in front, two peeking out behind it. */
function Pile({ index, shuffle, pen }: { index: number; shuffle: Shuffle | null; pen: Pen }) {
  return PHOTOS.map((p, i) => {
    const depth = wrap(i - index);
    const moving = shuffle !== null && shuffle.card === i;
    const motion = moving ? (shuffle.reverse ? ' is-returning' : ' is-leaving') : '';
    return (
      <span
        key={p.src}
        className={`polaroid-card${motion}`}
        data-depth={Math.min(depth, 3)}
        style={{ zIndex: N - depth, '--dir': moving ? shuffle.dir : 1 } as CSSProperties}
        aria-hidden={depth !== 0}
      >
        <Frame photo={p} pen={pen} />
      </span>
    );
  });
}

/** A pile of travel Polaroids that shuffles itself, and opens to cycle through them. */
export default function PolaroidStack() {
  const pen = PENS[PEN];
  const [index, setIndex] = useState(0);
  // The photo the arrow points at: it follows `index` once a swap has landed.
  const [inkIndex, setInkIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('closed');
  const [width, setWidth] = useState(MAX_OPEN);
  const [from, setFrom] = useState('');
  const [shuffle, setShuffle] = useState<Shuffle | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reduced, setReduced] = useState(true);

  const anchorRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pileRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>();
  const target = useRef(0);
  const shuffleCount = useRef(0);

  const photo = PHOTOS[index];
  const isOpen = phase !== 'closed';

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onVisibility = () => setHidden(document.hidden);
    const onMotion = () => setReduced(query.matches);
    onVisibility();
    onMotion();
    document.addEventListener('visibilitychange', onVisibility);
    query.addEventListener('change', onMotion);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      query.removeEventListener('change', onMotion);
    };
  }, []);

  const nextSide = (): Dir => {
    shuffleCount.current += 1;
    return shuffleCount.current % 2 ? 1 : -1;
  };

  // While closed and left alone, send the top card to the back every few seconds.
  useEffect(() => {
    if (isOpen || hovered || focused || hidden || reduced) return;
    const t = window.setTimeout(() => {
      setShuffle({ card: index, dir: nextSide(), reverse: false });
      setIndex(wrap(index + 1));
    }, SHUFFLE_EVERY);
    return () => window.clearTimeout(t);
  }, [index, isOpen, hovered, focused, hidden, reduced]);

  useEffect(() => {
    if (!shuffle) return;
    const t = window.setTimeout(() => setShuffle(null), isOpen ? SWAP_MS : SHUFFLE_MS);
    return () => window.clearTimeout(t);
  }, [shuffle, isOpen]);

  const open = useCallback(() => {
    if (!anchorRef.current) return;
    const w = openWidth();
    setShuffle(null);
    setInkIndex(index);
    setWidth(w);
    setFrom(restTransform(anchorRef.current, w));
    setPhase(prefersReducedMotion() ? 'annotated' : 'from');
  }, [index]);

  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    setShuffle(null);
    if (prefersReducedMotion() || !anchorRef.current) {
      setPhase('closed');
      return;
    }
    setFrom(restTransform(anchorRef.current, width));
    setPhase('closing');
  }, [width]);

  /** Next: the top card goes to the back. Previous: the back card comes to the top. */
  const go = useCallback(
    (dir: Dir) => {
      if (phase !== 'annotated') return;
      const next = wrap(index + dir);
      if (prefersReducedMotion()) {
        setIndex(next);
        setInkIndex(next);
        return;
      }
      target.current = next;
      setShuffle({ card: dir === 1 ? index : next, dir: nextSide(), reverse: dir === -1 });
      setIndex(next);
      setPhase('swap');
    },
    [phase, index],
  );

  useEffect(() => {
    if (phase === 'from') {
      // Paint the pile over the resting one first, then let it travel.
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setPhase('open'));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    if (phase === 'open') timer.current = window.setTimeout(() => setPhase('annotated'), ZOOM_MS);
    if (phase === 'closing') timer.current = window.setTimeout(() => setPhase('closed'), CLOSE_MS);
    if (phase === 'swap') {
      timer.current = window.setTimeout(() => {
        setInkIndex(target.current);
        setPhase('annotated');
      }, SWAP_MS);
    }
    return () => window.clearTimeout(timer.current);
  }, [phase]);

  // Focus moves to the enlarged card on open and comes back to the pile after.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpen.current) pileRef.current?.focus({ preventScroll: true });
    if (!isOpen && wasOpen.current) buttonRef.current?.focus({ preventScroll: true });
    wasOpen.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      // Two controls in the dialog: Tab moves between them and nowhere else.
      if (e.key === 'Tab') {
        e.preventDefault();
        const next = document.activeElement === pileRef.current ? closeRef.current : pileRef.current;
        next?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, close, go]);

  const height = Math.round(width * ASPECT);
  const centred = phase !== 'from' && phase !== 'closing';

  return (
    <>
      <span ref={anchorRef} className="polaroid-anchor">
        <button
          ref={buttonRef}
          type="button"
          className="polaroid-rest"
          aria-label={`Trip photos, showing ${photo.place}. Open larger`}
          aria-expanded={isOpen}
          onClick={open}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          // Only keyboard focus holds the pile still; focus returned after a click does not.
          onFocus={(e) => setFocused(e.currentTarget.matches(':focus-visible'))}
          onBlur={() => setFocused(false)}
          style={{ visibility: isOpen ? 'hidden' : undefined }}
        >
          <Pile index={index} shuffle={shuffle} pen={pen} />
        </button>
      </span>

      {isOpen
        ? createPortal(
            <div
              className="polaroid-layer"
              role="dialog"
              aria-modal="true"
              aria-label="Trip photos"
              data-phase={phase}
              onClick={close}
            >
              <div className="polaroid-backdrop" />
              <div
                className="polaroid-open"
                style={{
                  width,
                  height,
                  marginLeft: -width / 2,
                  marginTop: -height / 2,
                  transform: centred ? `rotate(${OPEN_TURN}deg)` : from,
                }}
              >
                <button
                  ref={pileRef}
                  type="button"
                  className="polaroid-pile"
                  aria-label={`${photo.alt}. Next photo`}
                  onClick={(e) => {
                    e.stopPropagation();
                    go(1);
                  }}
                >
                  <Pile index={index} shuffle={shuffle} pen={pen} />
                </button>
                <Ink photo={PHOTOS[inkIndex]} pen={pen} width={width} />
              </div>
              <button
                ref={closeRef}
                type="button"
                className="sr-only"
                onClick={(e) => {
                  e.stopPropagation();
                  close();
                }}
              >
                Close photos
              </button>
              <span className="sr-only" aria-live="polite">
                {photo.place}, photo {index + 1} of {N}
              </span>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
