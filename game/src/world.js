// Match simulation: players, ball physics, possession, passing, shooting,
// tackling, restarts, the clock, goals and full time. Rendering and the AI
// brains live elsewhere; this file owns the rules of Northlight Derby.

import { PITCH, GOAL, TEAMS, FORMATION, PLAYER_NAMES, SKIN_TONES, HAIR_COLOURS, MATCH_SECONDS, clamp, dist, seededRandom } from './config.js';
import { aiIntent } from './ai.js';

export const centre = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
export const goalLineX = (team) => (TEAMS[team].attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x);
export const ownGoalX = (team) => (TEAMS[team].attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w);

function makePlayer(team, slot, rand) {
  const shape = FORMATION[slot];
  const dir = TEAMS[team].attackDir;
  const fx = dir > 0 ? shape.fx : 1 - shape.fx;
  return {
    team, slot, role: shape.role, number: shape.number,
    name: PLAYER_NAMES[team][slot],
    homeX: PITCH.x + fx * PITCH.w, homeY: PITCH.y + shape.fy * PITCH.h,
    x: 0, y: 0, vx: 0, vy: 0, facing: dir > 0 ? 0 : Math.PI,
    runPhase: rand() * 6.28, stamina: 1, speedNow: 0,
    skin: SKIN_TONES[Math.floor(rand() * SKIN_TONES.length)],
    hair: HAIR_COLOURS[Math.floor(rand() * HAIR_COLOURS.length)],
    tackleCd: 0, stun: 0, dive: 0, diveDir: 1, celebrate: 0, kickAnim: 0,
    decisionCd: rand() * 0.4,
  };
}

export function createMatch(seed = 7) {
  const rand = seededRandom(seed);
  const players = [];
  for (let team = 0; team < 2; team++)
    for (let slot = 0; slot < 11; slot++) players.push(makePlayer(team, slot, rand));
  const state = {
    rand, players,
    ball: { x: centre.x, y: centre.y, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0, spin: 0, trail: [] },
    phase: 'menu', phaseT: 0, clock: 0, // clock counts match minutes, 0..90
    score: [0, 0], shots: [0, 0], possession: [0, 0], events: [],
    banner: null, confetti: [], controlled: null, charge: 0, charging: false,
    kickoffTeam: 0, restartNote: '', lastScorer: null, paused: false,
    passTarget: null, message: '', messageT: 0,
  };
  resetPositions(state, 0);
  state.controlled = nearestOutfield(state, 0, centre.x, centre.y);
  return state;
}

export function resetPositions(state, kickoffTeam) {
  for (const p of state.players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
    p.facing = TEAMS[p.team].attackDir > 0 ? 0 : Math.PI;
    p.stun = 0; p.dive = 0; p.celebrate = 0;
  }
  const b = state.ball;
  b.x = centre.x; b.y = centre.y; b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0; b.trail = [];
  const taker = state.players.find((p) => p.team === kickoffTeam && p.number === 9);
  taker.x = centre.x - TEAMS[kickoffTeam].attackDir * 16; taker.y = centre.y;
  b.owner = taker; b.lastTouch = kickoffTeam;
  state.kickoffTeam = kickoffTeam;
  state.passTarget = null;
}

export function startKickoff(state, team, label) {
  resetPositions(state, team);
  state.phase = 'kickoff'; state.phaseT = 1.7;
  state.banner = { title: label, sub: `${TEAMS[0].name}  v  ${TEAMS[1].name}` };
  state.controlled = nearestOutfield(state, 0, centre.x, centre.y);
}

export function nearestOutfield(state, team, x, y) {
  let best = null, bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function movePlayer(state, p, intent, dt) {
  const carrier = state.ball.owner === p;
  let top = p.role === 'GK' ? (intent.sprint ? 215 : 150) : 172;
  if (intent.sprint && p.stamina > 0.04 && !carrier) top = 238;
  if (intent.sprint && carrier) top = 192;
  if (carrier && !intent.sprint) top = 158;
  if (p.stamina < 0.25) top *= 0.82;
  if (p.stun > 0) top = 0;
  const dx = intent.tx - p.x, dy = intent.ty - p.y;
  const d = Math.hypot(dx, dy);
  const want = d > 4 ? Math.min(top, d * 3.2) : 0;
  const wx = d > 0.01 ? (dx / d) * want : 0;
  const wy = d > 0.01 ? (dy / d) * want : 0;
  const accel = p.stun > 0 ? 10 : 6.5;
  p.vx += (wx - p.vx) * Math.min(1, accel * dt);
  p.vy += (wy - p.vy) * Math.min(1, accel * dt);
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 34, PITCH.x + PITCH.w + 34);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 26, PITCH.y + PITCH.h + 26);
  p.speedNow = Math.hypot(p.vx, p.vy);
  if (p.speedNow > 14) {
    p.facing = Math.atan2(p.vy, p.vx);
    p.runPhase += dt * (4 + p.speedNow * 0.055);
  }
  if (intent.sprint && p.speedNow > 170) p.stamina = clamp(p.stamina - dt * 0.16, 0, 1);
  else p.stamina = clamp(p.stamina + dt * 0.045, 0, 1);
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  p.stun = Math.max(0, p.stun - dt);
  p.dive = Math.max(0, p.dive - dt);
  p.kickAnim = Math.max(0, p.kickAnim - dt * 3);
  p.decisionCd = Math.max(0, p.decisionCd - dt);
}

export function passBall(state, from, to, through = false, audio) {
  const b = state.ball;
  const lead = through ? 0.55 : 0.28;
  const tx = to.x + to.vx * lead + (through ? TEAMS[from.team].attackDir * 46 : 0);
  const ty = to.y + to.vy * lead;
  const d = dist(b.x, b.y, tx, ty);
  const speed = clamp(240 + d * 1.15, 260, 560);
  b.vx = ((tx - b.x) / (d || 1)) * speed;
  b.vy = ((ty - b.y) / (d || 1)) * speed;
  b.vz = through ? 60 : 0; b.z = Math.max(b.z, through ? 2 : 0);
  b.owner = null; b.lastTouch = from.team;
  state.passTarget = to;
  from.kickAnim = 1;
  if (audio) audio.kick(0.35);
}

export function shootBall(state, from, aimX, aimY, power, audio) {
  const b = state.ball;
  const d = dist(b.x, b.y, aimX, aimY) || 1;
  const speed = 430 + power * 430;
  b.vx = ((aimX - b.x) / d) * speed;
  b.vy = ((aimY - b.y) / d) * speed;
  b.vz = 90 + power * 240; // a struck shot rises, then dips
  b.owner = null; b.lastTouch = from.team;
  state.passTarget = null;
  state.shots[from.team]++;
  from.kickAnim = 1;
  if (audio) audio.kick(0.55 + power * 0.45);
}

function tryTackle(state, p, audio) {
  const b = state.ball;
  if (p.tackleCd > 0 || p.stun > 0) return;
  p.tackleCd = 0.85; p.kickAnim = 1;
  const carrier = b.owner;
  if (carrier && carrier.team !== p.team && dist(p.x, p.y, carrier.x, carrier.y) < 37) {
    // A clean poke wins it; a mistimed lunge leaves the tackler on the turf.
    if (state.rand() < 0.84) {
      b.owner = p; b.lastTouch = p.team; state.passTarget = null;
      carrier.stun = Math.max(carrier.stun, 0.35);
      if (p.team === 0) state.controlled = p;
      say(state, `${p.name} wins it back!`);
    } else {
      p.stun = 0.9;
      say(state, `${p.name} slides past!`);
    }
    if (audio) audio.tackle();
  } else if (!carrier && dist(p.x, p.y, b.x, b.y) < 30 && b.z < 26) {
    b.owner = p; b.lastTouch = p.team;
    if (p.team === 0) state.controlled = p;
  } else {
    p.stun = Math.max(p.stun, 0.45); // lunging at air costs balance
  }
}

function say(state, text) { state.message = text; state.messageT = 2.4; }

function spawnConfetti(state, team) {
  const colours = [TEAMS[team].kit, TEAMS[team].trim, '#ffffff', '#ffd166', '#7ee081'];
  for (let i = 0; i < 150; i++) {
    state.confetti.push({
      x: centre.x + (state.rand() - 0.5) * 760,
      y: 60 + state.rand() * 180,
      vx: (state.rand() - 0.5) * 60, vy: 40 + state.rand() * 90,
      rot: state.rand() * 6.28, vr: (state.rand() - 0.5) * 9,
      w: 5 + state.rand() * 6, colour: colours[i % colours.length],
    });
  }
}

function onGoal(state, team, audio) {
  state.score[team]++;
  const scorer = state.ball.lastScorer && state.ball.lastScorer.team === team
    ? state.ball.lastScorer
    : state.players.find((p) => p.team === team && p.number === 9);
  const minute = Math.max(1, Math.ceil(state.clock));
  state.events.push({ team, scorer: scorer.name, minute });
  state.lastScorer = scorer;
  state.phase = 'goal'; state.phaseT = 3.6;
  state.banner = {
    title: 'GOAL!',
    sub: `${scorer.name} scores for ${TEAMS[team].name} — ${TEAMS[0].short} ${state.score[0]}-${state.score[1]} ${TEAMS[1].short}`,
  };
  for (const p of state.players) if (p.team === team) p.celebrate = 3.4;
  spawnConfetti(state, team);
  if (audio) { audio.goalRoar(); audio.whistle(false); }
}

function restart(state, kind, team, x, y, audio) {
  const b = state.ball;
  b.x = clamp(x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
  b.y = clamp(y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
  b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0; b.trail = [];
  const taker = kind === 'goal-kick'
    ? state.players.find((p) => p.team === team && p.role === 'GK')
    : nearestOutfield(state, team, b.x, b.y);
  taker.x = b.x - TEAMS[team].attackDir * 14; taker.y = b.y;
  b.owner = taker; b.lastTouch = team; state.passTarget = null;
  state.phase = 'restart'; state.phaseT = 1.25;
  state.banner = {
    title: kind === 'throw-in' ? 'THROW-IN' : kind === 'corner' ? 'CORNER' : 'GOAL KICK',
    sub: `${TEAMS[team].name} to restart`,
  };
  if (team === 0 && taker.role !== 'GK') state.controlled = taker;
  if (audio) audio.whistle(false);
}

function stepBall(state, dt, audio) {
  const b = state.ball;
  b.trail.push({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 14) b.trail.shift();
  if (b.owner) {
    const o = b.owner;
    const reach = o.role === 'GK' ? 15 : 17;
    b.x = o.x + Math.cos(o.facing) * reach;
    b.y = o.y + Math.sin(o.facing) * reach;
    b.vx = o.vx; b.vy = o.vy; b.z = 0; b.vz = 0;
    b.spin += o.speedNow * dt * 0.06;
    state.possession[o.team] += dt;
    return;
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  b.z += b.vz * dt; b.vz -= 620 * dt;
  if (b.z <= 0) { b.z = 0; b.vz = Math.abs(b.vz) > 70 ? -b.vz * 0.42 : 0; }
  const friction = b.z > 2 ? 0.12 : 0.85;
  const damp = Math.max(0, 1 - friction * dt);
  b.vx *= damp; b.vy *= damp;
  b.spin += Math.hypot(b.vx, b.vy) * dt * 0.05;
  const speed = Math.hypot(b.vx, b.vy);

  // Goalposts: a struck post pings the ball back into play.
  for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
    for (const gy of [centre.y - GOAL.mouth / 2, centre.y + GOAL.mouth / 2]) {
      if (dist(b.x, b.y, gx, gy) < 9 && b.z < 44) {
        b.vx = -b.vx * 0.62; b.vy = b.vy * 0.7 + (b.y < gy ? -60 : 60);
        b.x += Math.sign(centre.x - gx) * 8;
        say(state, 'Off the post!');
        if (audio) audio.post();
      }
    }
  }

  // Pickups and interceptions: a slow ball is gathered, a firm pass is
  // controlled by its target, and a keeper smothers anything close.
  for (const p of state.players) {
    if (p.stun > 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    const isTarget = state.passTarget === p;
    if (p.role === 'GK') {
      if (d < (p.team === 0 ? 39 : 34) && b.z < 54 && speed < 880) {
        if (speed > 520 && state.rand() < 0.38) {
          // Parried away to the flank.
          p.dive = 0.55; p.diveDir = b.y < p.y ? -1 : 1;
          b.vx = -Math.sign(b.vx || 1) * 165;
          b.vy = (b.y < centre.y ? -1 : 1) * 180;
          b.lastTouch = p.team; state.passTarget = null;
          say(state, `${p.name} parries it away!`);
        } else {
          p.dive = speed > 300 ? 0.55 : 0;
          p.diveDir = b.y < p.y ? -1 : 1;
          b.owner = p; b.lastTouch = p.team; state.passTarget = null;
          say(state, speed > 300 ? `Saved by ${p.name}!` : `${p.name} gathers it`);
        }
        return;
      }
      continue;
    }
    if (d < 19 && b.z < 30 && (speed < 330 || isTarget)) {
      b.owner = p; b.lastTouch = p.team; state.passTarget = null;
      if (p.team === 0) state.controlled = p;
      return;
    }
    if (d < 15 && b.z < 30 && speed >= 330 && !isTarget && state.rand() < 0.5) {
      b.vx *= -0.25; b.vy = (state.rand() - 0.5) * 220; // a block deflects it
      b.lastTouch = p.team;
      return;
    }
  }

  // Boundaries.
  const inMouth = Math.abs(b.y - centre.y) < GOAL.mouth / 2 && b.z < 46;
  if (b.x < PITCH.x - 6 || b.x > PITCH.x + PITCH.w + 6) {
    const rightSide = b.x > centre.x;
    if (inMouth && Math.abs(b.x - (rightSide ? PITCH.x + PITCH.w : PITCH.x)) > 4) {
      onGoal(state, rightSide ? 0 : 1, audio);
      return;
    }
    if (!inMouth) {
      const defendingTeam = rightSide ? 1 : 0;
      if (b.lastTouch === defendingTeam) {
        restart(state, 'corner', 1 - defendingTeam,
          rightSide ? PITCH.x + PITCH.w - 10 : PITCH.x + 10,
          b.y < centre.y ? PITCH.y + 10 : PITCH.y + PITCH.h - 10, audio);
      } else {
        restart(state, 'goal-kick', defendingTeam,
          rightSide ? PITCH.x + PITCH.w - 52 : PITCH.x + 52, centre.y, audio);
      }
      return;
    }
  }
  if (b.y < PITCH.y - 8 || b.y > PITCH.y + PITCH.h + 8) {
    restart(state, 'throw-in', 1 - b.lastTouch, b.x, b.y < centre.y ? PITCH.y + 6 : PITCH.y + PITCH.h - 6, audio);
  }
}

function humanIntent(state, input, dt, audio) {
  const p = state.controlled;
  const axis = input.axis();
  const intent = {
    tx: p.x + axis.x * 90, ty: p.y + axis.y * 90,
    sprint: input.sprinting(),
  };
  if (state.phase !== 'play') return intent;
  const b = state.ball;
  const mine = b.owner === p;

  if (input.consumeTap('q')) {
    // Switch to the next-nearest Northlight player to the ball.
    const sorted = state.players
      .filter((q) => q.team === 0 && q.role !== 'GK')
      .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
    const idx = sorted.indexOf(p);
    state.controlled = sorted[(idx + 1) % Math.min(4, sorted.length)];
    return { tx: state.controlled.x, ty: state.controlled.y, sprint: false };
  }
  if (mine && (input.consumeTap('x') || input.consumeClick())) {
    const mate = bestPassTarget(state, p, input.mouse.x, input.mouse.y);
    if (mate) passBall(state, p, mate, false, audio);
  } else if (mine && input.consumeTap('c')) {
    const mate = bestPassTarget(state, p, input.mouse.x, input.mouse.y);
    if (mate) passBall(state, p, mate, true, audio);
  } else {
    input.consumeClick();
  }
  if (mine && input.shootHeld()) {
    state.charging = true;
    state.charge = clamp(state.charge + dt * 1.5, 0, 1);
  } else if (state.charging) {
    state.charging = false;
    if (mine) {
      b.lastScorer = p;
      shootBall(state, p, input.mouse.x, input.mouse.y, 0.25 + state.charge * 0.75, audio);
    }
    state.charge = 0;
  }
  if (!mine && input.consumeTap('e')) tryTackle(state, p, audio);
  return intent;
}

export function bestPassTarget(state, from, aimX, aimY) {
  let best = null, bestScore = -Infinity;
  const aimAngle = Math.atan2(aimY - from.y, aimX - from.x);
  for (const mate of state.players) {
    if (mate.team !== from.team || mate === from || mate.role === 'GK') continue;
    const d = dist(from.x, from.y, mate.x, mate.y);
    if (d < 40 || d > 460) continue;
    const angle = Math.atan2(mate.y - from.y, mate.x - from.x);
    let diff = Math.abs(angle - aimAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const forward = (mate.x - from.x) * TEAMS[from.team].attackDir;
    const score = -diff * 260 - d * 0.22 + forward * 0.35;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function stepMatch(state, dt, input, audio) {
  state.messageT = Math.max(0, state.messageT - dt);
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    c.vy = Math.min(c.vy + 30 * dt, 120);
  }
  state.confetti = state.confetti.filter((c) => c.y < 740);
  for (const p of state.players) p.celebrate = Math.max(0, p.celebrate - dt);

  if (state.phase === 'menu' || state.phase === 'fulltime') {
    for (const p of state.players) {
      const idle = state.phase === 'fulltime' && p.celebrate > 0
        ? { tx: p.x, ty: p.y - 6, sprint: false }
        : { tx: p.homeX, ty: p.homeY, sprint: false };
      movePlayer(state, p, idle, dt);
    }
    return;
  }

  if (state.phase === 'kickoff' || state.phase === 'restart' || state.phase === 'goal') {
    if (state.clock > 0) state.clock = Math.min(90, state.clock + (dt / MATCH_SECONDS) * 90);
    state.phaseT -= dt;
    for (const p of state.players) {
      let target;
      if (state.phase === 'goal' && p.celebrate > 0) {
        const cornerX = goalLineX(p.team) - TEAMS[p.team].attackDir * 60;
        target = { tx: cornerX + (p.slot % 4) * 26, ty: PITCH.y + 70 + (p.slot % 5) * 34, sprint: p.slot % 3 === 0 };
      } else {
        target = { tx: p.homeX, ty: p.homeY, sprint: false };
      }
      movePlayer(state, p, target, dt);
    }
    if (state.phase === 'goal') {
      const b = state.ball;
      b.x += b.vx * dt * 0.25; b.y += b.vy * dt * 0.25;
      b.vx *= 0.9; b.vy *= 0.9; b.z = Math.max(0, b.z - 90 * dt);
    }
    if (state.phaseT <= 0) {
      if (state.phase === 'goal') {
        if (state.clock >= 90) return endMatch(state, audio);
        startKickoff(state, 1 - state.lastScorer.team, 'KICK OFF');
      } else {
        state.phase = 'play'; state.banner = null;
        if (audio) audio.whistle(false);
      }
    }
    return;
  }

  // Live play.
  state.clock += (dt / MATCH_SECONDS) * 90;
  if (state.clock >= 90) { state.clock = 90; return endMatch(state, audio); }

  const intents = new Map();
  intents.set(state.controlled, humanIntent(state, input, dt, audio));
  for (const p of state.players) {
    if (p === state.controlled) continue;
    intents.set(p, aiIntent(state, p, dt));
  }
  for (const p of state.players) {
    const intent = intents.get(p);
    if (!intent) continue;
    if (intent.passTo && state.ball.owner === p) passBall(state, p, intent.passTo, intent.through, audio);
    if (intent.shootAt && state.ball.owner === p) {
      state.ball.lastScorer = p;
      shootBall(state, p, intent.shootAt.x, intent.shootAt.y, intent.shootAt.power, audio);
    }
    if (intent.tackle) tryTackle(state, p, audio);
    movePlayer(state, p, intent, dt);
  }
  // Keep the human on the most useful Northlight shirt while defending.
  const b = state.ball;
  if (b.owner && b.owner.team === 1) {
    const nearest = nearestOutfield(state, 0, b.x, b.y);
    if (nearest && dist(nearest.x, nearest.y, b.x, b.y) < dist(state.controlled.x, state.controlled.y, b.x, b.y) - 130) {
      state.controlled = nearest;
    }
  }
  stepBall(state, dt, audio);
}

function endMatch(state, audio) {
  state.phase = 'fulltime';
  state.banner = null;
  const winner = state.score[0] === state.score[1] ? null : state.score[0] > state.score[1] ? 0 : 1;
  if (winner !== null) for (const p of state.players) if (p.team === winner) p.celebrate = 99;
  spawnConfetti(state, winner ?? 0);
  if (audio) audio.whistle(true);
}

export function clockText(state) {
  const totalSeconds = Math.floor((state.clock / 90) * 90 * 60);
  const mm = Math.floor(totalSeconds / 60);
  const ss = totalSeconds % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
