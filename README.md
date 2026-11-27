[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/roymaster46/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

# GOBBLE DASH — The Great Turkey Escape

A turkey runs for its life the week before Thanksgiving. Outrun the farmer,
jump fences, haystacks and a burning oven, slide under falling carving
knives, grab corn and pumpkin pie, and reach the Forest of Freedom — 1000 m
to freedom.

## How to play

| Key | Action |
| --- | --- |
| Space / ↑ | Jump |
| ↓ | Slide |
| H | Hide in a haystack (short stealth, shakes the farmer off) |
| P | Pause |
| M | Mute |
| Click | Jump / confirm on menus |

Three stages with rising speed and denser obstacles: **Farmyard → Barn →
Kitchen**. Three hits and the farmer catches you. Corn is +100, pumpkin pie
+250, gravy gives a one-hit shield. Best score is saved in your browser.

## Run it

Serve the `game/` folder with any static server and open `index.html`:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

No build step, no network requests, no external assets — all art is drawn
on canvas and all sound is synthesised with WebAudio.

## Screenshots

Deterministic scenes via `?shot=start|play|kitchen|end&seed=1`.

An original game: hand-drawn art, synthesised sounds and original code,
built for the make.fun bounty **turkey-run-game-01** ($250, top 20 share).
