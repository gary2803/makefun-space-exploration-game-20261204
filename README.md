# ECHO PROSPECTOR — 40 signals, 12 wrecks, 1 habitable planet

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/gary2803/makefun-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/gary2803/makefun-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Entered in [make.fun's "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200) ($175 in USDC).

A complete, original space exploration game for the make.fun bounty
"Make the best space exploration game" (best-space-exploration-game-20261204-1200).

## The twist

Your sensors are dead. You navigate a dark sector by sound: every sonar
ping is an expanding ring of light that reveals wrecks, anomalies, supply
caches, beacons and the lost Meridian Fleet — and the map is memory you earn
one ping at a time. Somewhere out there is AURELIA, the green ocean world
the fleet died looking for.

## The numbers

- 40 signals: 12 wrecks, 10 anomalies, 8 supply caches, 5 beacons,
  4 Meridian Fleet story ships, 1 habitable planet
- 5 ping charges (beacons refill +2 and restore fuel)
- 100 hull, 100 fuel — thrust burns fuel, asteroids cost 12 hull a hit
- 70 drifting asteroids, 7 nebulae, 520 stars, one seeded sector

## Controls

- WASD / arrows — thrust; mouse (hold) — steer toward the cursor
- SPACE — sonar ping · P — pause · M — sound · R — restart after win/loss
- Fly close to a detected signal to scan it; scanning writes the discovery
  log. Scan AURELIA to open the landing window and finish the mission.

## Run it

```
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no image or audio files: every visual
is drawn in code on canvas, every sound is a synthesized oscillator.

## Screenshots

Deterministic setups, all real renders of the live game:

- `1-cover.jpg` — `?shot=cover&seed=1`: the approach — giant AURELIA on the
  right, the capital ship lower-left, a sonar ring reaching for the planet
- `2-midgame.jpg` — `?shot=midgame&seed=1`: mid-sector, rings expanding,
  wrecks revealed
- `3-salvage.jpg` — `?shot=salvage&seed=1`: salvage beam hauling from a wreck (SALVAGE +43 — ISV KESTREL)
- `4-win.jpg` — `?shot=win&seed=1`: mission complete over AURELIA

## Files

- `game/src/config.js` — tuning and constants
- `game/src/random.js` — seeded random (mulberry32)
- `game/src/world.js` — sector generation + procedural planet surface
- `game/src/sonar.js` — ping rings and fog-of-war reveal
- `game/src/log.js` — discovery log entries and the Meridian Fleet story
- `game/src/audio.js` — synthesized sound effects
- `game/src/input.js` — keyboard + mouse input
- `game/src/render.js` — all canvas drawing + sector minimap
- `game/src/shots.js` — deterministic screenshot setups
- `game/src/main.js` — game loop, states, HUD
