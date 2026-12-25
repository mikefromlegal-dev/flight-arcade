# Review of Codex's December 25 Flight Arcade jobs

Reviewed on `claude/arcade-codex-review`: Codex's `00509d0` (ARC-2) with `688d78a` (ARC-7) merged on top, no conflicts. Not merged to `main`, and the live site is unchanged. Everything ran in the repo's stand-in page (macOS `jsc`): no browser, phone, real sound or screen reader.

## Verdicts

| Job | Verdict | Checked |
|---|---|---|
| ARC-2 keyboard play, renaming, sound | Accept, with the fixes below | All 65 cases in the six files pass at `00509d0`. Codex's eight new regressions fail on the live version, `1aa6c77`; its ninth new case is a guard that passes on both. Save keys are unchanged. |
| ARC-7 tests for thin coverage | Accept, with gaps | All seven cases run the shipped page code. All passed on the first run; one later timed out on a busy Mac. |

## Fixed on this branch

The first three have a test that failed before and passes now.
1. **Medium, `launcher.html`:** Space and the arrow keys could scroll the page while a bag was flying. The missing block was proven; the scrolling itself wasn't seen in a browser.
2. **Medium, `climber.html`:** the new rename row sat above the game and added 54px. By arithmetic, that pushes the bottom touch buttons 20 to 35px off some iPhone screens. The row is now below the controls. Needs a look on a phone.
3. **Low, `chess.html` and `climber.html`:** renaming a player to `< >` saved a blank name. The live site does this too.
4. **Medium, `tests/test_d_games.py`:** the 30-second limit counts real time, so a busy Mac failed a case that needed under one second of computing. It is now 300 seconds, like the other suites, and a slow case is reported instead of stopping the run. Checked by forcing a timeout.

## Still open

1. **Medium, ARC-7 tests:** saved data is checked when written but never when loaded. Wiping Cloud Orchard's best scores or Maze's wins on load passes every new case.
2. **Medium, ARC-7 tests:** a quiz that asks the same question every time passes.
3. **Low, ARC-7 tests:** about 14 other deliberate faults pass, including mazes that never grow, walls ignored when moving up, and the quiz showing the wrong answer. Whether the older `test_a_games.py` catches any of them wasn't checked.
4. **Low, `maze.html:214`, on the live site too:** movement keys are ignored while a button has focus, such as just after clicking Restart. From reading only.
5. **Low, `launcher.html`:** Space fires at a default aim that isn't shown or announced until an arrow key is pressed.
6. **Low, `chess.html` and `wordsmith.html`:** sounds can queue while audio is paused and may play together afterwards. The live site does this too.

## Not checked

Baggage Blitz levels 2 to 10 by keyboard, `run_all.py`, the service worker tests, offline updates, and anything in a real browser or on a phone. The audio tests only show that resuming is requested, not that a sound plays. Fixes 1 to 3 were not checked by a second reviewer.
