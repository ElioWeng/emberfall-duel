# emberfall-duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/ElioWeng/emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/ElioWeng/emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall — Duel of the Four Wards.** A lantern-lit, turn-based card duel against Morvane, Warden of Ash. Her intent is telegraphed a full turn early: read it, set your ward to resist, then break hers — Ember burns Thorn, Thorn drinks Tide, Tide douses Ember, and Storm answers to no one. Chain same-ward cards for stacking damage, stack Burn, drain, mend, and take the lantern-flame back. Three difficulties, synthesized sound, drifting embers, full keyboard play (1–8, E, M). No network, no build step, no dependencies.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. `main.ts` is the make.fun hand-in: it copies `game/` and `screenshots/` to `/output` and writes the dossier.

## Layout

- `game/src/cards.js` — the four wards and the 20-card pool
- `game/src/engine.js` — duel rules, chains, burn, Morvane's intent and AI
- `game/src/render.js` — card faces, duelist panels, intent banner, log
- `game/src/fx.js` — ember particles, floating numbers, synthesized sound
- `game/src/main.js` — screens, turn flow, keyboard, screenshot poses
- `game/style.css` — the lantern-lit table

---

<sub>Entered on [make.fun](https://make.fun/?ref=22a9wfrs&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
