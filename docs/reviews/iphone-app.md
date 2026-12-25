# ARC-6 • Native Arcade wrapper review

Baseline `1aa6c77`. The SwiftUI app hosts a WKWebView with a persistent website data store. Its build phase copies the arcade and Wildward web files into the app bundle, so launch does not depend on the hosted site.

## Verified December 25, 2026

- Unsigned arm64 Debug build succeeded for the iOS Simulator. The build reported only that App Intents metadata extraction was skipped because there was no App Intents dependency.
- `python3 tests/check_offline.py` passed (26 cache entries, including two directory aliases, and 15 HTML pages). All 24 cache-listed files in the app were byte-for-byte identical to the source. The sole additional bundled web file was `sw.js`. There were no bundled test or handoff files.
- On a disposable iPhone 17 simulator with iOS 27.0, two consecutive app starts returned the prior `localStorage` marker through the existing `-selfTest YES` hook. The marker changed across starts. This confirms persistence of the storage probe on relaunch.

- All 13 standalone game pages opened via the Debug `-page` hook and returned the expected document title through the WebKit self-test. The Flight Arcade launcher and Wildward hub also opened. This verifies page startup, with play paths tracked separately. An initial cold launch exceeded the test monitor's timeout. The complete retry passed with more startup time and one app process per launch.

## Remaining checks

The UI walkthrough still needs both Wildward menu targets, rename and reset alerts, portrait and landscape layout around the safe-area insets, and a left-edge game drag with navigation history. The wrapper currently enables the WebKit back/forward gesture, so that drag should be checked on a game reached from the launcher.
