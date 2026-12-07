// Keyboard and mouse state for the human player. Held keys are polled each
// tick; taps (pass, tackle, switch) are queued so a fast press is never lost
// between frames. The mouse aims passes and shots.

export function createInput(canvas) {
  const held = new Set();
  const tapped = new Set();
  const mouse = { x: 980, y: 360, down: false, clicked: false };

  const GAME_KEYS = new Set([
    'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ',
    'w', 'a', 's', 'd', 'x', 'c', 'e', 'q', 'shift', 'enter', 'p', 'm',
  ]);

  addEventListener('keydown', (ev) => {
    const key = ev.key.toLowerCase();
    if (GAME_KEYS.has(key)) ev.preventDefault();
    if (!ev.repeat) tapped.add(key);
    held.add(key);
  });
  addEventListener('keyup', (ev) => held.delete(ev.key.toLowerCase()));
  addEventListener('blur', () => held.clear());

  function toFrame(ev) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((ev.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((ev.clientY - r.top) / r.height) * canvas.height;
  }
  canvas.addEventListener('mousemove', toFrame);
  canvas.addEventListener('mousedown', (ev) => { toFrame(ev); mouse.down = true; mouse.clicked = true; });
  addEventListener('mouseup', () => { mouse.down = false; });

  return {
    mouse,
    axis() {
      let x = 0, y = 0;
      if (held.has('a') || held.has('arrowleft')) x -= 1;
      if (held.has('d') || held.has('arrowright')) x += 1;
      if (held.has('w') || held.has('arrowup')) y -= 1;
      if (held.has('s') || held.has('arrowdown')) y += 1;
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprinting: () => held.has('shift'),
    shootHeld: () => held.has(' '),
    consumeTap(key) {
      if (!tapped.has(key)) return false;
      tapped.delete(key);
      return true;
    },
    consumeClick() {
      const c = mouse.clicked;
      mouse.clicked = false;
      return c;
    },
    clearTaps() { tapped.clear(); mouse.clicked = false; },
  };
}
