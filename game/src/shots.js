// Deterministic staged moments for screenshots (?shot=play|goal|kickoff|
// fulltime). Each one arranges the real match state — same players, ball,
// physics fields and renderer as live play — at a readable instant.

import { PITCH, seededRandom } from './config.js';
import { resetPositions } from './world.js';

function place(state, team, number, fx, fy, speed = 120) {
  const p = state.players.find((q) => q.team === team && q.number === number);
  p.x = PITCH.x + fx * PITCH.w;
  p.y = PITCH.y + fy * PITCH.h;
  p.vx = speed * (team === 0 ? 1 : -1) * 0.8;
  p.vy = (fy - 0.5) * 60;
  p.speedNow = speed;
  p.facing = team === 0 ? 0.15 : Math.PI - 0.15;
  p.runPhase = number * 1.37;
  return p;
}

function attackingShape(state) {
  // Northlight pour forward; Ember defend their box in numbers.
  const teal = [[1, .06, .5, 0], [2, .38, .18, 90], [4, .34, .42, 80], [5, .34, .62, 80],
    [3, .40, .86, 110], [8, .58, .30, 150], [6, .52, .55, 120], [10, .74, .40, 190],
    [7, .80, .14, 200], [9, .86, .52, 175], [11, .78, .82, 185]];
  const red = [[1, .965, .44, 0], [2, .84, .20, 130], [4, .88, .42, 110], [5, .87, .63, 115],
    [3, .83, .85, 125], [8, .70, .26, 160], [6, .66, .52, 150], [10, .62, .76, 140],
    [7, .55, .18, 120], [9, .48, .50, 90], [11, .56, .84, 115]];
  for (const [n, fx, fy, s] of teal) place(state, 0, n, fx, fy, s);
  for (const [n, fx, fy, s] of red) place(state, 1, n, fx, fy, s);
}

function confettiRain(state, seed) {
  const rand = seededRandom(seed);
  const colours = ['#0e7c86', '#ffd166', '#ffffff', '#7ee081', '#f2c14e'];
  for (let i = 0; i < 170; i++) {
    state.confetti.push({
      x: 140 + rand() * 1000, y: 40 + rand() * 330,
      vx: 0, vy: 60, rot: rand() * 6.28, vr: 0,
      w: 5 + rand() * 6, colour: colours[i % colours.length],
    });
  }
}

export function stageShot(state, name) {
  resetPositions(state, 0);
  state.banner = null;
  state.message = ''; state.messageT = 0;
  if (name === 'kickoff') {
    state.phase = 'menu'; state.clock = 0; state.score = [0, 0];
    return;
  }
  if (name === 'play') {
    attackingShape(state);
    state.phase = 'play'; state.clock = 67.4; state.score = [2, 1];
    state.shots = [9, 6]; state.possession = [88, 64];
    state.events = [
      { team: 0, scorer: 'Tobin Rey', minute: 23 },
      { team: 1, scorer: 'Dario Kett', minute: 41 },
      { team: 0, scorer: 'Sasha Okafor', minute: 58 },
    ];
    const marlo = state.players.find((p) => p.team === 0 && p.number === 10);
    marlo.kickAnim = 0.8; marlo.stamina = 0.72;
    state.controlled = marlo;
    const keeper = state.players.find((p) => p.team === 1 && p.number === 1);
    keeper.dive = 0.4; keeper.diveDir = -1;
    const b = state.ball;
    b.owner = null; b.lastTouch = 0; b.lastScorer = marlo;
    b.x = PITCH.x + PITCH.w * 0.815; b.y = PITCH.y + PITCH.h * 0.435;
    b.vx = 640; b.vy = -46; b.z = 30; b.vz = 120; b.spin = 2.1;
    b.trail = Array.from({ length: 12 }, (_, i) => ({
      x: b.x - (12 - i) * 17, y: b.y + (12 - i) * 2.4, z: Math.max(0, b.z - (12 - i) * 2.6),
    }));
    state.message = 'Marlo bends it toward the far corner!';
    state.messageT = 3;
    return;
  }
  if (name === 'goal') {
    attackingShape(state);
    state.phase = 'goal'; state.phaseT = 2.7; state.clock = 68.1; state.score = [3, 1];
    state.shots = [10, 6]; state.possession = [90, 65];
    state.events = [
      { team: 0, scorer: 'Tobin Rey', minute: 23 },
      { team: 1, scorer: 'Dario Kett', minute: 41 },
      { team: 0, scorer: 'Sasha Okafor', minute: 58 },
      { team: 0, scorer: 'Marlo Venn', minute: 69 },
    ];
    const scorer = state.players.find((p) => p.team === 0 && p.number === 10);
    state.lastScorer = scorer; state.controlled = scorer;
    for (const p of state.players) if (p.team === 0) p.celebrate = 3;
    place(state, 0, 10, .90, .20, 60);
    place(state, 0, 7, .86, .30, 60);
    place(state, 0, 9, .93, .34, 40);
    place(state, 0, 11, .84, .16, 70);
    place(state, 0, 8, .80, .38, 80);
    const b = state.ball;
    b.owner = null; b.lastTouch = 0;
    b.x = PITCH.x + PITCH.w + 17; b.y = PITCH.y + PITCH.h * 0.44;
    b.vx = 0; b.vy = 0; b.z = 4; b.trail = [];
    state.banner = {
      title: 'GOAL!',
      sub: 'Marlo Venn scores for Northlight — NLT 3-1 EMB',
    };
    confettiRain(state, 99);
    return;
  }
  // fulltime
  attackingShape(state);
  state.phase = 'fulltime'; state.clock = 90; state.score = [3, 2];
  state.shots = [11, 8]; state.possession = [104, 76];
  state.events = [
    { team: 0, scorer: 'Tobin Rey', minute: 23 },
    { team: 1, scorer: 'Dario Kett', minute: 41 },
    { team: 0, scorer: 'Sasha Okafor', minute: 58 },
    { team: 0, scorer: 'Marlo Venn', minute: 69 },
    { team: 1, scorer: 'Petra Voss', minute: 84 },
  ];
  for (const p of state.players) if (p.team === 0) p.celebrate = 99;
  state.controlled = state.players.find((p) => p.team === 0 && p.number === 10);
  state.ball.owner = null;
  state.ball.x = PITCH.x + PITCH.w * 0.5; state.ball.y = PITCH.y + PITCH.h * 0.5;
  state.ball.z = 0; state.ball.trail = [];
  confettiRain(state, 1234);
}
