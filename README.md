# Frontier Wrapped 2026 — concepts

Live: https://frontier-wrapped-flow-review.vercel.app

- `/` — board of six hero concepts (01–06)
- [Active variants](https://frontier-wrapped-flow-review.vercel.app/left-block/) — V9–V12. The earlier versions remain available by direct URL.
- [V9 Market Replay](left-block/v9-market-replay/index.html) — daily candles on a 3D ring, with price mapped to height.
- [V10 Market Helix](left-block/v10-market-helix/index.html) — the same candles on a helix. The start price, running close and change follow the camera.
- [V11 Market Ring](left-block/v11-market-ring/index.html) — edge-to-edge light version of the ring, with Difference typography and no date slider.
- [V12 Market Helix](left-block/v12-market-helix/index.html) — matching light version of the helix. In both light variants, select dates directly on the chart.

## Market data and controls

**Market moves** cycles through six selected periods across USELESS, SOL, HNT, JTO and PUMP. Choose a period to see the full move and replay it. The percentage compares two daily USD closes. A fixed snapshot of [Coinbase Exchange candles](https://docs.cdp.coinbase.com/api-reference/exchange-api/rest-api/products/get-product-candles) covers 1 Jan–10 Dec 2026 UTC. Each row of `left-block/shared/market/candles.js` contains open, high, low, close and base volume.

**Top traders** shows the [Frontier Season 1 PnL standings](https://www.frontiertraders.com/seasons/s1/recap) and the weeks each of the three leaders finished in the top ten. These totals cover 23 Sep–7 Nov. Individual trades and annual standings are unavailable in that source. The price charts are independent of the leaderboard.

Hover slows motion to 28%. Drag to orbit, scroll or pinch to zoom, and Shift-drag or use two fingers to pan. Twist with two fingers to roll. Select two candles to compare closes. V9 and V10 also have date handles. Unwrap switches to the annual chart. Auto view resumes the six market moves with the current camera offsets.

With the chart focused, use the arrow keys to rotate, Shift + arrows to pan, + and − to zoom, and Home to reframe. Space toggles motion in V9–V12. The date sliders also accept keyboard input. Reduced motion starts with a still view and disables inertia.

## Personal recap demo

Choose **Use demo wallet** or enter one or more Solana addresses, optionally add an X handle, then select **Generate my Wrapped**. Scroll through 12 chapters, inspect the top five trades or jump to **Summary**. Every chapter supports a 1080 × 1350 PNG and an X post draft. Values are hidden by default. Attach the PNG separately on X.

Address validation runs locally. The page sends no wallet addresses or handles to a server. The name and wallet count personalize the introduction. All inputs use the same 16 fictional positions valued at historical closes in `wrapped.js`. Crates, event visits and the personal rank are examples. Live recaps require indexed wallet trades and Frontier account data.

Static HTML/CSS/JS opens straight from disk without a build step. Fonts are embedded in `shared/fonts.css` and `shared/base.css`. Three.js is bundled in `assets/three.bundle.js` (MIT).

Deploy: `vercel deploy --prod`
