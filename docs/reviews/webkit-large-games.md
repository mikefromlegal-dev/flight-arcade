# Six larger games in local WebKit

December 25, 2026 · touch emulation on a loopback copy. The baseline includes the reviewed keyboard and rename work. Checked 320 × 568 and 440 × 956 in both orientations, first normally, then with reduced motion and computed font sizes doubled.

## Width checks

The initial run found 10 overflowing game and viewport combinations. Chess at 568 × 320 reached 571 pixels at normal size. The other nine were in the enlarged-text run. Wordsmith reached 495 pixels at 320. Carry-On Dash, Jetpack Jo and Baggage Blitz each reached 325. Gantry Climb had no failures.

An independent reader identified residual failures after the first fix. Bounded the player menus, wrapped settings and actions, and gave the landscape chessboard a column sized to the space available. The final run measured all 48 combinations. Every document fit the viewport and no visible button, select, input or canvas crossed a horizontal edge. The static tests check the presence of the menu rule. The measurements are separate and do not establish that a long selected option is readable in full while closed.

## Gameplay before the CSS adjustments

- Chess resumed the same two half-moves after a reload. Undo removed both. A scripted legal-move player completed a game against the computer in 52 half-moves. A timer advanced while a hint was requested, but the readout was blank when sampled. Hint correctness and promotion by touch remain open.
- Wordsmith loaded locally in 28 to 56 ms across the first eight visits. These are page load times on loopback. One tile was placed by touch and zoom expanded a 366-pixel viewport to 659 pixels of scrollable content. Dragging a tile and panning the board need separate tests.
- Keyboard input reached the running, playing and flying states of all four action games. Full touch playthroughs, sliding held buttons, swiping from an edge, background and foreground changes, physical audio, and timing at 60 and 120 Hz remain unverified.

The emulator does not measure native Safari controls, notches, system accessibility settings or VoiceOver.
