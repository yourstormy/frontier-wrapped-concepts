# Frontier Wrapped 2026 — concepts

Live: https://frontier-wrapped-flow-review.vercel.app

- `/` — board of six hero concepts (01–06)
- `/left-block/` — graphic variants for the left block of the chosen layout (V1–V12)
- [V9 Market Replay](left-block/v9-market-replay/index.html) — the year on one 3D ring, with price mapped to height. The camera follows the same five market moves as V10. Entry stays on the opening candle, Close follows the replay until Exit, and the return uses the latest completed daily close.
- [V10 Market Helix](left-block/v10-market-helix/index.html) — the camera moves between five historical price moves on a helix. Entry, running close, exit and return follow the helix in screen space as the view rotates or zooms.
- [V11 Market Ring](left-block/v11-market-ring/index.html) — edge-to-edge light version of the ring, with Difference typography and no date slider.
- [V12 Market Helix](left-block/v12-market-helix/index.html) — matching light version of the helix. In both light variants, select dates directly on the chart.

Hover slows the motion to 28%. Rotation, pan and zoom carry over across trades. Reset view or Home restores the automatic framing. Choosing a range shows its full result, then loops the selected dates. Auto view resumes the five market moves with the current camera offsets. V9–V12 use the same data and renderer in `left-block/shared/market/`. Drag to orbit, scroll or pinch to zoom, and Shift-drag or use two fingers to pan. Twist with two fingers to roll. Select two candles to compare closes. V9 and V10 also have date handles. Unwrap switches to the annual chart.

With the chart focused, use the arrow keys to rotate, Shift + arrows to pan, + and − to zoom, and Home to reframe. Space toggles motion in V9–V12. The date sliders also accept keyboard input. Reduced motion starts with a still view and disables inertia.

Static HTML/CSS/JS, opens straight from disk (no build). Fonts are embedded in `shared/fonts.css` / `shared/base.css`; Three.js is bundled in `assets/three.bundle.js` (MIT).
V1–V8 use demo data. V9–V12 use a fixed snapshot of Coinbase Exchange SOL-USD daily candles (1 Jan–10 Dec 2026 UTC, 344 days). Prices are in cents and volume in whole SOL in the source array. The percentage compares the closing prices on the two selected dates. The selection is illustrative and does not represent a wallet's PnL.

Deploy: `vercel deploy --prod`
