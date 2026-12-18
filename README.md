# Frontier Wrapped 2026

[Open Frontier Wrapped](https://frontier-wrapped-flow-review.vercel.app/left-block/)

The light market ring starts on USELESS/SOL and plays automatically. The wallet form uses the shared controls in `left-block/shared/market/components.js` from [Figma 98-659](https://www.figma.com/design/gxgtP0r1bVoCspMSUA4Bz5/Frontier-Traders---Website?node-id=98-659). Earlier review links forward to the same experience and retain demo checkpoints.

Use the chapter counter to open the complete list of results. The desktop ruler shows the current chapter and links to each section. The grid icon jumps to **Highlights**. On smaller screens the counter and shortcut sit beside the share button.

On phones, swipe up or down to move through the story. Swipe sideways through Highlights, tap a card to revisit its chapter and use the back arrow to return to the same place in the grid.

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

Playback starts at the first daily change. As each interval ends, the camera turns toward the next entry. Candles keep their dates and change height in a wave that travels both ways around the ring. Price labels and returns use the selected market’s daily closes. Horizontal pointer movement rotates the candles around the same axis. The centre and tilt stay fixed. A dark inset marks a candle whose close was below its open when the body is large enough to carry the mark. Hover slows the price trace to 56% of normal speed. The handoff between pairs keeps its pace. Drag horizontally to turn the market, scroll or pinch to zoom about the centre. Select two candles to compare closes. Drag a date horizontally, tap its arrows or focus it and use the keyboard arrows. Unwrap switches to the flat chart. Choosing a new market move resumes the tour with the current camera orientation.

With the chart focused, use the left and right arrow keys to rotate, + and − to zoom, and Home to reframe. Space toggles motion. Reduced motion starts with a still view and disables inertia.

## Personal recap demo

Hover over or focus the wallet field to reveal **Use demo wallet**, or enter one or more Solana addresses. Optionally add an X handle, then select **Generate my Wrapped**. Scroll through the [13 results screens](https://www.figma.com/design/gxgtP0r1bVoCspMSUA4Bz5/Frontier-Traders---Website?node-id=109-2458) or press **End** to jump to the **Share my highlights** screen. The final grid links back to each of the eleven individual highlights. The illustrated tiles follow [the highlights frame](https://www.figma.com/design/gxgtP0r1bVoCspMSUA4Bz5/Frontier-Traders---Website?node-id=109-2262). Hover or focus any tile to reveal details. Trading rhythm and the other text tiles keep the focus on the result. Five tiles render the corresponding chapter graphics. Move across Biggest win to read daily closes, rotate the trader portrait and its light, separate the Solana plates or turn the venue chart in Ring or Bubbles mode. Move vertically over Crates to choose a lid and horizontally to see the other pair. These previews reuse the chapter renderer and keep their last frame when idle. On touchscreens, tap a tile to open the full interaction. Press **Esc** after opening a highlight to return to the grid. Press **Home** to replay or choose **Wallets** to edit the addresses.

**Sharing** previews the exact PNG that will download. Choose **1200 × 630** (landscape) or **1080 × 1350** (portrait) in the [share card layouts](https://www.figma.com/design/sPFha9YTWAelcRPPPuf8nm/FrontierTraders-Branding---Communication-tasks?node-id=16652-44). The selected trade, venue view, weekday, portrait and crate tier carry over to the card. Top trades plots daily closes from entry to exit. The PnL scale marks the trader's position. Serve the site over HTTP to include local images in canvas exports.

On **Share my highlights**, choose **All** for the eleven-tile grid, **Trades** for six performance highlights or **Profile** for five personal highlights. Select individual tiles in the editor to assemble your own mix. The grid reflows automatically. A single selection fills the canvas with its chapter design. The portrait in Highlights uses the matched archetype.

**Hide numbers** starts on. It keeps the Wrapped 2026 title and omits numeric results and the rank marker in the image and X draft. Charts still reflect relative values. The wallet address and handle stay off the card. Format, privacy and highlight selections persist until you leave the story. Attach the downloaded PNG separately on X.

[Open the recap demo directly](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo). Start directly after the demo scan with `?demo=style` for the trader portrait, `?demo=rhythm` for the pulse or `?demo=leverage` for the multiplier. The mock scan follows [the five Figma frames](https://www.figma.com/design/gxgtP0r1bVoCspMSUA4Bz5/Frontier-Traders---Website?node-id=88-588). The count comes from the 48 sample positions. Jupiter, Raydium and the captions at 3 and 48 trades are illustrative checkpoints from the mockup. The report groups positions by the venues of the underlying sample pools. The introduction leads into the biggest win, trader type, crates, top five trades, best return, venues, favorite token, volume, weekly rhythm, peak leverage, Frontier rank and the final Highlights grid. The first two tiles in Highlights are the biggest win and best return. The leverage and rank tiles split the width of Top venue on desktop and landscape phones, or Trading rhythm on portrait phones.

The story uses one continuous backdrop. The scan progress line becomes the first chart’s time axis. Wheel strokes step to the adjacent chapter. Trackpad gestures follow the fingers and settle on the nearest chapter. The page estimates the input from the timing, direction and variation of each gesture, using momentum and wheel increments when the browser provides them. Each gesture can travel at most one chapter in either direction, including inertia. Vertical swipes move the chart and text together. On release, a short flick advances one chapter and small adjustments ease back into place. The up and down arrow keys travel between the same stops. The winning chart’s rings trace the trader portrait. The trader turns and touches the crates as they open. The seven crate orbits become the edges and five rows of Top 5 trades. The return leader expands into the price wall. Scroll from Biggest return to watch those candles wrap into [Ring](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo=return&view=ring) or separate into three arcs and fill [Bubbles](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo=return&view=bubbles). The camera travels through the venue ring, past the metal Solana mark and into the volume chart. Drag horizontally to spin the Solana mark freely. Vertical movement tilts it by up to eight degrees. The rods orbit independently. The volume tracks unwind into a moving pulse, which flattens into the leverage scale. The black panel stays level as the leverage ruler expands into the rank scale. The panel then fills the screen to form the black background of Highlights. The entire sequence is reversible.

The first two scenes highlight the biggest win on the daily candles of its pool. Drag horizontally to rotate the graph. The angle stays fixed within each shot. On the biggest win chart, hover, tap or use the arrow keys to inspect daily closes. The five circular bands in Top 5 trades share a cylinder. Each band fits the trading window and log price range of that position. Point to a candle or tap it to see the pair, UTC date and USD close. Choosing a band also selects its row and vice versa. Both scenes show entry and exit dates and prices.

Biggest return looks across the inside of the price cylinder. It uses a linear price scale from entry to exit. The top and bottom rulers extend beyond the viewport. Point to a candle to see its date and close.

**Where you traded** has two views of the same gross buy and sell volume. Switch views to unfold each sector into its own disk. The relief on the ring and the inner marks on each disk show the trades in entry order. Their heights use a square-root scale relative to the largest trade in the wallet. Hover or tap to highlight a venue. The view and venue selection persist when you leave the chapter and scroll back.

- [Ring](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo=venues) shows venue shares as sectors. Drag to turn the ring. Select a sector or venue name to highlight its volume.
- [Bubbles](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo=venues&view=bubbles) packs the three sample venues into full-screen disks. Disk area tracks volume. The rim marks each venue’s fraction of total spot volume.

Solana spot volume shows daily SOL market candles for context. The lower track marks gross wallet volume across all pairs, with bar heights on a square-root scale. The busiest month is selected initially. Drag the ring or point at a different month to inspect the total value of buys and sells in USD.

[Trading rhythm](https://frontier-wrapped-flow-review.vercel.app/left-block/?demo=rhythm) opens on the busiest UTC weekday. The seven day buttons preview different rhythms. Mixed tempo indicates a tie for the busiest day. The pulse moves faster on busier days. Each beat represents an active month, and larger peaks indicate more entries that month. The sequence repeats in calendar order. Hover or tap the trace to slow it down and inspect a month. Share cards and reduced motion show all twelve months at rest.

Peak leverage uses a separate demo perpetual position capped at 500×. It does not affect the 48 spot trades, volume or PnL. Click or tap the black panel to replay the count. Reduced motion shows the final multiple. The share image includes it when numbers are visible.

The ten profiles use holding time, token and venue mix, overlapping positions and entry cadence. Arrow controls let you browse alternative portraits. Select the counter between the arrows to restore your original match. The demo heuristics in `left-block/shared/market/identity.js` need product approval. The ten poses share a base mesh. The Sprinter and The Regular form trios, and The Switch uses two opposing profiles. The current weights drive the body shape, angle, lighting and instruments, so repeated taps continue smoothly from the last visible pose. The portraits and crates share directional light, grain and orbital marks. The Anchor has a fixed bearing and The Sprinter leaves a horizontal trail. The Scout scans through a sight, The Loyalist follows a recurring orbit and The Builder assembles from beveled plates that slide into place as light passes over them. The Voyager traces waypoints and The Keeper follows a slow calendar arc. The Switch trades light between profiles with a gradual blur at the shoulders. Each of The Regular’s three figures moves and lights up on its own beat, synchronized with the wave of ticks overhead. Blur increases towards the shoulders. The Drifter leaves a longer trail where particles separate from the profile. Instruments render separately, with depth determining which segments stay in focus as the portrait turns. With WebGL 2 and motion enabled, the trader looks towards the silver case. The shoulders follow the head as the gold case lands. The camera follows the shoulder into a close-up of an articulated hand. Its index finger touches the illuminated seam to release both cases. The camera settles on the selected tier. Scrolling back preserves the selected archetype and weekday. Opening the archetype from Highlights returns to the wallet match.

The four demo tiers open in pairs. Silver and Gold give way to Sapphire and Obsidian. Select a tier to replay an opening and hold the selection. Browsers without WebGL show a still of the selected tier. The rank ruler locates the wallet in the field. The table shows five nearby percentile bands calculated from the example wallet rank and field size.

The market replay, chapters and Highlights share easing curves in `motion.js`. Scroll transitions track position in both directions. Pointer-driven motion retains velocity when its target changes.

The WebGL scenes in `studio.js` and `sculptures.js` share a renderer. The titanium material and capsule layout adapt the supplied Templates Tool. `assets/chosen/enclosure.js` holds gzip-compressed panel geometry derived from the supplied Frontier crate model. The five chart scenes are drawn by `chapter-art.js`. Each portrait has a still image for browsers without WebGL. These load on demand. Reduced motion keeps direct controls and skips autoplay and animated transitions.

Address validation runs locally. The page sends no wallet addresses or handles to a server. The name and wallet count personalize the introduction. All inputs use the same 48 fictional positions valued at historical closes in `wrapped.js`. Crates and the personal rank are examples. Live recaps require indexed wallet trades and Frontier account data.

## Production data considerations

- For annual realized PnL, include quantities sold in the reporting year (UTC) and match them to their acquisition history, including earlier years. For a partial exit, allocate cost only to the closed quantity. Flag missing cost or quote history and exclude unpriced results from the ranking. Longer holding periods need price history beyond the demo snapshot, with weekly or monthly candles for long spans.
- Look up token artwork by Solana mint address. Use a ticker or shortened mint if metadata or the image is missing. The sculpted SOL mark is a custom asset.

## Sound design v12

With Python 3.11 or newer, run `python3 -m http.server 8000 --bind 127.0.0.1 --protocol HTTP/1.1` from this repository and [open the site](http://127.0.0.1:8000/left-block/). Select **Use demo wallet** and **Generate my Wrapped**. The headphone tip precedes the loading cue. Ten synchronized loops start when the first result is visible and the buffers are ready. The speaker button controls both music and effects. On direct demo links, tap it if the browser blocks autoplay.

Serve the 25 OGG Vorbis files in `left-block/shared/audio/` as `audio/ogg`. The document base points at `left-block/shared/`. Keep filenames intact. Browsers without Vorbis support can view the story silently. Music presets live in `left-block/shared/market/audio-presets.js`. To inspect the mix locally, add `data-audio-mixer` to the opening HTML tag before loading the page. The public page ignores local mixer edits.

Static HTML/CSS/JS needs no build step. Use HTTP for sound and image export. Fonts are embedded in `shared/fonts.css` and `shared/base.css`. Three.js is bundled in `assets/three.bundle.js` (MIT).

Deploy: `vercel deploy --prod`
