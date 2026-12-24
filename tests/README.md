# Tests

```
tests/
  package.json            npm scripts (no dependencies - Node 18+ built-ins only)
  emulator/               screenshot tests against the Pebble emulator
    run.js                the runner
    cli.json              the ONLY place with pebble CLI syntax and timings; adjust here if a command differs
    scenarios/*.json      hand-written scenarios (name = file name)
    scenarios/_defaults.json   what every scenario starts from (fixed date/time, data, no animations, per-platform defaults)
    scenarios/_families.js     the generated "tour" scenarios (complications + indices + fonts + icon styles + backgrounds), per platform
    golden/<platform>/    reference screenshots (created with --update)
    out/                  screenshots, diff images, report.html/json of the last run (git-ignored)
    lib/                  png codec, image compare, datasets, scenario resolver, message capture, pebble wrapper
    selftest/             tests of the tooling itself (run without an emulator)
```

Later layers (see `testing_suite.md`): PKJS unit tests, host-compiled C tests, settings-page tests. They get their own folders next to `emulator/`.

## How an emulator test works

For every platform (flint = also covers diorite, emery, gabbro) and scenario:

1. `pebble kill`, `pebble wipe`, `pebble install --emulator <platform>` once per platform, then wait for the app's own startup traffic.
2. Time format, battery and Bluetooth are set only when they differ from the previous scenario.
3. The **real phone code** (`src/pkjs`, in `lib/capture.js`) runs with the scenario's settings and a **fixed date, location and data set**:
   the example style is applied by the app's own `scheduled-style.applyPreset`, `buildFullKeysetDict` builds the settings and
   `sendWeatherData` the weather/astronomy/forecast/air quality/ISS/aurora data, exactly as `refresh-manager` would (sunrise, moon phase and
   "last update" come out identical on every run because `Date` is pinned). The AppMessages are sent with `pebble send-app-message`;
   messages identical to what the emulator already has are skipped (`--resend-all` sends everything).
4. The clock is pinned LAST, right before the screenshot (`emu-set-time <unix>` - a full date, so date complications do not change from day to day),
   then `pebble screenshot --no-correction --no-open`. The emulator clock keeps running and a redraw draws the time of that moment, so anything that
   redraws (messages, battery, Bluetooth) happens before. By default the clock is set once. If the comparison fails, the runner retakes up to `retries`
   times (default 2) and **every retake sets the clock twice** (one minute earlier first, then the target - a minute change that forces a redraw).
   `--double-time` (or `"doubleSetTime": true` in a scenario) does the double set on the first take too.
5. Compare with `golden/<platform>/<scenario>.png` (exact by default; gabbro's transparent round corners are handled).
   On a mismatch: `out/<platform>/<scenario>.diff.png` (magenta = changed) and `out/report.html` (failures first: golden | new | diff).
6. **Review and accept in the browser**: `node tests/emulator/run.js --serve` serves the report on http://127.0.0.1:8765/. Every failing row has an
   "Accept new screenshot as golden" button; it asks for confirmation (popup) and then copies the new screenshot over the golden image.
   (Opened directly as a file the buttons only explain how to start the server.)
7. **Clock-dependent complications.** The emulator clock keeps running after `emu-set-time`, so seconds (63, 69-72) and the emulator's calories
   (110, 111, 250, 251) show the time that had passed when the screenshot was taken, and a second hand appears whenever a seconds complication is on.
   That differs by seconds from run to run (it depends on how busy the computer is). So the tour scenarios leave those slots empty (nothing else moves)
   and the last tour scenarios ("clock-dependent") show them together. For those, `--update` finds what moves: one extra screenshot ~2 s later; when it
   is identical nothing is clock-dependent. Otherwise the golden is retaken late (3 s extra) and three probes at other delays are compared to it. Every
   pixel that differs is written next to the golden as `<scenario>.mask.json` (boxes `[x0,y0,x1,y1]`); comparisons ignore those boxes (bluish in the
   diff image) and everything else must still match exactly. Updating a golden again rewrites or removes its mask. Accepting a screenshot in the
   report does NOT recreate the mask: use `--update` for clock-dependent scenarios.

### Note: settings keys and live scenarios
- `lib/capture.js` writes `settingsBase`/`settingsAfter` through the app's own `scopedKey()`, so on gabbro (`_R`) and B&W (`_BW`) the overrides land where the app reads them. Before this, e.g. `CONFIG_SHOW_SECONDS: 'false'` was ignored on gabbro and a second hand was drawn.
- Scenarios flagged `live: true` (the "clock-dependent" tour sets) take a single screenshot in `--update`/`--update2`; two identical takes can never happen with a ticking seconds complication. The mask covers the moving parts.
- After changing this, delete the old `*.mask.json` and re-run `--update2` for the affected platforms.

### Live scenarios and golden verification
- `live: true` scenarios (the "clock-dependent" tour sets) are smoke tests: they must produce a non-blank screenshot, nothing is compared pixel by pixel, and `--update` removes any golden/mask they had. Their ticking seconds cannot be pinned by the emulator clock.
- Every other golden is verified right after it is written: a fresh, re-pinned screenshot must match it (outside the mask). Otherwise the golden is retaken (3 attempts) and, if it still does not reproduce, it is NOT written and the scenario reports an error. This catches goldens taken while the emulator clock was not pinned (e.g. showing the real date).
