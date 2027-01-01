# Orbital Transfer & Delta-V Mission Planner

Astrodynamics and spacecraft trajectory studio with animated Keplerian orbits, Hohmann, bi-elliptic and inclination-change delta-v, Lambert porkchop contours and multi-stage rocket sizing.

**Browser app:** https://clayfolks.github.io/orbital-transfer-mission-planner/

**Pro:** $4.99 one-time, lifetime license.

## Languages and tech stack

| Component | Languages & Technologies |
| --- | --- |
| Browser studio (PWA) | TypeScript, HTML5 Canvas, CSS3, JavaScript |
| Orbital mechanics crate | Rust (`core/`, `cargo test`) |
| Mission planning API | Go (`api/`, `/api/transfer`, `/api/staging`) |
| Data exchange | JSON, CSV |

## Features

- Animated heliocentric and geocentric orbit canvas with zoom, time-warp playback, transfer ellipse, departure and arrival burn vectors, and phase-angle indicator.
- Mission presets: Earth to Mars Hohmann, Earth to Venus, LEO to GEO, Earth to Jupiter, lunar free-return / trans-lunar injection.
- Hohmann, bi-elliptic and plane-change delta-v calculators.
- Lambert porkchop of departure C3 over departure epoch and time of flight.
- Tsiolkovsky multi-stage rocket mass ratio and payload fraction.
- JSON and CSV mission telemetry export.

### Pro

- Venus, GEO, Jupiter and lunar mission presets.
- Bi-elliptic and plane-change calculators.
- Lambert porkchop contour plot.
- Multi-stage rocket equation editor.
- JSON and CSV telemetry export.

## Activation

Click **Unlock Pro**, paste your CF-OTM-... license key or a ClayFolks All-Access Pass key, and click **Activate**. Issued keys are checked against SHA-256 hashes embedded in the app; plaintext keys are not shipped.

## Running locally and testing

```bash
python3 -m http.server 8000 --directory web

# Rust solver
cd core && cargo test && cargo run

# Go API
cd api && go test ./... && go run .
# GET /api/transfer?from=earth&to=mars
# POST /api/staging

# Rebuild the browser app from TypeScript
npm run build

# Tests
npm test
```

Publish the contents of the web/ directory to GitHub Pages. Do not commit `private/`.

## License

MIT - Copyright (c) 2026 ClayFolks.
