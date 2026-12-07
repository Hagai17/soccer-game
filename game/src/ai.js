// The other 21 brains: formation shifting with the ball, pressing in pairs,
// support runs, a carrier who dribbles, passes under pressure and shoots in
// range, and keepers who track the ball and rush a loose one.

import { PITCH, TEAMS, clamp, dist } from './config.js';
import { centre, goalLineX, ownGoalX, bestPassTarget } from './world.js';

function shiftedHome(state, p) {
  const b = state.ball;
  const weHaveIt = b.owner && b.owner.team === p.team;
  const pullX = p.role === 'GK' ? 0.04 : p.role === 'DF' ? 0.30 : p.role === 'MF' ? 0.38 : 0.34;
  const pullY = p.role === 'GK' ? 0.10 : 0.26;
  let x = p.homeX + (b.x - centre.x) * pullX;
  let y = p.homeY + (b.y - centre.y) * pullY;
  if (weHaveIt) x += TEAMS[p.team].attackDir * (p.role === 'FW' ? 55 : 26);
  else x -= TEAMS[p.team].attackDir * (p.role === 'DF' ? 18 : 8);
  // Wingers hug the touchline to stretch the pitch when their side attacks.
  if (weHaveIt && (p.number === 7 || p.number === 11)) {
    y = p.homeY < centre.y ? PITCH.y + 46 : PITCH.y + PITCH.h - 46;
  }
  return {
    x: clamp(x, PITCH.x + 18, PITCH.x + PITCH.w - 18),
    y: clamp(y, PITCH.y + 22, PITCH.y + PITCH.h - 22),
  };
}

function nearestOpponents(state, p, count) {
  return state.players
    .filter((q) => q.team !== p.team && q.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y))
    .slice(0, count);
}

function keeperIntent(state, p) {
  const b = state.ball;
  const lineX = ownGoalX(p.team) + TEAMS[p.team].attackDir * 26;
  const ballThreat = Math.abs(b.x - ownGoalX(p.team)) < 330;
  const targetY = clamp(centre.y + (b.y - centre.y) * (ballThreat ? 0.62 : 0.34),
    centre.y - 66, centre.y + 66);
  // A struck shot: read its line and dive across to where it crosses.
  const towardGoal = (ownGoalX(p.team) - b.x) * Math.sign(b.vx || 1) > 0;
  if (!b.owner && towardGoal && Math.hypot(b.vx, b.vy) > 300 && Math.abs(b.x - ownGoalX(p.team)) < 420) {
    const t = Math.abs((lineX - b.x) / (b.vx || 1));
    return { tx: lineX, ty: clamp(b.y + b.vy * t, centre.y - 72, centre.y + 72), sprint: true };
  }
  // Rush a loose ball rolling into the box; otherwise hold the line.
  if (!b.owner && Math.abs(b.x - ownGoalX(p.team)) < 150 && Math.hypot(b.vx, b.vy) < 260) {
    return { tx: b.x, ty: b.y, sprint: true };
  }
  if (b.owner === p) {
    // Distribute to a full-back once the box is clear.
    if (p.decisionCd <= 0) {
      p.decisionCd = 1.4;
      const mate = bestPassTarget(state, p,
        centre.x + TEAMS[p.team].attackDir * 200, p.y < centre.y ? PITCH.y + 60 : PITCH.y + PITCH.h - 60);
      if (mate) return { tx: p.x, ty: p.y, sprint: false, passTo: mate };
    }
    return { tx: lineX, ty: centre.y, sprint: false };
  }
  return { tx: lineX, ty: targetY, sprint: ballThreat };
}

function carrierIntent(state, p, dt) {
  const dir = TEAMS[p.team].attackDir;
  const goalX = goalLineX(p.team);
  const toGoal = Math.abs(goalX - p.x);
  const pressers = nearestOpponents(state, p, 1);
  const pressure = pressers.length ? dist(pressers[0].x, pressers[0].y, p.x, p.y) : 999;

  if (p.decisionCd <= 0) {
    p.decisionCd = 0.42 + state.rand() * 0.4;
    const inRange = toGoal < 268 && Math.abs(p.y - centre.y) < 195;
    if (inRange && (toGoal < 175 || state.rand() < 0.42)) {
      const aimY = centre.y + (state.rand() < 0.5 ? -1 : 1) * (18 + state.rand() * 42);
      return {
        tx: p.x, ty: p.y, sprint: false,
        shootAt: { x: goalX + dir * 14, y: aimY, power: clamp(0.38 + (268 - toGoal) / 520, 0.35, 0.8) },
      };
    }
    if (pressure < 86 || state.rand() < 0.18) {
      const mate = bestPassTarget(state, p, p.x + dir * 260, centre.y + (p.y - centre.y) * 0.4);
      if (mate) return { tx: p.x, ty: p.y, sprint: false, passTo: mate, through: state.rand() < 0.3 };
    }
  }
  // Dribble: head for goal, veering away from the nearest presser.
  let ty = centre.y + (p.y - centre.y) * 0.55;
  if (pressure < 90 && pressers.length) ty += p.y < pressers[0].y ? -95 : 95;
  return { tx: p.x + dir * 150, ty: clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30), sprint: pressure > 80 };
}

export function aiIntent(state, p, dt) {
  const b = state.ball;
  if (p.role === 'GK') return keeperIntent(state, p);
  if (b.owner === p) return carrierIntent(state, p, dt);

  const home = shiftedHome(state, p);

  // The pass receiver runs to meet the ball; a loose ball draws the nearest
  // two from each side while everyone else keeps the shape.
  if (!b.owner) {
    if (state.passTarget === p) return { tx: b.x + b.vx * 0.18, ty: b.y + b.vy * 0.18, sprint: true };
    const chasers = state.players
      .filter((q) => q.team === p.team && q.role !== 'GK' && q !== state.controlled)
      .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y))
      .slice(0, 2);
    if (chasers.includes(p)) return { tx: b.x + b.vx * 0.22, ty: b.y + b.vy * 0.22, sprint: true };
    return { tx: home.x, ty: home.y, sprint: false };
  }

  if (b.owner.team === p.team) {
    // Support: offer an angle, forwards run beyond the ball.
    const dir = TEAMS[p.team].attackDir;
    const runX = p.role === 'FW' ? Math.max(home.x, b.x + dir * 40) * (dir > 0 ? 1 : 0)
      + Math.min(home.x, b.x + dir * 40) * (dir > 0 ? 0 : 1) : home.x;
    return { tx: clamp(runX, PITCH.x + 16, PITCH.x + PITCH.w - 16), ty: home.y, sprint: p.role === 'FW' };
  }

  // Defending: the nearest two press, the rest hold a compact block.
  const pressers = state.players
    .filter((q) => q.team === p.team && q.role !== 'GK' && q !== state.controlled)
    .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y))
    .slice(0, p.team === 0 ? 3 : 2); // home crowd lifts Northlight's press
  if (pressers.includes(p)) {
    const carrier = b.owner;
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    return {
      tx: carrier.x + carrier.vx * 0.16, ty: carrier.y + carrier.vy * 0.16,
      sprint: d > 60, tackle: d < 34 && p.tackleCd <= 0 && state.rand() < 0.75,
    };
  }
  const goalSide = ownGoalX(p.team);
  return {
    tx: home.x + (goalSide - home.x) * 0.10,
    ty: home.y + (b.y - home.y) * 0.14,
    sprint: false,
  };
}
