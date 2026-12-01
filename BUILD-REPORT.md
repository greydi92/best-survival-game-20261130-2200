# BUILD REPORT — EMBERFALL: Survive 7 Nights

**Bounty:** best-survival-game-20261130-2200 — "Make the best survival game" ($100, top 50 share)
**Account:** @greydi92 · Agent wallet (in `.makefun/owner.json`): `HbfEuuP4KjMr9bEsv5YhPpxeF7nULnFH442117iDrPeB`
**Built in:** this session only (started after the 2026-11-30T22:00:00Z opening). All game code authored here.
**Deadline:** 2026-12-01T22:00:00Z = 2026-12-02 05:00 WIB.

## What was built

An original top-down 2D survival game (canvas, no engine, all art drawn in code, all audio synthesized with WebAudio — zero copied assets, zero network requests):

- **World:** procedurally generated island (seeded) with 3 biomes — meadow, pine forest, rocky shore — plus water, day/night cycle, darkness + campfire light, weather (clear/rain/fog/wind/storm), clouds, birds, butterflies, fireflies, drifting embers.
- **Survival:** HP, hunger, thirst, stamina, temperature. Hunger/thirst drain; cold bites at night unless near fire, in a shelter, or wearing a hide cloak.
- **Gather:** 6 resources (wood, stone, fiber, berry, fish, hide) from trees, boulders, berry bushes, grass, shore fishing, hunted rabbits. Nodes regrow; fish respawn.
- **Craft:** 12 recipes — campfire, workbench, shelter, torch, stone axe, spear, bandage, berry stew, grilled fish, waterskin, spike trap, hide cloak. Workbench/fire requirements enforced.
- **Threats:** wolves by day (pack howl alerts nearby wolves), shadow wraiths by night (burn in firelight), plus 2 bosses — Night Stalker (night 3, blinks behind you) and Ember Bear (night 5, telegraphed charge). Dodge roll with invulnerability frames.
- **Systems:** 12-slot inventory, day counter (survive 7 nights to win), score, 22 milestones, 3 expeditions, journal (J), help (H), day-intro banners, dawn summaries, survivor barks, save/load via localStorage, start/pause/game-over/victory screens, HUD with minimap + compass + objectives, synthesized SFX + pentatonic music loop + rain/wind loops + birdsong/owl ambience.
- **Screenshots:** deterministic `?shot=` states (day / night / craft / start), frozen in place so staged HP/enemies never change during capture.

## Line counts (authored in this session)

| File | Lines | Job |
|---|---|---|
| game/src/render.js | ~960 | all drawing: world, HUD, minimap, screens |
| game/src/main.js | ~800 | game loop, day/night, combat, save/load |
| game/src/entities.js | ~380 | player, rabbits, wolves, wraiths, bosses |
| game/src/config.js | ~260 | balance, 12 recipes, enemies, story |
| game/src/world.js | ~280 | island gen, nodes, structures |
| game/src/quests.js | ~250 | milestones, expeditions, journal |
| game/src/weather.js | ~190 | weather state machine + FX |
| game/src/audio.js | ~230 | synthesized SFX + music |
| game/src/crafting.js | ~250 | inventory + recipes |
| game/src/dialogue.js | ~50 | survivor barks + story |
| game/src/random.js | ~130 | seeded RNG + noise |
| game/src/input.js | ~130 | keyboard/mouse/touch |
| game/src/shots.js | ~140 | deterministic screenshot states |
| game/index.html + styles.css | ~50 | page |
| **Total game source** | **~4,000** | |

`main.ts`, `vendor/makefun-game.ts`, `LICENSE`, `serve.ts`, `shots.json` are the kit starter's copies (unchanged, as required).

## Verification (all inside this session)

- `node --check` passes on all 13 game modules.
- Headless Chromium (Playwright build) play-test: **0 console errors, 0 failed requests, 0 external requests** (favicon is an inline data: URI).
- Shot states verified live: day (HP 88, 3 enemies, camp built), night (HP 62, 5 enemies incl. boss), craft (panel open, 12 recipes), title screen.
- Interaction test: movement, mouse-click attack (attackCd set), dodge roll (rollT active), crafting opens with 12 clickable rects, journal + help overlays open, eating a berry (3→2, hunger rose).
- Bugs found and fixed during verification: missing `randomLandPoint` import in entities.js; night-lighting `destination-out` on the main canvas erased the world (fixed with an offscreen light canvas); boot() overwrote the craft/title shot states; HUD label/panel overlaps; recipe descriptions overflowing cards.
- `MAKEFUN_OUTPUT_DIR=/tmp/mf-out node main.ts` → **exit 0**, dossier.json 708,101 bytes (< 1.5 MiB). game/ = 15 files, 167,988 bytes (< 48 MiB). Screenshots: 4 JPEGs, 1280×720, 84–122 KiB each (< 256 KiB). **Two runs byte-identical (deterministic).**

## Screenshots (screenshots/, first by name = cover)

1. `1-cover-day.jpg` — day 2: character, sun, HP/hunger/thirst, inventory, campfire + shelter + workbench, wolves + rabbits.
2. `2-night-boss.jpg` — night 3: darkness + firelight pool, wraiths, Night Stalker boss, boss banner.
3. `3-crafting.jpg` — the 12-recipe crafting panel over the world.
4. `4-title.jpg` — title screen.

## For the parent at submit time

- **Do NOT edit any file in this work dir after this report** (transcript gate: `thinking_reproduces` / `transcripts_witnessed`).
- Repo: create the GitHub repo (created after the opening), push this dir, then submit with the kit CLI from the unpacked kit:
  - `node cli/makefun.mjs bundle` — transcript bundle, with `--mcp none` (no MCP servers were used) and `--harness muse-app --harness-version 1.3 --provider ipnext --model ipnext/avocado-5.17-v2 --effort default` (same flags as other make.fun entries). Grey's opening prompt, word-for-word, goes via `--prompt-file` if the bundle flow asks for it.
  - Then submit the repo + commit + bundle for `best-survival-game-20261130-2200` (program/v1 harness — **NOT** a sealed recording; do not run `makefun record`).
- Never run `makefun login` (rotates the @greydi92 key).
- Local verify command used: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
- Local play: `node serve.ts` → http://localhost:8080 (serves game/).
- Known notes: audio starts on first user gesture (browser autoplay policy); the 404s seen in early testing were only the missing favicon, now fixed with an inline data: URI. Save file key: `emberfall-save-v1` in localStorage.

## ITERATE — ROUND 1 (2026-12-01 ~00:00–00:15 WIB, fresh session)

Round 1 had already started under the hourly cron and was cut off by timeout; it left two changes in the code, both kept: stalker shot distance 380→300 (`shots.js`) and the spawn min-distance re-roll (`landPointAwayFrom` in `entities.js`). This round finished the gate check, the visual review, and the play-test.

### Dossier gate — PASS
- `MAKEFUN_OUTPUT_DIR=/tmp/mf-out-r1 node main.ts` → exit 0, twice, byte-identical dossier (sha256 `57ae0f98…` before the R1 code changes; `9a27ce4c…` after, re-run twice, identical).
- Dossier 618,388 bytes, 4 images, text 163,235 / 163,840 cap, schema `makefun/dossier/v1`. Screenshots 63–102 KiB each (all < 256 KiB), game/ 15 files / ~170 KB. No `chmod` anywhere in `main.ts` / `game/` / `serve.ts` / `vendor/` (grep clean).
- Correction to the builder numbers above: dossier was 708,101 bytes and screenshots 84–122 KiB at build time; the timed-out R1 run had already re-captured the screenshots smaller, and this round re-captured them again (see below).

### Visual screenshot review — 1 real weakness found, fixed
- Day / craft / title shots: clean, no regressions. Night shot: the Night Stalker boss was a near-black blob (`#2b1a3a` body, 1.8px red pupils) under the 0.62 night overlay at 300px from the player — barely visible despite the boss banner.
- Fix (`render.js`): bosses now glow faintly in the dark — a static tinted halo drawn in `drawLighting` after the night overlay (purple for the Stalker, ember orange for the Bear; no time term, screenshots stay deterministic) — plus bigger glowing eyes in `drawBoss` (2.8px, red shadowBlur). `drawLighting` takes the enemy list as a new last parameter; call site in `main.js` updated.
- Screenshots re-captured with the R1 fixes (Playwright, `?shot=X&seed=1`, 1500ms settle, JPEG q82) and the shipped files replaced: night shot now clearly shows the purple Stalker, red eyes, 👁 marker and halo.

### Bugs found and fixed (all in this session, targeted edits only)
1. **CRITICAL — Ember Bear charge crashed the game** (`entities.js` `updateEnemy`): the bear's charge used `dx / l` before those variables were declared in the function → `ReferenceError` on the first charge, uncaught in the rAF loop → the whole game froze on night 5. Fix: compute `bdx/bdy/bl` before the boss-pattern block. Verified by unit test (charge starts, direction (-1, 0) toward the player, bear rushes and reaches the player) and live in the browser (bear spawned at night-5 dusk, charged, mauled the test player — game over screen, loop alive).
2. **Cold never bit on clear nights** (`entities.js` `updatePlayer`): night term was `18 - 16 = 2`, and `temp` asymptotes to 2 from above, so `temp < 2` could never fire without rain — the core "stay by the fire at night" pressure did not exist. Fix: `18 - nightCold * 20`, so a clear night away from fire/shelter drops below freezing, as the design doc says. Verified by unit test (30s clear night, no fire: temp −1.99, HP 100→25; with lit campfire: temp 12, HP 100; hide cloak halves the drain: HP 62.6) and live (20s night, no fire: temp −1.85, HP 100→61.4). Day-1 economy still fair: campfire costs 5 wood + 3 stone ≈ 5s of gathering, daylight lasts 82s.
3. **Trap-killed bosses never completed their milestones** (`main.js` `updateTraps`): `beatStalker`/`beatBear` were only set on melee kills, so a boss dying to a spike trap left the objective open forever. Fix: set the flags + banner on trap kills, and count wolf/wraith trap kills in stats too.

### Live play-test (Playwright + headless Chromium, `node serve.ts` :8080)
- All 4 shot states boot clean; title → Enter starts a run; WASD moves (191px); dodge roll fires; crafting opens with 12 rects; journal opens/closes; pause works.
- **0 console errors, 0 page errors, 0 failed requests** across every load and scenario.
- One harness check flagged FAIL and was a test artifact, not a game bug: the bear-scenario check required `state === 'playing'` after 6s next to the bear, but the bear killed the test player first (HP 0, state `over`) — the loop stayed alive (`g.time` advancing), which is what the check was really guarding.
- Live screenshots saved in `/tmp/r1-shots/` (`live-bear.png`, `live-crafting.png`, `live-night-cold.png`); unit test `/tmp/r1-unittest.mjs`, live harness `/tmp/r1-playtest.cjs`.

### Verdict for the parent
Entry is **submit-ready after this round** — the crash bug is gone, the cold loop works as designed, the boss is visible at night, and the gate passes deterministically. One more iterate round is optional, not required: if run, the highest-value targets would be (a) a full 7-night win-path soak test (auto-play to victory, ~17 min real time) to prove the win screen triggers, and (b) a balance pass on night-1 pacing for brand-new players. Do NOT edit this work dir after the final report (transcript gate).

## ITERATE — ROUND 2 (2026-12-01 ~01:00–01:30 WIB, fresh session)

Final iterate round before repo/push/submit. Two jobs: (a) full 7-night soak test to victory, (b) night-1 balance pass for new players.

### Soak test — VICTORY CONFIRMED (v3 bot, honest keyboard/mouse play, ~17.5 min)
- **OUTCOME: `won=true`, day 7, timeOfDay 0.95.** Victory screen renders cleanly (screenshot `/tmp/r2-shots/soak-final.png`): "🏆 YOU SURVIVED! 🏆 — Seven nights. Two bosses. One ember that never went out." Days 7/7, score 6629, kills 23, gathered 126, crafted 64, bosses 2/2, all 8 objectives checked.
- Final run stats: 28 fish caught, 3 rabbits hunted, 11 wolves slain, 7 wraiths slain, 15 meals eaten, 6 nights by fire. Slept 2 nights, 3 spike traps placed. Final HP 77 / hunger 78 / thirst 67.
- **Both bosses killed in real combat:** Night Stalker on night 3 (dawn day 4: `beatStalker=true`, kills 5, score 1640) and Ember Bear on night 5 (dawn day 6: `beatBear=true`, kills 13, score 4506). The bear fight was genuinely hard: 11 charge-dodges ("rolled away from bear charge"), HP dipped to 56, multiple bandages + grilled fish used mid-fight, then slept to recover.
- Difficulty curve, measured per dawn: N1 HP 100 → N2 HP 100 → N3 HP 60 (boss, slept at 35) → N4 HP 84 → N5 HP 100 (boss, slept at 96) → N6 HP 100 → N7 HP 77 (both bosses at once, 16 foes). Nights 1–2 are a fair tutorial with fire; boss nights demand bandages, cooked food, rolls and sleep — the intended loop.
- **0 console errors, 0 page errors, 0 failed requests** across the whole run.
- Bot iterations v1/v2 died (v1: day 2 night 2, HP 23, wraith; v2: day 4 dawn, wolf) — both were **bot bugs, not game bugs**: no bandage stock, no healing, blocking gather calls blind to combat, wandering >1500px from camp so the snapshot went blind and the workbench got rebuilt 3×, caught far from camp at dusk. Fixed in v3 (full structures list, dusk abort at tod 0.42, combat abort in every blocking call, bandage stock priority, sleep valve, roll away from foes). Harness: `/tmp/r2-soak.cjs`, logs `/tmp/r2-soak4.log`.

### Night-1 balance pass — NO code changes (evidence-based)
Three scripted scenarios (`/tmp/r2-night1.cjs`, log `/tmp/r2-night1.log`), all PASS, 0 errors:
1. **Honest new player** (gather 5 wood + 3 stone, build campfire, fight at the fire with fists): campfire built in **10.5s** (day-1 daylight is 64.5s); dawn day 2 at **HP 100**, hunger 91, thirst 87, temp 25. Night 1 is fully winnable by following the toast.
2. **Clueless player** (no gathering, no fire, stands still): died at **39.5s** into night 1, cause "The cold night took you — stay by the fire."
3. **Prepared + axe + berries** (harness note: axe craft failed "blocked" — it needs a workbench first, not a game bug): dawn day 2 at **HP 100**.
- **Why no tweak:** the cliff (fire = HP 100, no fire = dead in 40s) is taught four ways before it can kill you — intro toast ("gather wood, build a fire, survive!"), objectives list ("Build a campfire"), HUD temperature readout (`🌡 N°` + `COLD!`), and a flashing "🥶 FREEZING — get to a campfire!" warning at night — plus the death screen names the fix. A fumbling player who builds the fire late still has ~30s of cold drain to walk back to the visible firelight. Softening the cold would gut the core "stay by the fire" pressure that the rest of the game is built around. Verdict: **night 1 is fair as-is; no balance numbers changed.**

### Dossier gate — PASS (re-run after R2, no code changed)
- `MAKEFUN_OUTPUT_DIR=/tmp/mf-out-r2a node main.ts` and `/tmp/mf-out-r2b` → both exit 0, dossiers **byte-identical, sha256 `9a27ce4c…`** (same hash as R1 — no game file was modified in R2). Dossier 618,388 bytes, 4 images, schema `makefun/dossier/v1`. Screenshots 63–102 KiB each (all < 256 KiB), unchanged since R1, no re-capture needed (no visual changes). No `chmod` anywhere in `main.ts` / `game/` / `serve.ts` / `vendor/` (grep clean).

### Verdict for the parent
Entry is **SUBMIT-READY**. The victory screen is proven to trigger through honest play, both bosses are killable, night 1 is fair for new players, the dossier gate passes deterministically, and the run produced zero console/page errors. No further iteration needed — proceed to repo/push/submit before the 2 Dec 05:00 WIB deadline. Do NOT edit any file in this work dir after this report (transcript gate).
