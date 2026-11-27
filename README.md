# Turkey Run — Escape the Feast!

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/dollars-web3/turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/dollars-web3/turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

A complete, original turkey escape game for the make.fun
**turkey-run-game-01** bounty. You are the turkey. Thanksgiving is coming,
the farmer has his carving knife out, and the only way out is across the
barnyard, through the kitchen yard, and out of the kitchen itself to the
Forest Gate. Everything is drawn in code on a canvas — no image files, no
libraries, no network requests — and every sound is synthesised with
WebAudio.

## How to play

Open the game by serving this folder (`node serve.ts`, then
http://localhost:8080) — ES modules need an http origin, they do not load
from file:// — or drop `game/` on any static host.

- **← → / A D** — run. **SHIFT** — sprint, while your stamina lasts.
- **SPACE / ↑ / W** — jump fences and ovens. Clicking the canvas hops too.
- **↓ / S** — crouch. Crouch *inside cover* (a hay bale, a crate stack, a
  pumpkin patch) and you are **hidden**: the farmer loses your trail and
  has to search. Stand up, sprint or jump and he spots you again.
- **M** — mute. **P** — pause. **ENTER** — start / run again.

## The game

- **Three zones, rising heat.** The Barnyard (fences, hay, mud that slows
  you), the Kitchen Yard (hot ovens, thrown carving knives, blades that
  rain with a telegraphed warning), and the Kitchen (denser everything —
  and the farmer's brother, who stations himself ahead of you and lunges).
- **A farmer with a brain.** He chases what he sees, hurries to your last
  seen spot when you break his eye-line, searches, and only grabs what he
  can see (or literally bumps into). Getting caught costs a feather and
  buys you a head start; three feathers and you are on the platter.
- **Score** from distance, corn (+stamina), pumpkin pie (+a feather back),
  near misses and zone bonuses, with a best score kept between visits.
- **Screens for everything:** title with instructions, HUD (score,
  distance, progress bar across the three zones, feathers, stamina, and a
  hunt-status chip — UNSEEN / SPOTTED / HIDDEN), a caught ending on the
  platter and an escaped ending at the forest gate, both with restart.

## Layout of this repository

- `game/index.html` + `game/style.css` — the page.
- `game/src/` — the game, one job per file:
  `config.js` (every tunable number), `random.js` (seedable RNG),
  `input.js` (keyboard/mouse intents), `audio.js` (WebAudio synth: effects
  and the harvest tune, with mute), `world.js` (the road, the turkey,
  items, knives, scoring), `ai.js` (the farmers' chase/search/flank/stun
  brain and the sight rules), `render.js` (all canvas art, HUD and
  screens), `shots.js` (the reproducible `?scene=title|play|chase|end`
  staging used for the screenshots), `main.js` (boot, loop, state machine).
- `screenshots/` — renders of the game itself, staged by `shots.js`
  (see `shots.json`): title, a live run, a chase moment, the caught ending.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with
  `vendor/makefun-game.ts` (vendored unchanged).
- `serve.ts` — the little local server above.

## License

MIT — see `LICENSE`.
