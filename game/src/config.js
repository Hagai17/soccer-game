// Northlight Derby — pitch geometry, the two original clubs, and their squads.
// Everything is drawn in a fixed 1280x720 broadcast frame; the pitch inside it
// uses pixel coordinates, with x running goal to goal.

export const VIEW = { w: 1280, h: 720 };
export const PITCH = { x: 72, y: 124, w: 1136, h: 500 };
export const GOAL = { mouth: 118, depth: 30 };
export const MATCH_SECONDS = 180; // three real minutes play out a 90-minute match

export const TEAMS = [
  {
    id: 'northlight', name: 'Northlight', short: 'NLT', attackDir: 1,
    kit: '#0e7c86', kitDark: '#08525c', trim: '#ffd166', shorts: '#f4f1de',
    socks: '#0e7c86', keeper: '#f2c14e',
    scorers: ['Marlo Venn', 'Tobin Rey', 'Sasha Lind', 'Oren Falk', 'Ilya Brandt'],
  },
  {
    id: 'ember', name: 'Ember Athletic', short: 'EMB', attackDir: -1,
    kit: '#b3232a', kitDark: '#7c141b', trim: '#ffffff', shorts: '#1d1d24',
    socks: '#b3232a', keeper: '#7ee081',
    scorers: ['Dario Kett', 'Milo Sarin', 'Petra Voss', 'Jonas Krell', 'Rhea Tomas'],
  },
];

// 4-3-3 shape as fractions of the pitch for the team attacking right;
// the other side mirrors x. Role drives how far a player shifts with the ball.
export const FORMATION = [
  { role: 'GK', fx: 0.035, fy: 0.50, number: 1 },
  { role: 'DF', fx: 0.17, fy: 0.14, number: 2 },
  { role: 'DF', fx: 0.14, fy: 0.38, number: 4 },
  { role: 'DF', fx: 0.14, fy: 0.62, number: 5 },
  { role: 'DF', fx: 0.17, fy: 0.86, number: 3 },
  { role: 'MF', fx: 0.34, fy: 0.26, number: 8 },
  { role: 'MF', fx: 0.30, fy: 0.50, number: 6 },
  { role: 'MF', fx: 0.34, fy: 0.74, number: 10 },
  { role: 'FW', fx: 0.48, fy: 0.16, number: 7 },
  { role: 'FW', fx: 0.50, fy: 0.50, number: 9 },
  { role: 'FW', fx: 0.48, fy: 0.84, number: 11 },
];

// Indexed by formation slot, so shirt 10 is Marlo, shirt 9 is Ilya, and so on.
export const PLAYER_NAMES = [
  ['Voss', 'Rey', 'Falk', 'Lind', 'Brandt', 'Sasha', 'Okafor', 'Marlo', 'Tobin', 'Ilya', 'Nils'],
  ['Kett', 'Sarin', 'Krell', 'Tomas', 'Voss', 'Dario', 'Havel', 'Milo', 'Petra', 'Jonas', 'Rhea'],
];

export const SKIN_TONES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0663a'];
export const HAIR_COLOURS = ['#201612', '#4a2c14', '#8a5a2b', '#d9b36a', '#111111', '#6e6e6e'];

export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const lerp = (a, b, t) => a + (b - a) * t;
