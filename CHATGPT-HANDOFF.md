# Handoff prompt for another AI

Copy everything below the line into ChatGPT, Gemini, Claude or any other assistant. If it can't browse, also attach `index.html`, `sw.js` and one example game (such as `maze.html`) from this folder.

---

You're adding new games to **Flight Arcade**, a small collection of original browser games that two people (Michael and Rachel) play offline on a laptop and on their iPhones. The code is public at https://github.com/mikefromlegal-dev/flight-arcade, and the live site is https://mikefromlegal-dev.github.io/flight-arcade/. Read `index.html`, `sw.js` and one existing game (`maze.html` is a good example) before writing anything, so you match the conventions exactly.

## Games already in the arcade (don't duplicate these)
Last Gate (top-down arena vs bots), Brick Burst (paddle and bricks), Us, Obviously (couples quiz and prompts), Sky Puck (air hockey), Dots & Boxes, Carry-On Dash (endless runner), Jetpack Jo (side-scrolling platformer), Baggage Blitz (slingshot physics), Gantry Climb (ladders and rolling barrels), Maze Race, and two Wildward adventures in `wildward/`: Lantern Island (exploration and puzzles) and Meadow Pals (creature befriending). **Lantern Island is Rachel's favorite**, so cozy exploration, puzzle and story games are especially welcome.

## Hard requirements for every new game
1. **One self-contained HTML file in the root folder** (for example `snake.html`): inline CSS and JS only. No CDNs, web fonts, images, `fetch` calls or external files, because it must work in airplane mode.
2. **An original game.** Familiar genres and mechanics are fine, but don't copy any existing game's name, characters, art, music or levels.
3. **1-player and 2-player modes**, picked with `<select id="mode">`. In 2-player, either both play on one keyboard (Player 1: W A S D + Space; Player 2: arrow keys + Enter), both play on one phone screen (each person gets their own half), or they take turns with a clear "Pass to Rachel" step and a head-to-head result.
4. **Phone-first.**
   - Playable by touch: show on-screen buttons under `@media (pointer:coarse)` when needed, and use a canvas with `width:100%;height:auto;touch-action:none`.
   - Add a **landscape layout**: with the phone sideways (`@media (orientation:landscape) and (max-height:540px)`), the game fills the screen height and touch buttons float in the corners with `position:fixed`. Copy this block from `maze.html`.
   - Add the viewport meta tag `width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no` and respect `env(safe-area-inset-*)`.
5. **Saved progress** in `localStorage` under one key named `<gamename>-save-v1`, with every access wrapped in try/catch. Save levels, best scores and per-player stats, using editable default names "Michael" and "Rachel". The game should grow over time (levels, unlocks, chapters) so there's a reason to come back.
6. **Matching look.**
   - Dark theme with these CSS variables: `--bg:#0f1420; --panel:#182033; --text:#e8ecf4; --muted:#8a94a8; --line:#2a3550; --p1:#ff8a5c` (Player 1, orange) and `--p2:#5cc8ff` (Player 2, blue).
   - The system font stack, 14px rounded panels, and a centered `.wrap` with 16px padding.
   - A `‹ Arcade` link to `index.html` in the top-left.
7. **Offline and home-screen tags.** Copy the `<link rel="manifest">`, `apple-touch-icon`, `apple-mobile-web-app-*` meta tags and the one-line service-worker `<script>` from the `<head>` of `maze.html`.
8. **Smooth play:** use `requestAnimationFrame` with a delta-time cap (`Math.min(0.033, dt)`) and fixed physics sub-steps, so speed is the same on 60 Hz and 120 Hz screens.

## Wiring it in (all three are required)
1. Add a card to `index.html` in the same format as the others, and update the game count in the intro line:
   `<a class="g" href="snake.html"><span class="tag">1–2 players</span><b>Game Name</b><span>One-sentence pitch.</span></a>`
2. In `sw.js`, add the filename to the `FILES` list **and bump `VERSION`** (for example `flight-arcade-v4` → `flight-arcade-v5`). Otherwise phones won't get the new game offline.
3. Add the game's name to the list in `README.md`.

## Before you hand it back
- **Check it actually runs.** Open it in a browser, or at least re-read every line of the script for syntax errors. One missing `+` in an earlier game stopped the whole thing from starting.
- Play a full round in both modes and confirm the save survives a page reload.
- Confirm nothing scrolls sideways at 375 px wide or with the phone sideways.

## What to send back
- The complete new game file(s).
- The exact edits to `index.html`, `sw.js` and `README.md`.
- Controls for both modes in one or two lines, and anything you could not test.

Ideas that would fit well: a cozy island-farming or treehouse-building game, a two-player word or drawing-guessing game, a snake duel, a Battleship-style pass-the-phone game, a rhythm tapper, a mini golf course, or a co-op puzzle-room escape.
