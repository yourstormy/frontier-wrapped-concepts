# Frontier Wrapped 2026 — concepts

Live: https://ft-wrapped-concepts.vercel.app

- `/` — board of six hero concepts (01–06)
- `/left-block/` — graphic variants for the left block of the chosen layout (V1–V9)
- [V9 Market Replay](left-block/v9-market-replay/index.html) — drag the 3D helix to orbit, scroll or pinch to zoom, and Shift-drag or use two fingers to pan. Twist with two fingers to roll. Select two candles or adjust the date handles to compare closes. Unwrap switches to the annual chart while preserving the range and camera.

With the chart focused, use the arrow keys to rotate, Shift + arrows to pan, + and − to zoom, and Home to reframe. Space toggles the automatic tour. The date sliders also accept keyboard input. Reduced motion starts with a still view and disables inertia.

Static HTML/CSS/JS, opens straight from disk (no build). Fonts are embedded in `shared/fonts.css` / `shared/base.css`; Three.js is bundled in `assets/three.bundle.js` (MIT).
V1–V8 use demo data. V9 uses a fixed snapshot of Coinbase Exchange SOL-USD daily candles (1 Jan–10 Dec 2026 UTC, 344 days). Prices are in cents and volume in whole SOL in the source array. The percentage compares the closing prices on the two selected dates. The selection is illustrative and does not represent a wallet's PnL.

Deploy: `vercel deploy --prod`
