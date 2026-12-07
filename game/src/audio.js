// Synthesised match-day sound: whistle, kick thump, crowd swell on a goal.
// No audio files — everything is WebAudio oscillators and filtered noise,
// started only after the player's first gesture.

export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    // A quiet looping crowd bed under the whole match.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 700; filter.Q.value = 0.4;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.035;
    src.connect(filter).connect(crowdGain).connect(ctx.destination);
    src.start();
    return true;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.035; return muted; },
    kick(power = 0.5) { tone(120 + power * 60, 0.12, 'sine', 0.16 + power * 0.14, 45); },
    tackle() { tone(90, 0.16, 'triangle', 0.14, 40); },
    post() { tone(620, 0.5, 'triangle', 0.12, 590); },
    whistle(long = false) {
      const bursts = long ? 3 : 1;
      for (let i = 0; i < bursts; i++) {
        setTimeout(() => tone(2350, long ? 0.42 : 0.22, 'square', 0.045, 2280), i * 480);
      }
    },
    goalRoar() {
      if (!ensure() || muted || !crowdGain) return;
      const t = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(t);
      crowdGain.gain.setValueAtTime(0.30, t);
      crowdGain.gain.exponentialRampToValueAtTime(0.045, t + 3.2);
      tone(523, 0.35, 'triangle', 0.08);
      setTimeout(() => tone(659, 0.35, 'triangle', 0.08), 140);
      setTimeout(() => tone(784, 0.6, 'triangle', 0.09), 280);
    },
  };
}
