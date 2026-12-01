# 🔥 EMBERFALL — Survive 7 Nights

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/greydi92/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/greydi92/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**6 resources · 12 recipes · 3 biomes · 4 threats · 2 bosses — survive 7 nights on a procedurally generated island.**

An original top-down 2D survival game by **@greydi92** for the [make.fun "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200). All art is drawn in code, all music and sound effects are synthesized with WebAudio — no copied assets, no network requests, no build step.

## How to play

Serve `game/` with any static server, then open it in desktop Chrome:

```bash
node serve.ts
# open http://localhost:8080
```

Or: `npx serve game` / `python3 -m http.server -d game`.

| Key | Action |
|---|---|
| WASD / Arrows | Move |
| Shift | Run (drains stamina) |
| Space | Dodge roll (invulnerable) |
| Mouse click | Attack with axe / spear / fists |
| E | Gather — chop trees, mine rocks, pick berries, gather fiber, fish, drink |
| F | Interact — refuel the campfire |
| C | Crafting menu (12 recipes) |
| 1–9 | Use item (eat, bandage) |
| Q | Drink from waterskin |
| B | Sleep at a shelter (night only) |
| P / Esc | Pause · M — mute |

## The game

- **World:** a procedurally generated island with 3 biomes — meadow (berries, rabbits), pine forest (wood, fiber, wolves) and rocky shore (stone, fish) — plus a day/night cycle with real darkness, campfire light and cold nights.
- **Survival:** health, hunger, thirst, stamina and temperature. Hunger and thirst drain constantly; the cold bites at night unless you are near fire, in a shelter, or wearing a hide cloak.
- **Gather:** 6 resources — wood, stone, fiber, berry, fish, hide — from trees, boulders, bushes, grass tufts, shore fishing and hunted rabbits.
- **Craft:** 12 recipes — campfire, workbench, shelter, torch, stone axe, spear, bandage, berry stew, grilled fish, waterskin, spike trap, hide cloak. Some need a workbench or a lit campfire nearby.
- **Threats:** wolves by day, shadow wraiths by night (fire burns them), and two bosses — the **Night Stalker** on night 3 and the **Ember Bear** on night 5.
- **Win:** survive all 7 nights. Score, kills, a minimap, objectives, weather (rain, fog, wind), save/load in the browser, and a full start / pause / game-over / victory flow.

## Screenshots

Deterministic states, reproducible from the game itself:

- `?shot=day` — day 2, camp built, wolf threat, full HUD
- `?shot=night` — night 3, wraiths + the Night Stalker boss in the firelight
- `?shot=craft` — the 12-recipe crafting panel
- `?shot=start` — the title screen

## Structure

```
game/
  index.html        — page + canvas
  styles.css        — page chrome
  src/
    config.js       — balance, recipes, enemies, biomes
    random.js       — seeded RNG + value noise
    world.js        — island generation, nodes, structures
    entities.js     — player, rabbits, wolves, wraiths, bosses
    crafting.js     — inventory + 12 recipes
    audio.js        — synthesized SFX + music loop
    input.js        — keyboard + mouse
    render.js       — all drawing: world, HUD, minimap, screens
    shots.js        — deterministic screenshot states
    main.js         — game loop, day/night, combat, save/load
main.ts             — hands game/ + screenshots/ + dossier.json to /output
vendor/makefun-game.ts — make.fun dossier library (kit copy, unchanged)
```

## Verify

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# check out/dossier.json exists and the gate caps are respected
```

## Referral

Join make.fun with referral code `qgn48q27`: https://make.fun/r/qgn48q27
