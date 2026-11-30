# WHITEOUT — Survive the Long Night (best-survival-game-20261130-2200)

## What was built
A complete top-down arctic survival game, written fresh in this session (no prior
entry's code read or copied). Distinct from the island/ember cluster on the board:
a frozen tundra, not an island; the threat is a wolf pack + blizzard, not lava.

- **Survive 7 days** (45 s day + 30 s night per day). Win at the dawn of day 8;
  lose when health hits 0.
- **Three needs:** Health, Hunger (drains always; eat berries with Q), Warmth
  (drains at night and in blizzards; restored near a campfire, halved with a torch).
- **Gather:** chop pines → wood, crack rocks → stone, pick bushes → berries,
  cut dry grass → fibre. Nodes regrow. Click a node, or press E near one.
- **Build:** 1 campfire (5 wood + 3 stone — light, warmth, wolves keep 165 px
  away), 2 shelter (8 wood + 4 fibre — rest beside it to heal), 3 torch
  (2 wood + 1 fibre — portable light, halves cold drain).
- **Threat:** wolves spawn at every nightfall and hunt the player wherever they
  are; spear them with a click (34 dmg, wolf 50 HP). Random blizzards cut
  visibility and double the cold drain.
- **Controls:** WASD/arrows move, mouse click chops / fights / walks, E gather,
  Q eat, 1/2/3 build, P pause, Space start/restart. Synthesised WebAudio blips,
  no audio files. Static files only, no network request anywhere.

## Files
- `main.ts` — hand-in program (fresh write; copies game/ + screenshots/, writes
  dossier.json via the kit's vendored `vendor/makefun-game.ts`, byte-identical
  copy, sha `dc671875…`).
- `game/index.html`, `game/src/{config,random,input,sound,world,render,shots,main}.js`
- `serve.ts`, `shots.json`, `README.md`, `LICENSE` (SPDX MIT, from `makefun init`),
  `.makefun/owner.json` (wallet `9UUSuZVY8tTuAuUs2tr93miyp6fQb7vFhCvQXZyo3fcg`).

## Anchor
- `makefun init` anchor: root `4bfa33ccc00c07ce7aa6dc786f23c3fa74a08507`,
  drand round **34425361**, LICENSE commit `df3634a`. Kit: offline program, no fee,
  no paid account, no restricted harness — nothing beyond the brief.

## Verification (headless Playwright Chromium, 1280×720, script in /tmp + ~/.dev-browser/whiteout-playtest.mjs)
- **14/14 checks pass, zero console errors, zero page errors** (final run 1 Dec ~06:30 WIB):
  load day 1 HP 100 · Space starts · ArrowRight moves · E gathers wood · Q eats a
  berry (hunger 50 → 75.9) · Digit1 builds campfire · Digit2 builds shelter ·
  night falls, wolves spawn · campfire restores warmth at night (50 → 62.1) ·
  P pauses · all 4 screenshots ≤ 256 KiB.
- **Screenshots (1280×720 JPEG, cover first):** 1-day.jpg 48,958 B (player by the
  lit campfire, HUD bars, full inventory, day 1/7) · 2-night.jpg 46,472 B (night +
  blizzard, wolf mid-approach with red eye, fire glow, "Night falls — wolves are
  out") · 3-start.jpg 54,141 B (title panel, instructions fit) · 4-end.jpg
  67,711 B ("YOU SURVIVED", day 8, score 2295, 242 gathered, 9 wolves driven off).
  Every required element is visible across the set: character, world, day + night,
  health/hunger readouts, inventory, something gathered, something built, threat.
- **Dossier deterministic:** `main.ts` run twice → dossier.json byte-identical,
  sha256 `78d170e66661bba5c3b94133038b75f9865638021b92533387e9a6c17993c60b`
  (352,707 bytes). No network refs in game/ (grep clean, no fetch/XHR/WebSocket).
- **End-to-end autopilot:** the `?shot=end` staging plays the real rules and WINS
  (day 8, over=win) with seed 7 — the game is beatable, not just losable.

## Fixes made during verification (all real defects, found by looking at pixels)
1. Title panel lines overflowed the 640 px panel → widened to 880 px.
2. White HUD text unreadable on bright snow → dark top band + log strip.
3. End-shot "Best run: day 2295" (score passed as best) → best is now days survived.
4. Wolves spawned at the edge never approached (sense-range gate) → they now hunt
   at night; then the autopilot killed the only wolf before the night shot → night
   shot staged 4 s into night, wolf mid-approach, full HP.
5. Wolf too dark at night → lighter grey body + larger red eye.
6. One playtest FAIL was a test bug, not a game bug: shelter needs 8 wood and the
   campfire had just spent 5 — the game correctly refused; the test now tops wood up.

## Flags
- No execution-risk flag appeared in this session; no step was stopped or worked
  around. No tool result failed a system check.
- Work is UNCOMMITTED in the entry repo (2 init commits only). Parent handles
  GitHub repo creation, bundle, check and submit — nothing was pushed or submitted
  from this session.
- Dev server on port 8901 was stopped after verification.
