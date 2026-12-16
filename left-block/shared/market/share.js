// One OG-sized canvas is both the preview and the download. Only public
// chapter data reaches the composer. It has no access to the wallet form.
window.FTShare = (() => {
  'use strict';
  const W = 1200,
    H = 630,
    edge = 46;
  const black = '#000000',
    white = '#fff',
    lime = '#bbff3d',
    grey = '#dcdcdd',
    red = '#f52a43';
  const paper = { winner: lime, token: grey, leverage: red, rank: grey };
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

  function chevrons(c) {
    for (let i = 0; i < 29; i++) {
      const x = -(i * 11 + 0.25 * i * i),
        stroke = Math.max(1, 38 - i * 4.15);
      c.fillStyle = black;
      c.globalAlpha = Math.max(0.1, 1 - i / 27);
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x - 360, -360);
      c.lineTo(x - 360 - stroke, -360);
      c.lineTo(x - stroke, 0);
      c.lineTo(x - 360 - stroke, 360);
      c.lineTo(x - 360, 360);
      c.fill();
    }
  }

  // Orthographic projection of an engraved Frontier medal. The grooves
  // follow the edge of the disc, with one bright cut for each percentile.
  function medal(c, x, y, radius, percentile) {
    const tau = Math.PI * 2;
    c.save();
    c.translate(x, y);
    c.rotate(0.45);
    c.scale((radius / 300) * 0.8, radius / 300);
    const paint = (g, stops) => {
      stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
      return g;
    };
    const metal = paint(c.createLinearGradient(-170, -200, 160, 245), [
      '#767779',
      '#fafafa',
      '#a2a3a4',
      '#535457',
      '#ececed',
      '#a5a6a7',
      '#fff',
    ]);
    const reflection = paint(c.createLinearGradient(0, -300, 0, 300), [
      '#151516',
      '#828383',
      '#242426',
      '#070708',
      '#39393a',
      '#ccccce',
      '#585858',
      '#161616',
      '#000',
    ]);
    const disc = (r, fill, dx = 0) => {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(dx, 0, r, 0, tau);
      c.fill();
    };
    const depth = 52;
    disc(300, '#000', depth);
    for (let i = depth - 2; i >= 0; i -= 2) disc(299, reflection, i);
    for (let i = -90; i <= 90; i++) {
      const a = (i * tau) / 360;
      c.fillStyle = i % 5 ? '#0009' : '#000e';
      c.fillRect(300 * Math.cos(a) + 2, 300 * Math.sin(a), depth - 6, Math.cos(a) * 2.4);
    }
    disc(300, metal);
    disc(296, black);
    disc(290, metal);
    disc(288, '#111112');
    for (let i = 0; i < 100; i++) {
      c.save();
      c.rotate((i * tau) / 100);
      c.fillStyle = i < percentile ? lime : metal;
      c.fillRect(-4, -282, 8, i % 10 ? 29 : 40);
      c.fillRect(6, -282, 1, 17);
      c.restore();
    }
    disc(232, metal);
    disc(230, black);
    disc(219, metal);
    disc(215, '#070707');
    const face = paint(c.createLinearGradient(-95, -212, 94, 212), [
      '#101011',
      '#39393b',
      '#111112',
      '#070707',
      '#212123',
    ]);
    disc(211, face);
    c.lineWidth = 0.9;
    c.strokeStyle = '#ffffff15';
    for (let r = 16; r < 210; r += 3) {
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.stroke();
    }
    // Use the same proportions as the five bars of the FT lockup.
    const stamp = new Path2D(
      'M16.494 24H14.25V13.286H16.494Z M2.245 17.193H0V4.237H2.245Z M13.537 11.23H4.65V8.987H13.537Z M26.087 11.23H17.207V8.987H26.087Z M14.359 2.243H3.638V0H14.359Z',
    );
    c.save();
    c.scale(11.8, 11.8);
    c.translate(-12.85, -11.4);
    c.fillStyle = black;
    c.fill(stamp);
    c.translate(-1.15, 0);
    c.fillStyle = paint(c.createLinearGradient(4, 1, 20, 22), ['#aaa', '#fff', '#c8c8c8', '#fff']);
    c.fill(stamp);
    c.restore();
    c.restore();
  }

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
    if (count === presets.All.length)
      return [
        ['winner', 0, 0, 2, 2],
        ['return', 2, 0, 2, 1],
        ['ranking', 2, 1, 2, 1],
        ['style', 4, 0, 2, 2],
        ['token', 0, 2, 1, 2],
        ['volume', 1, 2, 2, 1],
        ['rhythm', 1, 3, 2, 1],
        ['venues', 3, 2, 2, 1],
        ['leverage', 3, 3, 1, 1],
        ['rank', 4, 3, 1, 1],
        ['crates', 5, 2, 1, 2],
      ];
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

  function compose(c, report, book, selection, fmt, logo, image, hide) {
    const { kind, type, trade, day, tier, view, venue } = selection;
    const { profit, date, percent, usd, integer } = fmt;
    const { top, best, identity, favorite, season, lots, venues, volume, peakLeverage } = report;
    const match = types[identity.match].name;
    const bg = paper[kind] || black;
    const ink = bg === black ? white : black;
    const accent = bg === black ? lime : black;
    const muted = bg === black ? '#bdbdbd' : '#000b';
    const edition = 'Wrapped 2026';
    const lines = ['Frontier ' + edition + ' · Demo'];
    const compact = [lines[0]];
    const share = (...rows) => lines.push(...rows);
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
    function text(
      str,
      x,
      y,
      size,
      color = ink,
      width = W - 2 * edge,
      weight = 450,
      align = 'left',
      tracking = size >= 60 ? -0.035 : -0.015,
    ) {
      c.textAlign = align;
      c.textBaseline = 'alphabetic';
      c.fillStyle = color;
      const set = (s) => {
        c.font = weight + ' ' + s + 'px "ABC Schengen A", sans-serif';
        c.letterSpacing = tracking * s + 'px';
      };
      set(size);
      const measured = c.measureText(str).width;
      if (measured > width) set((size * width) / measured);
      c.fillText(str, x, y, width);
    }
    // Fade the outer structures under the words, keeping the subject crisp.
    function veil(start, end, color = bg) {
      const shade = c.createLinearGradient(start, 0, end, 0);
      shade.addColorStop(0, color);
      shade.addColorStop(1, color + '00');
      box(0, 0, end, H, shade);
    }
    function object(x, y, height, bitmap = image) {
      if (!bitmap) {
        // Offline browsers without a GPU cannot export local bitmap files.
        plot(x, y, () =>
          art.marketCamera(report, true)(c, 890, 820, 1, { input: normal, preview: 'orbit' }, 0, 1, 1),
        );
        return;
      }
      const width = (height * bitmap.width) / bitmap.height;
      c.drawImage(bitmap, x - width / 2, y - height / 2, width, height);
    }
    function hero(x, y, w, h, winner = false) {
      plot(x, y, () =>
        art.marketCamera(report, true)(
          c,
          w,
          h,
          1.45,
          { input: normal, preview: winner ? 'winner' : 'orbit' },
          Number(winner),
          1,
          1,
        ),
      );
    }
    const title = (str, y = 218) => text(str, edge, y, 38, ink, 560);
    const note = (str, y = 433, width = 560) => text(str, edge, y, 30, muted, width, 400);
    const large = (str, y = 373, size = 142, width = 610) => text(str, edge - 5, y, size, accent, width);
    const field = Math.ceil((100 * season.rank) / season.field);
    const winners = lots.filter((t) => t.profit > 0).length;
    const side = (t) => t.pair + ' · ' + t.venue;

    c.clearRect(0, 0, W, H);
    c.save();
    c.beginPath();
    c.roundRect(0, 0, W, H, 40);
    c.clip();
    box(0, 0, W, H, bg);
    switch (kind) {
      case 'intro': {
        plot(968, 313, () => {
          c.rotate(-0.31);
          hero(0, 0, 748, 608);
        });
        veil(560, 695);
        const a = hide ? 'My year,' : lots.length + ' trades,';
        const b = hide ? 'traded.' : winners + ' wins';
        text(a, edge - 4, 298, 134, white, 552);
        text(b, edge - 4, 421, 134, lime, 550);
        note('On Solana', 485);
        share(hide ? 'My year trading on Solana.' : a + ' ' + b + ' on Solana');
        break;
      }
      case 'winner': {
        plot(682, 461, () => {
          c.rotate(-0.38);
          hero(0, 0, 1290, 750, true);
        });
        veil(405, 717);
        const wash = c.createLinearGradient(775, 64, 905, 246);
        wash.addColorStop(0, lime);
        wash.addColorStop(1, lime + '00');
        box(0, 0, W, H, wash);
        title('My biggest win', 166);
        large(hide ? top.pair : profit(top), 316, 150, 739);
        const detail = hide ? top.venue : side(top) + ' · ' + date(top.start) + ' – ' + date(top.end);
        note(detail, 377, 640);
        share('My biggest win', hide ? side(top) : profit(top) + ' · ' + side(top));
        break;
      }
      case 'style': {
        const group = [1, 7, 8].includes(type);
        object(group ? 860 : 876, 329, group ? 620 : 724);
        veil(463, 678);
        const mine = type === identity.match;
        const label = mine ? 'My trader type' : 'Frontier archetype';
        const name = types[type].name;
        const habit = hide || !mine ? habits[type] : identity.evidence[0] + ' · ' + identity.evidence[1];
        title(label, 240);
        large(name, 361, 119, group ? 541 : 567);
        note(habit, 421, 556);
        share(label + ' · ' + name, habit);
        break;
      }
      case 'crates': {
        object(871, tier % 2 ? 316 : 291, 665);
        veil(355, 681);
        const i = tier - (tier % 2);
        const pair = season.crates.slice(i, i + 2);
        title('My Frontier crates', 171);
        text(pair[0] + ' &', edge - 4, 291, 121, white, 538);
        large(pair[1], 400, 121, 542);
        const summary = hide ? 'Season rewards' : season.crates.length + ' opened in Season 1';
        note(summary, 466);
        share('My Frontier crates · ' + pair.join(' & '), summary);
        break;
      }
      case 'ranking': {
        const label = hide ? 'My top trades' : 'My top 5 trades';
        text(label, edge - 2, 159, 68, white, 685);
        share(label);
        const right = W - edge;
        const venueX = hide ? 428 : 365;
        const chartX = hide ? 691 : 571;
        const chartEnd = hide ? right - 10 : 915;
        const header = (name, x, align = 'left') => text(name, x, 213, 24, '#a6a6a6', 260, 400, align);
        header('Pair', edge);
        header('Venue', venueX);
        header('Entry to exit', chartX);
        if (!hide) header('Realized PnL', right, 'right');
        // A row uses precisely the candles of its own holding period.
        book.leaders.forEach((t, i) => {
          const y = 259 + i * 62;
          const active = i === trade;
          const color = active ? lime : white;
          box(edge, y - 31, W - 2 * edge, 1, '#ffffff36');
          text(t.pair, edge, y + 12, 36, color, venueX - edge - 20);
          text(t.venue, venueX, y + 11, 32, active ? lime : '#ccc', chartX - venueX - 16, 400);
          if (!hide) text(profit(t), right, y + 12, 36, color, right - chartEnd - 26, 450, 'right');
          const bars = book.bands[i];
          const step = (chartEnd - chartX) / bars.length;
          const width = Math.min(9, step * 0.71);
          const shade = active ? '#729627' : '#797979';
          bars.forEach(({ o, h, l, p }, j) => {
            const x = chartX + (j + 0.5) * step;
            const v = (d) => y + 19 - d * 39;
            const col = p >= o ? color : shade;
            box(x - 0.6, v(h), 1.2, Math.max(1, v(l) - v(h)), col);
            box(x - width / 2, v(Math.max(o, p)), width, Math.max(2, Math.abs(p - o) * 39), col);
          });
          share(side(t) + (hide ? '' : ' · ' + profit(t)));
        });
        break;
      }
      case 'return': {
        plot(625, 387, () =>
          plates.inside(c, 1370, 540, book, { ...normal, turn: -0.3 }, 1.5, 10, true, true),
        );
        veil(285, 654);
        title('My biggest return', 187);
        large(hide ? best.pair : percent.format(best.change), 320, 131, 601);
        const detail = hide ? best.venue : best.pair + ' · ' + (best.end - best.start) + ' days';
        note(detail, 385);
        share('My biggest return', hide ? side(best) : percent.format(best.change) + ' · ' + detail);
        break;
      }
      case 'venues': {
        const bubbles = view === 'bubbles';
        const focus = {
          input: { ...normal, turn: 0.14 },
          venue,
          shares: venues.map((_, i) => Number(i === venue)),
          links: book.links,
        };
        share('Where I traded');
        if (bubbles) {
          const w = 641,
            h = 522;
          plot(852, 315, () => {
            plates.bubbles(c, w, h, book.links, focus, 1, null, true);
            plates.bubbleLayout(w, h, book.links, true).forEach(({ x, y, r }, i) => {
              const { name, share: portion } = book.links[i];
              const cx = x - w / 2,
                cy = y - h / 2;
              const size = Math.min(r * 0.26, 54);
              text(name, cx, cy + (hide ? size * 0.34 : -r * 0.14), size, black, r * 1.25, 450, 'center');
              if (!hide)
                text(
                  Math.round(portion * 100) + '%',
                  cx,
                  cy + r * 0.3,
                  r * 0.47,
                  black,
                  r * 1.3,
                  450,
                  'center',
                );
            });
          });
          title('Where I traded', 230);
          large(hide ? 'Solana' : usd.format(volume), 351, 132, 456);
          note(hide ? 'Spot trading venues' : 'Spot volume on Solana', 414, 433);
          if (!hide) share(usd.format(volume) + ' · Solana');
          for (const row of book.links)
            share(hide ? row.name : row.name + ' · ' + Math.round(row.share * 100) + '%');
          break;
        }
        plot(900, 318, () => {
          c.rotate(-0.37);
          art.venueDial(c, 818, 748, report, focus, 1);
        });
        veil(483, 625);
        text('Where I traded', edge - 2, 209, 67, ink, 512);
        venues.forEach(([name, value], i) => {
          const y = 313 + i * 77;
          const color = i === venue ? lime : ink;
          const pct = Math.round((value / volume) * 100) + '%';
          box(edge, y - 54, 451, 1, '#ffffff40');
          c.fillStyle = color;
          c.beginPath();
          c.arc(edge + 9, y - 15, 9, 0, 2 * Math.PI);
          c.fill();
          text(name, edge + 36, y, 43, color, hide ? 405 : 277);
          if (!hide) text(pct, 497, y, 44, color, 123, 450, 'right');
          share(hide ? name : name + ' · ' + pct);
        });
        break;
      }
      case 'token': {
        object(871, 322, 712);
        veil(430, 641);
        title('Most-traded token', 208);
        large(favorite[0], 394, 212, 477);
        const detail = hide ? 'My go-to on Solana' : favorite[1] + ' of my ' + lots.length + ' trades';
        note(detail, 462);
        share('Most traded token · ' + favorite[0], detail);
        break;
      }
      case 'volume': {
        plot(994, 82, () => {
          c.rotate(-0.58);
          c.scale(1.52, 1.52);
          plates.volume(c, 1002, 734, book, { ...normal, turn: -0.39 }, 1.54, 10, true, true);
        });
        veil(503, 712);
        title(hide ? 'Spot volume' : 'Solana spot volume', 218);
        const value = hide ? 'Solana' : usd.format(volume);
        large(value, 359, 135, 542);
        const detail = hide ? venues.map((v) => v[0]).join(' · ') : 'Across ' + venues.length + ' venues';
        note(detail, 422);
        share('Solana spot volume', hide ? detail : value + ' · ' + detail);
        break;
      }
      case 'rhythm': {
        const count = identity.week[day];
        const weekday = days[day] + 's';
        const label = day === identity.peak ? identity.title : days[day] + ' pulse';
        const detail =
          day === identity.peak
            ? hide
              ? 'Most active on ' + weekday
              : weekday +
                ' · ' +
                count +
                ' entries · ' +
                Math.round((count / lots.length) * 100) +
                '% of trades'
            : hide
              ? 'January – December'
              : count +
                (count === 1 ? ' entry' : ' entries') +
                ' · ' +
                Math.round((count / lots.length) * 100) +
                '% of trades';
        title('My trading rhythm', 168);
        large(label, 292, 130, 1082);
        note(detail, 350, 950);
        plot(600, 504, () => plates.week(c, W, H, book, day, normal, 1.54, 10, true, true));
        for (let i = 0; i < 12; i++) {
          const x = ((i + 0.5) * W) / 12;
          const y = 504 - (W * 0.097 * book.pulses[day][i]) / book.peakEntries;
          box(x, 375, 1, 137, '#ffffff24');
          c.fillStyle = lime;
          c.beginPath();
          c.arc(x, y, 4.8, 0, Math.PI * 2);
          c.fill();
          for (let j = -4; j <= 4; j++) box(x + j * 10, 514, 1, j ? 5 : 11, '#ffffff69');
        }
        share(label, detail);
        break;
      }
      case 'leverage': {
        // Carry the arrow of the leverage scale into a fan of sharp chevrons.
        const value = peakLeverage + 'x';
        plot(1164, 315, () => {
          chevrons(c);
        });
        veil(528, 859);
        if (hide) {
          text('Peak', edge - 5, 298, 153);
          large('leverage', 437, 153, 581);
        } else {
          title('Peak leverage', 199);
          large(value, 432, 266, 598);
        }
        share(hide ? 'Peak leverage' : 'Peak leverage · ' + value);
        break;
      }
      case 'rank': {
        medal(c, 885, 304, 286, hide ? 0 : field);
        const label = hide ? 'My Frontier season' : 'My Frontier PnL rank';
        title(label, 190);
        if (hide) {
          large('Ranked', 349, 162, 552);
          note('On the PnL leaderboard', 417);
          share(label, 'On the PnL leaderboard');
        } else {
          const detail = 'Top ' + field + '% of ' + integer.format(season.field) + ' traders';
          large('#' + integer.format(season.rank), 362, 196, 535);
          note(detail, 422);
          plot(edge + 247, 480, () => plates.rankScale(c, 247, 0, 450, season, 1, 1, true));
          share(label, '#' + integer.format(season.rank) + ' · ' + detail);
        }
        break;
      }
      case 'recap': {
        const total = book.leaders.reduce((sum, row) => sum + row.profit, 0);
        const values = {
          winner: hide ? top.pair : profit(top),
          return: hide ? best.pair : percent.format(best.change),
          ranking: hide
            ? book.leaders
                .slice(0, 3)
                .map((t) => t.symbol)
                .join(' · ')
            : profit({ profit: total }),
          venues: venues[0][0],
          token: favorite[0],
          volume: hide ? 'Solana' : usd.format(volume),
          style: match,
          crates: hide ? season.crates[tier] : season.crates.length + ' opened',
          rhythm: identity.title,
          leverage: hide ? 'Perps' : peakLeverage + 'x',
          rank: hide ? 'Ranked' : '#' + integer.format(season.rank),
        };
        const tileColors = { winner: lime, token: grey, rank: grey, leverage: red };
        const cells = layout(selection.keys);
        const dense = cells.length >= 7;
        // Group sizes by the available height, keeping the same insets
        // and baselines across adjacent cards, even with different artwork.
        const pad = dense ? 20 : cells.length > 3 ? 24 : 28;
        const labelSize = dense ? 20 : cells.length > 3 ? 22 : 24;
        const gap = 8,
          left = edge,
          y0 = 94;
        const col = (W - 2 * left + gap) / 6,
          row = (H - y0 * 2 + gap) / 4;
        const { round } = Math;
        // Retain every selected highlight in the shorter X draft.
        const short = {
          winner: 'Win',
          return: 'Return',
          token: 'Token',
          volume: 'Volume',
          venues: 'Venue',
          leverage: hide ? 'Leverage' : 'Peak',
          rank: hide ? '' : 'Rank',
          style: '',
          rhythm: '',
          crates: hide ? 'Crate' : 'Crates',
        };
        share('My highlights');
        for (const [key, x, y, cols, rows] of cells) {
          const w = round((x + cols) * col) - round(x * col) - gap;
          const h = round((y + rows) * row) - round(y * row) - gap;
          const bg = tileColors[key] || '#151515';
          const light = !!tileColors[key];
          const captionColor = light ? '#000a' : '#ffffffa6';
          const label =
            key === 'ranking' && !hide
              ? 'Top 5 trades'
              : key === 'crates' && hide
                ? 'Crate tier'
                : labels[key];
          const value = values[key];
          share(label + ' · ' + value);
          compact.push(((short[key] ?? label) + ' ' + value).trim());
          plot(left + round(x * col), y0 + round(y * row), () => {
            c.beginPath();
            c.roundRect(0, 0, w, h, 12);
            c.clip();
            box(0, 0, w, h, bg);
            const tall = h >= 202;
            const wide = w > 1.48 * h;
            const imageTile = ['crates', 'style', 'token'].includes(key);
            const aside = wide && (imageTile || key === 'venues');
            const textWidth = w - 2 * pad;
            let nameWidth = aside ? w * 0.46 : textWidth;
            let baseline = h - pad - 4;
            let size = h < 120 ? 34 : h < 160 ? 40 : h < 300 ? 50 : 70;
            const valueColor = light ? black : key === 'return' || key === 'venues' ? lime : white;
            if (key === 'winner') {
              if (tall) {
                hero(w / 2, h * 0.82, w * 1.26, h * 1.52, true);
                const wash = c.createLinearGradient(0, h * 0.5, 0, h * 0.78);
                wash.addColorStop(0, lime);
                wash.addColorStop(1, lime + '00');
                box(0, 0, w, h, wash);
                size = h > 300 ? 66 : 50;
                baseline = h > 300 ? 135 : 99;
              } else {
                hero(w * 0.79, h * 0.6, w * 0.83, h * 1.77, true);
                veil(w * 0.56, w * 0.74, lime);
                nameWidth = w * 0.49;
              }
            } else if (imageTile) {
              // The narrow Solana and crate tiles have their own clear
              // strip between the caption and value, with no text on art.
              const narrow = w < 240;
              const height = narrow
                ? h * 0.74
                : aside
                  ? Math.min(w * 0.68, h * (key === 'style' ? 0.96 : 1.09))
                  : Math.min(w * 1.18, h * 0.94);
              const cy = key === 'style' ? h * 0.55 : h * 0.475;
              object(aside ? w * 0.82 : w * 0.5, cy, height, image[key]);
              if (aside) veil(w * 0.5, w * 0.7, bg);
              else {
                const shade = c.createLinearGradient(0, 0, 0, h);
                shade.addColorStop(narrow ? 0.18 : 0, bg);
                shade.addColorStop(0.32, bg + '00');
                shade.addColorStop(0.56, bg + '00');
                shade.addColorStop(narrow ? 0.72 : 0.84, bg);
                box(0, 0, w, h, shade);
              }
              if (narrow) size = key === 'token' ? 38 : 28;
            } else if (key === 'venues') {
              const d = aside ? Math.min(w * 0.51, h * 1.53) : Math.min(h * 0.88, w * 0.99);
              plot(aside ? w * 0.86 : w * 0.56, aside ? h * 0.63 : h * 0.45, () => {
                c.rotate(-0.38);
                art.venueDial(
                  c,
                  d,
                  d,
                  report,
                  { input: normal, venue: 0, shares: venues.map((_, i) => Number(!i)), links: book.links },
                  1,
                );
              });
              if (aside) veil(w * 0.5, w * 0.68, bg);
            } else if (h > 300 || (w > 620 && key === 'return')) {
              // Give text tiles their chapter art when they occupy a large slot.
              if (key === 'rank') medal(c, w * 0.57, h * 0.45, h * 0.31, hide ? 0 : field);
              else if (key === 'leverage') {
                plot(w * 0.94, h * 0.43, () => {
                  c.scale(0.49, 0.4);
                  chevrons(c);
                });
              } else {
                if (!wide) baseline = 135;
                if (key === 'return') {
                  plot(wide ? w * 0.79 : w * 0.5, wide ? h * 0.54 : h * 0.74, () => {
                    plates.inside(
                      c,
                      wide ? w * 0.6 : w * 1.17,
                      wide ? h * 0.94 : h * 0.59,
                      book,
                      { ...normal, turn: -0.3 },
                      1.5,
                      10,
                      true,
                      true,
                    );
                  });
                  if (wide) {
                    veil(w * 0.39, w * 0.58, bg);
                    nameWidth = w * 0.45;
                  }
                }
                if (key === 'rhythm')
                  plot(w / 2, h * 0.86, () => {
                    c.scale(1, 2.3);
                    plates.week(c, w, h, book, identity.peak, normal, 1.54, 10, true, true);
                  });
                if (key === 'ranking')
                  plot(w / 2, h * 0.77, () =>
                    plates.ledger(c, w, h * 0.88, book, normal, 1.54, 10, [1, 0, 0, 0, 0], [], true),
                  );
                if (key === 'volume')
                  plot(w / 2, h * 0.86, () =>
                    plates.volume(c, w * 1.08, h * 0.7, book, normal, 1.54, 10, true, true),
                  );
              }
            }
            // Leave extra space after longer lines, especially the list of tickers.
            if (w >= 360) nameWidth = Math.min(nameWidth, textWidth * 0.9);
            text(label, pad, pad + labelSize * 0.75, labelSize, captionColor, textWidth, 400);
            text(value, pad - 1, baseline, size, valueColor, nameWidth, 450, 'left', -0.027);
          });
        }
        break;
      }
    }

    // Keep identification off the artwork's focal point in every crop.
    if (logo?.naturalWidth && location.protocol !== 'file:') {
      c.drawImage(logo, edge, 39, 195, 32);
    } else {
      box(edge, 45, 3, 18, ink);
      box(edge + 6, 39, 17, 3, ink);
      box(edge + 6, 51, 14, 3, ink);
      box(edge + 24, 51, 14, 3, ink);
      box(edge + 20, 57, 3, 14, ink);
      text('Frontier Traders', edge + 45, 63, 24, ink, 151);
    }
    box(260, 42, 1, 26, bg === black ? '#ffffff66' : '#0005');
    text(edition, 279, 63, 26, ink, 205, 400);
    text('frontiertraders.com/wrapped   ·   Demo', edge, 585, 23, ink, 486, 400);
    c.restore();
    const caption = lines.join('\n');
    const post = kind === 'recap' && caption.length > 235 ? compact.join('\n') : caption;
    return { caption, post };
  }
  function create(stage, report, studio, controls, fmt) {
    const ui = window.FTComponents;
    const dialog = document.createElement('dialog');
    dialog.className = 'share-preview';
    dialog.setAttribute('aria-labelledby', 'share-title');
    dialog.innerHTML = `
      <img class="share-logo" src="../../assets/chosen/share-lockup.svg" alt="Frontier Traders">
      <div class="share-box">
        <div class="share-panel">
          <div class="share-head">
            <h2 id="share-title" tabindex="-1" autofocus>Share preview</h2>
            <button type="button" class="share-zoom" aria-controls="share-image" aria-expanded="false">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
                <circle cx="6.75" cy="6.75" r="5.25"/><path d="m10.5 10.5 4 4M4 6.75h5.5"/><path d="M6.75 4v5.5"/>
              </svg>
              <span>Zoom</span>
            </button>
            <button type="button" class="ft-close" aria-label="Close preview">
              <img src="../../assets/chosen/share-close.svg" alt="">
            </button>
          </div>
          <div class="share-placeholder" id="share-image">
            <canvas width="${W}" height="${H}" role="img"></canvas>
            <span role="status">Preparing card…</span>
          </div>
          <div class="share-options">
            <label class="share-toggle"><input type="checkbox" role="switch" checked>Hide numbers</label>
            <span>PNG · ${W} × ${H}</span>
          </div>
        </div>
        <div class="share-picker" hidden>
          <div class="share-picker-head">
            <span>Highlights</span><span class="share-count" aria-live="polite"></span>
          </div>
          <div class="share-presets" role="group" aria-label="Highlight presets">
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

    // Inspect the very same canvas that is downloaded. Only its CSS size
    // changes. Keep the tapped tile in view when opening a wide card.
    function inspect(open, x = 0, y = 0) {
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
      if (!zoom.offsetWidth) return;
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
      const { block, preset } = button.dataset;
      if (preset) {
        keys.clear();
        presets[preset].forEach((key) => keys.add(key));
      } else if (keys.has(block)) keys.delete(block);
      else keys.add(block);
      updatePicker();
      paint();
    };
    updatePicker();

    function paint() {
      if (!current?.ready) return;
      const { selection, logo, image } = current;
      // One selected result gets the entire chapter composition.
      const single = selection.kind === 'recap' && keys.size === 1 ? keys.values().next().value : null;
      const options = single
        ? { ...selection, kind: single, type: report.identity.match, day: report.identity.peak }
        : selection;
      const mark = single && paper[single] ? darkLogo : logo;
      const { caption, post } = compose(
        ctx,
        report,
        studio.book,
        options,
        fmt,
        mark,
        single ? image[single] : image,
        toggle.checked,
      );
      canvas.setAttribute('aria-label', caption);
      const intent = new URL('https://twitter.com/intent/tweet');
      intent.searchParams.set('text', post + '\n@joinfrontier');
      intent.searchParams.set('url', 'https://www.frontiertraders.com/wrapped');
      link.href = intent.href;
      status.hidden = true;
      canvas.hidden = false;
      zoom.disabled = false;
      download.disabled = false;
      link.removeAttribute('aria-disabled');
    }
    toggle.onchange = paint;
    q('.ft-close').onclick = () => dialog.close();
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
    dialog.onclose = () => {
      if (dialog.open) return;
      inspect(false);
      current = null;
      link.removeAttribute('href');
      canvas.removeAttribute('aria-label');
      ctx.clearRect(0, 0, W, H);
    };
    download.onclick = () => {
      const a = document.createElement('a');
      const { kind, view } = current.selection;
      const name =
        kind === 'venues' ? view : kind === 'recap' ? 'recap-' + (preset || 'custom').toLowerCase() : kind;
      a.download = 'frontier-wrapped-demo-' + name + (toggle.checked ? '-private' : '') + '.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    return async ({ kind }) => {
      const { type, day, trade, tier, venue = 0, view } = controls;
      const selection = { kind, type, day, trade, tier, venue, view, keys };
      picker.hidden = kind !== 'recap';
      dialog.classList.toggle('sharing-recap', !picker.hidden);
      const logo = paper[kind] ? darkLogo : q('.share-logo');
      const request = { selection, logo };
      current = request;
      canvas.hidden = true;
      canvas.removeAttribute('aria-label');
      status.hidden = false;
      zoom.disabled = true;
      download.disabled = true;
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      dialog.showModal();
      dialog.scrollTop = 0;
      // Ignore late graphic loads if the dialog closed or changed chapters.
      const poster = (key) => studio.poster(key).catch(() => null);
      const [image] = await Promise.all([
        kind === 'recap'
          ? Promise.all([poster('recap'), poster('crates'), poster('token')]).then(
              ([style, crates, token]) => ({ style, crates, token }),
            )
          : poster(kind),
        document.fonts.ready,
        logo.decode().catch(() => {}),
        kind === 'recap' ? darkLogo.decode().catch(() => {}) : null,
      ]);
      if (!dialog.open || current !== request) return;
      request.image = image;
      request.ready = true;
      paint();
    };
  }
  return { create };
})();
