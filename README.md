# FORGE

[![tests](https://github.com/vishnu1609/forge/actions/workflows/tests.yml/badge.svg)](https://github.com/vishnu1609/forge/actions/workflows/tests.yml)

A training app for one lifter: it says what to do today, logs a set in one tap, works in airplane mode and never loses a log.
Plain JavaScript, no framework, no build step, no paid services. Live at [vishnu1609.github.io/forge](https://vishnu1609.github.io/forge/).

![FORGE: from Today into a workout, one logged set, then the muscle map](docs/demo.gif)

All numbers in the pictures are made up.

## How it fits together

```mermaid
flowchart LR
  subgraph Phone
    UI["Screens<br>forge.js and one file per feature"]
    RULES["Rules<br>forge-rules.js, forge-day.js<br>plain maths, no AI"]
    BODY["3D athlete<br>forge-athlete.js, WebGL"]
    CAM["Rep counter<br>MediaPipe in a worker<br>video never leaves the phone"]
    LOCAL[("localStorage<br>IndexedDB")]
    SW["sw.js<br>full offline copy"]
  end
  UI --> RULES
  UI --> BODY
  UI --> CAM
  UI <--> LOCAL
  SW --> UI
  LOCAL <-->|"when online"| DB[("Supabase<br>each row readable<br>by its owner only")]
  FN["Server functions"] --> DB
  FN <--> WHOOP["WHOOP"]
  UI -.->|"optional, no health data"| AI["Coach<br>Gemini, Groq or Claude"]
```

- **The phone is the source of truth.** The database is a copy that also joins two phones.
- **Rules decide, AI explains.** Every suggestion shows its numbers, needs a tap, and can be undone.
- **WHOOP secrets stay on the server.** The app never receives a WHOOP token.

## Test strategy

| Layer | What it proves | Where |
| --- | --- | --- |
| Rules | Loads, plateaus, set changes, forecasts and the next meal, with empty, extreme and wrong data | `plan`, `day`, `polish` |
| Journeys | A whole workout, food, reports, coach and backup, as a person would tap them | `forge`, `session`, `workout`, `coach`, `past`, `advice`, `basics` |
| Trust | Airplane mode, two phones, old and hostile backups, a full phone, a broken update | `trust`, `return`, `secure` |
| Security | Content policy, no keys in the code, typed and synced text never runs | `secure` |
| Camera | The real pose model counts drawn squats; the counting rules run on recorded and generated movement | `camera` |
| Pictures | 54 lifts in 4 phases each: a baseline picture, and every joint within 1% of body height | `visual` |

Counts from `npx playwright test --list`: **721 test runs** (349 on a phone size, 316 on desktop, 56 for pictures and poses). Some are skipped on desktop because they only make sense once or on touch.

Choices worth knowing:

- **No retries.** A test that fails sometimes is a bug. Two were fixed at the cause: a fake camera film that ran ahead of a slow computer, and fake time that redrew the 3D athlete 60 times a second.
- **Nothing real is touched.** WHOOP, Supabase and the AI services are faked, and all logs are made up.
- **Pictures are drawn by Chrome's software renderer**, so a laptop and the build server can share one set of baselines. The joint check does not depend on drawing at all; it fails when a stretch is 5% too shallow on most lifts.

## Run it

```bash
npm ci && npx playwright install chromium
python3 -m http.server 8791        # then open http://localhost:8791
npm test                           # everything
npm run test:visual                # pictures and poses only
npm run baselines                  # after a wanted change to a pose; look at them before committing
```

Every push runs all of it on GitHub Actions. Open the run and download **playwright-report** to see each test with its trace and screenshots.

After changing an inline script in `index.html`, run `python3 tools/csp.py`. After changing any app file, raise `CACHE_NAME` in `sw.js`.

## Credits

- 3D body: MakeHuman, CC0.
- Pose detection: MediaPipe Tasks Vision and Pose Landmarker Lite, Apache 2.0. Licences are in [`pose/`](pose/).
- Fonts: Barlow Condensed and Space Grotesk, SIL Open Font Licence.

FORGE is a training aid, not medical advice.
