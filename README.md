# Frontier Wrapped 2026 — concepts

Live: https://frontier-wrapped-flow-review.vercel.app

- `/` opens the current review. The original board of six hero concepts remains at `/index.html`.
- [Active variants](https://frontier-wrapped-flow-review.vercel.app/left-block/) — V9 and V11. Previous V10 and V12 links forward to the corresponding dark or light ring.
- [V9 Market Replay](left-block/v9-market-replay/index.html) — daily candles on a 3D ring, with price mapped to height.
- [V11 Market Ring](left-block/v11-market-ring/index.html) — edge-to-edge light version of the ring, with Difference typography and no date slider.

The review opens on V11 with a V9 / V11 switcher. The two standalone pages omit the switcher. Both use the shared controls in `left-block/shared/market/components.js` from [Figma 98-659](https://www.figma.com/design/gxgtP0r1bVoCspMSUA4Bz5/Frontier-Traders---Website?node-id=98-659). The [shared review page](https://frontier-wrapped-flow-review.vercel.app/left-block/) keeps the same URL and preserves the wallet and X handle when switching charts. Both start on the USELESS/SOL move and continue automatically.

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

Playback starts at the first daily change. As each interval ends, the camera turns toward the next entry. Candles keep their dates and change height in a wave that travels both ways around the ring. Price labels and returns use the selected market’s daily closes. Horizontal pointer movement rotates the candles around the same axis. The centre and tilt stay fixed. A dark inset marks a candle whose close was below its open when the body is large enough to carry the mark. Hover slows the price trace to 56% of normal speed. The handoff between pairs keeps its pace. Drag horizontally to turn the market, scroll or pinch to zoom about the centre. Select two candles to compare closes. V9 has a date ruler. In V11, drag a date horizontally, tap its arrows or focus it and use the keyboard arrows. Unwrap switches to the flat chart. Choosing a new market move resumes the tour with the current camera orientation.

With the chart focused, use the left and right arrow keys to rotate, + and − to zoom, and Home to reframe. Space toggles motion in V9 and V11. The date sliders also accept keyboard input. Reduced motion starts with a still view and disables inertia.

## Personal recap demo

Hover over or focus the wallet field to reveal **Use demo wallet**, or enter one or more Solana addresses. Optionally add an X handle, then select **Generate my Wrapped**. Scroll through the [13 results screens](https://www.figma.com/design/gxgtP0r1bVoCspMSUA4Bz5/Frontier-Traders---Website?node-id=109-2458) or press **End** to jump to the **Share my highlights** screen. The final grid links back to each of the eleven individual highlights. The illustrated tiles follow [the highlights frame](https://www.figma.com/design/gxgtP0r1bVoCspMSUA4Bz5/Frontier-Traders---Website?node-id=109-2262). Hover or focus any tile to reveal details. Trading rhythm and the other text tiles keep the focus on the result. Five tiles render the corresponding chapter graphics. Move across Biggest win to read daily closes, rotate the trader portrait and its light, separate the Solana plates or turn the venue chart in Ring or Bubbles mode. Move vertically over Crates to choose a lid and horizontally to see the other pair. These previews reuse the chapter renderer and keep their last frame when idle. On touchscreens, tap a tile to open the full interaction. Press **Esc** after opening a highlight to return to the grid. Press **Home** to replay or choose **Wallets** to edit the addresses.

**Sharing** opens the same rounded 1200 × 630 canvas used for PNG downloads. Each chapter has its own composition. Selected trades, venue views, weekdays, portraits and crate tiers carry over to the card. Top trades plots each position’s daily candles from entry to exit. The Frontier medallion marks the PnL percentile with one bright tick per percentage point.

On **Share my highlights**, choose **All** for the eleven-tile grid, **Trades** for six performance highlights or **Profile** for five personal highlights. Select individual tiles in the editor (under **Edit** on smaller screens) to assemble your own mix. The grid reflows automatically. A single selection fills the canvas with its chapter design. The portrait in Highlights uses the matched archetype.

**Hide numbers** starts on. It keeps the Wrapped 2026 title and omits numeric results and the medal’s percentile marker in the image and X draft. Charts still reflect relative values. The wallet address and handle stay off the card. Privacy and highlight selections persist until you leave the story. Attach the downloaded PNG separately on X.

[Open the recap demo directly](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo). Start directly after the demo scan with `?demo=style` for the trader portrait, `?demo=rhythm` for the pulse or `?demo=leverage` for the multiplier. The mock scan follows [the five Figma frames](https://www.figma.com/design/gxgtP0r1bVoCspMSUA4Bz5/Frontier-Traders---Website?node-id=88-588). The count comes from the 48 sample positions. Jupiter, Raydium and the captions at 3 and 48 trades are illustrative checkpoints from the mockup. The report groups positions by the venues of the underlying sample pools. The introduction leads into the biggest win, trader type, crates, top five trades, best return, venues, favorite token, volume, weekly rhythm, peak leverage, Frontier rank and the final Highlights grid. The first two tiles in Highlights are the biggest win and best return. The leverage and rank tiles split the width of Top venue on desktop and landscape phones, or Trading rhythm on portrait phones.

The story uses one continuous backdrop. The scan progress line becomes the first chart’s time axis. Trackpad movement controls the transition directly. On release, the view settles on the nearest chapter. Each gesture can travel at most one chapter in either direction, including inertia. Touch follows the finger, then a short swipe completes the move on release. Native scroll snap handles smaller movements. The up and down arrow keys travel between the same stops. The winning chart’s rings trace the trader portrait. The trader turns and touches the crates as they open. The seven crate orbits become the edges and five rows of Top 5 trades. The return leader expands into the price wall. Scroll from Biggest return to watch those candles wrap into [Ring](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo=return&view=ring) or separate into three arcs and fill [Bubbles](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo=return&view=bubbles). The camera travels through the venue ring, past the metal Solana mark and into the volume chart. The rods orbit independently. The volume tracks converge on the pulse baseline. The pulse baseline becomes the leverage scale. The black panel stays level as the leverage ruler expands into the rank scale. The panel then fills the screen to form the black background of Highlights. The entire sequence is reversible.

The first two scenes highlight the biggest win on the daily candles of its pool. Drag horizontally to rotate the graph. The angle stays fixed within each shot. On the biggest win chart, hover, tap or use the arrow keys to inspect daily closes. The five circular bands in Top 5 trades share a cylinder. Each band fits the trading window and log price range of that position. Point to a candle or tap it to see the pair, UTC date and USD close. Choosing a band also selects its row and vice versa. Both scenes show entry and exit dates and prices.

Biggest return looks across the inside of the price cylinder. It uses a linear price scale from entry to exit. The top and bottom rulers extend beyond the viewport. Point to a candle to see its date and close.

**Where you traded** has two views of the same gross buy and sell volume. Switch views to unfold each sector into its own disk. The relief on the ring and the inner marks on each disk show the trades in entry order. Their heights use a square-root scale relative to the largest trade in the wallet. Hover or tap to highlight a venue. The view and venue selection persist when you leave the chapter and scroll back.

- [Ring](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo=venues) shows venue shares as sectors. Drag to turn the ring or select a numbered venue.
- [Bubbles](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo=venues&view=bubbles) packs the three sample venues into full-screen disks. Disk area tracks volume. The rim marks each venue’s fraction of total spot volume.

Solana spot volume shows daily SOL market candles for context. The lower track marks gross wallet volume across all pairs, with bar heights on a square-root scale. The busiest month is selected initially. Drag the ring or point at a different month to inspect the total value of buys and sells in USD.

Trading rhythm names the busiest weekday and uses Mixed tempo for a tie. Selecting a weekday updates its entry count, share of trades and monthly trace in UTC. A small double beat moves the recovery stroke. Each pulse stays aligned with its calendar month. A travelling beat opens and narrows the trace, keeping the peak height tied to the number of entries. Hover or tap a month to see the count. Reduced motion and share images show the full year at rest.

Peak leverage uses a separate demo perpetual position capped at 500×. It does not affect the 48 spot trades, volume or PnL. Click or tap the black panel to replay the count. Reduced motion shows the final multiple. The share image includes it when numbers are visible.

The ten profiles use holding time, token and venue mix, overlapping positions and entry cadence. Arrow controls let you browse alternative portraits. Select the counter between the arrows to restore your original match. The demo heuristics in `left-block/shared/market/identity.js` need product approval. The ten poses share a base mesh. The Sprinter and The Regular form trios, and The Switch uses two opposing profiles. The current weights drive the body shape, angle, lighting and instruments, so repeated taps continue smoothly from the last visible pose. The portraits and crates share directional light, grain and orbital marks. The Anchor has a fixed bearing and The Sprinter leaves a horizontal trail. The Scout scans through a sight, The Loyalist follows a recurring orbit and The Builder assembles from beveled plates that slide into place as light passes over them. The Voyager traces waypoints and The Keeper follows a slow calendar arc. The Switch trades light between profiles with a gradual blur at the shoulders. Each of The Regular’s three figures moves and lights up on its own beat, synchronized with the wave of ticks overhead. The Drifter sheds strands of particles from the silhouette. With WebGL 2 and motion enabled, the trader looks towards the silver case. The shoulders follow the head as the gold case lands. The camera follows the shoulder into a close-up of an articulated hand. Its index finger touches the illuminated seam to release both cases. The camera settles on the selected tier. Scrolling back preserves the selected archetype and weekday. Opening the archetype from Highlights returns to the wallet match.

The four demo tiers open in pairs. Silver and Gold give way to Sapphire and Obsidian. Select a tier to replay an opening and hold the selection. Browsers without WebGL show a still of the selected tier. The rank ruler locates the wallet in the field. The table shows five nearby percentile bands calculated from the example wallet rank and field size.

The market replay, chapters and Highlights share easing curves in `motion.js`. Scroll transitions track position in both directions. Pointer-driven motion retains velocity when its target changes.

The WebGL scenes in `studio.js` and `sculptures.js` share a renderer. The titanium material and capsule layout adapt the supplied Templates Tool. `assets/chosen/enclosure.js` holds gzip-compressed panel geometry derived from the supplied Frontier crate model. The five chart scenes are drawn by `chapter-art.js`. Each portrait has a still image for browsers without WebGL. These load on demand. Reduced motion keeps direct controls and skips autoplay and animated transitions.

Address validation runs locally. The page sends no wallet addresses or handles to a server. The name and wallet count personalize the introduction. All inputs use the same 48 fictional positions valued at historical closes in `wrapped.js`. Crates and the personal rank are examples. Live recaps require indexed wallet trades and Frontier account data.

## Production data considerations

- For annual realized PnL, include quantities sold in the reporting year (UTC) and match them to their acquisition history, including earlier years. For a partial exit, allocate cost only to the closed quantity. Flag missing cost or quote history and exclude unpriced results from the ranking. Longer holding periods need price history beyond the demo snapshot, with weekly or monthly candles for long spans.
- Look up token artwork by Solana mint address. Use a ticker or shortened mint if metadata or the image is missing. The sculpted SOL mark is a custom asset.

Static HTML/CSS/JS opens straight from disk without a build step. Fonts are embedded in `shared/fonts.css` and `shared/base.css`. Three.js is bundled in `assets/three.bundle.js` (MIT).

Deploy: `vercel deploy --prod`
