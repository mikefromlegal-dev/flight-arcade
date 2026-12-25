# Small games in local WebKit

December 25, 2026 · Based on 6cfe106, including the keyboard and thin-test branches. Playwright WebKit with mobile touch emulation served over loopback. No phone, native Safari UI or simulator gestures were used.

## Layout

Each entry shows normal text and then a separate reduced-motion pass with computed font sizes doubled. Checked document width and horizontal boundaries of visible buttons, selects, inputs, canvases and SVGs. The zoom pass is a stress test. It cannot reproduce iOS accessibility settings or the physical safe area.

| Game | 320 × 568 | 568 × 320 | 440 × 956 | 956 × 440 |
|---|---|---|---|---|
| Cloud Orchard | Pass / Pass | Pass / Pass | Pass / Pass | Pass / Pass |
| Maze Race | Pass / Pass | Pass / Pass | Pass / Pass | Pass / Pass |
| Dots & Boxes | Pass / Pass | Pass / Pass | Pass / Pass | Pass / Pass |
| Brick Burst | Pass / Pass | Pass / Pass | Pass / Pass | Pass / Pass |
| Sky Puck | Pass / Pass | Pass / Pass | Pass / Pass | Pass / Pass |
| Last Gate | Pass / Pass | Pass / Pass | Pass / Pass | Pass / Pass |
| Us, Obviously | Pass / Pass | Pass / Pass | Pass / Pass | Pass / Pass |

At 320 pixels Maze and Dots initially measured 346 and 322 pixels wide. Us, Obviously exceeded both portrait widths. Limited the selects to their available space, allowed the quiz header and text to wrap, and let its grid collapse. The three new markup assertions failed before the fix. All 28 doubled-text measurements passed after it.

## Gameplay and persistence

At 390 × 844 both modes reached an end condition in each game. Compared all localStorage strings immediately before and after reload. All 14 comparisons matched.

- Cloud Orchard used touch controls to dock in solo and pass-and-play modes.
- Maze Race used the page's maze graph to find an exit and move through each opening. A separate regression test reproduced the blocked movement keys after Restart and now keeps the selector and modified shortcuts protected.
- Dots & Boxes clicked available SVG lines through the results dialog against the computer and a second player.
- Brick Burst launched each turn, then used a last-life fixture to check the run ending.
- Sky Puck started each mode and invoked five goals to reach the match result.
- Last Gate started each mode and used defeated bots to check the round-clear path.
- Us, Obviously tapped through both a quiz and a prompt round. The logic suite separately verifies 26 distinct questions, result focus and the saved round count.

Independent mutation checks caught discarded records, repeated prompts, missing selector protection and the old Restart behavior. A reviewer found that suppressing quiz completion still passed the original uniqueness assertion. The revised case rejects this mutation.

## Remaining checks

The fixture-assisted endings cannot establish natural full playthroughs. Mid-round suspension and reload, simultaneous physical touches, edge swipes, double-tap zoom, notch and home-bar clearance, system text sizes and VoiceOver still need interactive verification.
