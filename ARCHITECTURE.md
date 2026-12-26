# Architecture

React and strict TypeScript run in a single Vite application. CSS handles safe areas, themes, responsive cards and landscape controls. There is no server-side session or account.

## Recording

`src/session.ts` owns the browser watch, current ride, live sensor readings, screen wake lock, timestamp refresh and serialized writes. A ride starts from idle, enters recording, can pause manually or automatically, and becomes finished after a successful save. A recovered recording opens paused. A manual pause stops the watch. Automatic pause keeps listening for motion. The display timer uses wall time and the last saved start time. A browser suspension cannot be reconstructed.

`src/model.ts` defines the pure state transitions and calculations. Coordinates are WGS84 degrees, distances and altitude are metres, raw speed is metres per second and timestamps are milliseconds. GPS fixes outside the accuracy limit, stale readings and implausible jumps are filtered. The Haversine distance uses a noise threshold based on the reported accuracy. Movement is estimated from accepted displacement and speed. The first fix after a pause or a gap over 15 seconds anchors a new segment. Gain and loss use a three-metre elevation threshold. Gradient needs at least ten metres of displacement and two elevations. Missing sensor readings show a dash.

`src/sensors.ts` decodes standard BLE measurement notifications. Wheel and crank rates use event time and revolution counter differences. Readings expire after ten seconds and are sampled alongside GPS. Distance comes from GPS. Speed can use a paired wheel sensor.

## Persistence

`src/storage.ts` uses IndexedDB database pace, version 1. Stores hold ride summaries by UUID, samples by [ride ID, sequence], routes by UUID and a preferences record. Each accepted point is appended with its updated summary in a single transaction. A previous-state check rejects conflicting writes and only one unfinished ride is allowed. The UI keeps the active track in memory. History reads point arrays only for a detail view or export. Failed recording writes stop further collection. Reload to recover the last committed data.

JSON version 1 backups are schema-checked before a transactional import. GPX import reads track points or route points. Export includes available timestamps and elevations, with separate track segments for interrupted rides.

## Interface and delivery

`src/main.tsx` connects the views and controls. Activity renders history, totals and Recharts plots. Settings edits preferences. Map uses Leaflet with OpenStreetMap tiles, a live marker and separate planned and recorded lines. Route progress projects the rider onto the closest segment and sums the remaining segment distances.

Vite generates a content-versioned service worker from `src/sw.js` and the production file list. The worker caches the same-origin application shell and removes older Pace caches on activation. External map tiles bypass it. Relative paths allow deployment under a GitHub Pages subdirectory.
