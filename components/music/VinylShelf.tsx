'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { InkLink } from '@/components/ink';

export type ShelfItem = {
  id: string;
  title: string;
  subtitle?: string;
  url: string;
  artwork: string;
};

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Fixed "randomness", so server and client agree on how the records sit. */
const JITTER = [0.62, 0.15, 0.88, 0.37, 0.71, 0.04, 0.53, 0.29, 0.95, 0.44, 0.8, 0.21, 0.67, 0.09];
const jit = (i: number, salt: number) => JITTER[(i * 5 + salt * 3) % JITTER.length];

/** Clear space kept either side of the record you're looking at. */
const GAP = 8;
/** How far a finger may move between down and up and still count as a tap, not a scroll. */
const TAP_SLOP = 10;
/** How long after a handled tap the browser's own click for it may still arrive. */
const TAP_CLICK_WINDOW = 700;

/** How far a hovered record turns towards you, and how far a pulled-out one does. */
const HOVER_TURN = 64;
const OPEN_TURN = 78;
const MAX_REST_TURN = 48;
const MIN_TURN = -24;

/** The camera: kept here so the layout can see the shelf the way the browser draws it. */
const PERSPECTIVE = 1500;
const ORIGIN_X = 0.6;

type Pose = {
  /** Where the record starts and ends on screen, perspective included. */
  left: number;
  right: number;
  /** The element's own translateX, so its spine's right edge (the hinge) sits where it should. */
  x: number;
  turn: number;
  /** Degrees, in the record's own plane: + tips its top to the right, onto the next record. */
  lean: number;
  /** A neighbour leans on this one: 1 from its left (on its back), -1 from its right (on its cover). */
  bears: 0 | 1 | -1;
  y: number;
  z: number;
};
type Layout = { poses: Pose[]; out: number };
type Shelf = { W: number; S: number; T: number };

const rad = (deg: number) => (deg * Math.PI) / 180;

/** A leading emoji (flags and variation selectors included) and the space after it. */
const LEADING_EMOJI =
  /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f]*)\s+/u;

/** Split "🏠 house" into its emoji and its name; titles without one come back whole. */
function splitTitle(title: string) {
  const match = title.match(LEADING_EMOJI);
  return match ? { emoji: match[1], name: title.slice(match[0].length) } : { emoji: null, name: title };
}

/**
 * Each record is hinged at the right edge of its spine; turning it swings the
 * cover out to the right and back into the shelf. Given where its spine should
 * start on screen, work out where its hinge goes and where its cover (and, if
 * it's out, its disc) ends on screen.
 */
function place(left: number, turn: number, z: number, reach: number, shelf: Shelf) {
  const ox = shelf.W * ORIGIN_X;
  const unproject = (px: number, depth: number) => ox + ((px - ox) * (PERSPECTIVE - depth)) / PERSPECTIVE;
  const hinge = unproject(left, z - shelf.T * Math.sin(rad(turn))) + shelf.T * Math.cos(rad(turn));
  const { x, right } = fromHinge(hinge, turn, z, reach, shelf);
  return { x, right };
}

/** The same, working out from where the hinge stands: where the spine starts and the cover ends on screen. */
function fromHinge(hinge: number, turn: number, z: number, reach: number, { W, S, T }: Shelf) {
  const ox = W * ORIGIN_X;
  const c = Math.cos(rad(turn));
  const s = Math.sin(rad(turn));
  const project = (x: number, depth: number) => ox + ((x - ox) * PERSPECTIVE) / (PERSPECTIVE - depth);
  const coverEnd = project(hinge + reach * S * s, z - reach * S * c);
  return { left: project(hinge - T * c, z - T * s), x: hinge - T, right: Math.max(project(hinge, z), coverEnd) };
}

/** The turn at which a record whose spine starts at `left` ends at `target`. */
function turnFor(left: number, target: number, z: number, shelf: Shelf, lo = 0) {
  let hi = MAX_REST_TURN;
  if (place(left, hi, z, 1, shelf).right <= target) return hi;
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2;
    if (place(left, mid, z, 1, shelf).right < target) lo = mid;
    else hi = mid;
  }
  return lo;
}

/**
 * Which records in a loose run lean, and which way. Most stand upright; now and
 * then one has tipped a few degrees onto its neighbour, or barely at all, and
 * the last one in a long run has slumped back onto the one before it. A record
 * leans on one that stands, and each stands up for at most one.
 */
function chooseLeans(ids: number[], long: boolean) {
  const m = ids.length;
  const lean = ids.map(() => 0);
  const taken = ids.map(() => false);
  const rest = (k: number, dir: 1 | -1, deg: number) => {
    const s = k + dir;
    if (s < 0 || s >= m || taken[k] || taken[s]) return;
    lean[k] = dir * deg;
    taken[k] = taken[s] = true;
  };
  if (long) rest(m - 1, -1, 2.4 + 1.4 * jit(ids[m - 1], 5));
  ids.forEach((id, k) => {
    const r = jit(id, 3);
    const dir = jit(id, 6) < 0.5 ? 1 : -1;
    if (r > 0.78) rest(k, dir, 1.8 + 2 * jit(id, 5));
    else if (r < 0.1) rest(k, dir, 0.5 + 0.5 * jit(id, 5));
  });
  return lean;
}

/**
 * Spread a run of records over [start, end]: loose runs settle, some leaning,
 * packed runs stand straight.
 *
 * A record leans in its own plane, pivoting on the bottom edge on the side it
 * tips to, so its foot stays on the board. It rests on a neighbour turned the
 * same way: the two stand parallel, the gap between them just what the lean
 * closes at the top (S·sin lean), so the top edge meets the neighbour's face.
 * The pair takes one share of the run plus that little extra.
 */
function spread(
  ids: number[],
  start: number,
  end: number,
  restPitch: number,
  shelf: Shelf,
  poses: Pose[],
  minTurn = 0
) {
  const { S, T } = shelf;
  const m = ids.length;
  if (!m) return;
  const loose = (end - start) / m >= restPitch * 0.85;
  const lean = loose ? chooseLeans(ids, end - start > restPitch * 2) : ids.map(() => 0);
  const gap = (k: number) => S * Math.sin(rad(Math.abs(lean[k])));

  // Pairs (a record and the one leaning on it) and singles, left to right.
  const units: number[][] = [];
  for (let k = 0; k < m; k++) {
    const paired = lean[k] > 0 || (k + 1 < m && lean[k + 1] < 0);
    units.push(paired ? [k, k + 1] : [k]);
    if (paired) k++;
  }
  const extra = units.map((u) => (u.length > 1 ? T + gap(lean[u[0]] ? u[0] : u[1]) + 1 : 0));
  const p = (end - start - extra.reduce((a, b) => a + b, 0)) / units.length;

  let cursor = start;
  const lefts = units.map((u, j) => {
    const left = cursor + (j > 0 && loose ? (jit(ids[u[0]], 1) - 0.5) * 0.18 * p : 0);
    cursor += p + extra[j];
    return left + extra[j];
  });

  units.forEach((u, j) => {
    // The right-hand record of a unit shows its cover; it sets the turn for both.
    const k = u[u.length - 1];
    const id = ids[k];
    const left = lefts[j];
    const room = (j < units.length - 1 ? lefts[j + 1] - extra[j + 1] : end) - left;
    const z = -6 * jit(id, 2);
    const turn = turnFor(left, left + room * (0.84 + 0.16 * jit(id, 0)), z, shelf, minTurn);
    const { x, right } = place(left, turn, z, 1, shelf);
    poses[id] = { left, right, x, turn, lean: lean[k], bears: 0, y: 0, z };
    if (u.length === 1) return;

    // Its partner stands just to the left, parallel, a lean's width away.
    const other = u[0];
    const hinge = x + shelf.T - (T + gap(lean[other] ? other : k)) / Math.cos(rad(turn));
    poses[ids[other]] = { ...fromHinge(hinge, turn, z, 1, shelf), turn, lean: lean[other], bears: 0, y: 0, z };
    if (lean[other] > 0) poses[id].bears = 1;
    else poses[ids[other]].bears = -1;
  });
}

function computeLayout(n: number, shelf: Shelf, active: number | null, open: boolean): Layout {
  const { W, S, T } = shelf;
  const poses: Pose[] = new Array(n);
  const all = Array.from({ length: n }, (_, i) => i);
  const restPitch = W / Math.max(1, n);
  spread(all, 0, W, restPitch, shelf, poses);
  if (active === null || active >= n) return { poses, out: 2 };

  const turn = open ? OPEN_TURN : HOVER_TURN;
  const y = open ? -14 : -8;
  const z = open ? 36 : 14;
  // How far along the cover's own width the record reaches: the sleeve, or the sleeve plus the disc.
  let out = open ? S * 0.5 : 2;
  const reach = () => (open ? 0.97 + out / S : 1);
  const widthAt = (left: number) => place(left, turn, z, reach(), shelf).right - left;

  const others = n - 1;
  let minPitch = T + 1;
  const room = W - 2 * GAP - others * minPitch;
  let width = widthAt(poses[active].left);
  if (width > room && open) {
    // Too narrow for the whole disc: slide it out only as far as there's room.
    out = Math.max(0, out - ((width - room) / width) * S * 1.5);
    width = widthAt(poses[active].left);
  }
  if (width > room) minPitch = Math.max(T * 0.6, (W - 2 * GAP - width) / Math.max(1, others));

  const before = active;
  const after = n - 1 - active;
  const lo = before ? before * minPitch + GAP : 0;
  const hi = W - width - (after ? GAP + after * minPitch : 0);
  const left = Math.min(Math.max(poses[active].left, lo), Math.max(lo, hi));
  const { x, right } = place(left, turn, z, reach(), shelf);

  // Packed tight to the left, a record can tip the other way, its cover tucking in behind
  // its neighbours, away from the one you're looking at.
  spread(all.slice(0, active), 0, left - GAP, restPitch, shelf, poses, MIN_TURN);
  spread(all.slice(active + 1), right + GAP, W, restPitch, shelf, poses);
  poses[active] = { left, right, x, turn, lean: 0, bears: 0, y, z };
  return { poses, out };
}

/** Which record a point along the shelf belongs to, as the shelf is drawn. */
function hit(poses: Pose[], x: number, W: number) {
  if (x < -12 || x > W + 12) return null;
  let found = 0;
  poses.forEach((pose, i) => {
    if (pose.left <= x) found = i;
  });
  return found;
}

/**
 * Records standing in a shelf, fanned a little so each shows a sliver of its
 * cover. Pointing at one turns it out to face you and the rest make room;
 * clicking pulls it out and slides the record out to spin. Arrow keys flip
 * through the collection once one is out; Escape puts it back.
 */
// The print area in the cover's top left, as fractions of the artwork.
const PRINT_AREA = { w: 0.55, h: 0.3 };
const LIGHT_ARTWORK = 0.62;
/** The strip of artwork along the hinge edge, where the print wraps round onto the spine. */
const SPINE_STRIP = 0.25;
const LIGHT_SPINE = 0.55;

/** What the artwork tells us about printing on and around it. */
type Tone = {
  /** The title on the cover's top left wants dark ink. */
  darkInk: boolean;
  /** The spine's card colour, and the ink its title is printed in. */
  spine: string;
  spineInk: string;
};

const luminance = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/**
 * Read the artwork through a small canvas: how light it is where the title is
 * printed, and the colour that dominates its hinge edge (which becomes the
 * spine's card). Null if the image can't be read.
 */
function readArtwork(src: string): Promise<Tone | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => resolve(null);
    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let print = 0;
        let printCount = 0;
        // Colours along the hinge edge, bucketed coarsely so the most common one wins.
        const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const i = (y * size + x) * 4;
            const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
            if (x < size * PRINT_AREA.w && y < size * PRINT_AREA.h) {
              print += luminance(r, g, b);
              printCount++;
            }
            if (x < size * SPINE_STRIP) {
              const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
              const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
              buckets.set(key, { n: bucket.n + 1, r: bucket.r + r, g: bucket.g + g, b: bucket.b + b });
            }
          }
        }
        let top = { n: 0, r: 0, g: 0, b: 0 };
        buckets.forEach((bucket) => {
          if (bucket.n > top.n) top = bucket;
        });
        const [r, g, b] = [top.r / top.n, top.g / top.n, top.b / top.n].map(Math.round);
        resolve({
          darkInk: print / printCount > LIGHT_ARTWORK,
          spine: `rgb(${r} ${g} ${b})`,
          spineInk: luminance(r, g, b) > LIGHT_SPINE ? '#17181c' : '#f2eee5',
        });
      } catch {
        // Artwork served without CORS can't be read; the white print and plain card stay.
        resolve(null);
      }
    };
    img.src = src;
  });
}

/** Each artwork URL's tone, once it has been read. */
function useArtworkTones(items: ShelfItem[]) {
  const [tones, setTones] = useState<ReadonlyMap<string, Tone>>(() => new Map());
  const key = items.map((item) => item.artwork).join('|');
  useEffect(() => {
    let live = true;
    const srcs = key ? key.split('|') : [];
    Promise.all(srcs.map(async (src) => [src, await readArtwork(src)] as const)).then((found) => {
      if (!live) return;
      setTones(new Map(found.filter((entry): entry is readonly [string, Tone] => entry[1] !== null)));
    });
    return () => {
      live = false;
    };
  }, [key]);
  return tones;
}

/**
 * One light, from the upper left and in front. A face's shade is how far it's
 * turned from that light; the spine darkens as the cover swings out to face you.
 */
const LIGHT = { x: -0.38, z: 0.925 };
const shadeOf = (nx: number, nz: number, strength: number, max: number) =>
  Math.min(max, Math.max(0, (0.97 - Math.max(0, nx * LIGHT.x + nz * LIGHT.z)) * strength));

function lighting(pose: Pose, T: number) {
  const t = rad(pose.turn);
  const [c, s] = [Math.cos(t), Math.sin(t)];
  // A leaning record bears down on the edge it pivots on: its shadow gathers there.
  const tip = Math.sign(pose.lean);
  return {
    // The spine faces you at rest and turns away to the left; the cover's front turns towards you.
    spine: shadeOf(-s, c, 0.6, 0.45),
    cover: shadeOf(c, s, 0.34, 0.32),
    // The contact shadow stays on the shelf where the record stood when it's lifted and pulled
    // out: undo the lift and the pull, in the record's own (turned) frame.
    contact: `translate3d(${(-pose.z * s).toFixed(1)}px, ${(-pose.y).toFixed(1)}px, ${(-pose.z * c).toFixed(1)}px) translateX(${(tip * T * 0.3).toFixed(1)}px) scaleX(${tip ? 0.5 : 1})`,
  };
}

/** The lean, about the bottom edge on the side the record tips to (its hinge edge, or the far one). */
function leanTransform(lean: number, T: number) {
  const a = rad(lean);
  const [dx, dy] = lean < 0 ? [-T * (1 - Math.cos(a)), T * Math.sin(a)] : [0, 0];
  return `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotateZ(${lean.toFixed(2)}deg)`;
}

export default function VinylShelf({ items, label }: { items: ShelfItem[]; label: string }) {
  const tones = useArtworkTones(items);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  /** Whether the last thing the visitor did was point, so focus from a click doesn't count as keyboard focus. */
  const pointing = useRef(false);
  /** The last press: what kind of pointer, and where it went down, so a touch tap can be told from a scroll. */
  const press = useRef<{ type: string; x: number; y: number }>({ type: 'mouse', x: 0, y: 0 });
  /** When a touch tap last opened or closed a record, so the click the browser fires after it is skipped. */
  const tappedAt = useRef(-Infinity);
  const justTapped = () => performance.now() - tappedAt.current < TAP_CLICK_WINDOW;
  /** The pointer's latest x, the frame that will place it, and the placing as of the latest render. */
  const pointerX = useRef(0);
  const moveFrame = useRef(0);
  const hoverAt = useRef<(x: number) => void>(() => {});
  const [width, setWidth] = useState(560);
  const [measured, setMeasured] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);

  useIsoLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = (w: number) => setWidth(Math.round(w));
    measure(el.getBoundingClientRect().width - 24);
    // Only start animating once the first measured layout has been drawn.
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setMeasured(true)));
    const observer = new ResizeObserver(([entry]) => measure(entry.contentRect.width));
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const n = items.length;
  const narrow = width < 440;
  const S = narrow ? 128 : 164;
  const T = narrow ? 14 : 16;
  const active = selected ?? hovered ?? focused;
  const shelf = { W: width, S, T };
  const { poses, out } = computeLayout(n, shelf, active, selected !== null);
  const current = selected === null ? null : items[selected];

  const select = (i: number | null) => {
    setSelected(i);
    if (i !== null) buttons.current[i]?.focus({ preventScroll: true });
  };

  /** The record under the pointer, settled against the layout that pointing at it produces. */
  const pick = (x: number) => {
    if (selected !== null) return hit(poses, x, width);
    let j = hit(computeLayout(n, shelf, hovered, false).poses, x, width);
    for (let k = 0; k < 4 && j !== null; k++) {
      const next = hit(computeLayout(n, shelf, j, false).poses, x, width);
      if (next === j) break;
      j = next;
    }
    return j;
  };

  // The mouse can report many moves a frame; place it once a frame, against the latest render.
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    pointerX.current = event.clientX;
    if (moveFrame.current) return;
    moveFrame.current = requestAnimationFrame(() => {
      moveFrame.current = 0;
      if (stageRef.current) hoverAt.current(pointerX.current - stageRef.current.getBoundingClientRect().left);
    });
  };
  hoverAt.current = (x: number) => {
    const j = pick(x);
    if (j !== hovered) setHovered(j);
  };

  const toggle = (i: number) => select(i === selected ? null : i);

  // Mouse clicks go to the record the pointer has turned out, wherever on it they land.
  const onShelfClick = (event: MouseEvent) => {
    if (justTapped()) return;
    if ((event.target as Element).closest('.vinyl') || !stageRef.current) return;
    const j = hovered ?? pick(event.clientX - stageRef.current.getBoundingClientRect().left);
    if (j !== null) toggle(j);
  };

  // Taps are placed by the layout too, not by the browser's hit-test: iOS Safari
  // often misses a sleeve turned in 3D, so a tap on it would do nothing.
  const onPointerUp = (event: PointerEvent) => {
    const start = press.current;
    if (start.type === 'mouse' || !stageRef.current) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP) return;
    const j = pick(event.clientX - stageRef.current.getBoundingClientRect().left);
    if (j === null) return;
    tappedAt.current = performance.now();
    toggle(j);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // The keyboard takes over from the pointer until it moves again.
    pointing.current = false;
    setHovered(null);
    if (event.key === 'Escape') return setSelected(null);
    if (selected === null) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      select((selected + 1) % n);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      select((selected - 1 + n) % n);
    }
  };

  return (
    <section aria-label={label} onKeyDown={onKeyDown}>
      <div
        ref={wrapRef}
        className="vinyl-stage-wrap"
        onPointerMove={onPointerMove}
        onPointerLeave={() => {
          cancelAnimationFrame(moveFrame.current);
          moveFrame.current = 0;
          setHovered(null);
        }}
        onPointerDown={(event) => {
          pointing.current = true;
          press.current = { type: event.pointerType, x: event.clientX, y: event.clientY };
        }}
        onPointerUp={onPointerUp}
        onClick={onShelfClick}
      >
        <div
          ref={stageRef}
          className="vinyl-stage"
          data-ready={measured || undefined}
          style={{ height: S + 28, perspective: PERSPECTIVE, perspectiveOrigin: `${ORIGIN_X * 100}% 20%`, '--s': `${S}px`, '--t': `${T}px` } as CSSProperties}
        >
          <div aria-hidden className="vinyl-shelf-top" />

          {items.map((item, i) => {
            const pose = poses[i];
            const isOpen = i === selected;
            const { emoji, name } = splitTitle(item.title);
            const tone = tones.get(item.artwork);
            const light = lighting(pose, T);
            // No two sleeves are quite alike: card stock, fading, how much they've been handled.
            const finish = 0.86 + 0.28 * jit(i, 7);
            const style = {
              zIndex: i === active ? n + 1 : i + 1,
              transform: `translate3d(${pose.x.toFixed(2)}px, ${pose.y}px, ${pose.z.toFixed(2)}px) rotateY(${(-pose.turn).toFixed(2)}deg)`,
              '--lean': leanTransform(pose.lean, T),
              '--spine': tone?.spine,
              '--spine-ink': tone?.spineInk,
              '--spine-shade': (light.spine * finish).toFixed(3),
              '--cover-shade': (light.cover * finish).toFixed(3),
              '--contact': light.contact,
              // Where a neighbour leans on this one, a little light is shut out.
              '--bear-back': pose.bears === 1 ? 0.34 : 0,
              '--bear-front': pose.bears === -1 ? 0.3 : 0,
              // How worn this sleeve is: some show their ring and corners clearly, some barely.
              '--wear': (0.35 + 0.65 * jit(i, 4)).toFixed(2),
            } as CSSProperties;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                onClick={(event) => {
                  // A touch tap was already placed in onPointerUp; keyboard clicks (detail 0) still land here.
                  if (event.detail > 0 && justTapped()) return;
                  toggle(event.detail > 0 && hovered !== null ? hovered : i);
                }}
                onFocus={() => {
                  if (!pointing.current) setFocused(i);
                }}
                onBlur={() => setFocused((f) => (f === i ? null : f))}
                aria-pressed={isOpen}
                aria-label={`${name}${item.subtitle ? ` by ${item.subtitle}` : ''}`}
                className={`vinyl ${isOpen ? 'is-open' : ''} ${i === active ? 'is-active' : ''} ${i === focused ? 'is-focused' : ''}`}
                style={style}
              >
                {/* Where the sleeve stands on the board: a soft shadow lying on the shelf. */}
                <span aria-hidden className="vinyl-contact" />

                {/* The sleeve itself, leaning (or not) on its foot. */}
                <span className="vinyl-body">
                  {/* The spine: folded card in the artwork's edge colour, with the plain title. */}
                  <span className="vinyl-spine">
                    <span className="vinyl-spine-title">{name}</span>
                  </span>

                  {/* The cover runs back from the spine; the record sits inside it. */}
                  <span className="vinyl-cover">
                    <span className="vinyl-record" style={{ '--out': `${isOpen ? out.toFixed(1) : 2}px` } as CSSProperties}>
                      <span className={`vinyl-disc ${isOpen ? 'is-spinning' : ''}`}>
                        <span className="vinyl-label" style={{ backgroundImage: `url(${item.artwork})` }} />
                      </span>
                    </span>
                    {/* The front: the artwork printed on matte card, with the title printed top left. */}
                    <span className="vinyl-front">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.artwork} alt="" loading="lazy" className="vinyl-art" />
                      <span aria-hidden className={`vinyl-tag ${tone?.darkInk ? 'is-dark-ink' : ''}`}>
                        {emoji && <span className="vinyl-tag-emoji">{emoji}</span>}
                        <span className="vinyl-tag-name">{name}</span>
                        {item.subtitle && <span className="vinyl-tag-sub">{item.subtitle}</span>}
                      </span>
                      <span aria-hidden className="vinyl-shade" />
                    </span>
                    <span className="vinyl-back" style={{ backgroundImage: `url(${item.artwork})` }} />
                  </span>
                </span>
              </button>
            );
          })}

          <div aria-hidden className="vinyl-shelf-front">
            <span>{label}</span>
          </div>
        </div>
      </div>

      <p className="home-small mt-4 min-h-[1.6em]" aria-live="polite">
        {current && (
          <>
            <span className="text-brand-text">{current.title}</span>
            {current.subtitle && <span className="text-brand-text/70"> {current.subtitle}</span>}
            <span className="text-brand-text/50"> · </span>
            <InkLink href={current.url}>listen ↗</InkLink>
          </>
        )}
      </p>
    </section>
  );
}
