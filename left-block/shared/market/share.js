// The preview and the downloaded PNG use the same canvas.
window.FTShare = (() => {
  'use strict';
  const marketScenes = ['intro', 'winner', 'return', 'volume'];
  const sizes = { wide: [1200, 630], tall: [1080, 1350] };
  const black = '#000000',
    white = '#fff',
    lime = '#bbff3d',
    grey = '#dcdcdd',
    red = '#f22d45';
  const paper = { token: grey, leverage: red, rank: lime };
  const { types, days } = window.FTIdentity;
  const plates = window.FTPlates;
  const art = window.FTStoryArt;
  const normal = { turn: 0, px: 0, py: 0, age: 10, hit: 0, hover: 0 };
  // These lines describe a habit without disclosing its thresholds.
  const habits = [
    'I give my positions time to play out.',
    'I move in and out of trades quickly.',
    'I keep looking for new tokens.',
    'I keep returning to the same token.',
    'I build my positions in stages.',
    'I move between exchanges.',
    'I hold positions for the long haul.',
    'I mix quick trades with longer holds.',
    'I trade at a steady pace.',
    'I trade on my own schedule.',
  ];

  // Order and labels mirror the interactive grid. Columns are measured in
  // the same six units as Highlights so we can repack without empty cells.
  const labels = {
    winner: 'Biggest win',
    return: 'Best return',
    ranking: 'Top trades',
    venues: 'Top venue',
    token: 'Most traded',
    volume: 'Spot volume',
    style: 'Trader type',
    crates: 'Crates',
    rhythm: 'Trading rhythm',
    leverage: 'Leverage',
    rank: 'Frontier rank',
  };
  const presets = {
    All: Object.keys(labels),
    Trades: ['winner', 'return', 'ranking', 'volume', 'leverage', 'rank'],
    Profile: ['style', 'token', 'venues', 'crates', 'rhythm'],
  };

  function layout(keys) {
    const ordered = [
      'winner',
      'style',
      'token',
      'crates',
      'venues',
      'return',
      'ranking',
      'rhythm',
      'volume',
      'leverage',
      'rank',
    ].filter((k) => keys.has(k));
    const count = ordered.length;
    const cells = [];
    // Preserve a portrait column for the profile and a double-height
    // price chart for the performance cut.
    if (count >= 3 && count <= 6) {
      const feature = ordered.shift();
      const right = feature === 'style';
      const width = count === 3 ? 3 : 2;
      cells.push([feature, right ? 6 - width : 0, 0, width, 4]);
      const rows = count === 3 ? [1, 1] : count === 4 ? [1, 2] : count === 5 ? [2, 2] : [1, 2, 2];
      let y = 0;
      for (const n of rows) {
        const h = 4 / rows.length;
        for (let j = 0; j < n; j++)
          cells.push([ordered.shift(), (right ? 0 : width) + (j * (6 - width)) / n, y, (6 - width) / n, h]);
        y += h;
      }
      return cells;
    }
    const rows = count <= 2 ? [count] : [count > 8 ? 3 : 2, count > 7 ? 3 : 2, count === 10 ? 4 : 3];
    rows.forEach((n, i) => {
      for (let j = 0; j < n; j++)
        cells.push([ordered.shift(), (j * 6) / n, (i * 4) / rows.length, 6 / n, 4 / rows.length]);
    });
    return cells;
  }

  // Coordinates in the two Figma originals. The artwork is text-free.
  // Subsets reuse the corresponding tiles, laid out for the chosen aspect.
  const frames = {
    wide: {
      winner: [46, 94, 364, 217], return: [418, 94, 364, 105], ranking: [418, 207, 364, 104],
      style: [790, 94, 364, 217], token: [46, 319, 178, 217], volume: [232, 319, 364, 105],
      rhythm: [232, 432, 364, 104], venues: [604, 319, 364, 105], leverage: [604, 432, 178, 104],
      rank: [790, 432, 178, 104], crates: [976, 319, 178, 217],
    },
    tall: {
      winner: [54, 132, 482, 359], return: [544, 132, 482, 175], ranking: [544, 315, 482, 176],
      style: [54, 499, 482, 358], token: [544, 499, 237, 358], crates: [789, 499, 237, 358],
      volume: [54, 865, 482, 176], venues: [544, 865, 482, 176], rhythm: [54, 1049, 482, 175],
      leverage: [544, 1049, 237, 175], rank: [789, 1049, 237, 175],
    },
  };

  function grid(keys, format) {
    const base = frames[format];
    if (keys.size === presets.All.length) return base;
    const cells = {};
    if (format === 'wide') {
      for (const [key, x, y, w, h] of layout(keys)) {
        const left = Math.round(x * 186), top = Math.round(y * 112.5);
        cells[key] = [46 + left, 94 + top, Math.round((x + w) * 186) - left - 8,
          Math.round((y + h) * 112.5) - top - 8];
      }
    } else {
      const order = Object.keys(base).filter((k) => keys.has(k));
      // Two tall slivers leave the opened cases stranded in the middle.
      // Give the pair two full-width rows on portrait exports instead.
      const stack = order.length === 2 && keys.has('crates');
      const rows = stack ? 2 : Math.ceil(order.length / 2);
      let i = 0;
      for (let row = 0; row < rows; row++) {
        const n = !stack && order.length - i === 2 * (rows - row) ? 2 : 1;
        const top = Math.round(row * 1100 / rows);
        const h = Math.round((row + 1) * 1100 / rows) - top - 8;
        for (let j = 0; j < n; j++) cells[order[i++]] = [54 + j * 490, 132 + top, 980 / n - 8, h];
      }
    }
    return cells;
  }

  // Right edge of the text column in short, illustrated tiles.
  const copyWidth = { winner: 0.56, style: 0.58, token: 0.43, venues: 0.56, crates: 0.48 };

  // The original eleven-tile sheet has its own crops and type sizes.
  // Keep that treatment attached to each tile as its bounds change.
  function gridState(keys, format) {
    const cells = grid(keys, format);
    return Object.fromEntries(Object.entries(cells).map(([key, rect]) => {
      // Interpolate the art direction too, so crossing an aspect-ratio
      // breakpoint mid-flight never snaps to a different crop.
      const original = Number(cells === frames[format]);
      const landscape = !original && key in copyWidth && rect[2] >= 1.35 * rect[3];
      return [key, { rect, visibility: 1, original, landscape: Number(landscape) }];
    }));
  }

  function gridTransition(from, to, format) {
    const { settle, travel } = window.FTMotion;
    const [width, height] = sizes[format];
    const start = Object.keys(from), end = Object.keys(to);
    const order = ([x, y]) => x / width + y / height;
    // Keep matching cards first. When a preset replaces the contents of a
    // slot, reuse its footprint instead of sending cards across the grid.
    const candidates = [];
    for (const a of start) for (const b of end) {
      const [x, y, w, h] = from[a].rect;
      const [u, v, s, r] = to[b].rect;
      const area = Math.max(0, Math.min(x + w, u + s) - Math.max(x, u)) *
        Math.max(0, Math.min(y + h, v + r) - Math.max(y, v));
      if (a === b || area > 0)
        candidates.push({ a, b, score: Number(a === b) + area / (w * h + s * r - area) });
    }
    // Two rectangles can interpolate together if they retain a separating
    // axis at both ends. Otherwise vacate the old slot before filling it.
    const tracks = [];
    const before = (p, q, i) => p.rect[i] + p.rect[i + 2] <= q.rect[i];
    const separate = (p, q) => [0, 1].some((i) =>
      before(from[p.a], from[q.a], i) && before(to[p.b], to[q.b], i));
    for (const pair of candidates.sort((a, b) => b.score - a.score)) {
      if (tracks.every((other) => separate(pair, other) || separate(other, pair))) tracks.push(pair);
    }
    const leaving = start.filter((key) => !tracks.some(({ a }) => key === a));
    const entering = end.filter((key) => !tracks.some(({ b }) => key === b));
    // Only tracked neighbours can safely move together. Free the other
    // slots before travel and reveal their replacements after landing.
    const depart = leaving.length ? 0.18 : 0;
    const arrive = entering.length ? 0.77 : 1;
    return (t) => {
      const cells = {};
      const move = travel((t - depart) / (arrive - depart), 0.3, 0.46);
      for (const key of leaving) {
        const visibility = from[key].visibility * (1 - travel(t / depart));
        if (visibility > 0) cells[key] = { ...from[key], visibility, surface: null };
      }
      for (const key of entering) {
        const visibility = settle((t - arrive - order(to[key].rect) * 0.025) / 0.185);
        if (visibility > 0) cells[key] = { ...to[key], visibility };
      }
      for (const { a, b } of tracks) {
        const old = from[a], next = to[b];
        const rect = next.rect.map((v, i) => old.rect[i] + (v - old.rect[i]) * move);
        if (a === b) {
          cells[b] = {
            rect, visibility: old.visibility + (1 - old.visibility) * move,
            original: old.original + (next.original - old.original) * move,
            landscape: old.landscape + (next.landscape - old.landscape) * move,
          };
        } else {
          const swap = from[b] || to[a] ? 0.4 : 0.23 + order(next.rect) * 0.26;
          const visibility = t < swap ? old.visibility * (1 - settle((t - swap + 0.21) / 0.21))
            : settle((t - swap) / 0.29);
          cells[t < swap ? a : b] = {
            ...(t < swap ? old : next), rect, visibility,
            surface: { a, b, mix: window.FTMotion.travel((t - swap + 0.19) / 0.38) },
          };
        }
      }
      return cells;
    };
  }

  const artDir = '../../assets/chosen/share/';
  const stock = new Map();
  function bitmap(url) {
    if (location.protocol === 'file:') return null;
    if (!stock.has(url)) {
      const img = new Image();
      img.src = url;
      stock.set(url, img.decode().then(() => img).catch(() => {
        stock.delete(url);
        throw new Error('Could not load share artwork');
      }));
    }
    return stock.get(url);
  }

  // Only the visual layer is shared. Captions, prices, names, ranks and
  // scales are composed for each request and never cached in the assets.
  async function artwork(selection, report, format, poster) {
    const { kind, type, tier } = selection;
    const recap = kind === 'recap';
    const selected = (k) => recap ? selection.keys.has(k) : kind === k;
    const portrait = selected('style') && (recap ? report.identity.match : type) !== 0;
    const cases = selected('crates') && (recap || tier > 0 || report.season.crates[0] !== 'Silver');
    const symbol = report.favorite[0];
    const token = selected('token') && symbol !== 'SOL';
    const tokenFiles = { PUMP: 'PUMP.jpg', JTO: 'JTO.png', USDC: 'USDC.png', HNT: 'HNT.png', USELESS: 'USELESS.png' };
    const tokenFile = Object.hasOwn(tokenFiles, symbol) && tokenFiles[symbol];
    const emblem = kind === 'token' && !token ? await poster('token') : null;
    const chart = marketScenes.includes(kind);
    const live = ['ranking', 'rhythm', 'venues'].includes(kind) || chart ||
      (!recap && (portrait || cases || token || emblem));
    const custom = recap && selection.keys.size < presets.All.length;
    const [background, style, crates, icon, sol] = await Promise.all([
      live ? null : bitmap(artDir + kind + '-' + format + '.jpg'),
      portrait ? poster(recap ? 'recap' : 'style') : null,
      cases ? poster('crates') : null,
      token && tokenFile ? bitmap('../../assets/tokens/' + tokenFile) : null,
      custom && selected('token') && !token ? bitmap(artDir + 'token-wide.jpg') : null,
    ]);
    return { background, style, crates, icon, token, sol, emblem };
  }

  function compose(c, report, book, selection, fmt, logo, image, hide, format, moving = null, textOpacity = 1) {
    const { kind, type, trade, day, tier, view, venue } = selection;
    const { profit, date, percent, usd, integer } = fmt;
    const { top, best, identity, favorite, season, lots, venues, volume, peakLeverage } = report;
    const { width: W, height: H } = c.canvas;
    const tall = format === 'tall';
    const dim = (wide, portrait) => tall ? portrait : wide;
    const center = W / 2, content = dim(1080, 960);
    const bg = paper[kind] || black;
    const ink = bg === black ? white : black;
    const muted = '#ffffff99';
    const edition = 'Wrapped 2026';
    const lines = ['Frontier ' + edition + (report.demoArtwork ? ' · Demo' : '')];
    const compact = [lines[0]];
    let title;
    const plot = (x, y, draw) => {
      c.save();
      c.translate(x, y);
      draw();
      c.restore();
    };
    const box = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    function font(size, weight, tracking) {
      c.font = weight + ' ' + size + 'px "ABC Schengen A", sans-serif';
      c.letterSpacing = tracking * size + 'px';
    }
    function text(str, x, y, size, color, width = content, weight = 450, align = 'center',
      tracking = size >= 60 ? -0.035 : -0.015) {
      c.textAlign = align;
      c.textBaseline = 'alphabetic';
      c.fillStyle = color;
      font(size, weight, tracking);
      const measured = c.measureText(str).width;
      if (measured > width) font(size * width / measured, weight, tracking);
      c.fillText(str, x, y, width);
    }
    function headline(value, y, size, color = lime, width = content, tracking) {
      text(value, center, y, size, color, width, 450, 'center', tracking);
      lines.push(value);
    }
    function note(value, y, size = dim(30, 42), color = muted) {
      text(value, center, y, size, color, content, 400);
      lines.push(value);
    }
    function object(bitmap, x, y, height) {
      if (!bitmap) return;
      const width = height * bitmap.width / bitmap.height;
      c.drawImage(bitmap, x - width / 2, y - height / 2, width, height);
    }
    function tokenIcon(x, y, radius) {
      plot(x, y, () => {
        c.beginPath();
        c.arc(0, 0, radius, 0, Math.PI * 2);
        c.clip();
        if (image.icon) object(image.icon, 0, 0, 2 * radius);
        else box(-radius, -radius, radius * 2, radius * 2, '#999');
      });
    }
    // Use the live candle material for demo and wallet exports alike.
    function marketLayer() {
      if (kind === 'intro' || kind === 'winner') {
        const winner = kind === 'winner';
        // The overview frames the title inside the ring. Raise the close-up
        // so the winning window clears the footer in either aspect ratio.
        const y = winner ? dim(0.46, 0.40) : dim(0.57, 0.46);
        const scale = winner ? dim(1.18, 1.22) : dim(1.43, 1.02);
        plot(center, H * y, () =>
          art.marketCamera(report, true)(c, W * scale, H * scale, 1.45,
            { input: normal, preview: 'orbit' }, Number(winner), 1, 1));
      } else if (kind === 'return' && book.trade.length > 1) {
        plot(center, H * dim(0.77, 0.68), () =>
          plates.inside(c, W * 1.25, H * 0.64, book, normal, 1.5, 10, true, true));
      } else if (kind === 'volume') {
        plot(center, H * dim(0.455, 0.5), () =>
          plates.volume(c, W * dim(1.51, 1.24), H * dim(1.58, 1.33), book, normal, 1.54, 10, true, true));
      }
      const contrast = c.createLinearGradient(0, 0, 0, H);
      contrast.addColorStop(0, '#000e');
      contrast.addColorStop(0.085, '#000a');
      contrast.addColorStop(0.18, '#0000');
      contrast.addColorStop(0.84, '#0000');
      contrast.addColorStop(0.92, '#000b');
      contrast.addColorStop(0.96, '#000c');
      contrast.addColorStop(1, '#000f');
      box(0, 0, W, H, contrast);
    }
    function lockup() {
      const size = dim(26, 30), y = dim(63, 78);
      font(size, 400, -0.015);
      const offset = dim(441, 505);
      const room = content - offset;
      const left = center - (offset + Math.min(room, c.measureText(title).width)) / 2;
      const mutedInk = ink === white ? '#ffffff66' : '#0006';
      if (logo.naturalWidth && location.protocol !== 'file:') {
        c.drawImage(logo, left, dim(39, 50), dim(195, 224), dim(32, 37));
      } else text('Frontier Traders', left, y, size, ink, dim(195, 224), 450, 'left');
      for (const x of [dim(214, 246), dim(422, 484)])
        box(left + x, dim(42, 53), 1, dim(26, 31), mutedInk);
      text(edition, left + dim(233, 267), y, size, ink, dim(180, 206), 400, 'left');
      text(title, left + offset, y, size, mutedInk, room, 400, 'left');
      text('frontiertraders.com/wrapped', center, dim(585, 1298), dim(23, 27), ink, content, 400);
    }

    function sparkline(bars, x, y, w, h, active) {
      const prices = bars.map((bar) => bar.close);
      if (!prices.length) return;
      if (prices.length === 1) prices.push(prices[0]);
      const low = Math.min(...prices), delta = Math.max(...prices) - low;
      const r = dim(5, 7);
      const point = (i) => [
        r + i / (prices.length - 1) * (w - 2 * r),
        delta ? h - r - ((prices[i] - low) / delta) * (h - 2 * r) : h / 2,
      ];
      plot(x, y, () => {
        c.globalAlpha = active ? 1 : 0.35;
        c.lineWidth = dim(2, 2.5);
        c.lineJoin = 'round';
        c.strokeStyle = lime;
        c.beginPath();
        prices.forEach((_, i) => c.lineTo(...point(i)));
        c.stroke();
        for (const i of [0, prices.length - 1]) {
          c.strokeStyle = i ? lime : white;
          c.fillStyle = black;
          c.beginPath();
          c.arc(...point(i), r, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.beginPath();
          c.arc(...point(i), r * 0.36, 0, Math.PI * 2);
          c.fillStyle = c.strokeStyle;
          c.fill();
        }
      });
    }

    function trades() {
      const count = book.leaders.length;
      const step = dim(72, 150), start = dim(156, 262) + (5 - count) * step / 2;
      const left = dim(150, 70), right = W - left;
      title = hide ? 'My top trades' : 'My top ' + count + (count === 1 ? ' trade' : ' trades');
      book.leaders.forEach((t, i) => {
        const y = start + i * step, baseline = y + dim(45, 80);
        const active = i === trade;
        const color = active ? lime : white, secondary = active ? lime : '#ccc';
        box(left, y, right - left, 1, '#ffffff26');
        text(i + 1, left, baseline, dim(26, 36), secondary, 35, 400, 'left');
        text(t.pair, dim(196, 122), baseline, dim(30, 44), color, dim(234, 410), 450, 'left', -0.03);
        text(t.venue, dim(444, 122), baseline + dim(0, 46), dim(26, 30), secondary, dim(144, 410), 400, 'left');
        sparkline(book.bands[i], dim(604, 560), y + dim(12, 28), hide ? dim(446, 450) : dim(220, 230),
          dim(48, 92), active);
        if (!hide) text(profit(t), right, y + dim(45, 94), dim(30, 44), color, dim(207, 200), 450, 'right', -0.03);
        lines.push(t.pair + ' · ' + t.venue + (hide ? '' : ' · ' + profit(t)));
      });
      box(left, start + step * count, right - left, 1, '#ffffff26');
    }

    function locations() {
      title = 'Where I traded';
      const links = book.links;
      const focus = {
        input: { ...normal, turn: Math.PI * (0.72 - links[0].share) },
        venue, links, shares: links.map((_, i) => Number(i === venue)),
      };
      const portion = (row) => Math.round(100 * row.share) + '%';
      for (const row of links) lines.push(hide ? row.name : row.name + ' · ' + portion(row));
      if (view === 'bubbles') {
        const w = dim(600, 675), h = dim(390, 960);
        plot(center, dim(321, 685), () => {
          // The site's tangent layout is built for three exchanges. A grid
          // also handles a single venue or a very uneven volume split.
          const tangent = links.length === 3 && links.every((row) => row.share > 0.025);
          const cols = Math.min(links.length, Math.ceil(Math.sqrt(links.length * w / h)));
          const rows = Math.ceil(links.length / cols);
          const disks = tangent ? plates.bubbleLayout(w, h, links, true) : links.map((row, i) => ({
            x: w * ((i % cols) + 0.5) / cols,
            y: h * (Math.floor(i / cols) + 0.5) / rows,
            r: Math.min(w / cols, h / rows) * 0.47 * Math.max(0.48, Math.sqrt(row.share / links[0].share)),
          }));
          if (tangent) plates.bubbles(c, w, h, links, focus, 1, null, true);
          disks.forEach(({ x, y, r }, i) => {
            const cx = x - w / 2, cy = y - h / 2;
            if (!tangent) {
              c.fillStyle = venue === i ? lime : grey;
              c.beginPath();
              c.arc(cx, cy, r, 0, Math.PI * 2);
              c.fill();
            }
            const size = r * (hide ? dim(0.31, 0.29) : tall || r < 110 ? 0.205 : 0.153);
            text(links[i].name, cx, cy + (hide ? size * 0.34 : -r * 0.22), size, black, r * 1.26);
            if (!hide) text(portion(links[i]), cx, cy + r * 0.26, r * dim(0.51, 0.47), black, r * 1.27);
          });
        });
        return;
      }
      plot(center, dim(317, 674), () => {
        c.scale(1, dim(0.59, 1.26));
        art.venueDial(c, dim(900, 770), dim(900, 770), report, focus, 1);
      });
      const step = Math.min(dim(185, 76), dim(544, 268) / links.length);
      links.forEach((row, i) => {
        const col = venue === i ? lime : '#fffb';
        const offset = step * (i - (links.length - 1) / 2);
        if (tall) {
          const y = 654 + offset;
          text(row.name, hide ? center : 342, y, Math.min(hide ? 44 : 38, step * 0.72), col,
            hide ? 380 : 270, 400, hide ? 'center' : 'left');
          if (!hide) text(portion(row), 738, y, Math.min(40, step * 0.72), col, 110, 450, 'right');
        } else {
          text(row.name, center + offset, hide ? 330 : 296, hide ? 34 : 24, col, step - 12, 400);
          if (!hide) text(portion(row), center + offset, 362, 64, col, step - 12);
        }
      });
    }

    // Measure the actual glyphs (including $, commas and descenders) before
    // positioning the artwork. Both the still and the animation use this fit.
    function highlightLine(str, size, weight, width, height = Infinity) {
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      font(size, weight, -0.02);
      const metrics = c.measureText(str);
      const scale = Math.min(1, width / Math.max(1, metrics.width, metrics.actualBoundingBoxRight),
        height / Math.max(1, metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent));
      return {
        size: size * scale, width: metrics.width * scale,
        ascent: metrics.actualBoundingBoxAscent * scale, descent: metrics.actualBoundingBoxDescent * scale,
      };
    }

    function highlights() {
      title = 'My highlights';
      const total = book.leaders.reduce((sum, row) => sum + row.profit, 0);
      const values = {
        winner: hide ? top.pair : profit(top),
        return: hide ? best.pair : percent.format(best.change),
        ranking: hide ? book.leaders.slice(0, 3).map((t) => t.symbol).join(' · ') : profit({profit: total}),
        venues: venues[0][0],
        token: favorite[0],
        volume: hide ? 'Solana' : usd.format(volume),
        style: types[identity.match].name,
        crates: hide ? season.crates[tier] : season.crates.length + ' opened',
        rhythm: identity.title,
        leverage: hide ? 'Perps' : peakLeverage + 'x',
        rank: hide ? 'Ranked' : '#' + integer.format(season.rank),
      };
      const valueSizes = {
        winner: dim(61.6, 84), style: dim(61.6, 84), token: dim(52.8, 72),
        leverage: dim(45.76, 70.4), rank: dim(38.4, 52.8), crates: hide ? dim(48.4, 66) : dim(33.71, 44.87),
      };
      const colors = { winner: lime, token: grey, rank: grey, leverage: red };
      const cells = moving || gridState(selection.keys, format);
      const pad = dim(18, 24);
      for (const [key, cell] of Object.entries(cells)) {
        const { rect: [x, y, w, h], visibility, original, surface, landscape: side } = cell;
        const light = !!colors[key];
        const label = key === 'ranking' && !hide
          ? 'Top ' + book.leaders.length + (book.leaders.length === 1 ? ' trade' : ' trades')
          : key === 'crates' && hide ? 'Crate tier' : labels[key];
        const value = values[key];
        lines.push(label + ' · ' + value);
        compact.push(value);
        plot(x, y, () => {
          if (moving) {
            const scale = 1 - (1 - visibility) * (surface ? 0.04 : 0.14);
            c.globalAlpha = visibility;
            c.translate(w * (1 - scale) / 2, h * (1 - scale) / 2);
            c.scale(scale, scale);
          }
          c.beginPath();
          c.roundRect(0, 0, w, h, dim(12, 15));
          if (moving) {
            c.strokeStyle = black;
            c.lineWidth = 8;
            c.stroke();
            if (surface) {
              // Keep the tile lit as its label and artwork change hands.
              c.globalAlpha = 1;
              c.fillStyle = colors[surface.a] || '#0d0d0d';
              c.fill();
              c.globalAlpha = surface.mix;
              c.fillStyle = colors[surface.b] || '#0d0d0d';
              c.fill();
              c.globalAlpha = visibility;
            }
          }
          c.clip();
          const replace = (key === 'style' && image.style) || (key === 'crates' && image.crates) ||
            (key === 'token' && image.token);
          const labelY = dim(34, 43.4);
          const gap = dim(12, 16);
          const space = w - 2 * pad;
          const col = w * (copyWidth[key] || 1) - pad;
          const width = space + (col - space) * side;
          const max = key === 'venues' ? width + (w * 0.59 - width) * original : width + 2;
          const heading = highlightLine(label, dim(20, 26), 400, width);
          const labelEnd = labelY + heading.descent;
          const growth = (Math.min(1.65, h / dim(110, 175)) - 1) * (1 - original);
          const valueSize = (valueSizes[key] || dim(32, 44)) * (1 + growth);
          const result = highlightLine(value, valueSize, 450, max, h - pad - labelEnd - gap - 2);
          const base = Math.max(labelEnd + gap + result.ascent,
            h - Math.max(dim(24, 31), pad + result.descent));
          const valueTop = base - result.ascent;
          const copyEnd = pad + Math.max(heading.width, result.width);
          const cx = w * (0.5 + 0.25 * side);
          const liveWin = key === 'winner';
          if (!original || moving || replace || !image.background || liveWin) {
            box(0, 0, w, h, colors[key] || '#0d0d0d');
            if (liveWin) {
              plot(cx, h / 2, () => {
                c.scale(w * (1 - side * 0.42) / 800, h / 612);
                art.marketCamera(report, true)(c, 800, 612, 1.45, { input: normal, preview: 'winner' }, 1, 1, 1);
              });
            } else if (replace) {
              if (key === 'token') tokenIcon(cx, h * 0.46, Math.min(w, h) * 0.23);
              else if (key === 'crates') {
                c.globalCompositeOperation = 'lighten';
                // The visible stack occupies 84% × 60% of the render height.
                const top = (labelEnd + gap) * (1 - side);
                const bottom = (valueTop - gap) * (1 - side) + h * side;
                const height = Math.min(h * 1.24, w * 0.48) * side +
                  Math.max(0, Math.min((bottom - top) / 0.6, w)) * (1 - side);
                object(replace, cx - height * 0.012, (top + bottom) / 2 - height * 0.045, height);
                c.globalCompositeOperation = 'source-over';
              } else object(replace, cx, h / 2, Math.min(h, w * 0.88));
            } else if (image.background && key in copyWidth) {
              const [sx, sy, sw, sh] = frames[format][key];
              const custom = 1 - original;
              const scale = key === 'venues' ? w / sw : Math.min((1 + 0.2 * custom) * w / sw, (1 + 0.08 * custom) * h / sh);
              const dw = sw * scale, dh = sh * scale;
              const sol = key === 'token' && image.sol ? side : 0;
              if (sol < 1) {
                // Inset the crop to keep the original rounded corners out
                // of the resized tile. Blend the dark photographs at the edges.
                if (!light) c.globalCompositeOperation = 'lighten';
                const inset = 3 * custom;
                const centerX = key === 'venues' ? w / 2 : cx;
                c.drawImage(image.background, sx + inset, sy + inset, sw - 2 * inset, sh - 2 * inset, centerX - dw / 2,
                  key === 'venues' ? 0 : (h - dh) / 2, dw, dh);
                c.globalCompositeOperation = 'source-over';
              }
              if (sol > 0) {
                c.globalAlpha = visibility * sol;
                object(image.sol, cx, h / 2, Math.max(h, w * 0.46));
                c.globalAlpha = visibility;
              }
            }
          }
          // Keep a clear band for type on the original sheet as well as
          // in custom layouts. Overlap the two masks during a crop change.
          const color = colors[key] || '#0d0d0d';
          const column = key === 'venues' ? side + original : side;
          if (column < 1 && key in copyWidth) {
            const shade = c.createLinearGradient(0, 0, 0, h);
            const fade = Math.min((valueTop - labelEnd) * 0.4, h * 0.14);
            shade.addColorStop(labelEnd / h, color + (key === 'style' ? '38' : 'ea'));
            shade.addColorStop((labelEnd + fade) / h, color + '00');
            shade.addColorStop((valueTop - fade) / h, color + '00');
            shade.addColorStop(valueTop / h, color + 'fa');
            c.globalAlpha = visibility * Math.min(1, 2 * (1 - column));
            box(0, 0, w, h, shade);
          }
          if (column > 0) {
            const shade = c.createLinearGradient(copyEnd, 0, copyEnd + w * 0.13, 0);
            shade.addColorStop(0, color);
            shade.addColorStop(1, color + '00');
            c.globalAlpha = visibility * Math.min(1, 2 * column);
            box(0, 0, w, h, shade);
          }
          c.globalAlpha = visibility * textOpacity;
          text(label, pad, labelY, heading.size, light ? '#0009' : muted, width, 400, 'left', -0.02);
          text(value, pad - 1, base, result.size, light ? black : key === 'return' ? lime : white, max, 450, 'left', -0.02);
        });
      }
    }

    c.save();
    c.beginPath();
    c.roundRect(0, 0, W, H, 40);
    c.clip();
    box(0, 0, W, H, bg);
    if (!moving && image.background && (kind !== 'recap' || selection.keys.size === presets.All.length))
      c.drawImage(image.background, 0, 0, W, H);
    if (!image.background && marketScenes.includes(kind)) marketLayer();
    switch (kind) {
      case 'intro': {
        title = 'My 2026 on Solana';
        const wins = lots.filter((t) => t.profit > 0).length;
        c.globalCompositeOperation = 'difference';
        headline(hide ? 'My year,' : integer.format(lots.length) + (lots.length === 1 ? ' trade,' : ' trades,'),
          dim(309, 665), dim(124, 184), white);
        headline(hide ? 'traded.' : integer.format(wins) + (wins === 1 ? ' win' : ' wins'),
          dim(421.8, 831.8), dim(124, 184));
        break;
      }
      case 'winner':
      case 'return': {
        const winner = kind === 'winner';
        const row = winner ? top : best;
        title = winner ? 'My biggest win' : 'My biggest return';
        const daysHeld = row.end - row.start;
        const info = winner ? row.venue + ' · ' + date(row.start) + ' – ' + date(row.end)
          : (1 + row.change).toFixed(1) + '× in ' + daysHeld + (daysHeld === 1 ? ' day' : ' days');
        c.globalCompositeOperation = 'difference';
        headline(hide ? row.pair : winner ? profit(row) : percent.format(row.change), dim(243.5, winner ? 469.7 : 372), dim(140, 204));
        note(hide ? row.venue : row.pair + ' · ' + info, dim(298.5, winner ? 553.1 : 455));
        break;
      }
      case 'style':
        title = type === identity.match ? 'My trader type' : 'Frontier archetype';
        object(image.style, center, dim(329, 666), dim(554, 1010));
        if (tall) {
          const shade = c.createLinearGradient(0, 0, 0, H);
          shade.addColorStop(0, '#000c');
          shade.addColorStop(0.11, '#0000');
          shade.addColorStop(0.35, '#0000');
          shade.addColorStop(0.54, '#0008');
          shade.addColorStop(0.74, '#0000');
          box(0, 0, W, H, shade);
        }
        headline(types[type].name, dim(413.5, 705), dim(140, 186.25), white, dim(1080, 942));
        note(habits[type], dim(468.5, 787));
        break;
      case 'crates': {
        title = 'My Frontier crates';
        const start = tier - tier % 2;
        object(image.crates, center, dim(364, 738), dim(445, 813));
        headline(season.crates.slice(start, start + 2).join(' & '), dim(185, 326), dim(100, 160), white);
        if (tall) note(hide ? 'Season rewards' : season.crates.length + ' opened in Season 1', 1196);
        break;
      }
      case 'ranking':
        trades();
        break;
      case 'venues':
        locations();
        break;
      case 'token':
        title = 'Most traded token';
        if (image.emblem) c.drawImage(image.emblem, 0, 0, W, H);
        if (image.token) {
          c.globalAlpha = 0.32;
          tokenIcon(center, dim(307, 640), dim(205, 390));
          c.globalAlpha = 1;
        }
        c.globalCompositeOperation = 'difference';
        headline(favorite[0], dim(399, 784), dim(260, 360), white);
        c.globalCompositeOperation = 'source-over';
        note(hide ? 'My go-to on Solana' : favorite[1] + ' of my ' + lots.length + ' trades',
          dim(461, 858), dim(32, 48), black);
        break;
      case 'volume':
        title = hide ? 'My spot trading' : 'My Solana spot volume';
        c.globalCompositeOperation = 'difference';
        headline(hide ? 'Solana' : usd.format(volume), dim(343.5, 713.7), dim(140, 204));
        note(hide ? venues.map(([name]) => name).join(' · ')
          : 'Across ' + venues.length + (venues.length === 1 ? ' venue' : ' venues') + ' on Solana', dim(398.5, 797.1));
        break;
      case 'rhythm': {
        title = 'My trading rhythm';
        const count = identity.week[day], weekday = days[day] + 's';
        plot(center, dim(409, 859), () => {
          c.scale(1, dim(0.65, 1.5));
          plates.week(c, W, H, book, day, normal, true, true);
        });
        headline(identity.rhythms[day].name, dim(259, 545), dim(118, 140));
        note(hide ? (day === identity.peak ? 'Most active on ' : '') + weekday
          : weekday + ' · ' + count + (count === 1 ? ' entry' : ' entries') +
            ' · ' + Math.round(count / Math.max(1, lots.length) * 100) + '% of trades', dim(500, 1010));
        break;
      }
      case 'leverage': {
        title = 'Peak leverage';
        if (!image.background) {
          c.fillStyle = black;
          c.beginPath();
          c.roundRect(dim(146, 48), dim(89, 190), dim(908, 984), dim(438, 939), dim(18, 38));
          c.fill();
        }
        // The hidden version retains only the neutral reference scale.
        if (!hide) {
          const ticks = [0, 5, 10, 25, 50, 100, 250, 500];
          const progress = plates.leveragePosition(plates.leverageDuration, peakLeverage);
          const x = dim(383, 186), y = dim(174, 374), step = (W - 2 * x) / (ticks.length - 1);
          const end = x + progress * step;
          const arrow = dim(7, 11);
          box(x - step, y - dim(50, 90), W - 2 * x + step * 2, dim(65, 120), black);
          ticks.forEach((n, i) => text(n + 'x', x + step * i, dim(155, 340), dim(18, 31),
            i <= progress ? red : '#999', step - 6));
          box(x, y - 1, W - 2 * x, 2, '#f22d4544');
          if (progress > 0) {
            box(x, y - arrow / 5, Math.max(0, end - x - arrow * 0.65), arrow * 0.4, red);
            c.fillStyle = red;
            c.beginPath();
            c.moveTo(end - arrow * 0.8, y - arrow);
            c.lineTo(end + arrow * 0.8, y);
            c.lineTo(end - arrow * 0.8, y + arrow);
            c.fill();
          }
        }
        headline(hide ? 'Perps' : peakLeverage + 'x', hide ? dim(385, 800) : dim(410, 850),
          hide ? dim(150, 230) : dim(220, 262.47), red, dim(810, 906), -0.02);
        break;
      }
      case 'rank': {
        title = hide ? 'My Frontier season' : 'My Frontier PnL rank';
        if (!image.background) box(60, 100, W - 120, H - 200, black);
        if (!hide) plot(center, 0, () =>
          plates.rankScale(c, dim(386, 419), dim(155, 381), dim(438, 720), season, 1, 1));
        headline(hide ? 'Ranked' : '#' + integer.format(season.rank), dim(373, 742.8), dim(150, 210), lime, dim(816, 900));
        note(hide ? 'On the PnL leaderboard' : 'Top ' + Math.ceil(100 * season.rank / season.field) +
          '% of ' + integer.format(season.field) + ' traders', dim(428, 826.2));
        break;
      }
      case 'recap':
        highlights();
        break;
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = textOpacity;
    lockup();
    c.restore();
    lines.splice(1, 0, title);
    const caption = lines.join('\n');
    const post = caption.length <= 235 ? caption : kind === 'recap' && compact.join('\n').length <= 235
      ? compact.join('\n') : lines.slice(0, 2).join('\n');
    return { caption, post };
  }

  function create(stage, report, studio, controls, fmt) {
    const ui = window.FTComponents;
    const dialog = document.createElement('dialog');
    dialog.className = 'share-preview ft-overlay';
    dialog.setAttribute('aria-labelledby', 'share-title');
    dialog.innerHTML = `
      ${ui.dialogBrand()}
      <div class="share-box ft-dialog-content">
        <div class="share-panel ft-sheet">
          <div class="share-head">
            <h2 id="share-title" tabindex="-1" autofocus>Share preview</h2>
            <button type="button" class="share-zoom" aria-controls="share-image" aria-expanded="false">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
                <circle cx="6.75" cy="6.75" r="5.25"/><path d="m10.5 10.5 4 4M4 6.75h5.5"/><path d="M6.75 4v5.5"/>
              </svg>
              <span>Zoom</span>
            </button>
            ${ui.closeButton('Close preview')}
          </div>
          <div class="share-placeholder" id="share-image">
            <canvas role="img" hidden></canvas>
            <span role="status">Preparing card…</span>
          </div>
          <div class="share-options">
            <label class="share-toggle"><input type="checkbox" role="switch" checked>Hide numbers</label>
            <div class="share-formats ft-segments" role="group" aria-label="PNG dimensions">
              ${Object.entries(sizes).map(([format, size]) =>
                `<button type="button" data-format="${format}" aria-pressed="${format === 'wide'}"
                  aria-label="${format === 'wide' ? 'Landscape' : 'Portrait'} PNG, ${size.join(' by ')} pixels">
                  <i aria-hidden="true"></i>${size.join(' × ')}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="share-picker ft-sheet" hidden>
          <div class="share-picker-head">
            <span>Highlights</span><span class="share-count" aria-live="polite"></span>
          </div>
          <div class="share-presets ft-segments" role="group" aria-label="Highlight presets">
            ${Object.keys(presets)
              .map((key) => `<button type="button" data-preset="${key}">${key}</button>`)
              .join('')}
          </div>
          <div id="share-fields" role="group" aria-label="Choose highlights">
            ${Object.entries(labels)
              .map(
                ([key, name]) =>
                  `<button type="button" data-block="${key}"><span>${name}</span><i aria-hidden="true"></i></button>`,
              )
              .join('')}
          </div>
        </div>
        <div class="share-buttons">
          ${ui.button('Download PNG', 'tertiary', { arrow: false })}
          ${ui.button('Share on X', 'secondary', { link: true, arrow: false })}
        </div>
      </div>`;
    stage.append(dialog);
    const q = (selector) => dialog.querySelector(selector);
    const link = q('a'),
      download = q('.share-buttons button'),
      toggle = q('input'),
      status = q('[role=status]');
    const canvas = q('canvas'),
      ctx = canvas.getContext('2d');
    link.title = 'Opens a draft on X. Attach the downloaded PNG to your post.';
    const darkLogo = new Image();
    darkLogo.src = '../../assets/chosen/ui-lockup-black.svg';
    let current = null;

    const picker = q('.share-picker');
    const zoom = q('.share-zoom');
    const viewport = q('.share-placeholder');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let resize, outgoing, reveal, reflow;
    function stopGrid() {
      if (!reflow) return;
      cancelAnimationFrame(reflow.frame);
      reflow.layer.remove();
      reflow = null;
    }
    function clearLayers() {
      stopGrid();
      outgoing?.remove();
      outgoing = null;
      reveal?.cancel();
      reveal = null;
    }
    function finishResize() {
      if (resize) {
        resize.onfinish = null;
        resize.cancel();
      }
      resize = null;
      clearLayers();
    }
    // Measure the live grid at both ends. Only the preview changes dimensions,
    // so the heading, controls, and Highlights list keep their natural size.
    function previewBounds() {
      const { width, height, borderRadius } = getComputedStyle(viewport);
      return { width, height, borderRadius };
    }
    function layerState(layer) {
      const { opacity, filter } = getComputedStyle(layer);
      return { opacity, filter };
    }
    function previewFrame() {
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      const context = copy.getContext('2d');
      context.drawImage(canvas, 0, 0);
      if (reflow) {
        context.globalAlpha = Number(reflow.layer.style.opacity);
        context.drawImage(reflow.layer, 0, 0);
      }
      return copy;
    }
    function resizePreview(tall, paperColor) {
      // A second click reverses the transition from the current frame.
      const from = previewBounds();
      const blurred = { opacity: 0, filter: 'blur(3px)' };
      const previous = layerState(canvas);
      const next = outgoing ? layerState(outgoing) : blurred;
      const frame = previewFrame();
      finishResize();
      // Keep an inert copy of the outgoing composition during the crop change.
      // The real canvas always has the exact resolution used by Download.
      outgoing = frame;
      outgoing.setAttribute('aria-hidden', 'true');
      canvas.after(outgoing);
      dialog.classList.toggle('share-portrait', tall);
      const to = previewBounds();
      resize = viewport.animate(
        [{ ...from, backgroundColor: paperColor }, { ...to, backgroundColor: paperColor }],
        { duration: 510, easing: 'cubic-bezier(.32,.04,.18,1)' },
      );
      outgoing.animate([previous, blurred], { duration: 210, easing: 'ease-in-out', fill: 'forwards' });
      reveal = canvas.animate(
        [next, { opacity: 1, filter: 'none' }],
        { duration: 320, delay: 100, easing: 'ease-out', fill: 'backwards' },
      );
      resize.onfinish = finishResize;
    }

    // Animate on a temporary surface. Download, the accessible caption and
    // the X draft all refer to the fully composed destination throughout.
    function moveGrid(request, next, image, single, aspect) {
      const from = reflow?.cells || request.cells;
      const interpolate = gridTransition(from, next, aspect);
      const layer = reflow?.layer || document.createElement('canvas');
      if (reflow) cancelAnimationFrame(reflow.frame);
      else {
        layer.width = canvas.width;
        layer.height = canvas.height;
        layer.setAttribute('aria-hidden', 'true');
        canvas.after(layer);
      }
      const context = layer.getContext('2d');
      // Blend from the full single-moment poster, or briefly preserve the
      // visible artwork on interrupted clicks while rerouting the tiles.
      const fromPoster = !!request.single;
      const handoff = fromPoster ? 0.26 : reflow ? 0.1 : 0;
      const poster = handoff && previewFrame();
      const graphics = { ...(reflow?.graphics || request.graphics) };
      if (!single) {
        for (const [key, value] of Object.entries(image)) if (value) graphics[key] = value;
      }
      const motion = reflow = { layer, graphics, cells: from };
      const start = performance.now();
      const logo = q('.ft-dialog-brand');
      const tick = (now) => {
        const t = Math.max(0, now - start) / 540;
        if (t >= 1 || reduced.matches || !dialog.open) return stopGrid();
        motion.cells = interpolate(t);
        context.clearRect(0, 0, layer.width, layer.height);
        // A single selection has its own poster and lockup. Finish fading
        // one set of captions before the other can become visible.
        const textOpacity = single ? 1 - window.FTMotion.travel((t - 0.34) / 0.22)
          : fromPoster ? window.FTMotion.travel((t - handoff) / 0.22) : 1;
        compose(context, report, studio.book, request.selection, fmt, logo, graphics,
          toggle.checked, aspect, motion.cells, textOpacity);
        if (t < handoff) {
          context.globalAlpha = 1 - window.FTMotion.settle(t / handoff);
          context.drawImage(poster, 0, 0);
          context.globalAlpha = 1;
        }
        layer.style.opacity = single ? 1 - window.FTMotion.settle((t - 0.56) / 0.44) : 1;
        motion.frame = requestAnimationFrame(tick);
      };
      tick(start);
    }

    // Inspect the very same canvas that is downloaded. Only its CSS size
    // changes. Keep the tapped tile in view when opening a wide card.
    function inspect(open, x = 0, y = 0) {
      finishResize();
      dialog.classList.toggle('inspecting', open);
      zoom.setAttribute('aria-expanded', open);
      zoom.querySelector('span').textContent = open ? 'Fit' : 'Zoom';
      viewport.tabIndex = open ? 0 : -1;
      if (open) {
        viewport.scrollLeft = x * canvas.clientWidth - viewport.clientWidth / 2;
        viewport.scrollTop = y * canvas.clientHeight - viewport.clientHeight / 2;
      }
    }
    zoom.onclick = () => inspect(!dialog.classList.contains('inspecting'));
    canvas.onclick = (event) => {
      if (zoom.disabled || !zoom.offsetWidth) return;
      const bounds = canvas.getBoundingClientRect();
      inspect(
        !dialog.classList.contains('inspecting'),
        (event.clientX - bounds.left) / bounds.width,
        (event.clientY - bounds.top) / bounds.height,
      );
    };
    dialog.oncancel = (event) => {
      if (!dialog.classList.contains('inspecting')) return;
      event.preventDefault();
      inspect(false);
      zoom.focus({ preventScroll: true });
    };
    const popup = ui.modal(dialog);
    const keys = new Set(presets.All);
    let preset = 'All';
    function updatePicker() {
      q('.share-count').textContent = keys.size + ' / ' + presets.All.length;
      preset = Object.keys(presets).find(
        (k) => presets[k].length === keys.size && presets[k].every((key) => keys.has(key)),
      );
      for (const option of picker.querySelectorAll('[data-preset]'))
        option.setAttribute('aria-pressed', option.dataset.preset === preset);
      for (const field of picker.querySelectorAll('[data-block]')) {
        const on = keys.has(field.dataset.block);
        field.setAttribute('aria-pressed', on);
        field.setAttribute('aria-disabled', on && keys.size === 1);
      }
    }
    picker.onclick = (e) => {
      const button = e.target.closest('button');
      if (!button || button.getAttribute('aria-disabled') === 'true') return;
      const { block, preset: choice } = button.dataset;
      if (choice) {
        if (choice === preset) return;
        keys.clear();
        presets[choice].forEach((key) => keys.add(key));
      } else if (keys.has(block)) keys.delete(block);
      else keys.add(block);
      updatePicker();
      paint('grid');
    };
    updatePicker();

    let format = 'wide';
    let version = 0;
    const formats = q('.share-formats');
    formats.onclick = (event) => {
      const option = event.target.closest('[data-format]');
      if (!option || option.dataset.format === format) return;
      format = option.dataset.format;
      for (const item of formats.children)
        item.setAttribute('aria-pressed', item === option);
      paint('format');
    };

    async function paint(change) {
      const request = current;
      if (!request) return;
      const job = ++version;
      const { selection, posters } = request;
      const single = selection.kind === 'recap' && keys.size === 1 ? keys.values().next().value : null;
      const options = single
        ? { ...selection, kind: single, type: report.identity.match, day: report.identity.peak }
        : selection;
      const logo = paper[options.kind] ? darkLogo : q('.ft-dialog-brand');
      const poster = (key) => {
        const size = key === 'token' ? sizes[format] : null;
        const id = size ? key + format : key;
        if (!posters.has(id)) posters.set(id, studio.poster(key, size));
        return posters.get(id);
      };
      const tall = format === 'tall';
      const switchFormat = tall !== dialog.classList.contains('share-portrait');
      const cells = selection.kind === 'recap' ? gridState(keys, format) : null;
      // A privacy change never retains either layer of the previous preview.
      const retain = !!change && !canvas.hidden && !reduced.matches;
      if (!retain) {
        clearLayers();
        dialog.classList.toggle('share-portrait', tall);
        canvas.hidden = true;
      }
      canvas.removeAttribute('aria-label');
      zoom.disabled = download.disabled = true;
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      status.textContent = 'Preparing card…';
      status.hidden = retain;
      try {
        const [image] = await Promise.all([
          artwork(options, report, format, poster),
          document.fonts.ready,
          logo.decode().catch(() => {}),
        ]);
        if (!popup.active || current !== request || job !== version) return;
        if (retain && switchFormat) resizePreview(tall, paper[options.kind] || black);
        else if (retain && change === 'grid' && request.cells) {
          if (resize) finishResize();
          moveGrid(request, cells, image, single, format);
        }
        request.cells = cells;
        request.single = single;
        request.graphics = single ? null : image;
        [canvas.width, canvas.height] = sizes[format];
        const { caption, post } = compose(ctx, report, studio.book, options, fmt, logo, image, toggle.checked, format);
        canvas.setAttribute('aria-label', caption);
        const intent = new URL('https://twitter.com/intent/tweet');
        intent.searchParams.set('text', post + '\n@joinfrontier');
        intent.searchParams.set('url', 'https://www.frontiertraders.com/wrapped');
        link.href = intent.href;
        status.hidden = true;
        canvas.hidden = false;
        // The initial artwork can arrive well after the panel on a cold load.
        // Later privacy or format changes should replace the pixels immediately.
        if (!request.shown && !reduced.matches)
          reveal = canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
        request.shown = true;
        zoom.disabled = download.disabled = false;
        link.removeAttribute('aria-disabled');
      } catch (error) {
        if (!popup.active || current !== request || job !== version) return;
        console.error(error);
        finishResize();
        canvas.hidden = true;
        status.hidden = false;
        status.textContent = 'Couldn’t prepare the card. Close and try again.';
      }
    }
    toggle.onchange = () => paint();
    dialog.onclose = () => {
      if (dialog.open) return;
      inspect(false);
      current = null;
      link.removeAttribute('href');
      canvas.removeAttribute('aria-label');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    download.onclick = () => {
      const a = document.createElement('a');
      const { kind, view } = current.selection;
      const name =
        kind === 'venues' ? view : kind === 'recap' ? 'recap-' + (preset || 'custom').toLowerCase() : kind;
      a.download = 'frontier-wrapped-' + (report.demoArtwork ? 'demo-' : '') + name + (toggle.checked ? '-private-' : '-') + sizes[format].join('x') + '.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    return ({ kind }) => {
      const { type, day, trade = 0, tier, venue = 0, view = 'ring' } = controls;
      const selection = { kind, type, day, trade, tier, venue, view, keys };
      picker.hidden = kind !== 'recap';
      dialog.classList.toggle('sharing-recap', !picker.hidden);
      current = { selection, posters: new Map() };
      popup.open();
      paint();
    };
  }
  return { create };
})();
