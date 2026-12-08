[![Make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/Azazil1666/chain-press-fc/rank.svg?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/Azazil1666/chain-press-fc/reward.svg?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# CHAIN & PRESS FC — 4 PASSES = +48% RISING SHOT

A complete 7v7 soccer game in plain 2D canvas, played in the browser with
keyboard and mouse. Vale United vs Ironport FC, two invented clubs, one
90-minute match that ends at full time with a match summary.

## The loop: Tempo Build-Up vs Press Drain

Every consecutive completed pass in a possession builds a **CHAIN** (x1 to
x5). Each level adds **+12% shot power** and cuts **−15% shot scatter**, so a
CHAIN x4 shot is a rising top-corner rocket with a golden arc trail:
`CHAIN x4 -> +48% RISING SHOT`, live on screen in the formula pill.

The risk is stamina. Holding **SHIFT** to sprint or press drains stamina
fast (−18%/s). Below 25% a player is **GASSED**: −35% move speed, +40% shot
scatter, and rushed shots fly wide and flat — while the press leaves
defensive lanes exposed. Shape the move, don't chase the ball.

## Controls

- **WASD / arrow keys** — move the controlled player (gold ring + arrow)
- **X** or **click** — pass to the open man (gold reticle, glowing lane)
- **Hold SPACE, release** — charge and shoot (SHOT % arc above the player)
- **SHIFT** — sprint (drains stamina)
- **R** — restart after full time

## What you see

- Angled 2.5D broadcast pitch: mowed stripes, marked areas, both goals with
  nets, and a grandstand of ~140 fans above the ad boards
- HUD: scoreboard + clock, live CHAIN formula pill, stamina gauge, crowd
  meter on the ad boards, stamina rings under players
- Goals erupt the crowd: fans jump with raised arms, flags wave, camera
  flashes fire, confetti rains onto the touchline
- The match ends at 90:00 with a full-time card: passes, best chain, shots,
  goals, average stamina

## Files

- `game/main.js` — state, input, loop, physics, goals, clock
- `game/pitch.js` — pitch geometry, broadcast projection, markings, goals
- `game/teams.js` — the two clubs, formations, players
- `game/passing.js` — passes, receivers, the CHAIN
- `game/shooting.js` — charged shots, rising arcs, scatter
- `game/stamina.js` — sprint drain, GASSED, stamina rings
- `game/pressing.js` — defending AI, pressing, tackles
- `game/crowd.js` — grandstand, flags, eruption, confetti
- `game/hud.js` — scoreboard, formula pill, gauges, full-time card
- `game/audio.js` — four synthesized effects (WebAudio, no files)
- `game/render.js` — draw order: stand, pitch, players, ball, HUD

`main.ts` (Node 22 stdlib only) copies `game/` + `screenshots/` to the
output directory and writes `dossier.json` with the vendored make.fun
library. No build step, no network loads, no commercial names or art —
everything here is original.
