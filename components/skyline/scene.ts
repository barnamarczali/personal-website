/**
 * Budapest and New York joined by one bridge: the Chain Bridge from the
 * Budapest side, the Brooklyn Bridge from the New York side, meeting in the
 * middle of the span. At night the city is lit; by day it stands in sunlight.
 *
 * Everything is drawn in art pixels. The city is painted once to an offscreen
 * canvas; each frame composites sky, clouds, the city, the river reflection,
 * boats and the near quay on top, at full canvas resolution so moving sprites
 * can sit between art pixels.
 */

import { DAY, NIGHT, type Palette } from './palette';

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const pick = <T,>(rng: Rng, list: T[]) => list[Math.floor(rng() * list.length)];

export type Theme = 'dark' | 'light';

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Light = {
  x: number;
  y: number;
  on: string;
  off: string;
  /** Seconds after start at which the light comes on during the intro. */
  at: number;
  /** Windows may flicker; bridge bulbs and landmark floodlights never do. */
  flicker: boolean;
  /** The layer the light is painted on: the city, or the bridge while it is still being built. */
  g: CanvasRenderingContext2D;
};

type Blinker = { x: number; y: number; color: string; period: number; phase: number };
type Star = { x: number; y: number; color: string; twinkle: boolean; phase: number; speed: number };
/** A cloud drifts right and wraps within [lo, hi], so it never crosses the text column. */
type Cloud = { img: HTMLCanvasElement; x: number; y: number; speed: number; lo: number; hi: number };
type Boat = { kind: 'cruise' | 'ferry'; x: number; y: number; speed: number; length: number };
type Car = { x: number; speed: number; dir: 1 | -1 };
type Note = { x: number; y: number; age: number };
/** A flag flown from a pole whose foot is at (x, base). */
type Flag = { x: number; base: number; kind: 'hu' | 'us' };

/** Flag cloth colours, lit and in the shadow of a fold. */
const FLAG = {
  red: ['#cf3a40', '#94262c'],
  white: ['#ebe7dc', '#aea99d'],
  green: ['#3f8052', '#2b5a39'],
  blue: ['#2f4a86', '#1f305a'],
};

/**
 * `clearBand`: half-width, in art pixels, of a centre column kept free of
 * stars and clouds so the text over it stays legible. 0 on narrow screens,
 * where the text spans the width and the stars are thinned instead.
 * `lowBand`: half-width of the centre column in which nothing rises above the
 * bridge, so the text can sit in clean sky above it. Defaults to `clearBand`.
 * `pixel`: canvas pixels per art pixel. Moving sprites snap to canvas pixels.
 */
export type SceneOptions = {
  intro: boolean;
  seed?: number;
  clearBand?: number;
  lowBand?: number;
  pixel?: number;
  theme?: Theme;
};

/* The entrance, in seconds. The two halves of the bridge draw out from their
   banks and meet mid-river at MEET; at night the lights then run outward from
   there, and the page text is cued at TEXT_CUE so everything has landed by 2s. */
const MEET = 0.8;
const LIGHTS_SPAN = 0.62;
export const TEXT_CUE = 1.05;

const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

/** The Dohány Street Synagogue's width: two towers and the front between them. */
const SYNAGOGUE_W = 19;

/** How far the bridge rises above the waterline, to the tip of the US flag's pole. */
const BRIDGE_RISE = 56;

/* -------------------------------------------------------------------------- */
/*  Scene                                                                     */
/* -------------------------------------------------------------------------- */

export class Scene {
  readonly W: number;
  readonly H: number;
  readonly theme: Theme;
  /** Top of everything inside the low band, in art pixels from the top of the scene. */
  readonly bandTop: number;

  // Layout, in art pixels.
  private readonly quayH = 9;
  private readonly waterH: number;
  private readonly wl: number; // waterline
  private readonly qy: number; // top of the near quay
  private readonly cx: number;
  private readonly S: number; // half the main span
  private readonly Bk: number; // back span length
  private readonly xA: number; // Budapest anchorage
  private readonly xB: number; // New York anchorage
  private readonly deckY: number;

  private readonly day: boolean;
  private readonly c: Palette;
  private readonly rng: Rng;
  private readonly city: HTMLCanvasElement;
  private cctx: CanvasRenderingContext2D;
  /** The bridge, kept apart from the city until the entrance has built it. */
  private readonly bridgeLayer: HTMLCanvasElement;
  private readonly bctx: CanvasRenderingContext2D;
  private bridgeMerged = false;
  private readonly P: number;
  private readonly orb: HTMLCanvasElement;
  private readonly orbX: number;
  private readonly orbY: number;
  private readonly clearBand: number;
  private readonly lowBand: number;

  private lights: Light[] = [];
  private lightCursor = 0;
  private bulbs: Light[] = [];
  private blinkers: Blinker[] = [];
  private stars: Star[] = [];
  private clouds: Cloud[] = [];
  private boats: Boat[] = [];
  private tram = { x: -40, speed: 7 };
  private cars: Car[] = [];
  private notes: Note[] = [];
  private flags: Flag[] = [];
  private torch: { x: number; y: number } | null = null;
  private plane = { x: -20, y: 0, active: false, wait: 6 };
  private shooting: { x: number; y: number; age: number } | null = null;
  private nextShooting = 14;
  private flickerIn = 3;
  private offWindows: { light: Light; until: number }[] = [];
  private nextNote = 1.5;

  t = 0;

  constructor(
    W: number,
    H: number,
    { intro, seed = 1987, clearBand = 0, lowBand, pixel = 1, theme = 'dark' }: SceneOptions
  ) {
    this.W = W;
    this.H = H;
    this.theme = theme;
    this.day = theme === 'light';
    this.c = this.day ? DAY : NIGHT;
    this.clearBand = clearBand;
    this.lowBand = lowBand ?? clearBand;
    this.P = pixel;
    // The city draws from its own generator, so it is the same city by day and by night.
    this.rng = mulberry32(seed);

    this.waterH = clamp(Math.round(H * 0.085), 18, 30);
    this.qy = H - this.quayH;
    this.wl = this.qy - this.waterH;
    this.cx = Math.round(W / 2);
    this.S = Math.round(clamp(W * 0.15, 44, 78));
    this.Bk = Math.round(this.S * 0.46);
    this.xA = this.cx - this.S - this.Bk;
    this.xB = this.cx + this.S + this.Bk;
    this.deckY = this.wl - 11;
    this.bandTop = this.wl - BRIDGE_RISE;

    this.city = document.createElement('canvas');
    this.city.width = W;
    this.city.height = this.wl + 2;
    this.cctx = this.city.getContext('2d')!;
    this.bridgeLayer = document.createElement('canvas');
    this.bridgeLayer.width = W;
    this.bridgeLayer.height = this.wl + 2;
    this.bctx = this.bridgeLayer.getContext('2d')!;

    this.orbX = Math.round(W * 0.86);
    // On a narrow screen the text spans the width, so the moon waits below it.
    this.orbY = clearBand ? Math.max(12, this.wl - 150) : this.bandTop - 26;
    this.orb = this.day ? this.makeSun() : this.makeMoon();

    this.buildSky(mulberry32(seed + 1), mulberry32(seed + 2));
    this.buildCity();

    // Lights come on in a wave that starts at the middle of the bridge.
    this.lights.sort((a, b) => a.at - b.at);
    if (!intro) {
      this.mergeBridge();
      for (const light of this.lights) this.lightPaint(light, light.on);
      this.lightCursor = this.lights.length;
      this.t = 4;
    }

    this.buildTraffic();
  }

  /* ------------------------------------------------------------------------ */
  /*  Drawing primitives on the city layer                                    */
  /* ------------------------------------------------------------------------ */

  private paint(x: number, y: number, color: string, w = 1, h = 1) {
    if (w <= 0 || h <= 0) return;
    this.cctx.fillStyle = color;
    this.cctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  private line(x0: number, y0: number, x1: number, y1: number, color: string) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.paint(x0, y0, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** Whether a span of columns falls inside the low band under the text. */
  private inBand(x: number, w: number) {
    return this.lowBand > 0 && x + w > this.cx - this.lowBand && x < this.cx + this.lowBand;
  }

  /** When a city light comes on: a wave running out from mid-river, with a little scatter. */
  private lightTime(x: number) {
    const d = Math.abs(x - this.cx) / Math.max(this.W / 2, 1);
    return MEET + 0.06 + d * LIGHTS_SPAN + this.rng() * 0.12;
  }

  /** When a bridge light comes on: a clean chase out from the meeting point, no scatter. */
  private bridgeLightTime(x: number) {
    const d = Math.abs(x - this.cx) / Math.max(this.xB - this.cx, 1);
    return MEET + d * 0.3;
  }

  /**
   * A window or lamp. At night it waits for the entrance to switch it on; by
   * day it is painted at once, in the palette's glass colour.
   */
  private addLight(x: number, y: number, on: string, off: string, flicker = true, at?: number) {
    const when = at ?? this.lightTime(x);
    if (this.day) {
      this.paint(x, y, on);
      return null;
    }
    const light: Light = { x, y, on, off, at: when, flicker, g: this.cctx };
    this.lights.push(light);
    return light;
  }

  private lightPaint(light: Light, color: string) {
    light.g.fillStyle = color;
    light.g.fillRect(light.x, light.y, 1, 1);
  }

  /** Bake the finished bridge into the city layer, so the river reflects it like everything else. */
  private mergeBridge() {
    if (this.bridgeMerged) return;
    this.cctx.drawImage(this.bridgeLayer, 0, 0);
    for (const light of this.lights) if (light.g === this.bctx) light.g = this.cctx;
    this.bridgeMerged = true;
  }

  /** Clip to what the entrance has built of the bridge so far: both banks, both towers, and the spans between. */
  private clipBuilt(g: CanvasRenderingContext2D) {
    const { cx, S, xA, xB, H, W } = this;
    const p = easeInOutCubic(clamp(this.t / MEET, 0, 1));
    const left = Math.round(xA + 2 + (cx - xA - 2) * p);
    const right = Math.round(xB - 2 - (xB - 2 - cx) * p);
    g.beginPath();
    g.rect(0, 0, left + 1, H);
    g.rect(right, 0, W - right, H);
    g.rect(cx - S - 7, 0, 15, H);
    g.rect(cx + S - 8, 0, 17, H);
    g.clip();
    return { left, right, p };
  }

  /** Sprites move in canvas pixels, not art pixels. */
  private snap(x: number) {
    return Math.round(x * this.P) / this.P;
  }

  private windows(
    x: number,
    y: number,
    w: number,
    h: number,
    off: string,
    colors: string[],
    p: number,
    { dx = 2, dy = 2, ox = 1, oy = 1 } = {}
  ) {
    for (let yy = y + oy; yy < y + h - 1; yy += dy) {
      for (let xx = x + ox; xx < x + w - 1; xx += dx) {
        if (this.rng() < p) this.addLight(xx, yy, pick(this.rng, colors), off);
      }
    }
  }

  /* ------------------------------------------------------------------------ */
  /*  Sky                                                                     */
  /* ------------------------------------------------------------------------ */

  private makeMoon() {
    const { orb } = this.c;
    const r = 6;
    const c = document.createElement('canvas');
    c.width = c.height = r * 2 + 1;
    const g = c.getContext('2d')!;
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        const d = Math.sqrt(x * x + y * y);
        if (d > r + 0.3) continue;
        // Waning gibbous: the left limb sits in shade.
        g.fillStyle = x < -r * 0.55 && d > r - 2.2 ? orb.shade : orb.body;
        g.fillRect(x + r, y + r, 1, 1);
      }
    }
    g.fillStyle = orb.mark;
    for (const [x, y] of [
      [4, 4],
      [5, 4],
      [8, 7],
      [6, 9],
      [7, 9],
      [9, 4],
      [3, 7],
    ]) {
      g.fillRect(x, y, 1, 1);
    }
    return c;
  }

  /** A flat pixel sun: a disc with a lit upper left and a deeper rim at the lower right. */
  private makeSun() {
    const { orb } = this.c;
    const r = 6;
    const c = document.createElement('canvas');
    c.width = c.height = r * 2 + 1;
    const g = c.getContext('2d')!;
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        const d = Math.sqrt(x * x + y * y);
        if (d > r + 0.3) continue;
        let color = orb.body;
        if (d > r - 1.3 && x + y > 1) color = orb.shade;
        else if (x + y < -3 && d < r - 1.6 && d > 1.8) color = orb.mark;
        g.fillStyle = color;
        g.fillRect(x + r, y + r, 1, 1);
      }
    }
    return c;
  }

  /**
   * A cumulus: a flat-bottomed base of overlapping puffs with taller ones on
   * top, shaded in four tones. The light sits up and to the right, so upper and
   * right-facing edges catch a rim and the underside falls into shade. Band
   * edges are dithered so the tones blend without going soft.
   */
  private makeCloud(rng: Rng, w: number, h: number) {
    const { cloud } = this.c;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const floor = h - 1;
    // A flat slab with rounded ends makes the base...
    const slab = Math.round(h * 0.32);
    const top = floor - slab;
    const inSlab = (x: number, y: number) => {
      if (y > floor + 0.5 || y < top) return false;
      const r = slab / 2;
      const l = w * 0.05 + r;
      const rr = w * 0.95 - r;
      if (x >= l && x <= rr) return true;
      const ex = x < l ? l : rr;
      return (x - ex) ** 2 + (y - (top + r)) ** 2 < (r + 0.5) ** 2;
    };
    // ...and rounded lobes sit on it, tallest in the middle.
    const lobes: [number, number, number][] = [];
    const n = Math.max(3, Math.round(w / 11));
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const mid = 1 - Math.abs(f - 0.5) * 2;
      const lx = w * (0.1 + 0.8 * f) + (rng() - 0.5) * 3;
      const r = Math.max(2, (top - 1) * (0.35 + 0.6 * mid * mid + (rng() - 0.5) * 0.2));
      lobes.push([lx, top + r * 0.15, Math.min(r, top - 0.5)]);
    }
    const inside = (x: number, y: number) =>
      y < floor + 0.5 && (inSlab(x, y) || lobes.some(([lx, ly, r]) => ((x - lx) / 1.2) ** 2 + (y - ly) ** 2 < r * r));

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const cx = x + 0.5;
        const cy = y + 0.5;
        if (!inside(cx, cy)) continue;
        const depth = y / h; // 0 at the top of the canvas, 1 at the floor
        const checker = (x + y) % 2 === 0;
        let color = depth > 0.8 || (depth > 0.68 && checker) ? cloud.base : cloud.body;
        if (!inside(cx - 1, cy) && depth > 0.4) color = cloud.base;
        // Each lobe casts a little shade into the one below it.
        if (!inside(cx, cy - 1) || (!inside(cx, cy - 2) && checker)) color = cloud.top;
        if (!inside(cx, cy - 1) && (!inside(cx + 1, cy - 1) || x > w * 0.55)) color = cloud.rim;
        if (!inside(cx + 1, cy) && depth < 0.6) color = cloud.top;
        if (depth > 0.5 && depth <= 0.8 && !inside(cx, cy + 3) && checker) color = cloud.base;
        g.fillStyle = color;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  private buildSky(starRng: Rng, cloudRng: Rng) {
    const { W, wl, c } = this;
    const narrow = !this.clearBand;
    const half = W / 2;

    if (!this.day) {
      // The text sits in starless sky: wide screens keep the centre column
      // clear, narrow ones (where the text spans the width) keep everything
      // above the text line clear and scatter stars only just above the city.
      const count = Math.round((W * wl) / (narrow ? 1600 : 1000));
      const textLine = this.bandTop - 30;
      for (let i = 0; i < count; i++) {
        const roll = starRng();
        const x = Math.floor(starRng() * W);
        const y = Math.floor(starRng() * (wl - 24));
        const phase = starRng() * Math.PI * 2;
        const speed = 0.6 + starRng() * 1.6;
        const tw = starRng();
        if (!narrow && Math.abs(x - half) < this.clearBand + 3) continue;
        if (narrow && y < textLine) continue;
        this.stars.push({
          x,
          y,
          color: roll >= 0.35 ? c.star.dim : roll < 0.07 ? c.star.bright : c.star.mid,
          twinkle: tw < 0.3,
          phase,
          speed,
        });
      }
    }

    const clouds = narrow ? 2 : 3 + Math.round(W / 130);
    for (let i = 0; i < clouds; i++) {
      const w = 24 + Math.floor(cloudRng() * 26);
      const h = Math.round(w * (0.36 + cloudRng() * 0.08));
      const [lo, hi] = narrow
        ? [-w - 4, W + 4]
        : i % 2 === 0
          ? [-w - 4, half - this.clearBand - w]
          : [half + this.clearBand, W + 4];
      // On a narrow screen clouds stay low, below the text.
      const yLo = narrow ? this.bandTop - 30 : 6;
      const ySpan = narrow ? 24 : Math.max(10, wl - 70);
      this.clouds.push({
        img: this.makeCloud(cloudRng, w, h),
        lo,
        hi,
        x: lo + cloudRng() * Math.max(1, hi - lo),
        y: Math.floor(yLo + cloudRng() * ySpan),
        speed: 0.5 + cloudRng() * 1.3,
      });
    }
    // High above the text, where it crosses nothing.
    this.plane.y = clamp(Math.round(wl * 0.05), 6, 14);
  }

  /* ------------------------------------------------------------------------ */
  /*  Budapest                                                                */
  /* ------------------------------------------------------------------------ */

  /**
   * Right edge of the castle district. It is tied to the Chain Bridge's Buda
   * tower, a few pixels to its left, so the tower and its flag always stand
   * clear of the castle, against sky and plain hillside.
   */
  private castleRight() {
    return this.cx - this.S - 13;
  }

  /** Left edge of the Parliament: close enough that its end pavilion just overlaps the castle terrace. */
  private parliamentLeft() {
    return this.castleRight() - 166;
  }

  /** Height of Castle Hill: lower when the castle falls under the text, so it never tops the bridge. */
  private castleHill() {
    return this.inBand(this.castleRight() - 68, 70) ? BRIDGE_RISE - 36 : 33;
  }

  private ridge(pts: [number, number][], body: string, tree: string, top: string, lights: boolean) {
    const { wl } = this;
    const heightAt = (x: number) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, h0] = pts[i];
        const [x1, h1] = pts[i + 1];
        if (x >= x0 && x <= x1) return h0 + ((h1 - h0) * (x - x0)) / (x1 - x0);
      }
      return 0;
    };
    const end = pts[pts.length - 1][0];
    for (let x = 0; x < end; x++) {
      const h = Math.round(heightAt(x));
      if (h <= 0) continue;
      this.paint(x, wl - h, body, 1, h);
      // A ragged tree line with a lit crest, and dappled woods on the slopes.
      if (this.rng() < 0.45) this.paint(x, wl - h - 1, tree);
      else if (this.rng() < 0.5) this.paint(x, wl - h, top);
      for (let y = wl - h + 2; y < wl - 2; y += 2) {
        if (this.rng() < 0.16) this.paint(x, y, tree);
      }
      if (lights && this.rng() < 0.05 && h > 12) {
        this.addLight(x, wl - Math.round(h * (0.25 + this.rng() * 0.6)), pick(this.rng, this.c.warm), body);
      }
    }
  }

  private hills() {
    const { c } = this;
    const castle = this.castleHill();
    const cR = this.castleRight();
    const gx = this.parliamentLeft() + 24; // Gellért Hill, behind the Parliament
    // The Buda Hills, far behind, give the Budapest side some height.
    this.ridge(
      [
        [-10, 34],
        [cR - 215, 40],
        [cR - 185, 33],
        [cR - 165, 38],
        [cR - 143, 30],
        [cR - 115, 26],
        [cR - 85, 18],
        [cR - 65, 0],
      ],
      c.hillFar,
      c.hillFarTree,
      c.hillFar,
      false
    );
    this.ridge(
      [
        [-10, 24],
        [gx - 60, 30],
        [gx - 22, 28],
        [gx, 44], // Gellért Hill
        [gx + 10, 36],
        [gx + 26, 25],
        [cR - 82, 22],
        [cR - 74, castle - 2],
        [cR - 70, castle], // Castle Hill
        [cR + 2, castle],
        [cR + 12, Math.round(castle * 0.72)],
        [cR + 22, Math.round(castle * 0.36)],
        [cR + 30, 0],
      ],
      c.hill,
      c.hillTree,
      c.hillTop,
      true
    );
  }

  private libertyStatue(sx: number) {
    const { liberty } = this.c;
    const top = this.wl - 44;
    // Citadel wall along the summit.
    this.paint(sx - 9, top + 1, liberty.citadel, 18, 2);
    this.paint(sx - 10, top, liberty.citadel, 2, 1);
    this.paint(sx + 8, top, liberty.citadel, 2, 1);
    this.paint(sx - 2, top - 3, liberty.base, 5, 3);
    this.paint(sx - 1, top - 13, liberty.body, 3, 10);
    this.paint(sx + 1, top - 13, liberty.shade, 1, 10);
    this.paint(sx, top - 18, liberty.figure, 1, 5);
    // Arms raised, holding the palm leaf over her head.
    this.paint(sx - 1, top - 19, liberty.figure, 3, 1);
    this.paint(sx - 3, top - 20, liberty.figure, 7, 1);
    this.paint(sx - 4, top - 21, liberty.figure);
    this.paint(sx + 4, top - 21, liberty.figure);
  }

  private budaCastle() {
    const { wl } = this;
    const k = this.c.castle;
    const plateau = wl - this.castleHill();
    // Left to right: the palace, Matthias Church, then the bastion nearest the bridge.
    const bL = this.castleRight() - 16;

    // Fisherman's Bastion: a white arcade along the plateau edge, its
    // turrets capped with pointed stone hats.
    this.paint(bL, plateau - 3, k.bastionShade, 16, 3);
    this.paint(bL, plateau - 3, k.bastion, 16, 1);
    for (let x = bL + 1; x < bL + 15; x += 2) {
      this.addLight(x, plateau - 1, k.bastionWin, k.bastionShade, false);
    }
    for (const [dx, h] of [
      [1, 6],
      [6, 10],
      [11, 7],
    ]) {
      const x = bL + dx;
      const top = plateau - 3 - h;
      this.paint(x, top + 3, k.bastion, 3, h - 3);
      this.paint(x + 2, top + 3, k.bastionShade, 1, h - 3);
      this.addLight(x + 1, top + 5, k.bastionWin, k.bastion, false);
      this.paint(x - 1, top + 2, k.bastion, 5, 1);
      this.paint(x, top + 1, k.bastion, 3, 1);
      this.paint(x + 1, top - 1, k.bastion, 1, 2);
    }

    // Matthias Church: a nave under Zsolnay tiles in a diamond pattern, and the
    // gothic bell tower beside it.
    const mx = bL - 12;
    const nave = plateau - 8;
    this.paint(mx - 6, nave, k.church, 12, 8);
    this.paint(mx + 5, nave, k.churchShade, 1, 8);
    for (let x = mx - 5; x < mx + 5; x += 3) {
      this.addLight(x, nave + 3, k.churchWin, k.church, false);
      this.addLight(x, nave + 4, k.churchWin, k.church, false);
    }
    for (let r = 0; r < 6; r++) {
      const y = nave - 1 - r;
      const inset = Math.floor(r / 2);
      for (let x = mx - 6 + inset; x < mx + 6 - inset; x++) {
        this.paint(x, y, k.tiles[(Math.abs(x - mx) + r) % 4]);
      }
    }
    const tx = mx + 7;
    const towerTop = plateau - 22;
    this.paint(tx - 1, towerTop, k.tower, 4, plateau - towerTop);
    this.paint(tx + 2, towerTop, k.towerShade, 1, plateau - towerTop);
    for (const y of [towerTop + 3, towerTop + 8, towerTop + 13]) {
      this.paint(tx - 1, y - 1, k.towerHi, 3, 1);
      this.addLight(tx, y, k.towerWin, k.tower, false);
      this.addLight(tx, y + 1, k.towerWin, k.tower, false);
    }
    this.paint(tx - 2, towerTop, k.towerCap, 6, 1);
    this.paint(tx - 2, towerTop - 1, k.towerCap);
    this.paint(tx + 3, towerTop - 1, k.towerCap);
    for (let i = 0; i < 11; i++) {
      const [sx, w] = i < 3 ? [tx - 1, 4] : i < 7 ? [tx, 2] : [tx, 1];
      this.paint(sx, towerTop - 1 - i, i % 3 === 1 ? k.towerHi : k.tower, w, 1);
    }
    this.paint(tx, towerTop - 13, k.spireTip, 1, 2);
    this.paint(tx - 1, towerTop - 12, k.spireTip, 3, 1);

    // The Royal Palace, with its colonnaded drum and copper dome.
    const pw = 30;
    const px0 = mx - 6 - pw - 1;
    const py = plateau - 9;
    this.paint(px0 - 2, plateau - 2, k.terrace, pw + 4, 2);
    this.paint(px0, py, k.stone, pw, 7);
    this.paint(px0, py, k.stoneHi, pw, 1);
    for (let x = px0 + 1; x < px0 + pw - 1; x += 2) this.paint(x, py + 1, k.stoneShade, 1, 6);
    for (let x = px0 + 2; x < px0 + pw - 1; x += 2) {
      if (this.rng() < 0.7) this.addLight(x, py + 2, k.win, k.stone, true);
      if (this.rng() < 0.7) this.addLight(x, py + 5, k.win, k.stone, true);
    }
    this.paint(px0, py - 2, k.roofline, pw, 2);
    this.paint(px0 + pw - 1, py - 2, k.stoneShade, 1, 9);
    const dc = px0 + Math.floor(pw / 2);
    // Portico with a pediment.
    this.paint(dc - 5, py - 3, k.stoneHi, 11, 3);
    // The drum's plinth, behind the pediment, so the drum sits on the roof
    // rather than balancing on the pediment's tip.
    this.paint(dc - 4, py - 6, k.stone, 9, 3);
    for (let i = 0; i < 3; i++) this.paint(dc - 4 + i * 2, py - 4 - i, k.stoneHi, 9 - i * 4, 1);
    // Drum.
    const drumTop = py - 12;
    this.paint(dc - 4, drumTop, k.stone, 9, 6);
    for (let x = dc - 4; x <= dc + 4; x += 2) this.paint(x, drumTop + 1, k.stoneHi, 1, 5);
    for (let x = dc - 3; x <= dc + 3; x += 2) this.addLight(x, drumTop + 3, k.drumWin, k.stone, false);
    this.paint(dc - 5, drumTop, k.stoneHi, 11, 1);
    // Dome: a low, round cupola as wide as the drum's cornice, ribbed.
    const R = 5;
    const Hd = 5;
    for (let i = 0; i < Hd; i++) {
      const hw = Math.max(0, Math.round(R * Math.sqrt(1 - (i / Hd) ** 2)));
      const y = drumTop - 1 - i;
      this.paint(dc - hw, y, k.dome, hw * 2 + 1, 1);
      this.paint(dc + Math.ceil(hw / 2), y, k.domeShade, Math.max(1, Math.floor(hw / 2)), 1);
      this.paint(dc - Math.round(hw / 2), y, k.domeHi);
      this.paint(dc, y, k.domeHi);
    }
    // A small lantern, and the cross on top.
    this.paint(dc - 1, drumTop - Hd - 2, k.stoneHi, 3, 2);
    this.paint(dc, drumTop - Hd - 5, k.finial, 1, 3);
    this.paint(dc - 1, drumTop - Hd - 4, k.finial, 3, 1);
  }

  /**
   * The Dohány Street Synagogue: a striped brick front with a rose window
   * under a gable, between two towers capped with gilded onion domes, each
   * crowned with a Star of David.
   */
  private synagogue(x0: number) {
    const { wl } = this;
    const k = this.c.synagogue;
    const front = 11;
    const towerH = 16;
    // The front between the towers, banded in red brick.
    const fx = x0 + 5;
    const fy = wl - front;
    this.paint(fx, fy, k.brick, 9, front);
    for (let y = fy + 2; y < wl - 1; y += 3) this.paint(fx, y, k.band, 9, 1);
    this.paint(fx, fy, k.trim, 9, 1);
    // The gable, with the tablets of the Law on its peak.
    for (let r = 1; r <= 3; r++) this.paint(fx + r, fy - r, r === 1 ? k.trim : k.brick, 9 - r * 2, 1);
    this.paint(fx + 4, fy - 5, k.trim, 1, 2);
    // The rose window, and the arched doorway under it.
    const rx = fx + 4;
    this.paint(rx - 1, fy + 3, k.trim, 3, 3);
    this.addLight(rx, fy + 4, k.win, k.trim, false);
    this.paint(rx - 1, wl - 4, k.door, 3, 4);
    this.paint(rx, wl - 5, k.door);
    // The towers: striped like the front, slit windows, a gallery, then the onion dome.
    for (const tx of [x0, x0 + 14]) {
      const ty = wl - towerH;
      this.paint(tx, ty, k.brick, 5, towerH);
      for (let y = ty + 2; y < wl - 1; y += 3) this.paint(tx, y, k.band, 5, 1);
      this.paint(tx + 4, ty, k.shade, 1, towerH);
      this.paint(tx - 1, ty, k.trim, 7, 1);
      for (const wy of [ty + 3, ty + 7, ty + 11]) {
        this.addLight(tx + 2, wy, k.win, k.brick, false);
        this.addLight(tx + 2, wy + 1, k.win, k.brick, false);
      }
      // Onion dome: a narrow neck, a swell, and a point, with a gilded rib down the middle.
      const c = tx + 2;
      for (const [dy, hw] of [
        [1, 1],
        [2, 2],
        [3, 2],
        [4, 1],
        [5, 0],
      ] as const) {
        this.paint(c - hw, ty - dy, k.dome, hw * 2 + 1, 1);
        if (hw > 0) this.paint(c - hw, ty - dy, k.domeHi);
        if (hw > 1) this.paint(c + hw, ty - dy, k.domeRib);
      }
      this.paint(c, ty - 4, k.domeHi, 1, 2);
      // A short spire, and a gilded Star of David on top.
      this.paint(c, ty - 6, k.trim);
      // Two interlocking triangles in gold (#), with a dark edge (o) around the
      // outside so the star stays readable against the palace behind it.
      const star = [
        '.....o.....',
        '....o#o....',
        '.ooo#.#ooo.',
        'o#########o',
        '.o#.....#o.',
        '..o#...#o..',
        '.o#.....#o.',
        'o#########o',
        '.ooo#.#ooo.',
        '....o#o....',
        '.....#.....',
      ];
      star.forEach((row, r) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] === '#') this.paint(c - 5 + i, ty - 17 + r, k.domeHi);
          else if (row[i] === 'o') this.paint(c - 5 + i, ty - 17 + r, k.domeRib);
        }
      });
    }
  }

  /**
   * The Parliament, the long gothic revival building on the Pest bank: a
   * cream facade, a steep red roof, rows of pointed pinnacles, and the ribbed
   * dome in the middle.
   */
  private parliament(x0: number) {
    const { wl } = this;
    const k = this.c.parliament;
    const W = 96;
    const base = wl - 3;
    const at = (x: number) => this.lightTime(x);

    // Embankment.
    this.paint(x0 - 6, base, k.embank, W + 12, 3);
    this.paint(x0 - 6, base, k.embankTop, W + 12, 1);

    // Wings: arcade below, two storeys of pointed windows between buttresses.
    const wingH = 14;
    const wingTop = base - wingH;
    this.paint(x0, wingTop, k.lit, W, wingH);
    this.paint(x0, base - 3, k.shade, W, 3);
    for (let x = x0 + 1; x < x0 + W - 1; x += 2) this.addLight(x, base - 2, k.win, k.shade, false, at(x));
    for (let x = x0 + 2; x < x0 + W - 1; x += 4) this.paint(x, wingTop + 1, k.shade, 1, wingH - 4);
    for (let x = x0 + 4; x < x0 + W - 1; x += 4) {
      for (const y of [wingTop + 2, wingTop + 6]) {
        this.addLight(x, y + 1, k.win, k.lit, false, at(x));
        this.addLight(x, y + 2, k.win, k.lit, false, at(x));
        this.paint(x, y, k.hi);
      }
    }
    // A string course between the storeys.
    this.paint(x0, wingTop + 5, k.hi, W, 1);
    this.paint(x0, wingTop, k.hi, W, 1);
    for (let r = 0; r < 5; r++) {
      const y = wingTop - 1 - r;
      this.paint(x0 + 1 + r, y, r === 4 ? k.roofHi : k.roof, W - 2 - r * 2, 1);
    }
    for (let x = x0 + 4; x < x0 + W - 4; x += 4) this.paint(x, wingTop - 4, k.roofDark, 1, 3);
    // A pinnacle on every buttress.
    for (let x = x0 + 2; x < x0 + W - 1; x += 4) {
      this.paint(x, wingTop - 6, k.lit, 1, 6);
      this.paint(x, wingTop - 7, k.hi);
    }

    // End pavilions with steep pyramid roofs and corner spires.
    for (const px of [x0 - 3, x0 + W - 11]) {
      const top = wingTop - 6;
      this.paint(px, top, k.lit, 14, base - top);
      this.paint(px + 13, top, k.shade, 1, base - top);
      this.paint(px, top, k.hi, 14, 1);
      for (const y of [top + 3, top + 8, top + 13]) {
        for (const x of [px + 4, px + 6, px + 8]) {
          this.addLight(x, y, k.win, k.lit, false, at(x));
          this.addLight(x, y + 1, k.win, k.lit, false, at(x));
        }
      }
      for (let r = 0; r < 8; r++) {
        const w = Math.max(1, 12 - r * 2);
        this.paint(px + 1 + r, top - 1 - r, r % 3 === 2 ? k.roofHi : k.roof, w, 1);
      }
      this.paint(px + 6, top - 12, k.hi, 1, 4);
      for (const sx of [px, px + 13]) {
        this.paint(sx, top - 6, k.lit, 1, 6);
        this.paint(sx, top - 8, k.hi, 1, 2);
      }
    }

    // Two slender towers halfway along each wing.
    for (const tx of [x0 + 24, x0 + W - 25]) {
      const top = wingTop - 12;
      this.paint(tx - 1, top, k.lit, 3, wingTop - top);
      this.paint(tx + 1, top, k.shade, 1, wingTop - top);
      this.addLight(tx, top + 4, k.win, k.lit, false, at(tx));
      this.paint(tx - 1, top - 1, k.hi, 3, 1);
      this.paint(tx, top - 6, k.hi, 1, 5);
    }

    // The centre: a tall block, the colonnaded drum, the ribbed dome.
    const cx = x0 + 48;
    const blockTop = base - 23;
    this.paint(cx - 16, blockTop, k.lit, 33, 23);
    this.paint(cx + 16, blockTop, k.shade, 1, 23);
    this.paint(cx - 16, blockTop, k.hi, 33, 1);
    for (let x = cx - 14; x <= cx + 14; x += 4) this.paint(x, blockTop + 1, k.shade, 1, 18);
    for (let x = cx - 12; x <= cx + 12; x += 4) {
      for (const y of [blockTop + 3, blockTop + 8, blockTop + 13]) {
        this.addLight(x, y, k.win, k.lit, false, at(x));
        this.addLight(x, y + 1, k.win, k.lit, false, at(x));
        this.addLight(x, y + 2, k.win, k.lit, false, at(x));
      }
    }
    for (let r = 0; r < 4; r++) this.paint(cx - 15 + r, blockTop - 1 - r, r === 3 ? k.roofHi : k.roof, 31 - r * 2, 1);

    const drumBase = blockTop - 4;
    const drumTop = drumBase - 8;
    this.paint(cx - 9, drumTop, k.lit, 19, 8);
    for (let x = cx - 9; x <= cx + 9; x += 2) this.paint(x, drumTop + 1, k.hi, 1, 7);
    for (let x = cx - 8; x <= cx + 8; x += 2) {
      this.addLight(x, drumTop + 3, k.win, k.lit, false, at(x));
      this.addLight(x, drumTop + 4, k.win, k.lit, false, at(x));
    }
    this.paint(cx - 10, drumTop, k.hi, 21, 1);
    this.paint(cx + 9, drumTop + 1, k.shade, 1, 7);

    // The dome is pointed rather than round, so it reads gothic, not Ottoman.
    const R = 9;
    const Hd = 15;
    for (let i = 0; i < Hd; i++) {
      const hw = Math.round(R * Math.pow(1 - i / Hd, 0.62));
      if (hw <= 0) break;
      const y = drumTop - 1 - i;
      this.paint(cx - hw, y, k.dome, hw * 2 + 1, 1);
      this.paint(cx + Math.ceil(hw * 0.45), y, k.domeShade, Math.max(1, hw - Math.ceil(hw * 0.45)), 1);
      for (const s of [-0.66, -0.33, 0, 0.33, 0.66]) this.paint(cx + Math.round(s * hw), y, k.hi);
    }
    const lanternTop = drumTop - Hd - 4;
    this.paint(cx - 1, lanternTop, k.lit, 3, 4);
    this.addLight(cx, lanternTop + 1, k.lantern, k.lit, false, at(cx));
    this.paint(cx, lanternTop - 10, k.hi, 1, 10);
    this.paint(cx, lanternTop - 11, k.tip);

    // Turrets crowding round the dome, as on the real thing.
    for (const [dx, h] of [
      [-13, 13],
      [-11, 17],
      [11, 17],
      [13, 13],
    ]) {
      const x = cx + dx;
      this.paint(x, drumBase - h, k.lit, 1, h);
      this.paint(x, drumBase - h - 2, k.hi, 1, 2);
    }
    this.paint(cx - 16, blockTop - 6, k.lit, 1, 6);
    this.paint(cx + 16, blockTop - 6, k.lit, 1, 6);
    this.paint(cx - 16, blockTop - 7, k.hi);
    this.paint(cx + 16, blockTop - 7, k.hi);
  }

  /**
   * A Pest riverside block: an eclectic apartment house with shops at street
   * level, a cornice, a dark mansard with dormers, and now and then a corner
   * turret, a little dome, or the twin spires of a church.
   */
  private pestBlock(x: number, w: number, h: number) {
    const { c, wl } = this;
    if (this.inBand(x, w)) h = Math.min(h, BRIDGE_RISE - 16);
    const y = wl - h;
    const body = pick(this.rng, c.pest);
    const roof = pick(this.rng, c.pestRoof);
    this.paint(x, y, body, w, h);
    // A shaded party wall keeps neighbours apart.
    this.paint(x + w - 1, y, c.pestShade, 1, h);
    // Shops at street level.
    this.paint(x, wl - 2, c.pestShop, w - 1, 2);
    for (let xx = x + 1; xx < x + w - 1; xx += 2) {
      if (this.rng() < 0.55) this.addLight(xx, wl - 2, pick(this.rng, c.warm), c.pestShop);
    }
    // Cornice, mansard and dormers.
    this.paint(x, y, c.pestTrim, w, 1);
    this.paint(x, y - 2, roof, w, 2);
    this.paint(x + 1, y - 3, roof, w - 2, 1);
    for (let xx = x + 2; xx < x + w - 2; xx += 3) {
      if (this.rng() < 0.35) this.addLight(xx, y - 2, pick(this.rng, c.warm), roof);
    }
    const roll = this.rng();
    if (roll < 0.2 && w >= 6) {
      // Corner turret with a pointed cap.
      const tx = this.rng() < 0.5 ? x : x + w - 3;
      this.paint(tx, y - 6, body, 3, 6);
      this.paint(tx, y - 6, c.pestTrim, 3, 1);
      this.paint(tx, y - 7, roof, 3, 1);
      this.paint(tx + 1, y - 10, roof, 1, 3);
      this.addLight(tx + 1, y - 4, pick(this.rng, c.warm), body);
    } else if (roll < 0.28 && w >= 7) {
      // Twin church spires.
      const [spire, cap, tip] = c.pestSpire;
      for (const sx of [x + 1, x + w - 3]) {
        this.paint(sx, y - 9, spire, 2, 9);
        this.paint(sx, y - 12, cap, 2, 3);
        this.paint(sx, y - 15, tip, 1, 3);
      }
    } else if (roll < 0.36 && w >= 8) {
      // A small corner dome.
      const dx = x + Math.floor(w / 2);
      this.paint(dx - 2, y - 5, roof, 5, 2);
      this.paint(dx - 1, y - 6, roof, 3, 1);
      this.paint(dx, y - 8, c.pestTrim, 1, 2);
    }
    this.windows(x, y + 1, w - 1, h - 3, body, c.warm, 0.42, { dx: 2, dy: 3, ox: 1, oy: 1 });
  }

  /* ------------------------------------------------------------------------ */
  /*  New York                                                                */
  /* ------------------------------------------------------------------------ */

  private nycTower(x: number, w: number, h: number, far = false) {
    const { wl, c } = this;
    if (this.inBand(x, w)) h = Math.min(h, BRIDGE_RISE - 9);
    const y = wl - h;
    const [body, lit, shade] = far ? c.nycFar : pick(this.rng, c.nyc);
    this.paint(x, y, body, w, h);
    if (!far) {
      // A lit edge and a shaded one, so neighbouring towers read apart.
      this.paint(x, y, lit, 1, h);
      this.paint(x + w - 1, y, shade, 1, h);
    }
    this.paint(x, y, lit, w, 1);

    const roll = this.rng();
    if (roll < 0.22) {
      // Setbacks.
      this.paint(x + 1, y - 4, body, w - 2, 4);
      this.paint(x + 1, y - 4, lit, w - 2, 1);
      if (w > 6) {
        this.paint(x + 2, y - 7, body, w - 4, 3);
        this.paint(x + 2, y - 7, lit, w - 4, 1);
      }
    } else if (roll < 0.34 && w > 5) {
      // Slanted crown.
      for (let i = 0; i < w; i++) {
        const hh = Math.floor((w - 1 - i) / 2);
        this.paint(x + i, y - hh, body, 1, hh);
        if (hh > 0) this.paint(x + i, y - hh, lit);
      }
    } else if (roll < 0.48) {
      // Antenna with an aviation light.
      const ax = x + Math.floor(w / 2);
      this.paint(ax, y - 6, c.antenna, 1, 6);
      if (!far) this.blinkers.push({ x: ax, y: y - 7, color: c.aviation, period: 1.6, phase: this.rng() * 2 });
    } else if (roll < 0.58 && h < 40 && !far) {
      // Rooftop water tower.
      const [tank, cap, leg] = c.waterTower;
      const tx = x + 1 + Math.floor(this.rng() * Math.max(1, w - 4));
      this.paint(tx, y - 4, tank, 3, 3);
      this.paint(tx, y - 5, cap, 3, 1);
      this.paint(tx + 1, y - 6, cap);
      this.paint(tx, y - 1, leg);
      this.paint(tx + 2, y - 1, leg);
    } else if (roll < 0.66 && w >= 5 && !far) {
      // A stepped pyramid crown.
      for (let i = 1; i <= Math.floor(w / 2); i++) this.paint(x + i, y - i, i % 2 ? lit : body, w - i * 2, 1);
    }

    if (far) {
      this.windows(x, y, w, h, body, c.coolDim, 0.2);
      return;
    }
    const style = this.rng();
    const p = 0.24 + this.rng() * 0.26;
    if (style < 0.45) {
      // Punched windows on a grid.
      this.windows(x + 1, y, w - 2, h, body, c.cool, p, { dx: 2, dy: 2, ox: 1, oy: 1 });
    } else if (style < 0.75) {
      // Glass curtain wall: bright mullions with glazing between.
      for (let xx = x + 2; xx < x + w - 1; xx += 2) this.paint(xx, y + 1, c.mullion, 1, h - 2);
      this.windows(x + 1, y, w - 2, h, body, c.cool, p * 0.8, { dx: 2, dy: 1, ox: 0, oy: 2 });
    } else {
      // Banded floors: spandrels every third row, ribbon windows between.
      for (let yy = y + 3; yy < wl - 1; yy += 3) this.paint(x + 1, yy, shade, w - 2, 1);
      this.windows(x + 1, y, w - 2, h, body, c.cool, p, { dx: 1, dy: 3, ox: 0, oy: 1 });
    }
  }

  private oneWorldTrade(wx: number) {
    const { wl } = this;
    const k = this.c.wtc;
    this.paint(wx - 5, wl - 12, k.base, 11, 12);
    for (let y = wl - 11; y < wl - 1; y += 2) this.paint(wx - 4, y, k.mid, 9, 1);
    for (let i = 0; i < 80; i++) {
      const y = wl - 13 - i;
      const half = 5 - Math.floor((i * 3) / 80);
      this.paint(wx - half, y, k.lit, half, 1);
      this.paint(wx, y, k.shade, half + 1, 1);
      // The triangular facets that taper the tower to its square top.
      const facet = Math.floor((i / 80) * half);
      if (facet > 0) this.paint(wx - facet, y, k.mid, facet * 2 + 1, 1);
      if (i % 2 === 0 && this.rng() < 0.18) {
        this.addLight(wx - half + Math.floor(this.rng() * half * 2), y, k.win, k.shade);
      }
    }
    this.paint(wx - 2, wl - 93, k.crown, 5, 1);
    this.paint(wx - 1, wl - 94, k.crown, 3, 1);
    this.paint(wx, wl - 108, k.spire, 1, 14);
    this.paint(wx - 1, wl - 100, k.spire, 3, 1);
    this.blinkers.push({ x: wx, y: wl - 109, color: k.beacon, period: 2.2, phase: 0 });
  }

  private empireState(ex: number) {
    const { wl } = this;
    const k = this.c.empire;
    const tiers: [number, number, number][] = [
      [8, 0, 30],
      [6, 30, 58],
      [4, 58, 70],
    ];
    for (const [hw, from, to] of tiers) {
      this.paint(ex - hw, wl - to, k.body, hw * 2 + 1, to - from);
      this.paint(ex + hw, wl - to, k.shade, 1, to - from);
      // Art deco piers between the window columns.
      for (let x = ex - hw; x < ex + hw; x += 2) this.paint(x, wl - to + 1, k.pier, 1, to - from - 1);
      this.paint(ex - hw, wl - to, k.pier, hw * 2 + 1, 1);
      for (let x = ex - hw + 1; x < ex + hw; x += 2) {
        for (let y = wl - to + 1; y < wl - from - 1; y += 2) {
          if (this.rng() < 0.5) this.addLight(x, y, pick(this.rng, this.c.cool), k.body);
        }
      }
    }
    // The crown, floodlit in the site accent at night, stepping up to white.
    const [c0, c1, c2] = k.crown;
    this.paint(ex - 3, wl - 72, c0, 7, 2);
    this.paint(ex - 3, wl - 74, c1, 7, 2);
    this.paint(ex - 2, wl - 76, c2, 5, 2);
    this.paint(ex - 1, wl - 82, k.mast, 3, 6);
    this.paint(ex, wl - 92, k.spire, 1, 10);
    this.blinkers.push({ x: ex, y: wl - 93, color: this.c.aviation, period: 1.8, phase: 0.4 });
  }

  private chrysler(chx: number) {
    const { wl } = this;
    const k = this.c.chrysler;
    this.paint(chx - 4, wl - 58, k.body, 9, 58);
    this.paint(chx + 4, wl - 58, k.shade, 1, 58);
    this.windows(chx - 4, wl - 58, 8, 58, k.body, this.c.cool, 0.4);
    // The eagles at the setback.
    this.paint(chx - 5, wl - 58, k.crown);
    this.paint(chx + 5, wl - 58, k.crown);
    const tiers: [number, number][] = [
      [4, 5],
      [3, 4],
      [2, 4],
      [1, 3],
    ];
    let y = wl - 58;
    for (const [hw, h] of tiers) {
      y -= h;
      this.paint(chx - hw, y, k.crown, hw * 2 + 1, h);
      this.paint(chx + hw, y, k.crownShade, 1, h);
      // Sunburst windows: a chevron of light in each arch.
      for (let i = -hw; i <= hw; i++) {
        const row = y + 1 + Math.min(h - 2, Math.abs(i));
        if ((i + hw) % 2 === 0) this.addLight(chx + i, row, k.crownWin, k.crown, false);
      }
    }
    this.paint(chx, y - 12, k.spire, 1, 12);
  }

  private parkAve(px: number) {
    const { wl } = this;
    const k = this.c.parkAve;
    this.paint(px - 2, wl - 100, k.body, 4, 100);
    this.paint(px + 1, wl - 100, k.shade, 1, 100);
    this.paint(px - 2, wl - 101, k.cap, 4, 1);
    for (let y = wl - 99; y < wl - 1; y += 2) {
      for (const x of [px - 2, px]) {
        if (this.rng() < 0.32) this.addLight(x, y, pick(this.rng, this.c.cool), k.body);
      }
    }
  }

  private statueOfLiberty(lx: number) {
    const { wl } = this;
    const k = this.c.statue;
    this.paint(lx - 8, wl - 2, k.plinth, 17, 2);
    this.paint(lx - 5, wl - 4, k.pedestal, 11, 2);
    this.paint(lx - 2, wl - 10, k.base, 5, 6);
    this.paint(lx + 2, wl - 10, k.baseShade, 1, 6);
    this.paint(lx - 3, wl - 11, k.baseTop, 7, 1);
    this.paint(lx - 1, wl - 19, k.green, 3, 8);
    this.paint(lx + 1, wl - 19, k.greenShade, 1, 8);
    this.paint(lx, wl - 21, k.face, 1, 2);
    this.paint(lx - 1, wl - 22, k.crown);
    this.paint(lx + 1, wl - 22, k.crown);
    this.paint(lx - 2, wl - 25, k.green, 1, 6);
    this.paint(lx + 2, wl - 16, k.face, 1, 2);
    this.torch = { x: lx - 2, y: wl - 26 };
  }

  /* ------------------------------------------------------------------------ */
  /*  The bridge                                                              */
  /* ------------------------------------------------------------------------ */

  /**
   * One of the Chain Bridge's stone lions, lying on its pedestal at the
   * bridgehead: head up and maned, looking out over Buda, its tail towards
   * the river, clear of the chain coming down to the deck.
   */
  private chainLion(x: number, top: number) {
    const k = this.c.bridge;
    // The pedestal, on the abutment.
    this.paint(x, top - 2, k.abutmentTop, 11, 2);
    this.paint(x, top - 2, k.lionHi, 11, 1);
    // Rows from the top, left to right: L lion, H lit, S shade.
    const rows = ['..HH.......', '.HLLH......', 'SLLLS......', '.SLLSHHHH.H', 'LLLLLLLLLL.', 'SSLSSSSLSS.'];
    const colour = { L: k.lion, H: k.lionHi, S: k.lionShade } as const;
    rows.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i] as keyof typeof colour | '.';
        if (ch !== '.') this.paint(x + i, top - 2 - rows.length + r, colour[ch]);
      }
    });
  }

  private bridge() {
    const { cx, S, xA, xB, deckY, wl } = this;
    const k = this.c.bridge;
    const tL = cx - S;
    const tR = cx + S;
    const chainTop = deckY - 26;
    const brookTop = deckY - 32;
    const yMin = deckY - 2;

    // Abutments: lions on the Budapest side, the granite anchorage in New York.
    this.paint(xA - 9, deckY - 1, k.abutment, 11, wl - deckY + 1);
    this.paint(xA - 9, deckY - 1, k.abutmentTop, 11, 1);
    this.chainLion(xA - 9, deckY - 1);
    this.paint(xB - 2, deckY - 4, k.anchorage, 12, wl - deckY + 4);
    this.paint(xB - 2, deckY - 4, k.anchorageTop, 12, 1);
    for (let y = deckY - 1; y < wl; y += 3) this.paint(xB - 1, y, k.anchorageTop, 10, 1);

    // Piers, with a cutwater line at the river.
    this.paint(tL - 6, deckY, k.pier, 13, wl - deckY);
    this.paint(tL - 6, deckY, k.pierHi, 1, wl - deckY);
    this.paint(tR - 7, deckY, k.pierNyc, 15, wl - deckY);
    this.paint(tR - 7, deckY, k.pierHi, 1, wl - deckY);

    // Deck, end to end.
    this.paint(xA - 2, deckY, k.deck, xB - xA + 4, 2);
    this.paint(xA - 2, deckY, k.deckTop, xB - xA + 4, 1);
    for (let x = xA; x < cx; x++) this.paint(x, deckY + 2, k.deckUnderBp);
    for (let x = cx; x < xB; x++) this.paint(x, deckY + 2 + (x % 2), k.deckUnderNyc);
    for (let x = xA + 2; x < xB - 1; x += 6) {
      const warm = x < cx;
      this.addLight(x, deckY - 1, warm ? k.deckLampWarm : k.deckLampCool, this.c.sky, false, this.bridgeLightTime(x));
    }

    // Chain Bridge tower: a triumphal arch the deck passes through.
    const archTop = deckY - 12;
    this.paint(tL - 5, chainTop, k.chainStone, 3, deckY - chainTop);
    this.paint(tL + 3, chainTop, k.chainStone, 3, deckY - chainTop);
    this.paint(tL + 5, chainTop, k.chainStoneShade, 1, deckY - chainTop);
    this.paint(tL - 5, chainTop, k.chainStoneHi, 1, deckY - chainTop);
    this.paint(tL - 2, chainTop, k.chainStone, 5, archTop - chainTop);
    this.paint(tL - 2, archTop, k.chainStone);
    this.paint(tL + 2, archTop, k.chainStone);
    this.paint(tL, archTop - 1, k.chainStoneHi);
    this.paint(tL - 6, chainTop, k.chainStoneHi, 13, 2);
    this.paint(tL - 5, chainTop + 4, k.chainStoneShade, 11, 1);
    this.paint(tL - 5, archTop - 3, k.chainStoneShade, 11, 1);
    this.paint(tL - 1, chainTop - 2, k.chainStoneHi, 3, 2);

    // Brooklyn Bridge tower: two pointed gothic arches.
    const brookArch = deckY - 14;
    this.paint(tR - 6, brookTop, k.brookStone, 13, brookArch - brookTop);
    this.paint(tR - 6, brookArch, k.brookStone, 2, deckY - brookArch);
    this.paint(tR - 1, brookArch, k.brookStone, 3, deckY - brookArch);
    this.paint(tR + 5, brookArch, k.brookStone, 2, deckY - brookArch);
    this.paint(tR + 6, brookTop, k.brookStoneShade, 1, deckY - brookTop);
    this.paint(tR - 6, brookTop, k.brookStoneHi, 1, deckY - brookTop);
    for (const ox of [tR - 4, tR + 2]) {
      this.paint(ox, brookArch, k.brookStone);
      this.paint(ox + 2, brookArch, k.brookStone);
      this.paint(ox + 1, brookArch - 1, k.brookStone);
    }
    this.paint(tR - 7, brookTop, k.brookStoneHi, 15, 2);
    this.paint(tR - 6, brookTop + 5, k.brookStoneShade, 13, 1);
    this.paint(tR - 6, brookTop + 9, k.brookStoneShade, 13, 1);

    // Each tower flies its country's flag, as the Brooklyn Bridge does.
    this.flags.push({ x: tL, base: chainTop - 2, kind: 'hu' }, { x: tR, base: brookTop, kind: 'us' });

    // Main span. The chain hangs from the Budapest side and the cable from the
    // New York side, meeting at the lowest point, mid-river.
    const yL = (x: number) => yMin - (yMin - (chainTop + 1)) * ((cx - x) / (cx - tL)) ** 2;
    const yR = (x: number) => yMin - (yMin - (brookTop + 2)) * ((x - cx) / (tR - cx)) ** 2;

    for (let x = tL + 6; x <= cx; x++) {
      const y = Math.round(yL(x));
      if ((x - tL) % 4 === 0) this.paint(x, y + 2, k.chainHanger, 1, deckY - y - 2);
      this.paint(x, y, k.chain, 1, 2);
      if ((x - tL) % 3 === 0) this.bulb(x, y, k.bulbWarm, k.chain);
    }

    for (let x = tR - 7; x >= tR - 36 && x > cx + 2; x -= 6) {
      this.line(tR - 6, brookTop + 4, x - 4, deckY - 1, k.stay);
    }
    for (let x = cx + 1; x <= tR - 7; x++) {
      const y = Math.round(yR(x));
      if (x % 2 === 0) this.paint(x, y + 1, k.suspender, 1, deckY - y - 1);
      this.paint(x, y, k.cable);
      if ((tR - x) % 4 === 0) this.bulb(x, y, k.bulbCool, k.cable);
    }

    // Back spans down to the anchorages.
    const backSpan = (from: number, to: number, top: number, sag: number) => (x: number) => {
      const s = (x - from) / (to - from);
      return top + (deckY - 3 - top) * s + sag * Math.sin(Math.PI * s);
    };

    const leftBack = backSpan(tL - 6, xA, chainTop + 1, 3);
    for (let x = tL - 6; x >= xA; x--) {
      const y = Math.round(leftBack(x));
      if ((tL - x) % 4 === 0 && deckY - y - 2 > 0) this.paint(x, y + 2, k.chainHanger, 1, deckY - y - 2);
      this.paint(x, y, k.chain, 1, 2);
      if ((tL - x) % 3 === 0) this.bulb(x, y, k.bulbWarm, k.chain);
    }

    const rightBack = backSpan(tR + 7, xB, brookTop + 2, 3);
    for (let x = tR + 7; x <= tR + 30 && x < xB - 2; x += 6) {
      this.line(tR + 6, brookTop + 4, x + 4, deckY - 1, k.stay);
    }
    for (let x = tR + 7; x <= xB; x++) {
      const y = Math.round(rightBack(x));
      if (x % 2 === 0 && deckY - y - 1 > 0) this.paint(x, y + 1, k.suspender, 1, deckY - y - 1);
      this.paint(x, y, k.cable);
      if ((x - tR) % 4 === 0) this.bulb(x, y, k.bulbCool, k.cable);
    }
  }

  private bulb(x: number, y: number, on: string, off: string) {
    const light = this.addLight(x, y, on, off, false, this.bridgeLightTime(x));
    if (light) this.bulbs.push(light);
  }

  /* ------------------------------------------------------------------------ */
  /*  Composition                                                             */
  /* ------------------------------------------------------------------------ */

  private buildCity() {
    const { W, xA, xB, wl, c } = this;

    // Far layers.
    this.hills();
    this.libertyStatue(this.parliamentLeft() + 24);
    this.budaCastle();

    for (let x = xB - 6; x < W + 4; ) {
      const w = 4 + Math.floor(this.rng() * 6);
      const mid = 1 - Math.abs((x - (xB + 90)) / 140);
      const h = Math.round(20 + this.rng() * 30 + Math.max(0, mid) * 30);
      this.nycTower(x, w, h, true);
      x += w + (this.rng() < 0.3 ? 1 : 0);
    }

    // Riverside Budapest: blocks left of Parliament and between it and the bridge.
    const parliamentX = this.parliamentLeft();
    for (let x = -4; x < parliamentX + 6; ) {
      const w = 6 + Math.floor(this.rng() * 8);
      this.pestBlock(x, w, 9 + Math.floor(this.rng() * 12));
      x += w;
    }
    // Kept below the castle terrace, so the palace and church stand clear above them,
    // with the Dohány Street Synagogue standing among them.
    const synagogueX = parliamentX + 100;
    for (let x = parliamentX + 92; x < xA - 8; ) {
      if (x >= synagogueX && x < synagogueX + SYNAGOGUE_W) x = synagogueX + SYNAGOGUE_W;
      const end = x < synagogueX ? synagogueX : xA - 8;
      let w = Math.min(5 + Math.floor(this.rng() * 6), end - x);
      // No slivers: a block that would leave a gap too thin for another takes it in.
      if (end - x - w < 4) w = end - x;
      if (w > 0) this.pestBlock(x, w, 6 + Math.floor(this.rng() * 7));
      x += Math.max(w, 1);
    }
    this.synagogue(synagogueX);
    this.parliament(parliamentX);

    // Manhattan mid layer, rising towards midtown.
    for (let x = xB + 4; x < W + 4; ) {
      const w = 5 + Math.floor(this.rng() * 7);
      const rise = clamp((x - xB) / 90, 0, 1);
      const h = 14 + Math.floor(this.rng() * (30 + rise * 22));
      this.nycTower(x, w, h);
      x += w + (this.rng() < 0.25 ? 1 : 0);
    }

    this.oneWorldTrade(xB + 24);
    this.empireState(xB + 82);
    this.chrysler(xB + 106);
    this.parkAve(xB + 127);

    // Far bank: Pest embankment and the FDR.
    this.paint(0, wl - 1, c.pestBank, xA, 1);
    this.paint(xB, wl - 1, c.nycBank, W - xB, 1);
    for (let x = xB + 3; x < W; x += 5) this.addLight(x, wl - 1, this.rng() < 0.5 ? c.fdr[0] : c.fdr[1], c.nycBank);

    const cityCtx = this.cctx;
    this.cctx = this.bctx;
    this.bridge();
    this.cctx = cityCtx;
    this.statueOfLiberty(xB + 52);
  }

  private buildTraffic() {
    const { W, cx, wl } = this;
    this.boats.push(
      { kind: 'cruise', x: this.rng() * cx - 30, y: wl + 6, speed: 4, length: 26 },
      { kind: 'ferry', x: cx + this.rng() * (W - cx), y: wl + Math.min(12, this.waterH - 6), speed: -3.3, length: 24 }
    );
    this.tram.x = -24 + this.rng() * (cx - 20);
    for (let i = 0; i < 3; i++) {
      this.cars.push({
        x: cx + 8 + this.rng() * (W - cx),
        speed: 9 + this.rng() * 7,
        dir: this.rng() < 0.5 ? 1 : -1,
      });
    }
  }

  /* ------------------------------------------------------------------------ */
  /*  Per frame                                                               */
  /* ------------------------------------------------------------------------ */

  update(dt: number) {
    this.t += dt;
    const { t, W, cx } = this;

    // Entrance: once the halves meet, the bridge joins the city and the lights run outward.
    if (t >= MEET) this.mergeBridge();
    while (this.lightCursor < this.lights.length && this.lights[this.lightCursor].at <= t) {
      const light = this.lights[this.lightCursor++];
      this.lightPaint(light, light.on);
    }

    // Once the city is lit, the odd window goes dark for a while.
    if (this.lights.length && this.lightCursor >= this.lights.length) {
      this.flickerIn -= dt;
      if (this.flickerIn <= 0) {
        this.flickerIn = 0.35 + this.rng() * 1.1;
        const light = this.lights[Math.floor(this.rng() * this.lights.length)];
        if (light.flicker) {
          this.lightPaint(light, light.off);
          this.offWindows.push({ light, until: t + 3 + this.rng() * 10 });
        }
      }
      this.offWindows = this.offWindows.filter(({ light, until }) => {
        if (until > t) return true;
        this.lightPaint(light, light.on);
        return false;
      });
    }

    for (const cloud of this.clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x > cloud.hi) cloud.x = cloud.lo - this.rng() * 30;
    }

    for (const boat of this.boats) {
      boat.x += boat.speed * dt;
      if (boat.speed > 0 && boat.x > W + 10) boat.x = -boat.length - 20 - this.rng() * 60;
      if (boat.speed < 0 && boat.x < -boat.length - 10) boat.x = W + 20 + this.rng() * 60;
    }

    this.tram.x += this.tram.speed * dt;
    if (this.tram.x > cx) this.tram.x = -30 - this.rng() * 50;
    for (const car of this.cars) {
      car.x += car.speed * car.dir * dt;
      if (car.dir > 0 && car.x > W + 8) car.x = cx - 4 - this.rng() * 30 + 30;
      if (car.dir < 0 && car.x < cx - 4) car.x = W + 8 + this.rng() * 40;
    }

    const plane = this.plane;
    if (plane.active) {
      plane.x += 5 * dt;
      if (plane.x > W + 10) {
        plane.active = false;
        plane.wait = 30 + this.rng() * 30;
      }
    } else {
      plane.wait -= dt;
      if (plane.wait <= 0) {
        plane.active = true;
        plane.x = -10;
      }
    }

    // Shooting stars, at night, on wide screens, only beside the text column.
    this.nextShooting -= dt;
    if (!this.day && this.clearBand && !this.shooting && this.nextShooting <= 0) {
      const side = (W / 2 - this.clearBand - 60) * this.rng();
      this.shooting = {
        x: this.rng() < 0.5 ? 10 + side : W / 2 + this.clearBand + side * 0.6,
        y: 4 + this.rng() * Math.max(10, this.wl - 160),
        age: 0,
      };
      this.nextShooting = 18 + this.rng() * 25;
    }
    if (this.shooting) {
      this.shooting.age += dt;
      if (this.shooting.age > 0.7) this.shooting = null;
    }

    this.nextNote -= dt;
    if (this.nextNote <= 0) {
      this.notes.push({ x: cx + 3, y: this.qy - 3, age: 0 });
      this.nextNote = 1.6 + this.rng() * 2.4;
    }
    this.notes = this.notes.filter((note) => (note.age += dt) < 3);
  }

  render(g: CanvasRenderingContext2D) {
    const { W, H, wl, qy, t, cx, c } = this;
    const k = c.bridge;
    const px = (x: number, y: number, color: string, w = 1, h = 1) => {
      g.fillStyle = color;
      g.fillRect(Math.round(x), Math.round(y), w, h);
    };

    // Sky.
    g.globalAlpha = 1;
    px(0, 0, c.sky, W, H);

    for (const star of this.stars) {
      if (star.twinkle && Math.sin(t * star.speed + star.phase) < -0.55) continue;
      px(star.x, star.y, star.color);
    }

    if (this.shooting) {
      const { x, y, age } = this.shooting;
      const head = age * 70;
      for (let i = 0; i < 7; i++) {
        g.globalAlpha = Math.max(0, (1 - i / 7) * (1 - age / 0.7));
        px(x + head - i, y + (head - i) * 0.35, c.star.bright);
      }
      g.globalAlpha = 1;
    }

    g.drawImage(this.orb, this.orbX - 6, this.orbY - 6);

    if (this.plane.active) {
      const x = this.snap(this.plane.x);
      const { y } = this.plane;
      g.fillStyle = c.plane.body;
      g.fillRect(x - 2, y, 5, 1);
      g.fillRect(x, y - 1, 1, 1);
      if (Math.floor(t * 1.4) % 2 === 0) {
        g.fillStyle = c.plane.nav;
        g.fillRect(x - 3, y, 1, 1);
      }
      if (Math.floor(t * 3) % 6 === 0) {
        g.fillStyle = c.plane.strobe;
        g.fillRect(x + 3, y, 1, 1);
      }
    }

    for (const cloud of this.clouds) g.drawImage(cloud.img, this.snap(cloud.x), cloud.y);

    // City, and the bridge as far as the entrance has built it.
    g.drawImage(this.city, 0, 0);
    if (!this.bridgeMerged) {
      g.save();
      const { left, right, p } = this.clipBuilt(g);
      g.drawImage(this.bridgeLayer, 0, 0);
      g.restore();
      // A point of light leads each half across the river.
      if (p > 0 && p < 1) {
        px(left, this.deckY, k.leadWarm);
        px(right, this.deckY, k.leadCool);
      }
    }

    // The moment they meet: a small pixel glint at mid-river.
    const since = t - MEET;
    if (since >= 0 && since < 0.32) {
      const a = 1 - since / 0.32;
      const arm = a > 0.5 ? 2 : 1;
      g.globalAlpha = a;
      px(cx, this.deckY - 1, k.glint);
      px(cx - arm, this.deckY - 1, k.glint, arm, 1);
      px(cx + 1, this.deckY - 1, k.glint, arm, 1);
      px(cx, this.deckY - 1 - arm, k.glint, 1, arm);
      px(cx, this.deckY, k.glint, 1, Math.max(1, arm - 1));
      g.globalAlpha = 1;
    }

    for (const b of this.blinkers) {
      if (Math.sin((t + b.phase) * ((Math.PI * 2) / b.period)) > 0.35) px(b.x, b.y, b.color);
    }

    // A few bridge bulbs catch the light at any moment.
    if (this.bulbs.length && this.lightCursor >= this.lights.length) {
      for (let i = 0; i < this.bulbs.length; i += 5) {
        const bulb = this.bulbs[i];
        if (Math.sin(t * 2.2 + i * 1.7) > 0.93) px(bulb.x, bulb.y, k.sparkle);
      }
    }

    if (this.torch) {
      const flick = Math.sin(t * 9) > 0 ? c.statue.torch[0] : c.statue.torch[1];
      px(this.torch.x, this.torch.y, flick);
      px(this.torch.x, this.torch.y - 1, c.statue.torchTop);
    }

    // River: the city mirrored, rippled and darkened row by row. The ripple
    // moves in canvas pixels, so the water shimmers rather than jumps.
    const depth = qy - wl;
    px(0, wl, c.water, W, depth);
    const [alpha, fadeBy] = c.reflect;
    const reflect = (src: HTMLCanvasElement) => {
      for (let r = 0; r < depth; r++) {
        const srcY = wl - 1 - Math.floor(r * 1.35);
        if (srcY < 0) break;
        const fade = 1 - r / depth;
        const dx = this.snap(Math.sin(t * 1.4 + r * 0.85) * (0.4 + r * 0.09));
        g.globalAlpha = alpha + fadeBy * fade;
        g.drawImage(src, 0, srcY, W, 1, dx, wl + r, W, 1);
      }
    };
    reflect(this.city);
    if (!this.bridgeMerged) {
      g.save();
      this.clipBuilt(g);
      reflect(this.bridgeLayer);
      g.restore();
    }
    g.globalAlpha = 0.35;
    px(0, wl + 1, c.water, W, 1);
    for (let r = 4; r < depth; r += 3) px(0, wl + r, c.water, W, 1);

    // Small highlights drift on the current.
    g.globalAlpha = this.day ? 0.55 : 0.4;
    g.fillStyle = c.waterHi;
    for (let r = 3; r < depth - 1; r += 4) {
      const drift = t * (1.2 + (r % 3) * 0.4);
      for (let i = 0; i < W / 26; i++) {
        const base = ((i * 53 + r * 31) % (W + 20)) - 10;
        const x = this.snap(((base + drift) % (W + 20)) - 10);
        const len = 2 + ((i + r) % 3);
        if (Math.sin(t * 0.9 + i * 2.3 + r) > -0.2) g.fillRect(x, wl + r, len, 1);
      }
    }

    // Moonlight, or sunlight, on the water below the orb.
    for (let r = 2; r < depth; r += 2) {
      const w = 2 + ((r * 7 + Math.floor(t * 3)) % 4);
      const off = this.snap(Math.sin(t * 1.1 + r) * 2);
      g.globalAlpha = (this.day ? 0.5 : 0.25) * (1 - r / depth);
      g.fillStyle = c.glitter;
      g.fillRect(Math.round(this.orbX - w / 2) + off, wl + r, w, 1);
    }
    g.globalAlpha = 1;

    for (const boat of this.boats) this.drawBoat(g, boat);

    // Near quay.
    px(0, qy, c.quay, W, H - qy);
    px(0, qy, c.quayEdge, W, 1);
    for (let x = 10; x < W; x += 26) {
      if (Math.abs(x - cx) < 14) continue;
      px(x, qy - 7, c.lampPost, 1, 7);
      px(x - 1, qy - 8, c.lampPost, 3, 1);
      px(x, qy - 7, x < cx ? c.lampWarm : c.lampCool);
    }

    // Tram 2 on the Budapest side, yellow cabs on the New York side.
    g.save();
    g.beginPath();
    g.rect(0, 0, cx - 7, H);
    g.clip();
    this.drawTram(g, this.tram.x);
    g.restore();

    g.save();
    g.beginPath();
    g.rect(cx + 7, 0, W - cx - 7, H);
    g.clip();
    for (const car of this.cars) this.drawCab(g, car);
    g.restore();

    for (const flag of this.flags) this.drawFlag(g, flag);
    this.drawBench(g);
  }

  /** A flag on a pole atop a bridge tower, waving: each column rides a travelling wave. */
  private drawFlag(g: CanvasRenderingContext2D, { x, base, kind }: Flag) {
    const { t } = this;
    const k = this.c.bridge;
    const poleTop = base - 12;
    g.fillStyle = k.flagPole;
    g.fillRect(x, poleTop, 1, base - poleTop);
    g.fillStyle = k.flagFinial;
    g.fillRect(x, poleTop - 1, 1, 1);

    const w = kind === 'hu' ? 10 : 11;
    const h = 6;
    for (let col = 0; col < w; col++) {
      const phase = t * 3.2 - col * 0.75;
      const reach = col / w;
      const dy = Math.round(Math.sin(phase) * reach * 1.4);
      const fold = Math.cos(phase) < -0.45 && col > 1 ? 1 : 0;
      for (let row = 0; row < h; row++) {
        let tone: keyof typeof FLAG;
        if (kind === 'hu') {
          tone = row < 2 ? 'red' : row < 4 ? 'white' : 'green';
        } else if (col < 5 && row < 3) {
          // The canton, with a scatter of stars.
          tone = (col + row) % 2 === 1 ? 'white' : 'blue';
        } else {
          tone = row % 2 === 0 ? 'red' : 'white';
        }
        g.fillStyle = FLAG[tone][fold];
        g.fillRect(x + 1 + col, poleTop + 1 + row + dy, 1, 1);
      }
    }
  }

  private drawBoat(g: CanvasRenderingContext2D, boat: Boat) {
    const k = this.c.boat;
    const x = this.snap(boat.x);
    const y = boat.y;
    const L = boat.length;
    const px = (dx: number, dy: number, color: string, w = 1, h = 1) => {
      g.fillStyle = color;
      g.fillRect(x + dx, y + dy, w, h);
    };

    if (boat.kind === 'cruise') {
      px(0, 0, k.hull, L, 2);
      px(L, 0, k.hull);
      px(3, -3, k.deck, L - 6, 3);
      px(6, -4, k.roof, L - 14, 1);
      for (let i = 4; i < L - 4; i += 2) px(i, -2, k.win);
    } else {
      px(0, 0, k.ferry, L, 2);
      px(-1, 0, k.ferry);
      px(2, -3, k.ferry, L - 4, 3);
      px(1, -5, k.ferryTop, 3, 2);
      px(L - 4, -5, k.ferryTop, 3, 2);
      px(Math.floor(L / 2) - 1, -5, k.stack, 2, 2);
      for (let i = 3; i < L - 3; i += 2) px(i, -2, k.ferryWin);
    }
    px(0, 2, k.waterline, L, 1);

    g.globalAlpha = 0.22;
    px(0, 3, boat.kind === 'cruise' ? k.hull : k.ferry, L, 1);
    px(3, 5, boat.kind === 'cruise' ? k.win : k.ferryWin, L - 6, 1);
    g.globalAlpha = 1;
  }

  private drawTram(g: CanvasRenderingContext2D, tx: number) {
    const k = this.c.tram;
    const x = this.snap(tx);
    const y = this.qy;
    const px = (dx: number, dy: number, color: string, w = 1, h = 1) => {
      g.fillStyle = color;
      g.fillRect(x + dx, y + dy, w, h);
    };
    px(10, -3, k.pole, 1, 3);
    px(8, -3, k.pole, 5, 1);
    px(1, 0, k.roof, 20, 1);
    px(0, 1, k.body, 22, 4);
    for (let i = 2; i < 20; i += 3) px(i, 2, k.win, 2, 1);
    px(21, 3, k.light);
    px(3, 5, k.wheel, 2, 1);
    px(17, 5, k.wheel, 2, 1);
  }

  private drawCab(g: CanvasRenderingContext2D, car: Car) {
    const k = this.c.cab;
    const x = this.snap(car.x);
    const y = this.qy + 3;
    g.fillStyle = k.roof;
    g.fillRect(x + 1, y - 1, 3, 1);
    g.fillStyle = k.body;
    g.fillRect(x, y, 6, 2);
    g.fillStyle = k.wheel;
    g.fillRect(x + 1, y + 2, 1, 1);
    g.fillRect(x + 4, y + 2, 1, 1);
    g.fillStyle = k.head;
    g.fillRect(car.dir > 0 ? x + 6 : x - 1, y + 1, 1, 1);
    g.fillStyle = k.tail;
    g.fillRect(car.dir > 0 ? x - 1 : x + 6, y + 1, 1, 1);
  }

  /** Someone on a bench at the middle of the quay, playing guitar at the bridge. */
  private drawBench(g: CanvasRenderingContext2D) {
    const { cx, qy, t } = this;
    const px = (x: number, y: number, color: string, w = 1, h = 1) => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    px(cx - 6, qy + 3, '#4a3a2c', 12, 1);
    px(cx - 6, qy + 1, '#3d2f25', 12, 1);
    px(cx - 5, qy + 4, '#2c2219', 1, 2);
    px(cx + 4, qy + 4, '#2c2219', 1, 2);

    px(cx - 1, qy - 3, '#2b211b', 2, 1);
    px(cx - 1, qy - 2, '#c9a27e', 2, 1);
    px(cx - 2, qy - 1, '#33507a', 4, 4);
    px(cx - 2, qy + 3, '#1f2a3d', 2, 1);
    px(cx - 3, qy + 4, '#1f2a3d', 1, 2);
    px(cx + 1, qy + 4, '#1f2a3d', 1, 2);

    px(cx - 5, qy + 1, '#6b4228', 4, 1);
    px(cx, qy + 1, '#a5653b', 3, 2);
    const strum = Math.floor(t * 4) % 2 === 0 ? 0 : 1;
    px(cx + 1, qy + strum, '#c9a27e');

    for (const note of this.notes) {
      g.globalAlpha = Math.max(0, 1 - note.age / 3);
      const nx = Math.round(note.x + Math.sin(note.age * 2.2) * 1.5);
      const ny = Math.round(note.y - note.age * 4);
      px(nx, ny, this.c.accent, 1, 2);
      px(nx - 1, ny + 2, this.c.accent, 1, 1);
      px(nx + 1, ny, this.c.accent, 1, 1);
    }
    g.globalAlpha = 1;
  }
}

export const SCENE_DESCRIPTION =
  'Background: Budapest and New York, joined by one bridge that is half the Chain Bridge and half the Brooklyn Bridge. ' +
  "On the left, the Parliament on the Danube, Buda Castle and the Matthias Church on Castle Hill, the Liberty Statue on Gellért Hill, the Dohány Street Synagogue, and the stone lions at the foot of the Chain Bridge. " +
  'On the right, One World Trade Center, the Statue of Liberty, the Empire State Building, the Chrysler Building and 432 Park Avenue. ' +
  'A river cruise and the orange Staten Island Ferry cross the water, a yellow tram and taxis run along the near quay, and someone sits on a bench in the middle playing guitar.';
