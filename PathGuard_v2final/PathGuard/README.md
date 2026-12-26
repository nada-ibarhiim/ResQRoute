# PathGuard: Hospital Robot Lab (v2.0)

An interactive 3D clinical delivery & corridor-reservation research web application designed for scientific demonstration and international committee presentation.

## Running the Web App

### Option 1: Local Web Server (Recommended)
```bash
npm start
```
Then open `http://127.0.0.1:3000` in Chrome or Edge.

### Option 2: Direct Offline Use
Open `index.html` directly in Chrome or Edge. All Three.js dependencies are bundled locally in `libs/`, requiring zero internet access.

## Automated Tests
```bash
npm test
```

## Architecture
- `index.html` — Semantic layout, dual-mode 3D stage, Monte Carlo experiment lab, statistical analytics, data export, and methodology.
- `css/style.css` — Preserved midnight-violet, magenta, and cyan scientific palette with responsive layout and print styles.
- `js/engine.js` — Deterministic seeded Monte Carlo corridor simulator (`No priority`, `Urgent first`, `PathGuard`, `PathGuard safe`).
- `js/scene3d.js` — Dual-mode Three.js r128 WebGL + UnrealBloomPass renderer:
  1. **Clinical Story (10 Steps)**: Full pharmacy-to-bedside delivery workflow with wheelchair yielding, wristband scan, and nurse confirmation.
  2. **Live 3D Corridor Twin**: Real-time 3D synchronization with the PathGuard algorithm (30 m corridor, 10 m & 20 m side bays, Urgent & Normal robots, pedestrians).
- `js/charts.js` — HiDPI statistical charts (Urgent Mean & P95 Delay, Head-on Conflict Rate, Urgent Delay CDF).
- `js/lab.js` — Live experiment runner, HiDPI 2D floor plan replay with timeline scrubber, KPI cards, and CSV/JSON/Print export.
- `js/i18n.js` — Bilingual English / Arabic interface switcher.
- `server.js` — Zero-dependency Node.js static and simulation API server (`/api/health`, `/api/simulate`).
- `tests/engine.test.js` — Automated Node.js verification tests for determinism, solo traversal bounds, and PathGuard conflict/delay guarantees.

## Note on Simulation Scope
All data is simulated using deterministic seeded Monte Carlo trials. No physical robot, patient data, or live hospital records were used.

**Author:** Nada Ibrahim Sayed, Innovation University
