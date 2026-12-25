# Offline upgrade rehearsal

December 25, 2026 · local Playwright WebKit, 390 × 844, touch emulation. This exercises an actual service worker over loopback. iPhone Safari, installed icons, physical devices and standalone launch behavior remain unverified.

## Results

Started with c9f3b03 (v8). Seeded 14 synthetic localStorage records covering all 15 games. The two Wildward games share one record. Let Chess and Wordsmith open once on v8 so they could populate their default game fields. Comparing name-only seeds before their first load gives a misleading difference when each game initializes its board. Kept Maze Race open in another tab.

Switched the same server to 1aa6c77 (v9), returning 503 for words.js on the first attempt. The v8 cache remained, the incomplete v9 cache had zero entries and storage was unchanged. The first reopening still saw both cache names. Requested the registration update again with all files available. After activation only v9 remained, Maze Race was still open and the stored values matched. Closing the index tab and opening a new one confirmed v9.

Stopped and closed the server socket. Each game opened in a new page with status 200 and no observed JavaScript page error during startup. The WebKit automation offline toggle had earlier produced an internal navigation error, so the decisive run used server shutdown. Startup checks do not establish full gameplay.

| Page | Offline start | Saved record after opening |
|---|---|---|
| Cloud Orchard | Pass | Unchanged |
| Chess | Pass | Unchanged |
| Wordsmith | Pass | Unchanged |
| Last Gate | Pass | Unchanged |
| Brick Burst | Pass | Unchanged |
| Us, Obviously | Pass | Unchanged |
| Sky Puck | Pass | Unchanged |
| Dots & Boxes | Pass | Unchanged |
| Carry-On Dash | Pass | Unchanged |
| Jetpack Jo | Pass | Unchanged |
| Baggage Blitz | Pass | Unchanged |
| Gantry Climb | Pass | Unchanged |
| Maze Race | Pass | Unchanged |
| Lantern Island | Pass | Shared record unchanged |
| Meadow Pals | Pass | Shared record unchanged |

## Local rollback

Restarted on the original port with c9f3b03 files and a new v11 cache name, reserving v10 for the keyboard work. The registration activated v11 alone with 25 entries. All 14 stored strings still matched. This covers activation and storage. It does not exercise every old game after rollback.

To reproduce the file selection in a fresh directory from the repository root, use these commands. Keep the same host and port for each stage. Stop the previous local server before replacing it. The test harness made the version substitution in memory.

```sh
scratch=$(mktemp -d)
git archive c9f3b03 | tar -xf - -C "$scratch"
sed -i '' 's/flight-arcade-v8/flight-arcade-v11/' "$scratch/sw.js"
python3 -m http.server 8766 --bind 127.0.0.1 --directory "$scratch"
```

In the existing loopback tab, request an update with `await (await navigator.serviceWorker.ready).update()`. Reopen the index and check `await caches.keys()`. The version number here is for this isolated rehearsal only.
