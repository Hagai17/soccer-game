# Northlight Derby

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Hagai17/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Hagai17/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A floodlit 11-v-11 soccer game in the browser: **Northlight** (teal, attacking
right) against **Ember Athletic** (red) under the lights, with a crowd, ad
boards, a broadcast score bug and a 90-minute clock played out in three real
minutes.

## Play

Open `game/index.html` in desktop Chrome — no build step, no network. Press
**Enter** or click to kick off.

- **WASD / Arrow keys** — move the highlighted Northlight player
- **Shift** — sprint (drains the stamina bar)
- **X or mouse click** — pass toward the aim marker
- **C** — through ball into space
- **Hold Space, release** — charge and strike a shot that rises toward goal
- **E** — tackle / press the carrier
- **Q** — switch player · **P** — pause · **M** — mute

Teammates shift shape with the ball and make support runs; Ember press in
pairs, dribble, pass under pressure and shoot in range; both keepers track
the ball, dive, parry and distribute. Goals bring a banner, confetti and a
crowd roar; throw-ins, corners and goal kicks restart play; full time shows
the scorers, possession and shots, with a rematch on Enter.

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`
- `game/src/config.js` — pitch geometry, the two clubs, formations
- `game/src/world.js` — match simulation: ball, possession, rules, clock
- `game/src/ai.js` — the other 21 players: pressing, runs, keepers
- `game/src/render.js` — stadium, pitch, animated kits, HUD and panels
- `game/src/input.js`, `game/src/audio.js` — keyboard/mouse, synthesised sound
- `game/src/shots.js` — staged moments used for the screenshots
- `main.ts` — hands in `game/`, `screenshots/` and `dossier.json`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

Run the hand-in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see `LICENSE`.
