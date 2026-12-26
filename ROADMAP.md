# Roadmap

## First release

The mobile web app includes GPS recording and recovery, configurable dashboards, GPX routes, history, analytics, local backups, optional BLE support and an offline shell.

## Before wider use

- Validate on physical iPhones in both Safari and standalone mode, and on Android. Test locking, interrupted sessions, location permissions, screen wake and battery usage on multi-hour rides.
- Compare GPS distance, speed, elevation and pause detection against a reference computer. Tune filtering for urban streets, hills and low speeds.
- Test real BLE devices, sensor counter rollover and disconnects. Verify backup restore across browsers and low-storage recovery.
- Expand accessibility checks to every screen with VoiceOver and TalkBack. Verify the deployed Pages URL and service worker upgrades.

## Further improvements

- Add a route progress cursor for repeated segments and loops. Preserve separate imported GPX tracks and segments.
- Downsample long activity charts and index route segments for fast nearest-point lookups.
- Add per-field size controls, custom field ordering and a dedicated landscape layout editor.
- Explore offline basemaps from a provider that permits local storage.
- Evaluate a native companion for background location if locked-screen recording becomes essential. The web app requires an active browser and available GPS.

