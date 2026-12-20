/** The travel Polaroids on the home page, in stack order. */
export type TripPhoto = {
  src: string;
  width: number;
  height: number;
  /** Handwritten on the card's bottom strip. */
  place: string;
  alt: string;
  /**
   * Barna's head: centre as 0–1 fractions of the full image, radius as a
   * fraction of the image's shorter side.
   */
  me: { x: number; y: number; r: number };
};

export const PHOTOS: readonly TripPhoto[] = [
  {
    src: '/photos/trip-1.jpg',
    width: 1000,
    height: 662,
    place: 'Cancún',
    alt: 'Barna with friends in Cancún',
    me: { x: 0.59, y: 0.38, r: 0.136 },
  },
  {
    src: '/photos/trip-2.jpg',
    width: 1000,
    height: 662,
    place: 'Cancún',
    alt: 'Barna with friends in Cancún',
    me: { x: 0.62, y: 0.41, r: 0.136 },
  },
  {
    src: '/photos/trip-3.jpg',
    width: 750,
    height: 1000,
    place: 'Medellín',
    alt: 'Barna with friends in Medellín',
    me: { x: 0.545, y: 0.42, r: 0.05 },
  },
  {
    src: '/photos/trip-4.jpg',
    width: 750,
    height: 1000,
    place: 'Cartagena',
    alt: 'Barna with friends in Cartagena',
    me: { x: 0.465, y: 0.475, r: 0.04 },
  },
  {
    src: '/photos/trip-5.jpg',
    width: 750,
    height: 1000,
    place: 'Medellín',
    alt: 'Barna with friends in Medellín',
    me: { x: 0.235, y: 0.44, r: 0.05 },
  },
  {
    src: '/photos/trip-6.jpg',
    width: 1000,
    height: 750,
    place: 'Medellín',
    alt: 'Barna with friends in Medellín',
    me: { x: 0.655, y: 0.34, r: 0.06 },
  },
];

/**
 * One hand for the place titles, the "me" and the arrow. Each pen is a
 * handwriting font, the ink it writes in on the white frame, how loosely the
 * letters sit, and the arrow it draws. Fonts are loaded in app/layout.tsx.
 */
export type Pen = {
  name: string;
  note: string;
  font: string;
  /** Ink on the white strip. In the open view the arrow and "me" use the page's text colour. */
  ink: string;
  title: {
    /** Font size in % of the card width. */
    size: number;
    /** Letter spacing in em; negative so some letters touch. */
    tracking: number;
    /** Max per-letter wobble: degrees, em, and scale. */
    jitter: { rot: number; y: number; scale: number };
    /** Max tilt of the whole word, in degrees. */
    tilt: number;
    /** Extra size on the first letter. */
    swash: number;
    /** A quick pen stroke under the word. */
    underline: boolean;
  };
  /** "me" size as a fraction of the open card's width. */
  me: number;
  arrow: {
    shape: 'curve' | 'loop' | 'hook' | 'wave';
    /** Line weight as a fraction of the card width. */
    stroke: number;
    /** How unsteady the hand is, as a fraction of the card width. */
    wobble: number;
  };
};

/** Black pen ink, a touch see-through so it sits in the paper. */
const INK = 'rgb(21 22 26 / 0.9)';

export const PENS = {
  a: {
    name: 'Ballpoint',
    note: 'Nothing You Could Do in black ballpoint, with a plain curved arrow and an open V head.',
    font: 'var(--font-pen-a), cursive',
    ink: INK,
    title: { size: 16, tracking: -0.02, jitter: { rot: 4, y: 0.05, scale: 0.06 }, tilt: 3, swash: 0.18, underline: false },
    me: 0.1,
    arrow: { shape: 'curve', stroke: 0.0075, wobble: 0.004 },
  },
  b: {
    name: 'Fountain pen',
    note: 'Homemade Apple in black ink, joined-up, with a loop in the arrow.',
    font: 'var(--font-pen-b), cursive',
    ink: INK,
    title: { size: 12, tracking: -0.04, jitter: { rot: 3, y: 0.04, scale: 0.05 }, tilt: 3, swash: 0.2, underline: true },
    me: 0.08,
    arrow: { shape: 'loop', stroke: 0.0065, wobble: 0.003 },
  },
  c: {
    name: 'Felt-tip',
    note: 'Reenie Beanie in black felt-tip, quick and scruffy, with a hooked swoosh.',
    font: 'var(--font-pen-c), cursive',
    ink: INK,
    title: { size: 21, tracking: -0.03, jitter: { rot: 5, y: 0.05, scale: 0.08 }, tilt: 3, swash: 0.22, underline: false },
    me: 0.14,
    arrow: { shape: 'hook', stroke: 0.01, wobble: 0.005 },
  },
  d: {
    name: 'Marker',
    note: 'Shadows Into Light in soft black marker, upright and neat, with a wavy arrow.',
    font: 'var(--font-pen-d), cursive',
    ink: INK,
    title: { size: 16, tracking: -0.03, jitter: { rot: 4, y: 0.05, scale: 0.06 }, tilt: 3, swash: 0.15, underline: false },
    me: 0.105,
    arrow: { shape: 'wave', stroke: 0.009, wobble: 0.004 },
  },
} satisfies Record<string, Pen>;

export type PenKey = keyof typeof PENS;

/** The pen the site writes with. Change this one letter to switch (and flip `preload` in app/layout.tsx). */
export const PEN: PenKey = 'c';
