# whiteout
[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zalana28/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zalana28/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
WHITEOUT — survive seven days in the arctic whiteout. Chop pines for wood, crack rocks for stone, pick berries before you starve, spin dry grass into fibre, and build a campfire before the sun goes down — because when night falls the wolves come out, and fire is the only thing they fear. Health, hunger and warmth are three clocks running against you; a blizzard can start any one of them running faster. Survive all seven nights and the dawn of day eight is yours.

## Run it
```sh
node serve.ts
```
then open http://localhost:8080 — or serve `game/` with any static server. No build step, no network, no sign-up. Keyboard: WASD/arrows move, E gather, Q eat a berry, 1 campfire, 2 shelter, 3 torch, P pause. Mouse: click a tree, rock, bush or wolf to chop, mine, pick or fight; click empty snow to walk there.

## Hand it in
```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
writes `out/dossier.json` from `game/` and `screenshots/` with the vendored make.fun library.

---
<sub>Entered on [make.fun](https://make.fun/?ref=n0w15zdz&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
