# Flight Arcade

Fifteen small original browser games for one or two players: Dots & Boxes, Carry-On Dash, Jetpack Jo, Baggage Blitz, Gantry Climb, Maze Race, Us Obviously, Last Gate, Brick Burst, Sky Puck, Chess, Wordsmith, Cloud Orchard, and the Wildward Games adventures Lantern Island and Meadow Pals. Everything is plain HTML/JS with no dependencies, and it works offline.

**Play:** https://mikefromlegal-dev.github.io/flight-arcade/

On iPhone, open the link in Safari, tap **Share → Add to Home Screen**, and open it once from there. After that it works in Airplane Mode.

Adding a game: see `CHATGPT-HANDOFF.md`. Remember to list the new file in `sw.js` and bump `VERSION`.

## Native iPhone and iPad wrapper

The SwiftUI app in `ios/` opens the bundled games in a WKWebView. It runs offline, and saves progress in the app's local web storage. The build copies the web files into the app bundle.

From the repository root, build an unsigned Simulator app with Xcode:

```sh
xcodebuild -project ios/FlightArcade.xcodeproj -scheme FlightArcade \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath /tmp/flight-arcade-build CODE_SIGNING_ALLOWED=NO build
```

In Debug, use `-page maze.html` to open a bundled page directly. Add `-selfTest YES` to log the page title and the previous storage marker on launch.
