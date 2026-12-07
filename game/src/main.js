// Northlight Derby entry point: wires input, audio, simulation and rendering
// into one requestAnimationFrame loop, and handles kick-off, pause and rematch.

import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, stepMatch, startKickoff, clockText } from './world.js';
import { drawMatch } from './render.js';
import { stageShot } from './shots.js';
import { TEAMS } from './config.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const state = createMatch(7);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(state, shot);

let lastStatus = '';
function announce() {
  const text = `${TEAMS[0].name} ${state.score[0]}, ${TEAMS[1].name} ${state.score[1]}, clock ${clockText(state)}, ${state.phase}`;
  if (text !== lastStatus) { lastStatus = text; status.textContent = text; }
}

function beginMatch() {
  audio.unlock();
  state.score = [0, 0]; state.shots = [0, 0]; state.possession = [0, 0];
  state.events = []; state.clock = 0; state.confetti = [];
  for (const p of state.players) p.stamina = 1;
  startKickoff(state, 0, 'KICK OFF');
  audio.whistle(false);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot) {
    if (input.consumeTap('m')) audio.toggleMute();
    if (input.consumeTap('p') && (state.phase === 'play' || state.paused)) state.paused = !state.paused;
    const wantsStart = input.consumeTap('enter') ||
      ((state.phase === 'menu' || state.phase === 'fulltime') && input.consumeClick());
    if (wantsStart && (state.phase === 'menu' || state.phase === 'fulltime')) beginMatch();
    else if (!state.paused) stepMatch(state, dt, input, audio);
    input.clearTaps();
  }
  drawMatch(ctx, state, input, shot ? 1.35 : now / 1000);
  announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
