# Frontier Wrapped 2026 — concepts

Live: https://frontier-wrapped-flow-review.vercel.app

- `/` — board of six hero concepts (01–06)
- [Active variants](https://frontier-wrapped-flow-review.vercel.app/left-block/) — V9–V12. The earlier versions remain available by direct URL.
- [V9 Market Replay](left-block/v9-market-replay/index.html) — daily candles on a 3D ring, with price mapped to height.
- [V10 Market Helix](left-block/v10-market-helix/index.html) — the same candles on a helix. The start price, running close and change follow the camera.
- [V11 Market Ring](left-block/v11-market-ring/index.html) — edge-to-edge light version of the ring, with Difference typography and no date slider.
- [V12 Market Helix](left-block/v12-market-helix/index.html) — matching light version of the helix. In both light variants, select dates directly on the chart.

Use the V9–V12 switcher above the form. The [shared review page](https://frontier-wrapped-flow-review.vercel.app/left-block/) keeps the same URL and preserves the wallet and X handle when switching charts. All four start on the USELESS/SOL move and continue automatically.

## Market data and controls

**Market moves** cycles through six selected periods on five Solana mainnet pools. Select a pair to replay the move. The source arrow on each row opens its pool in GeckoTerminal. Percentages compare daily closing prices of the base asset in USD. All prices and volumes in the chart are in USD, including pairs quoted in SOL.

| Pair | DEX and source |
| --- | --- |
| USELESS/SOL | [Orca](https://www.geckoterminal.com/solana/pools/HsQGWEh3ib6w59rBh5n1jXmi8VXFBqKEjxozL6PGfcgb) |
| SOL/USDC | [Meteora](https://www.geckoterminal.com/solana/pools/BVRbyLjjfSBcoyiYFuxbgKYnWuiFaF9CSXEa5vdSZ9Hh) |
| HNT/SOL | [Raydium](https://www.geckoterminal.com/solana/pools/91axdGmMoqQQg2MPUXKxT3bdqX4p2RMLXqZSQgXn2JpM) |
| JTO/USDC | [Orca](https://www.geckoterminal.com/solana/pools/AwBhvNXf5X5hNbC1jAqrJ7Stx5xLuG97xDjJ9PNy1h65) |
| PUMP/USDC | [Meteora](https://www.geckoterminal.com/solana/pools/88LoXa6pK8RjStugRxTwz3scTHMc986y7xE1DLNbwfPy) |

The static [GeckoTerminal OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address) snapshot covers 1 Jan–13 Dec 2026 UTC. Each pool in `left-block/shared/market/candles.js` includes its address, venue, quote token and daily open, high, low, close and volume rows. Token icons come from CoinGecko via these pool pages. The charts show market moves aggregated from swaps in the listed pools.

**Top traders** shows the [Frontier Season 1 PnL standings](https://www.frontiertraders.com/seasons/s1/recap) and the weeks each of the three leaders finished in the top ten. These totals cover 23 Sep–7 Nov. Individual trades and annual standings are unavailable in that source. The price charts are independent of the leaderboard.

Hover slows motion to 28%. Drag to orbit, scroll or pinch to zoom, and Shift-drag or use two fingers to pan. Twist with two fingers to roll. Select two candles to compare closes. V9 and V10 have a date ruler. In V11 and V12, drag a date horizontally, tap its arrows or focus it and use the keyboard arrows. Unwrap switches to the flat chart. Choosing a new market move resumes the tour with the current camera orientation.

With the chart focused, use the arrow keys to rotate, Shift + arrows to pan, + and − to zoom, and Home to reframe. Space toggles motion in V9–V12. The date sliders also accept keyboard input. Reduced motion starts with a still view and disables inertia.

## Personal recap demo

Click **Use demo wallet** beside **Your Solana wallets**, or enter one or more Solana addresses. Optionally add an X handle, then select **Generate my Wrapped**. Scroll through 12 chapters, inspect the top five trades or jump to **Summary**. Every chapter supports a 1080 × 1350 PNG and an X post draft. Values are hidden by default. Attach the PNG separately on X.

[Open the recap demo directly](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo). The scan animation reproduces the design mock with 186 trades, Jupiter and Raydium. The separate sample report uses 16 closed positions. The animated marks reshape as you scroll in either direction. Drag horizontally to turn the globe and twist the ribbons. On the biggest win chart, hover, tap or use the arrow keys to inspect daily closes. Select a trade or venue to highlight its path. Tap the volume chart to send a wave through the bars, or tap either crate to lift the lid. Reduced motion keeps direct controls and skips the animated transitions.

Address validation runs locally. The page sends no wallet addresses or handles to a server. The name and wallet count personalize the introduction. All inputs use the same 16 fictional positions valued at historical closes in `wrapped.js`. Crates, event visits and the personal rank are examples. Live recaps require indexed wallet trades and Frontier account data.

Static HTML/CSS/JS opens straight from disk without a build step. Fonts are embedded in `shared/fonts.css` and `shared/base.css`. Three.js is bundled in `assets/three.bundle.js` (MIT).

Deploy: `vercel deploy --prod`
