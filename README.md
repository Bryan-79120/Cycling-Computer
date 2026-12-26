# Pace · Cycling Computer

Pace is a mobile-first cycling computer for iPhone, Android, tablets and desktop browsers. It runs directly in your browser and stores rides on the device. No account or paid API is required.

## Run locally

Use Node 24 and pnpm 11.25.0. From a checkout of the repository run

```sh
npm install -g pnpm@11.25.0
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev
```

Open the localhost URL printed by Vite. The development server bypasses the service worker. Use `pnpm build` and `pnpm preview` to try the production shell. GPS, service workers, wake lock and Bluetooth need a secure context. Use HTTPS for a phone on your network.

## Using Pace

- Tap Check GPS to request location access. Tap it again to stop a ready GPS watch. Start ride begins a new session. Use Pause, Resume and Finish. Finish saves the ride to History. Discard removes a paused ride after confirmation.
- Keep Pace visible with the screen unlocked. The app pauses when the document becomes hidden. A suspended browser may skip updates. After a reload, review the recovered ride and tap Resume. Elapsed time includes pauses and time away. Moving time uses accepted GPS movement.
- Settings lets you choose up to four dashboard pages, their fields, column count, text size and map visibility. Select fields in display order. The standard overview shows speed and four key metrics. Open Map for full-screen navigation and More metrics when stopped to check additional data. Automatic pause uses a configurable speed threshold and delay.
- Saved routes accepts GPX tracks or routes. Select a route and start a ride. Purple shows the planned route and blue shows your track. Drag the map to stop following and tap the location button to recenter. The nearest segment within a forward progress window determines the estimated distance remaining. Loops and crossings can make this estimate ambiguous.
- History includes date and text filters, weekly, monthly and yearly totals, maps, splits and charts. Tap an activity to rename, delete or export its GPX.
- Settings supports metric and imperial units, system or manual themes, GPS accuracy and wake lock. Compatible browsers can pair BLE heart rate, cycling speed and cadence, or power sensors. iPhone Safari generally lacks Web Bluetooth. GPS is sufficient for a ride. Set wheel circumference before pairing a speed sensor.

## Workouts, circuits and badges

Choose a suggested workout on Home. The ride screen shows the current step and remaining moving time. Finish to see the recorded map and workout result. Badges & challenges automatically tracks weekly challenges from Monday to Sunday and a personal monthly goal. The goal matches the number of days you rode last month, capped at the length of this month. With no rides last month, start with one ride day per remaining week. Multiple rides on the same day count once. Pace saves the goal for each month, and earned badges appear under Past challenges.

In Ride, tap Record circuit, give the course a name, then ride and finish. You can also choose Save as circuit on a completed ride. A course needs at least 100 m of recorded movement and a connected GPS trace. Open Saved routes and choose the circuit to see original and repeat times. Start near the first point and follow the course in order. The timer measures elapsed time including stops. GPS timing is approximate, particularly near overlapping paths or with poor signal.

The speedometer uses GPS or a paired sensor. Energy is mechanical work in kJ from connected power readings. If your bike computer recorded average watts separately, enter that value on the saved ride to estimate work from moving time. Without power data the field shows a dash.

Live guidance follows the selected GPX or circuit. It estimates the next bend from the route geometry and shows the distance remaining. The full-screen map keeps guidance and speed visible. Apple Maps and Google Maps links open external cycling directions. Leaving Pace pauses recording. Only use external directions when stopped.

## Coach

Open Coach from the home screen or the floating navigation bar. Choose how you feel for a readiness score from 1 to 5 and a recovery suggestion. This is a simple guide based on your answer, recent rides and changes in moving time. The check-in stays in memory until you close or reload Pace, and expires at local midnight.

Training trends compare distance, moving time and climbing over four consecutive seven-day periods ending today. Cycling base describes how frequently you ride. It uses completed rides with recorded movement and cannot measure physiological fitness or recovery.

Choose a goal, time per ride and available days. Add an existing ride for the coming Monday–Sunday if you have one. Plans use average weekly moving time over the last 28 days, recent workload changes and your check-in. Your planned ride counts toward the total. With no history, Pace offers short starter rides. Preferences are stored locally and included in backups. Planned rides apply only to the selected week.

## Privacy and offline use

The first online production visit installs the application shell. Once installed, history, settings and GPS recording work offline while the browser is active and location fixes are available. The service worker excludes external tiles. Online maps request nearby tiles from [OpenStreetMap](https://www.openstreetmap.org/copyright), which can reveal the viewed area and IP address. Tile availability depends on the network and provider.

Export a JSON backup in Settings before clearing website data or changing browsers. Backups contain completed rides, coordinates, sensor samples, preferences and saved routes. Treat them as private. Restore merges rides and routes by ID and replaces preferences. Browser storage can be evicted. The Home Screen app and browser may have separate storage.

## GitHub Pages

In repository Settings → Pages, choose **GitHub Actions** as the source. Merge the reviewed branch into main. The workflow in `.github/workflows/pages.yml` checks the app, uploads the production build and deploys on main. You can also run it manually on main. Check the Actions deployment URL. The expected address is https://bryan-79120.github.io/Cycling-Computer/ . All assets and the service worker use relative paths.

## Installation and physical-device checks

1. Open the deployed HTTPS site on an iPhone in Safari. Use Share → Add to Home Screen → Add. On Android, open Chrome and choose Install app or Add to Home screen. Launch the icon while online.
2. Allow location while using the app. Check GPS outside, wait for an accurate fix and start a short test ride. Compare the distance with a known route. Verify speed, elapsed and moving time, map following and the screen wake indicator.
3. Stop safely before interacting. Test automatic pause, manual pause and resume, page switching, landscape rotation and a change of units. Leave the app and check that it pauses. Reopen after closing the app and verify recovery and a new trace segment after resuming.
4. With the shell installed, switch to airplane mode and relaunch. Check history and settings. Try a short recording if the phone still supplies GPS. Finish and verify the activity appears once. Reconnect to view the map.
5. Import a GPX, check route progress and export a saved activity. Export and restore a backup. On a Web Bluetooth browser, pair each supported device and compare live readings with the sensor display.

## Tests

```sh
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium webkit
pnpm e2e
```

Playwright uses installed Chrome locally and bundled Chromium in CI, plus WebKit. Tests serve the build at a repository subpath. Only tests inject simulated coordinates. WebKit offline testing disables the test server's route because Playwright's offline mode blocks navigation before the service worker handles it. See [architecture](ARCHITECTURE.md) and [roadmap](ROADMAP.md).
