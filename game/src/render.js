// Broadcast rendering: a floodlit stadium with crowd and ad boards, a striped
// marked pitch, animated kit-wearing players with numbers, a rising ball with
// its shadow, and the score bug, clock, banners and full-time panel.

import { VIEW, PITCH, GOAL, TEAMS, clamp, seededRandom } from './config.js';
import { centre, clockText } from './world.js';

let stadiumCache = null;

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, rand, x, y, w, h, homeShare) {
  const palette = ['#d9d4c5', '#8fb8c9', '#0e7c86', '#b3232a', '#e8c476', '#5a6b7a', '#c96f4a', '#e6e6e6', '#33475b'];
  ctx.fillStyle = '#101c28';
  ctx.fillRect(x, y, w, h);
  for (let row = 0; row < h / 7; row++) {
    for (let col = 0; col < w / 8; col++) {
      const px = x + col * 8 + 3 + rand() * 3;
      const py = y + row * 7 + 3 + rand() * 2;
      const home = rand() < homeShare;
      ctx.fillStyle = home && rand() < 0.4 ? '#0e7c86' : palette[Math.floor(rand() * palette.length)];
      ctx.globalAlpha = 0.55 + rand() * 0.45;
      ctx.beginPath(); ctx.arc(px, py, 2.1, 0, 6.29); ctx.fill();
      ctx.fillRect(px - 2, py + 1.6, 4, 3);
    }
  }
  ctx.globalAlpha = 1;
}

function drawAdBoards(ctx) {
  const boards = [
    ['LANTERN COLA', '#123a5c', '#ffd166'], ['NORTHLIGHT AIR', '#0e7c86', '#ffffff'],
    ['EMBER BANK', '#7c141b', '#ffffff'], ['PITCHSIDE', '#e8e3d3', '#123a5c'],
    ['FLOODLIGHT FM', '#1d1d24', '#7ee081'], ['HARBOUR HOTELS', '#274156', '#ffd166'],
  ];
  const segW = VIEW.w / boards.length;
  for (const [y, flip] of [[92, false], [630, true]]) {
    boards.forEach(([text, bg, fg], i) => {
      const idx = flip ? boards.length - 1 - i : i;
      ctx.fillStyle = boards[idx][1];
      ctx.fillRect(i * segW, y, segW - 2, 26);
      ctx.fillStyle = boards[idx][2];
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(boards[idx][0], i * segW + segW / 2, y + 14);
    });
  }
}

function drawPitch(ctx, rand) {
  // Mown stripes running goal to goal, with worn speckles in the grass.
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#2e7d32' : '#35913c';
    ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,220,0.05)' : 'rgba(0,60,0,0.08)';
    ctx.fillRect(PITCH.x + rand() * PITCH.w, PITCH.y + rand() * PITCH.h, 3, 2);
  }
  const light = ctx.createRadialGradient(centre.x, centre.y, 120, centre.x, centre.y, 780);
  light.addColorStop(0, 'rgba(255,255,210,0.13)');
  light.addColorStop(1, 'rgba(0,20,10,0.20)');
  ctx.fillStyle = light;
  ctx.fillRect(PITCH.x - 40, PITCH.y - 30, PITCH.w + 80, PITCH.h + 60);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath(); ctx.moveTo(centre.x, PITCH.y); ctx.lineTo(centre.x, PITCH.y + PITCH.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(centre.x, centre.y, 74, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(centre.x, centre.y, 4, 0, 6.29); ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), centre.y - 150, 150, 300); // penalty box
    ctx.strokeRect(Math.min(gx, gx + dir * 58), centre.y - 78, 58, 156);   // six-yard box
    ctx.beginPath(); ctx.arc(gx + dir * 104, centre.y, 4, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 104, centre.y, 62, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93, dir < 0);
    ctx.stroke();
  }
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
  ]) {
    ctx.beginPath(); ctx.arc(cx, cy, 13, a0, a0 + Math.PI / 2); ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const dir = side === 0 ? -1 : 1;
  const top = centre.y - GOAL.mouth / 2, bottom = centre.y + GOAL.mouth / 2;
  const back = gx + dir * GOAL.depth;
  ctx.fillStyle = 'rgba(240,248,255,0.16)';
  ctx.fillRect(Math.min(gx, back), top, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const x = gx + dir * (GOAL.depth / 5) * i;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
  }
  for (let i = 1; i < 9; i++) {
    const y = top + (GOAL.mouth / 9) * i;
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(back, y); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gx, top); ctx.lineTo(gx, bottom); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const y of [top, bottom]) { ctx.beginPath(); ctx.arc(gx, y, 4.5, 0, 6.29); ctx.fill(); }
}

function buildStadium() {
  const c = document.createElement('canvas');
  c.width = VIEW.w; c.height = VIEW.h;
  const ctx = c.getContext('2d');
  const rand = seededRandom(20261207);
  ctx.fillStyle = '#071018'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawCrowd(ctx, rand, 0, 0, VIEW.w, 92, 0.62);
  drawCrowd(ctx, rand, 0, 656, VIEW.w, 64, 0.55);
  drawCrowd(ctx, rand, 0, 92, 44, 564, 0.5);
  drawCrowd(ctx, rand, VIEW.w - 44, 92, 44, 564, 0.5);
  // Stand banners and flags.
  ctx.fillStyle = '#0e7c86'; ctx.fillRect(512, 10, 240, 30);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('NORTHLIGHT', 632, 26);
  ctx.fillStyle = '#7c141b'; ctx.fillRect(762, 10, 252, 30);
  ctx.fillStyle = '#ffffff'; ctx.fillText('EMBER ATHLETIC', 888, 26);
  for (let i = 0; i < 9; i++) {
    const x = 540 + i * 58, wave = Math.sin(i * 1.7) * 3;
    ctx.fillStyle = i % 2 ? '#b3232a' : '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x, 52); ctx.lineTo(x + 30, 58 + wave); ctx.lineTo(x, 68); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 50); ctx.lineTo(x, 82); ctx.stroke();
  }
  // Floodlight glow from the four corners.
  for (const [x, y] of [[40, 40], [1240, 40], [40, 680], [1240, 680]]) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 190);
    glow.addColorStop(0, 'rgba(255,246,200,0.85)');
    glow.addColorStop(0.12, 'rgba(255,246,200,0.28)');
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(x - 190, y - 190, 380, 380);
    ctx.fillStyle = '#fff8d6';
    for (let r = 0; r < 2; r++) for (let col = 0; col < 3; col++)
      ctx.fillRect(x - 14 + col * 11, y - 8 + r * 11, 8, 8);
  }
  ctx.fillStyle = '#1d5c28';
  ctx.fillRect(44, 118, VIEW.w - 88, 538);
  drawPitch(ctx, rand);
  drawGoal(ctx, 0); drawGoal(ctx, 1);
  drawAdBoards(ctx);
  return c;
}

function drawPlayer(ctx, state, p, time) {
  const team = TEAMS[p.team];
  const kit = p.role === 'GK' ? team.keeper : team.kit;
  const kitDark = p.role === 'GK' ? '#c99327' : team.kitDark;
  const celebrateJump = p.celebrate > 0 ? Math.abs(Math.sin(time * 7 + p.slot)) * 9 : 0;
  const diveShift = p.dive > 0 ? p.diveDir * 16 * Math.sin((p.dive / 0.55) * Math.PI) : 0;
  const x = p.x, y = p.y + diveShift;
  const run = Math.min(1, p.speedNow / 150);
  const swing = Math.sin(p.runPhase) * (3 + run * 8);
  const stunTilt = p.stun > 0 ? 0.5 : 0;

  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(x, p.y + 15, 15, 5.5, 0, 0, 6.29); ctx.fill();

  if (state.controlled === p && state.phase === 'play') {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, p.y + 15, 19 + Math.sin(time * 6) * 2, 7.5, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x - 7, p.y - 46); ctx.lineTo(x + 7, p.y - 46); ctx.lineTo(x, p.y - 36); ctx.closePath(); ctx.fill();
  }

  ctx.save();
  ctx.translate(x, y - celebrateJump);
  ctx.rotate(stunTilt * (p.team === 0 ? 1 : -1));
  const lean = clamp(p.vx * 0.0007, -0.16, 0.16);
  ctx.rotate(lean);

  // Legs in socks and boots, scissoring with the run cycle; a kick swings one through.
  const kickSwing = p.kickAnim > 0 ? Math.sin(p.kickAnim * Math.PI) * 13 : 0;
  for (const side of [-1, 1]) {
    const legSwing = side * swing + (side > 0 ? kickSwing : 0);
    ctx.strokeStyle = p.skin; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(side * 4.5, 4); ctx.lineTo(side * 5.5 + legSwing * 0.5, 10); ctx.stroke();
    ctx.strokeStyle = team.socks;
    ctx.beginPath(); ctx.moveTo(side * 5.5 + legSwing * 0.5, 10); ctx.lineTo(side * 6 + legSwing, 16); ctx.stroke();
    ctx.fillStyle = '#16161c';
    ctx.fillRect(side * 6 + legSwing - 3.5, 15, 8, 4);
  }
  // Shorts, then the shirt with its sash and number.
  ctx.fillStyle = team.shorts;
  rounded(ctx, -9, -3, 18, 10, 3); ctx.fill();
  const shirt = ctx.createLinearGradient(-11, -24, 11, -2);
  shirt.addColorStop(0, kit); shirt.addColorStop(1, kitDark);
  ctx.fillStyle = shirt;
  rounded(ctx, -11, -25, 22, 24, 6); ctx.fill();
  ctx.save();
  rounded(ctx, -11, -25, 22, 24, 6); ctx.clip();
  ctx.fillStyle = team.trim;
  ctx.beginPath();
  ctx.moveTo(-11, -25); ctx.lineTo(-6, -25); ctx.lineTo(11, -11); ctx.lineTo(11, -6); ctx.lineTo(-11, -20);
  ctx.closePath(); ctx.globalAlpha = 0.95; ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillRect(-11, -25, 22, 3.5);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 2;
  ctx.fillText(String(p.number), 0, -13);
  ctx.shadowBlur = 0;
  // Arms: pumping when running, thrown up in celebration, spread for a keeper.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = kit; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(side * 10, -21);
    if (p.celebrate > 0) ctx.lineTo(side * 17, -34);
    else if (p.role === 'GK') ctx.lineTo(side * 18, -14 + diveShift * 0.3);
    else ctx.lineTo(side * 14, -12 - side * swing * 0.55);
    ctx.stroke();
    ctx.fillStyle = p.role === 'GK' ? '#ffffff' : p.skin;
    ctx.beginPath();
    const hx = p.celebrate > 0 ? side * 17 : p.role === 'GK' ? side * 18 : side * 14;
    const hy = p.celebrate > 0 ? -35 : p.role === 'GK' ? -14 : -12 - side * swing * 0.55;
    ctx.arc(hx, hy, p.role === 'GK' ? 4 : 3.2, 0, 6.29); ctx.fill();
  }
  // Head and hair.
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(0, -32, 7.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath(); ctx.arc(0, -34.5, 7.2, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-7.2, -36, 14.4, 3.4);
  ctx.restore();

  if (state.ball.owner === p || state.controlled === p) {
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = `${p.number} ${p.name.toUpperCase()}`;
    const w = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(7,16,24,0.78)';
    rounded(ctx, x - w / 2, p.y - 62, w, 16, 8); ctx.fill();
    ctx.fillStyle = state.controlled === p ? '#ffd166' : '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, p.y - 53.5);
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  b.trail.forEach((t, i) => {
    ctx.fillStyle = `rgba(255,255,255,${(i / b.trail.length) * 0.34})`;
    ctx.beginPath(); ctx.arc(t.x, t.y - t.z * 0.55, 3.5 + i * 0.45, 0, 6.29); ctx.fill();
  });
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 6, Math.max(4, 10 - b.z * 0.05), 4, 0, 0, 6.29); ctx.fill();
  const by = b.y - b.z * 0.55;
  const r = 10.5 + b.z * 0.02;
  const grad = ctx.createRadialGradient(b.x - 3, by - 3, 1, b.x, by, r + 2);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#c9ced6');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(b.x, by, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,32,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#1d1d24';
  for (let i = 0; i < 5; i++) {
    const a = b.spin + (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * r * 0.58, by + Math.sin(a) * r * 0.58, r * 0.24, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(b.x, by, r * 0.3, 0, 6.29); ctx.fill();
}

function drawScoreBug(ctx, state) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.fillStyle = 'rgba(7,16,24,0.92)';
  rounded(ctx, 22, 18, 342, 52, 10); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = TEAMS[0].kit; ctx.fillRect(22, 18, 10, 52);
  ctx.fillStyle = TEAMS[1].kit; ctx.fillRect(354, 18, 10, 52);
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].short, 44, 45);
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].short, 342, 45);
  ctx.textAlign = 'center';
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]} - ${state.score[1]}`, 193, 45);
  ctx.fillStyle = 'rgba(7,16,24,0.92)';
  rounded(ctx, 374, 18, 118, 52, 10); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 27px ui-monospace, monospace';
  ctx.fillText(clockText(state), 433, 40);
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillStyle = state.phase === 'play' ? '#7ee081' : '#9fb3c8';
  ctx.fillText(state.phase === 'fulltime' ? 'FULL TIME' : state.phase === 'play' ? '● LIVE' : 'NORTHLIGHT DERBY', 433, 61);
  ctx.restore();
}

function drawHud(ctx, state, input) {
  drawScoreBug(ctx, state);
  // Stamina and shot power for the controlled player, top right.
  const p = state.controlled;
  ctx.fillStyle = 'rgba(7,16,24,0.85)';
  rounded(ctx, VIEW.w - 252, 18, 230, 52, 10); ctx.fill();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`${p.number} ${p.name.toUpperCase()}`, VIEW.w - 236, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  rounded(ctx, VIEW.w - 236, 46, 130, 9, 4); ctx.fill();
  ctx.fillStyle = p.stamina > 0.3 ? '#7ee081' : '#e4572e';
  rounded(ctx, VIEW.w - 236, 46, 130 * p.stamina, 9, 4); ctx.fill();
  ctx.fillStyle = '#9fb3c8'; ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('STAMINA', VIEW.w - 98, 51);
  if (state.charging) {
    ctx.fillStyle = 'rgba(7,16,24,0.9)';
    rounded(ctx, VIEW.w / 2 - 110, VIEW.h - 86, 220, 22, 11); ctx.fill();
    const grad = ctx.createLinearGradient(VIEW.w / 2 - 100, 0, VIEW.w / 2 + 100, 0);
    grad.addColorStop(0, '#7ee081'); grad.addColorStop(0.6, '#ffd166'); grad.addColorStop(1, '#e4572e');
    ctx.fillStyle = grad;
    rounded(ctx, VIEW.w / 2 - 100, VIEW.h - 80, 200 * state.charge, 10, 5); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('SHOT POWER', VIEW.w / 2, VIEW.h - 94);
  }
  // Aim marker where a pass or shot will go.
  if (state.phase === 'play' && state.ball.owner === p) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(input.mouse.x, input.mouse.y, 10, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(input.mouse.x - 15, input.mouse.y); ctx.lineTo(input.mouse.x - 5, input.mouse.y);
    ctx.moveTo(input.mouse.x + 5, input.mouse.y); ctx.lineTo(input.mouse.x + 15, input.mouse.y);
    ctx.moveTo(input.mouse.x, input.mouse.y - 15); ctx.lineTo(input.mouse.x, input.mouse.y - 5);
    ctx.moveTo(input.mouse.x, input.mouse.y + 5); ctx.lineTo(input.mouse.x, input.mouse.y + 15);
    ctx.stroke();
    ctx.setLineDash([4, 7]);
    ctx.strokeStyle = 'rgba(255,209,102,0.35)';
    ctx.beginPath(); ctx.moveTo(state.ball.x, state.ball.y); ctx.lineTo(input.mouse.x, input.mouse.y); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Commentary line and the controls strip.
  if (state.messageT > 0 && state.message) {
    ctx.font = 'bold 17px system-ui, sans-serif';
    const w = ctx.measureText(state.message).width + 36;
    ctx.fillStyle = 'rgba(7,16,24,0.88)';
    rounded(ctx, VIEW.w / 2 - w / 2, 82, w, 32, 16); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW.w / 2, 99);
  }
  ctx.fillStyle = 'rgba(7,16,24,0.72)';
  ctx.fillRect(0, VIEW.h - 30, VIEW.w, 30);
  ctx.fillStyle = '#d7e3ee';
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('WASD / Arrows move   ·   SHIFT sprint   ·   X or Click pass   ·   C through ball   ·   Hold SPACE shoot   ·   E tackle   ·   Q switch   ·   P pause   ·   M mute', VIEW.w / 2, VIEW.h - 15);
}

function drawBanner(ctx, state, time) {
  if (!state.banner) return;
  const goal = state.banner.title === 'GOAL!';
  const scale = goal ? 1 + Math.sin(Math.min(1, (3.6 - state.phaseT) * 3) * Math.PI) * 0.08 : 1;
  ctx.save();
  ctx.translate(VIEW.w / 2, 300);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  const grad = ctx.createLinearGradient(-330, 0, 330, 0);
  grad.addColorStop(0, goal ? '#0e7c86' : '#123a5c');
  grad.addColorStop(0.5, goal ? '#14a3b2' : '#1d5c8a');
  grad.addColorStop(1, goal ? '#0e7c86' : '#123a5c');
  ctx.fillStyle = grad;
  rounded(ctx, -330, -58, 660, 116, 18); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  rounded(ctx, -330, -58, 660, 116, 18); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${goal ? 64 : 46}px system-ui, sans-serif`;
  ctx.fillText(state.banner.title, 0, -16);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(state.banner.sub, 0, 32);
  ctx.restore();
}

function drawMenu(ctx, state) {
  ctx.fillStyle = 'rgba(4,10,16,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  const panel = ctx.createLinearGradient(70, 120, 70, 600);
  panel.addColorStop(0, 'rgba(10,32,46,0.97)');
  panel.addColorStop(1, 'rgba(7,20,30,0.97)');
  ctx.fillStyle = panel;
  rounded(ctx, 70, 116, 560, 488, 22); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  rounded(ctx, 70, 116, 560, 488, 22); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FLOODLIT DERBY NIGHT · 11 v 11 · 90 MINUTES', 108, 162);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px system-ui, sans-serif';
  ctx.fillText('NORTHLIGHT', 104, 222);
  ctx.fillText('DERBY', 104, 284);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ee';
  ctx.fillText('Northlight (teal, attacking right) v Ember Athletic.', 108, 320);
  ctx.fillText('Shape the move: pass, press, sprint, pick a corner.', 108, 348);
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillStyle = '#e8f2f8';
  const lines = [
    'WASD / Arrows — move        SHIFT — sprint (stamina)',
    'X or Click — pass to aim     C — through ball',
    'Hold SPACE — charge a shot, release to strike',
    'E — tackle / press           Q — switch player',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 108, 392 + i * 30));
  ctx.fillStyle = '#ffd166';
  rounded(ctx, 108, 522, 330, 48, 24); ctx.fill();
  ctx.fillStyle = '#10222e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER or CLICK to kick off', 273, 553);
  ctx.restore();
}

function drawFullTime(ctx, state) {
  const possTotal = Math.max(1, state.possession[0] + state.possession[1]);
  const poss = Math.round((state.possession[0] / possTotal) * 100);
  const winner = state.score[0] === state.score[1]
    ? 'Honours even under the lights'
    : `${TEAMS[state.score[0] > state.score[1] ? 0 : 1].name} take the derby`;
  ctx.fillStyle = 'rgba(4,10,16,0.52)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  ctx.fillStyle = 'rgba(8,24,36,0.97)';
  rounded(ctx, 330, 128, 620, 464, 22); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  rounded(ctx, 330, 128, 620, 464, 22); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.w / 2, 176);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 37px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name}  ${state.score[0]} - ${state.score[1]}  ${TEAMS[1].name}`, VIEW.w / 2, 232);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3ee';
  ctx.fillText(winner, VIEW.w / 2, 268);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = '#e8f2f8';
  if (!state.events.length) {
    ctx.fillText('No goals — the keepers ruled the night', VIEW.w / 2, 312);
  } else {
    const parts = state.events.map((e) => `${e.scorer} ${e.minute}' (${TEAMS[e.team].short})`);
    const half = Math.ceil(parts.length / 2);
    ctx.fillText(parts.slice(0, half).join('   ·   '), VIEW.w / 2, 304);
    if (parts.length > half) ctx.fillText(parts.slice(half).join('   ·   '), VIEW.w / 2, 330);
  }
  // Stat bars: possession and shots.
  const stats = [
    ['POSSESSION', poss, 100 - poss, `${poss}%`, `${100 - poss}%`],
    ['SHOTS', state.shots[0], state.shots[1], String(state.shots[0]), String(state.shots[1])],
  ];
  stats.forEach(([label, a, b, aText, bText], i) => {
    const y = 356 + i * 64;
    const total = Math.max(1, a + b);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = '#9fb3c8';
    ctx.fillText(label, VIEW.w / 2, y);
    ctx.fillStyle = TEAMS[0].kit;
    rounded(ctx, 420, y + 12, 440 * (a / total), 14, 7); ctx.fill();
    ctx.fillStyle = TEAMS[1].kit;
    rounded(ctx, 420 + 440 * (a / total), y + 12, 440 * (b / total), 14, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'right'; ctx.fillText(aText, 408, y + 24);
    ctx.textAlign = 'left'; ctx.fillText(bText, 872, y + 24);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#ffd166';
  rounded(ctx, VIEW.w / 2 - 165, 512, 330, 48, 24); ctx.fill();
  ctx.fillStyle = '#10222e';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('ENTER for a rematch', VIEW.w / 2, 543);
  ctx.restore();
}

export function drawMatch(ctx, state, input, time) {
  if (!stadiumCache) stadiumCache = buildStadium();
  ctx.drawImage(stadiumCache, 0, 0);
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  let ballDrawn = false;
  for (const p of ordered) {
    if (!ballDrawn && state.ball.y < p.y) { drawBall(ctx, state); ballDrawn = true; }
    drawPlayer(ctx, state, p, time);
  }
  if (!ballDrawn) drawBall(ctx, state);
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-c.w / 2, -2, c.w, 4);
    ctx.restore();
  }
  drawHud(ctx, state, input);
  if (state.phase === 'menu') drawMenu(ctx, state);
  else if (state.phase === 'fulltime') drawFullTime(ctx, state);
  else drawBanner(ctx, state, time);
  if (state.paused) {
    ctx.fillStyle = 'rgba(4,10,16,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.w / 2, 350);
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW.w / 2, 392);
  }
}
