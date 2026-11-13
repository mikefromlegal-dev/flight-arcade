# Handoff prompt for ChatGPT

Copy everything below the line into ChatGPT. Attach `index.html` and `maze.html` from this folder so it can match the style.

---

You're adding new games to "Flight Arcade," a small collection of browser games that two people (Michael and Rachel) play offline on a laptop and on their phones during flights. I've attached `index.html` (the menu) and `maze.html` (an example game) so you can match the conventions exactly.

## Hard requirements for every new game
1. **One self-contained HTML file** (for example `snake.html`): inline CSS and JS only. No CDNs, fonts, images, fetch calls or external files, because everything must work in airplane mode.
2. **An original game.** The genre or mechanics can be familiar, but don't copy any existing game's name, characters, art, music or level layouts.
3. **A 1-player and 2-player mode**, chosen with a `<select id="mode">` (`1 player` / `2 players`). In 2-player mode, either both play on one keyboard (Player 1: W A S D + Space; Player 2: arrow keys + Enter) or they take turns with a clear "pass to Rachel" step and a head-to-head result. 1-player mode can use either key set.
4. **Phones:** the game must be playable by touch. Show on-screen buttons under `@media (pointer:coarse)` when the game needs them, scale the canvas to its width (`width:100%;height:auto`), set `touch-action:none` on the play area, and include `<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">`.
5. **Saved progress** in `localStorage` under one key named `<gamename>-save-v1`. Save levels reached, best scores and per-player stats, and use the editable default names `Michael` and `Rachel` (double-click a name to rename it). Wrap every `localStorage` call in try/catch so the game still runs if storage is blocked. Games should get harder or unlock things over time, so there's a reason to come back.
6. **Matching look:** dark theme with these CSS variables:
   `--bg:#0f1420; --panel:#182033; --text:#e8ecf4; --muted:#8a94a8; --line:#2a3550; --p1:#ff8a5c` (Player 1 orange) and `--p2:#5cc8ff` (Player 2 blue).
   Use the system font stack `-apple-system, BlinkMacSystemFont, "SF Pro Text", Segoe UI, Roboto, sans-serif`, rounded cards (`border-radius:14px`), a `max-width` centered `.wrap` with 16px padding, and a `‹ Arcade` link back to `index.html` in the top-left.
7. **Smooth play:** use `requestAnimationFrame` with a delta-time cap (`Math.min(0.033, dt)`) and fixed sub-steps for physics, so the speed is the same on 60 Hz and 120 Hz screens.

## Wiring it into the arcade
- In `index.html`, add one card inside `.wrap` in the same format as the others:
  `<a class="g" href="snake.html"><span class="tag">1–2 players</span><b>Game Name</b><span>One-sentence pitch.</span></a>`
- If the folder has a `sw.js` (offline cache for phones), add the new filename to its `FILES` list and bump its `VERSION` string. Otherwise phones won't pick up the new game offline.

## What to send back
- The complete new game file(s), ready to save into the `Flight Games` folder.
- The exact lines to add to `index.html` (and `sw.js` if it exists).
- Controls for both modes in one or two lines.

Games already in the arcade, so don't repeat these: Dots & Boxes, an endless runner (Carry-On Dash), a side-scrolling platformer (Jetpack Jo), a slingshot physics game (Baggage Blitz), a ladders-and-rolling-barrels climber (Gantry Climb) and a maze race.

Ideas that would fit well: a snake-style duel, a Breakout-style brick game with co-op paddles, an air-hockey game for two thumbs on one phone, a word-guessing game, Battleship-style hidden grids with pass-the-phone, or a rhythm or reaction game.

Start with **two games**: an air-hockey style game (both players on one phone or laptop, plus a computer opponent for 1-player) and a Breakout-style brick game with endless generated levels (1 player, or 2 players taking turns with separate saved progress).
