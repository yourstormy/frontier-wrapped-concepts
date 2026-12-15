// The interactive preview stays local. Wallet addresses never become trade data.
window.FTWrapped = (() => {
  'use strict';
  const { formatPrice, market } = window.FTHighlights;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const usd = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
  const percent = new Intl.NumberFormat('en-US', {
    style: 'percent',
    maximumFractionDigits: 2,
    signDisplay: 'exceptZero',
  });
  const integer = new Intl.NumberFormat('en-US');
  const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const date = (day) => dateFormat.format(Date.UTC(2026, 0, 1 + day));
  const short = (address) => address.slice(0, 4) + '…' + address.slice(-4);
  const demoWallet = '5EYFkvBf5mytKCRVEwE5X5NNK2ncr1b5YpvFXmVBCExh';

  // A Solana address decodes to exactly 32 bytes, including leading zero bytes.
  function validAddress(value) {
    if (value.length < 32 || value.length > 44) return false;
    const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let n = 0n;
    for (const char of value) {
      const digit = alphabet.indexOf(char);
      if (digit < 0) return false;
      n = n * 58n + BigInt(digit);
    }
    const zeros = value.match(/^1*/)[0].length;
    return zeros + (n ? Math.ceil(n.toString(16).length / 2) : 0) === 32;
  }

  // Fictional closed lots, marked to real UTC closes. Each row specifies
  // the asset, start and end day, and units. Venues come from the Solana pools. No wallet lookup is implied.
  const sample = [
    ['SOL', 227, 267, 312],
    ['HNT', 229, 241, 17200],
    ['USELESS', 223, 264, 17800],
    ['JTO', 92, 126, 9200],
    ['PUMP', 191, 234, 620000],
    ['SOL', 53, 74, 42],
    ['SOL', 13, 35, 36],
    ['SOL', 156, 183, 117],
    ['JTO', 68, 78, 3700],
    ['SOL', 263, 276, 90],
    ['HNT', 167, 185, 900],
    ['SOL', 197, 219, 38],
    ['PUMP', 244, 263, 200000],
    ['SOL', 284, 291, 27],
    ['USELESS', 119, 125, 8500],
    ['SOL', 301, 312, 75],
    ['JTO', 3, 14, 1750],
    ['PUMP', 6, 19, 98000],
    ['HNT', 17, 26, 1250],
    ['USELESS', 24, 39, 2100],
    ['SOL', 34, 43, 15],
    ['HNT', 38, 46, 1600],
    ['PUMP', 48, 67, 166000],
    ['JTO', 55, 63, 1800],
    ['SOL', 62, 72, 21],
    ['USELESS', 73, 89, 3000],
    ['HNT', 81, 92, 890],
    ['SOL', 88, 108, 28],
    ['PUMP', 97, 111, 205000],
    ['HNT', 109, 128, 1310],
    ['SOL', 115, 123, 14],
    ['JTO', 130, 141, 2480],
    ['USELESS', 139, 156, 2650],
    ['SOL', 146, 154, 32],
    ['PUMP', 158, 170, 160000],
    ['JTO', 171, 190, 1330],
    ['USELESS', 181, 196, 3800],
    ['HNT', 193, 205, 940],
    ['JTO', 207, 228, 1980],
    ['SOL', 216, 224, 19],
    ['HNT', 237, 256, 980],
    ['JTO', 251, 265, 1020],
    ['HNT', 270, 282, 1600],
    ['PUMP', 280, 296, 118000],
    ['USELESS', 294, 307, 2350],
    ['JTO', 311, 324, 2140],
    ['SOL', 321, 335, 23],
    ['HNT', 335, 344, 1200],
  ];
  // Demo perpetual exposure is independent of the spot fills and their PnL.
  // Swap the fixture for the risk summary when that feed is available.
  const demoPerps = { highestLeverage: 500 };
  const season = {
    crates: ['Silver', 'Gold'],
    rank: 83,
    field: 3760,
  };

  function sampleReport() {
    const lots = sample.map(([symbol, start, end, units]) => {
      const { candles: bars, pair, venue } = market(symbol);
      const entry = bars[start][3],
        exit = bars[end][3];
      return {
        symbol,
        pair,
        start,
        end,
        venue,
        entry,
        exit,
        units,
        profit: units * (exit - entry),
        change: exit / entry - 1,
        volume: units * (entry + exit),
      };
    });
    const counts = new Map(),
      venues = new Map();
    let volume = 0;
    for (const t of lots) {
      counts.set(t.symbol, (counts.get(t.symbol) || 0) + 1);
      venues.set(t.venue, (venues.get(t.venue) || 0) + t.volume);
      volume += t.volume;
    }
    const ranked = [...lots].sort((a, b) => b.profit - a.profit);
    const best = [...lots].sort((a, b) => b.change - a.change)[0];
    const descending = (a, b) => b[1] - a[1];
    return {
      lots,
      ranked,
      best,
      top: ranked[0],
      volume,
      peakLeverage: Math.min(500, demoPerps.highestLeverage),
      venues: [...venues].sort(descending),
      favorite: [...counts].sort(descending)[0],
      identity: window.FTIdentity.describe(lots),
      season,
    };
  }

  const arrow =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3v17m-7-7 7 7 7-7"/></svg>';
  const ui = window.FTComponents;
  function setup(panel) {
    const form = panel.querySelector('form');
    const q = (sel) => form.querySelector(sel);
    const wallets = q('.ft-wallets'),
      first = q('[data-input]'),
      handle = q('#handle'),
      demo = q('.demo-wallet'),
      cta = q('[data-cta]');
    first.id = 'wallet';
    const inputs = () => [...wallets.querySelectorAll('[data-input]')];
    const addresses = () =>
      inputs()
        .map((input) => input.value.trim())
        .filter(Boolean);
    const getHandle = () => handle.value.trim().replace(/^@/, '');
    const compact = matchMedia('(max-width: 410px)');
    function validate(force = false) {
      const seen = new Set();
      let invalid = false,
        message = '';
      const size = compact.matches ? 8 : 12;
      for (const input of inputs()) {
        const value = input.value.trim();
        let error = '';
        if (value && !validAddress(value)) error = 'Enter a valid Solana wallet address.';
        else if (value && seen.has(value)) error = 'That wallet is already added.';
        if (value) seen.add(value);
        invalid ||= Boolean(error);
        const show = Boolean(error && (force || input !== document.activeElement || value.length >= 32));
        if (show) message ||= error;
        input.setAttribute('aria-invalid', String(show));
        const shortened = !!value && !error;
        input.toggleAttribute('data-compact', shortened);
        input.nextElementSibling.textContent = shortened
          ? value.slice(0, size) + '...' + value.slice(-size)
          : '';
      }
      q('[data-msg]').textContent = message;
      const badHandle = !!handle.value.trim() && !/^[A-Za-z0-9_]{1,15}$/.test(getHandle());
      q('.handle-error').textContent = badHandle ? 'Use 1–15 letters, numbers or _' : '';
      handle.setAttribute('aria-invalid', String(badHandle));
      cta.disabled = invalid || badHandle || !seen.size;
      cta.setAttribute('aria-disabled', String(cta.disabled));
      return !cta.disabled;
    }
    const fit = () => validate();
    compact.addEventListener('change', fit);
    form.addEventListener('input', (e) => validate(e.inputType === 'insertFromPaste'));
    form.addEventListener('focusout', () => validate(true));
    q('.wallet-help').onclick = () => first.focus();
    function addWallet() {
      wallets.insertAdjacentHTML('beforeend', ui.wallet());
      const row = wallets.lastElementChild;
      row.scrollIntoView({ block: 'nearest' });
      return row.querySelector('input');
    }
    q('[data-plus]').onclick = () => {
      const extraEmpty = inputs()
        .slice(1)
        .find((el) => !el.value.trim());
      if (extraEmpty) return extraEmpty.focus();
      validate(true);
      const bad = wallets.querySelector('input[aria-invalid=true]');
      if (bad) return bad.focus();
      addWallet();
    };
    wallets.onclick = (e) => {
      const remove = e.target.closest('[data-minus]');
      if (!remove) return;
      const row = remove.closest('.ft-wallet-row');
      const focus = row.previousElementSibling.querySelector('input');
      row.remove();
      validate(true);
      focus.focus();
    };
    function fillDemo() {
      const fields = inputs();
      const target =
        fields.find((el) => el.value.trim() === demoWallet) ||
        fields.find((el) => !el.value.trim()) ||
        fields.find((el) => !validAddress(el.value.trim())) ||
        addWallet();
      target.value = demoWallet;
      if (validate(true)) cta.focus({ preventScroll: true });
      else q('[aria-invalid=true]')?.focus();
    }
    // An optional demo chapter is consumed only on the initial preview.
    let previewChapter = new URLSearchParams(location.search).get('demo');
    demo.onclick = fillDemo;
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!validate(true)) return;
      const list = addresses();
      openStory(
        getHandle() ? '@' + getHandle() : short(list[0]),
        list.length,
        () => cta.focus({ preventScroll: true }),
        previewChapter,
      );
      previewChapter = null;
    };
    validate();
    if (previewChapter !== null) {
      fillDemo();
      requestAnimationFrame(() => cta.click());
    }
  }

  const profit = (t) => (t.profit > 0 ? '+' : '') + usd.format(t.profit);
  function chapters(report, name, count) {
    const { top, ranked, best, venues, favorite, volume, identity, lots, season } = report;
    const line = (t) => formatPrice(t.entry, t.symbol) + ' → ' + formatPrice(t.exit, t.symbol);
    const leader = ranked.slice(0, 5);
    const rows = leader
      .map(
        (t, i) => `<button type="button" data-trade="${i}" aria-pressed="${i === 0}">
      <span>${i + 1}</span><b>${t.pair}</b><span>${t.venue}</span><strong>${profit(t)}</strong></button>`,
      )
      .join('');
    const byVolume = venues
      .map(
        (
          [venue, amount],
          i,
        ) => `<button type="button" aria-pressed="${i === 0}" style="--portion:${(100 * amount) / volume}%">
      <b>${venue}</b><span>${usd.format(amount)}</span></button>`,
      )
      .join('');
    const rank = '#' + season.rank;
    const { types, days } = window.FTIdentity;
    const archetype = types[identity.match];
    const rhythm = identity.title;
    const stepper = `<div class="type-nav">
      <button type="button" aria-label="Previous archetype">${arrow}</button>
      <span class="type-count"></span>
      <button type="button" aria-label="Next archetype">${arrow}</button>
      <button type="button" class="my-type">Your match</button></div>`;
    const week = `<div class="week" role="group" aria-label="Entries by weekday in UTC">${days.map((day, i) => `<button type="button" aria-label="${day}, ${identity.week[i]} entries" aria-pressed="${i === identity.peak}">${day.slice(0, 3)}</button>`).join('')}</div><div class="week-readout" aria-live="polite"></div>`;
    const tiers = `<div class="tiers">${season.crates.map((name, i) => `<button type="button" data-tier="${i}" aria-pressed="${i === 0}" aria-label="Replay ${name} crate opening"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><path d="M4 17a9 9 0 1 0 0-10l-1 3m0-7v7h7"/></svg>${name}</button>`).join('')}</div>`;
    const mult = (best.change + 1).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '×';
    return [
      {
        kind: 'intro',
        heading: `${name} · ${count > 1 ? count + ' wallets · ' : ''}2026`,
        big: `<span>${lots.length} trades.</span><br>${lots.filter((d) => d.profit > 0).length} wins.`,
        extra: `<button class="intro-link" type="button">Up next · Your biggest win on ${top.pair} ${arrow}</button>`,
        share: 'Your 2026, traded.',
        public: archetype.name,
      },
      {
        kind: 'winner',
        heading: 'Your biggest win',
        big: profit(top),
        sub: `${top.pair} · ${top.venue} · ${date(top.start)} – ${date(top.end)}`,
        extra:
          `<div class="price-history"><canvas class="trade-trace" aria-hidden="true"></canvas><input type="range" min="0" max="${top.end - top.start}" value="${top.end - top.start}" aria-label="Daily closing price"></div><div class="trade-ends"><span>Entry ` +
          formatPrice(top.entry, top.symbol) +
          '</span><span class="trade-day"></span><span>Exit ' +
          formatPrice(top.exit, top.symbol) +
          '</span></div>',
        share: 'Biggest win',
        public: top.pair,
        detail: line(top),
      },
      {
        kind: 'ranking',
        heading: 'Your top 5 trades',
        sub: 'Ranked by realized profit',
        extra: `<div class="trade-list">${rows}</div><p class="trade-info" aria-live="polite"></p>`,
        share: 'Top 5 trades',
        public: leader.map((t) => t.pair).join(' · '),
        list: leader.map((t) => [t.pair, profit(t)]),
      },
      {
        kind: 'return',
        heading: 'Your biggest return',
        big: percent.format(best.change),
        sub: best.pair + ' · ' + mult + ' in ' + (best.end - best.start) + ' days',
        extra: '<p class="price-pair">' + line(best) + '</p>',
        share: 'Best return',
        public: best.pair,
        detail: mult + ' in ' + (best.end - best.start) + ' days',
      },
      {
        kind: 'venues',
        heading: 'Where you traded',
        sub: 'Buy and sell volume by venue',
        extra: '<div class="venue-list">' + byVolume + '</div>',
        share: 'Top venues',
        public: venues[0][0],
        list: venues.map(([venue, amount]) => [venue, usd.format(amount)]),
      },
      {
        kind: 'token',
        heading: 'You kept coming back to',
        big: favorite[0],
        sub: favorite[1] + ' of your ' + lots.length + ' trades',
        share: 'Most-traded token',
        public: favorite[0],
        detail: favorite[1] + ' trades',
      },
      {
        kind: 'volume',
        heading: 'Your Solana spot volume',
        big: usd.format(volume),
        sub: 'Across ' + venues.length + ' venues on Solana',
        share: 'Trading volume',
        public: venues.length + ' venues',
      },
      {
        kind: 'style',
        heading: 'What Frontier trader are you?',
        big: archetype.name,
        sub: archetype.copy,
        extra: stepper,
        share: 'My Frontier archetype',
        public: archetype.name,
      },
      {
        kind: 'crates',
        heading: 'Your Frontier crates',
        big: season.crates.join(' & '),
        sub: '2 opened in Season 1',
        extra: tiers,
        share: 'My Frontier crates',
        public: season.crates.join(' & '),
      },
      {
        kind: 'rhythm',
        heading: 'Your trading rhythm',
        big: rhythm,
        extra: week,
        share: 'My trading rhythm',
        public: rhythm,
      },
      {
        kind: 'leverage',
        heading: 'Your highest leverage',
        big: report.peakLeverage + 'x',
        extra: '<button type="button" class="leverage-replay" aria-label="Replay peak leverage"></button>',
        share: 'Peak leverage',
        public: report.peakLeverage + 'x',
      },
      {
        kind: 'rank',
        heading: 'Your Frontier PnL rank',
        big: rank,
        sub:
          'Top ' +
          Math.ceil((100 * season.rank) / season.field) +
          '% of ' +
          integer.format(season.field) +
          ' traders in Season 1',
        extra: `<p class="field-split">${integer.format(season.rank - 1)} ahead · ${integer.format(season.field - season.rank)} behind</p>`,
        share: 'Season 1 rank',
        public: 'Frontier Season 1',
      },
      {
        kind: 'recap',
        heading: 'Your highlights',
        sub: name,
        list: [
          ['Top trade', top.pair + ' ' + profit(top)],
          ['Best return', best.pair + ' ' + percent.format(best.change)],
          ['Trader type', archetype.name],
          ['Frontier rank', rank],
        ],
        share: 'My 2026, traded.',
        public: archetype.name,
        safeList: [
          ['Trader type', archetype.name],
          ['Weekly rhythm', rhythm],
          ['Most traded', favorite[0]],
          ['Top venue', venues[0][0]],
        ],
      },
    ];
  }

  // Chapter previews use the same observations as the full-size drawings.
  // Keep them static in the grid, with one optional animation on interaction.
  function highlights(report) {
    const { top, best, ranked, venues, volume, favorite, season, identity, lots } = report;
    const svg = (w, h, body) =>
      `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" fill="none">${body}</svg>`;
    const line = (x, y, X, Y, width = 1, alpha = 1, ink = 'currentColor') =>
      `<path d="M${x} ${y}L${X} ${Y}" stroke="${ink}" stroke-width="${width}" opacity="${alpha}"/>`;
    const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
    const point = (x, y, r, fill) =>
      `<circle cx="${x}" cy="${y}" r="${r}" stroke="currentColor" stroke-width="1.4" fill="${fill}"/><circle cx="${x}" cy="${y}" r="${r * 0.47}" fill="currentColor"/>`;
    const thumbnail = (w = 520, h = 520) => `<canvas width="${w}" height="${h}"></canvas>`;
    function closeup(trade, primary) {
      const rows = market(trade.symbol).candles.slice(trade.start, trade.end + 1);
      const low = Math.min(...rows.map((d) => d[2])),
        high = Math.max(...rows.map((d) => d[1]));
      const maxV = Math.max(...rows.map((d) => d[4]));
      const width = primary ? 388 : 212,
        h = primary ? 128 : 113;
      const pitch = (width - 32) / (rows.length - 1);
      const y = (p) => h - 22 - ((h - 38) * (p - low)) / (high - low || 1);
      let grid = repeat(5, (i) => line(0, (i * (h - 12)) / 4, width, (i * (h - 12)) / 4, 0.7, 0.18));
      grid += repeat(rows.length, (i) => {
        const x = 16 + i * pitch;
        return line(x, 0, x, i % 5 ? 3 : h - 12, 0.8, i % 5 ? 0.46 : 0.21);
      });
      const ink = primary ? '#bbff3d' : '#151615';
      return svg(
        width,
        h,
        grid +
          rows
            .map(([o, H, L, c, v], i) => {
              const x = 16 + i * pitch;
              return (
                line(x, h, x, h - 2 - 10 * Math.sqrt(v / maxV), pitch * 0.75, 0.46) +
                line(x, y(H), x, y(L), 1, 0.84) +
                line(x, y(o), x, y(c) + (c >= o ? -1 : 1), pitch * 0.72, c >= o ? 1 : 0.58)
              );
            })
            .join('') +
          [0, rows.length - 1]
            .map((i) => {
              const x = 16 + i * pitch,
                Y = y(rows[i][3]);
              return line(x, 0, x, h, 1, 0.64) + point(x, Y, primary ? 5.2 : 4.8, ink);
            })
            .join(''),
      );
    }
    // One tick per percentage point, reading clockwise from the top.
    const venueShare = venues[0][1] / volume;
    const dial = svg(
      150,
      150,
      repeat(100, (i) => {
        const a = (i * Math.PI) / 50;
        const r = i % 5 === 0 ? 70 : 64;
        const length = i < Math.round(venueShare * 100) ? 32 : 15;
        const ink = i < Math.round(venueShare * 100) ? 'currentColor' : '#868784';
        return line(
          75 + Math.sin(a) * r,
          75 - Math.cos(a) * r,
          75 + Math.sin(a) * (r - length),
          75 - Math.cos(a) * (r - length),
          i % 5 ? 1.65 : 2,
          0.97,
          ink,
        );
      }) + `<circle cx="75" cy="75" r="25" stroke="currentColor" stroke-width=".7" opacity=".38"/>`,
    );
    const totals = Array(12).fill(0);
    const month = (day) => new Date(Date.UTC(2026, 0, 1 + day)).getUTCMonth();
    for (const d of lots) {
      totals[month(d.start)] += d.entry * d.units;
      totals[month(d.end)] += d.exit * d.units;
    }
    const high = Math.max(...totals);
    const bars = svg(
      164,
      116,
      repeat(5, (j) => line(0, 4 + j * 25, 164, 4 + j * 25, 0.7, 0.17, 'white')) +
        totals
          .map((v, i) => {
            const x = 8 + 13.5 * i;
            const top = 103 - 93 * Math.sqrt(v / high);
            const hot = high === v;
            return (
              line(x, 104, x, top, 9, hot ? 1 : 0.25 + (0.49 * v) / high, hot ? 'currentColor' : '#eee') +
              line(x, 107, x, 112, 1, 0.52, 'white') +
              (hot ? line(x, 0, x, 104, 1, 0.66) + point(x, top, 4, '#151615') : '')
            );
          })
          .join(''),
    );
    const peaks = Array.from(identity.pulses[identity.peak]);
    const mean = peaks.reduce((a, b) => a + b, 0) / peaks.length;
    const beat = svg(
      384,
      66,
      peaks
        .map((v, i) => {
          const x = i * 32 + 16,
            y = 33 - (30 * (v - mean)) / Math.max(1, ...peaks);
          const a = 33 + (y - 33) * 0.32;
          return `<path class="beat" style="--i:${i}" fill="currentColor" stroke="currentColor" stroke-width="2" d="M${x - 16} 33 C${x - 6} 33 ${x - 2} ${a} ${x} ${y} Q${x + 2} 33 ${x + 16} 33Z"/>`;
        })
        .join(''),
    );
    const five = ranked.slice(0, 5);
    const weekday = window.FTIdentity.days[identity.peak];
    const cards = [
      [
        'winner',
        'Biggest win',
        profit(top),
        closeup(top, true),
        top.pair + ' · ' + date(top.start) + ' – ' + date(top.end),
      ],
      [
        'return',
        'Best return',
        percent.format(best.change),
        closeup(best, false),
        best.pair + ' · ' + (best.end - best.start) + ' days',
      ],
      [
        'ranking',
        'Top 5 trades',
        profit({ profit: five.reduce((sum, t) => sum + t.profit, 0) }),
        thumbnail(420, 360),
        'Realized profit',
      ],
      ['venues', 'Top venue', venues[0][0], dial, Math.round(100 * venueShare) + '% of volume'],
      ['token', 'Most traded', favorite[0], thumbnail(), favorite[1] + ' of ' + lots.length + ' trades'],
      ['volume', 'Spot volume', usd.format(volume), bars, venues.length + ' venues'],
      ['style', 'Trader type', window.FTIdentity.types[identity.match].name, thumbnail()],
      ['crates', 'Crates', season.crates.join(' & '), thumbnail(540, 450)],
      [
        'rhythm',
        'Trading rhythm',
        identity.title,
        beat,
        identity.week[identity.peak] + ' entries on ' + weekday + 's',
      ],
      ['leverage', 'Leverage', report.peakLeverage + 'x', ''],
      [
        'rank',
        'Frontier rank',
        '#' + season.rank,
        thumbnail(380, 380),
        'Top ' + Math.ceil((season.rank / season.field) * 100) + '%',
      ],
    ];
    return `<div class="highlights">${cards
      .map(
        ([key, label, value, visual, pair]) => `
        <button type="button" class="highlight" data-chapter="${key}">
          <span class="highlight-label">${label}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M3 13 13 3M3 3h10v10"/></svg></span>
          <span class="highlight-value">${value}</span>
          ${pair ? `<span class="highlight-pair">${pair}</span>` : ''}
          <span class="highlight-art" aria-hidden="true">${visual}</span>
        </button>`,
      )
      .join('')}</div>`;
  }

  function openStory(name, count, restore, previewChapter) {
    const report = sampleReport();
    const items = chapters(report, name, count);
    const stage = document.createElement('main');
    stage.className = 'wrapped-stage scanning';
    stage.setAttribute('aria-label', 'Your Wrapped preview');
    stage.innerHTML = `
      <canvas class="story-orbit" aria-hidden="true"></canvas>
      <header class="story-top"><button class="story-back" type="button" aria-label="Back to wallets">${arrow}<span>Wallets</span></button>
        <img src="../../assets/chosen/scan-lockup.svg" alt="Frontier Traders">
        <span class="story-position">Demo</span></header>
      ${ui.loader(report.lots.length)}
      <div class="story-scroll" aria-label="Year in review" tabindex="0" hidden></div>
      <footer class="story-bottom" hidden>
        <button type="button" class="story-end">Highlights</button>
        <button type="button" class="story-share">Share this moment</button>
        <button type="button" class="story-next" aria-label="Next moment">${arrow}</button>
      </footer>
      <div class="story-progress"></div>`;
    const q = (selector) => stage.querySelector(selector);
    const frame = document.querySelector('.frame'),
      nav = document.querySelector('.vnav');
    const before = window.scrollY;
    document.body.classList.add('scan-active');
    function finishScan() {
      document.body.classList.remove('scan-active');
      frame.querySelector('.art').style.removeProperty('--scan-width');
    }
    frame.inert = nav.inert = true;
    document.body.append(stage);
    document.body.classList.add('show-story');
    const reel = q('.story-scroll'),
      share = q('.story-share'),
      end = q('.story-end');
    const sections = items.map((item, i) => {
      const section = document.createElement('section');
      section.className = 'story-section ' + item.kind;
      section.dataset.kind = item.kind;
      section.setAttribute('aria-label', item.share);
      const copy = `<h2>${item.heading}</h2>${item.big ? '<div class="story-big">' + item.big + '</div>' : ''}
        ${item.sub ? '<p class="story-sub">' + item.sub + '</p>' : ''}${item.extra || ''}`;
      let content = copy;
      if (item.kind === 'recap') content = `<div class="highlight-title">${copy}</div>${highlights(report)}`;
      const block = `<div class="story-content">${content}</div>`;
      section.innerHTML =
        item.kind === 'recap'
          ? block
          : `<div class="story-rail"><div class="story-surface">${block}</div></div>`;
      reel.append(section);
      return section;
    });
    const controls = { type: report.identity.match, day: report.identity.peak, tier: 0 };
    const studio = window.FTStudio.create(report, controls, reduced, () => art?.invalidate());
    const typeItem = items.find((item) => item.kind === 'style');
    const navButtons = q('.type-nav').querySelectorAll('button');
    q('.style .story-big').setAttribute('aria-live', 'polite');
    function chooseType(index) {
      const { types } = window.FTIdentity;
      controls.type = (index + types.length) % types.length;
      const example = controls.type !== report.identity.match;
      const type = types[controls.type];
      q('.style .story-big').textContent = type.name;
      q('.style .story-sub').textContent = type.copy;
      q('.style h2').textContent = example ? 'Frontier archetypes' : 'What Frontier trader are you?';
      q('.type-count').textContent = String(controls.type + 1).padStart(2, '0') + ' / ' + types.length;
      q('.my-type').disabled = !example;
      typeItem.share = example ? 'Frontier archetypes' : 'My Frontier archetype';
      typeItem.public = type.name;
      if (items[current] === typeItem)
        share.textContent = example ? 'Share this archetype' : 'Share my archetype';
      studio.changeType();
    }
    navButtons[0].onclick = () => chooseType(controls.type - 1);
    navButtons[1].onclick = () => chooseType(controls.type + 1);
    navButtons[2].onclick = () => chooseType(report.identity.match);
    const week = [...q('.week').children];
    function weekday(i) {
      controls.day = i;
      const amount = report.identity.week[i];
      const day = window.FTIdentity.days[i];
      q('.rhythm .story-big').textContent = amount + (amount === 1 ? ' entry' : ' entries');
      const pct = Math.round((amount * 100) / report.lots.length);
      q('.week-readout').textContent = 'You opened ' + pct + '% of your trades on ' + day + 's';
      q('.week').setAttribute(
        'aria-label',
        'Entries by weekday in UTC. ' +
          day +
          ' entries from January to December: ' +
          report.identity.pulses[i].join(', '),
      );
      week.forEach((btn, j) => btn.setAttribute('aria-pressed', String(i === j)));
      studio.changeDay();
    }
    week.forEach((btn, i) => {
      btn.onclick = () => weekday(i);
      btn.onpointermove = (e) => {
        if (e.pointerType === 'mouse' && controls.day !== i) weekday(i);
      };
    });
    const tiers = [...q('.tiers').children];
    controls.select = (i) => {
      controls.tier = i;
      tiers.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    };
    tiers.forEach((b, i) => (b.onclick = () => studio.play(i)));
    const gallery = items.length - 1;
    const tiles = [...q('.highlights').children];
    let revisit = null;
    q('.intro-link').onclick = () => go(1);
    q('.leverage-replay').onclick = () => art.replayLeverage();
    // Share the studio renderer. Only the preview under the pointer needs
    // frames, and it sleeps once the model has caught up with the cursor.
    let pendingPreview = 0,
      movingTile = null;
    function resetPreview() {
      cancelAnimationFrame(pendingPreview);
      pendingPreview = 0;
      if (!movingTile) return;
      const { canvas, kind } = movingTile;
      movingTile = null;
      if (canvas.isConnected) studio.thumbnail(canvas, kind);
    }
    function tiltPreview() {
      pendingPreview = 0;
      const m = movingTile;
      if (!m) return;
      if (current !== gallery || reduced.matches || !m.canvas.isConnected) return resetPreview();
      m.x += (m.tx - m.x) * 0.19;
      m.y += (m.ty - m.y) * 0.19;
      studio.thumbnail(m.canvas, m.kind, m.x, m.y);
      if (Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) > 0.006)
        pendingPreview = requestAnimationFrame(tiltPreview);
      else if (!m.tx && !m.ty) resetPreview();
    }
    for (const tile of tiles) {
      const canvas = tile.querySelector('canvas');
      if (canvas) {
        tile.onpointermove = (e) => {
          if (e.pointerType !== 'mouse' || reduced.matches || !canvas.isConnected) return;
          if (movingTile?.canvas !== canvas) {
            resetPreview();
            movingTile = { kind: tile.dataset.chapter, canvas, x: 0, y: 0 };
          }
          const r = tile.getBoundingClientRect();
          movingTile.tx = (e.clientX - r.left) / r.width - 0.5;
          movingTile.ty = (e.clientY - r.top) / r.height - 0.5;
          if (!pendingPreview) pendingPreview = requestAnimationFrame(tiltPreview);
        };
        tile.onpointerleave = () => {
          if (movingTile?.canvas !== canvas) return;
          movingTile.tx = movingTile.ty = 0;
          if (!pendingPreview) pendingPreview = requestAnimationFrame(tiltPreview);
        };
      }
      tile.onclick = () => {
        revisit = tile;
        go(items.findIndex((item) => item.kind === tile.dataset.chapter));
      };
    }
    let art;
    const tradeBtns = [...q('.trade-list').children];
    function inspectTrade(index) {
      art?.select(index);
      const t = report.ranked[index];
      tradeBtns.forEach((row, i) => row.setAttribute('aria-pressed', String(index === i)));
      q('.trade-info').textContent =
        date(t.start) +
        ' – ' +
        date(t.end) +
        '  ·  ' +
        formatPrice(t.entry, t.symbol) +
        ' → ' +
        formatPrice(t.exit, t.symbol) +
        '  ·  ' +
        percent.format(t.change);
    }
    tradeBtns.forEach((button, i) => {
      button.onclick = button.onfocus = () => inspectTrade(i);
      button.onpointermove = (e) => {
        if (e.pointerType === 'mouse' && button.getAttribute('aria-pressed') !== 'true') inspectTrade(i);
      };
    });
    inspectTrade(0);
    controls.inspectPlate = (kind, index) => {
      if (kind === 'ranking' && tradeBtns[index]?.getAttribute('aria-pressed') === 'false') inspectTrade(index);
    };
    const venues = [...q('.venue-list').children];
    venues.forEach((button, i) => {
      button.onclick = () => {
        venues.forEach((row, j) => row.setAttribute('aria-pressed', String(i === j)));
        art.venue(i);
      };
    });
    let current = -1,
      stopped = false,
      opening = true,
      scanFrame;
    const controller = new AbortController();
    const { signal } = controller;
    chooseType(report.identity.match);
    weekday(report.identity.peak);
    const shareBox = makeShare(stage, report, studio);
    const next = q('.story-next');
    function go(i) {
      art.go(current, Math.max(0, Math.min(i, items.length - 1)));
    }
    const slider = q('.price-history input'),
      readout = q('.trade-day');
    const winningChapter = items.find((item) => item.kind === 'winner');
    function inspectDay(day = null) {
      const { start, end, symbol } = report.top;
      const key = start + (day ?? end - start);
      const value = date(key) + ' · ' + formatPrice(market(symbol).candles[key][3], symbol);
      slider.setAttribute('aria-valuetext', value);
      slider.value = key - start;
      readout.textContent = day === null ? '' : value;
      art.inspectDay(day);
    }
    slider.oninput = () => inspectDay(slider.valueAsNumber);
    slider.onpointermove = (e) => {
      if (e.pointerType !== 'mouse' || e.buttons) return;
      const box = slider.getBoundingClientRect();
      const day = Math.round(
        Math.max(0, Math.min(1, (e.clientX - box.left - 6) / (box.width - 12))) * slider.max,
      );
      if (day !== slider.valueAsNumber || !readout.textContent) inspectDay(day);
    };
    slider.onpointerleave = (e) => {
      if (e.pointerType === 'mouse' && !e.buttons && readout.textContent && items[current] === winningChapter)
        inspectDay();
    };
    slider.onblur = () => {
      if (items[current] === winningChapter && readout.textContent) inspectDay();
    };
    function update(i) {
      if (i === current || opening) return;
      const fromGrid = items[current]?.kind === 'recap';
      current = i;
      const item = items[i],
        section = sections[i],
        last = i === items.length - 1;
      stage.dataset.scene = item.kind;
      sections.forEach((node, j) => {
        node.classList.toggle('current', j === i);
        node.inert = j !== i;
      });
      q('.story-position').textContent = 'Demo · ' + (i + 1) + ' / ' + items.length;
      q('.story-progress').style.transform = 'scaleX(' + (i + 1) / items.length + ')';
      if (fromGrid) resetPreview();
      if (fromGrid && item.kind === 'style') chooseType(report.identity.match);
      if (fromGrid && item.kind === 'rhythm') weekday(report.identity.peak);
      studio.enter(item.kind);
      end.textContent = last ? 'Start over' : 'Highlights';
      if (last && revisit) {
        revisit.focus({ preventScroll: true });
        revisit = null;
      } else if (!last && document.activeElement?.closest('.highlights')) reel.focus({ preventScroll: true });
      share.textContent = last
        ? 'Share my Wrapped'
        : item.kind === 'style'
          ? controls.type === report.identity.match
            ? 'Share my archetype'
            : 'Share this archetype'
          : 'Share this moment';
      next.setAttribute('aria-label', last ? 'Replay from the beginning' : 'Next moment');
      next.classList.toggle('replay', last);
      if (item === winningChapter) inspectDay();
      art?.invalidate();
    }
    function close() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(scanFrame);
      controller.abort();
      cancelAnimationFrame(pendingPreview);
      studio.dispose();
      art?.stop();
      finishScan();
      stage.remove();
      document.body.classList.remove('show-story');
      frame.inert = nav.inert = false;
      document.dispatchEvent(new Event('wrapped-close'));
      window.scrollTo(0, before);
      restore();
    }
    function back() {
      if (history.state?.ftWrapped) history.back();
      else close();
    }
    function reveal() {
      if (!opening || stopped) return;
      const scanLine = progress.getBoundingClientRect();
      finishScan();
      opening = false;
      stage.classList.remove('scanning');
      q('.story-opening').remove();
      reel.hidden = false;
      q('.story-bottom').hidden = false;
      const startIndex = Math.max(
        0,
        items.findIndex((item) => item.kind === previewChapter),
      );
      if (startIndex) reel.scrollTop = sections[startIndex].offsetTop;
      art = window.FTStoryArt.start(
        q('.story-orbit'),
        reel,
        sections,
        reduced,
        report,
        update,
        studio,
        scanLine,
      );
      if (!reduced.matches) {
        const incoming = [
          { opacity: 0, transform: 'translateY(22px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ];
        const copy = sections[startIndex].querySelector('.story-content').animate(incoming, {
          duration: 570,
          delay: 315,
          easing: 'cubic-bezier(.18,.8,.24,1)',
          fill: 'backwards',
        });
        for (const el of [q('.story-bottom'), q('.story-top .story-position'), q('.story-top .story-back')]) {
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 490, delay: 300, fill: 'backwards' });
        }
        if (innerWidth > 900)
          q('.story-top img').animate([{ transform: 'translateY(12px)' }, { transform: 'translateY(0)' }], {
            duration: 520,
            easing: 'cubic-bezier(.16,.7,.24,1)',
          });
        reel.addEventListener('scroll', () => copy.cancel(), { once: true, signal });
      }
      update(startIndex);
      reel.focus({ preventScroll: true });
    }
    if (location.protocol !== 'file:') history.pushState({ ftWrapped: true }, '', location.href);
    window.addEventListener('popstate', close, { signal });
    q('.story-back').onclick = back;
    q('.story-opening').focus({ preventScroll: true });
    next.onclick = () => (current === gallery ? go(0) : art.stepBy(1));
    end.onclick = () => (current === gallery ? back() : go(gallery));
    share.onclick = () => shareBox(items[current]);
    document.addEventListener(
      'keydown',
      (e) => {
        if (stage.querySelector('dialog[open]')) return;
        if (e.key === 'Escape') return revisit ? go(gallery) : back();
        if (e.target === slider) return;
        if (opening || e.altKey || e.metaKey || e.ctrlKey) return;
        const step = {
          ArrowDown: 1,
          ArrowUp: -1,
          PageDown: 1,
          PageUp: -1,
          Home: -current,
          End: items.length - 1 - current,
        }[e.key];
        if (step != null) {
          e.preventDefault();
          if (e.key === 'Home' || e.key === 'End') go(current + step);
          else if (!e.repeat) art.stepBy(step);
        }
      },
      { signal },
    );
    // Demo checkpoints from frames 04/05. Keep the hero frozen on the actual
    // selected range while its viewport closes, even after changing markets.
    const openingPanel = q('.story-opening'),
      hero = frame.querySelector('.art');
    const progress = q('.scan-track'),
      fill = progress.firstElementChild;
    const counter = q('.scan-count strong'),
      noun = q('.scan-count span'),
      detail = q('.scan-detail');
    const secondVenue = q('.scan-sources span:last-child');
    const rows = [...report.lots].sort((a, b) => a.end - b.end);
    const start = performance.now();
    let previous = -1,
      lastCut = -1;
    // Keep shader setup out of the initial slide, and render each preview once.
    const previews = ['style', 'token', 'ranking', 'rank', 'crates'];
    function preview() {
      const kind = previews.shift();
      studio.thumbnail(q('[data-chapter="' + kind + '"] canvas'), kind);
    }
    const ease = (t) => t * t * (3 - 2 * t);
    const unit = (t) => Math.max(0, Math.min(1, t));
    function scan(now) {
      if (stopped) return;
      const ms = Math.max(0, now - start);
      const travel = 1 - Math.pow(1 - unit(ms / 765), 3.2);
      const run = unit(ms / 2530);
      const fraction = run * 0.36 + ease(run) * 0.64;
      const cut = innerWidth <= 900 ? 0 : Math.round(((1 - travel) * (innerWidth - 16)) / 2);
      if (cut !== lastCut) {
        openingPanel.style.left = cut + 'px';
        hero.style.setProperty('--scan-width', Math.max(0, cut - 8) + 'px');
        lastCut = cut;
      }
      fill.style.transform = 'scaleX(' + fraction + ')';
      const n = Math.floor(rows.length * fraction);
      if (ms >= 2780 && !openingPanel.classList.contains('completing'))
        openingPanel.classList.add('completing');
      if (n !== previous) {
        counter.textContent = n;
        noun.textContent = n === 1 ? 'trade scanned' : 'trades scanned';
        progress.setAttribute('aria-valuenow', n);
        const row = rows[Math.max(0, n - 1)];
        detail.textContent =
          n === 3
            ? '8 Feb · SOL/USDC'
            : n === rows.length
              ? '6 Aug · JTO/USDC'
              : date(row.end) + ' · ' + row.pair;
        secondVenue.hidden = n < 13;
        previous = n;
      }
      if (reduced.matches || ms >= 3060) {
        while (previews.length) preview();
        reveal();
        return;
      }
      if (previews.length && ms > 875 + (5 - previews.length) * 245) preview();
      scanFrame = requestAnimationFrame(scan);
    }
    scanFrame = requestAnimationFrame(scan);
  }

  function makeShare(stage, report, studio) {
    const dialog = document.createElement('dialog');
    dialog.className = 'share-preview';
    dialog.setAttribute('aria-labelledby', 'share-title');
    dialog.innerHTML = `
      <img class="share-logo" src="../../assets/chosen/share-lockup.svg" alt="Frontier Traders">
      <div class="share-box">
        <div class="share-panel">
          <div class="share-head">
            <h2 id="share-title">Share preview</h2>
            <button type="button" class="ft-close" aria-label="Close preview">
              <img src="../../assets/chosen/share-close.svg" alt="">
            </button>
          </div>
          <div class="share-placeholder"></div>
        </div>
        <div class="share-buttons">
          ${ui.button('Download PNG', 'tertiary', { arrow: false })}
          ${ui.button('Share on X', 'secondary', { link: true, arrow: false })}
        </div>
      </div>`;
    stage.append(dialog);
    const q = (selector) => dialog.querySelector(selector);
    const link = q('a');
    // Preview and download always share the same privacy-safe render.
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    canvas.setAttribute('role', 'img');
    q('.share-placeholder').append(canvas);
    const ctx = canvas.getContext('2d');
    function paint(item, hide = true) {
      const rows = item.kind === 'recap' && hide ? item.safeList : item.list;
      const main = hide || !item.big || item.kind === 'intro' ? item.public : item.big.replace('<br>', ' ');
      const copy = ['Frontier Wrapped 2026 · Demo', item.share];
      ctx.fillStyle = ui.background;
      ctx.fillRect(0, 0, 1080, 1350);
      const leverage = item.kind === 'leverage';
      if (leverage) {
        ctx.save();
        ctx.translate(540, 675);
        window.FTPlates.leverage(
          ctx,
          1080,
          1350,
          report.peakLeverage,
          window.FTPlates.leverageDuration,
          1,
          true,
        );
        ctx.restore();
      }
      const pulse = item.kind === 'rhythm';
      const illustrated = !pulse && studio.poster(ctx, item.kind);
      if (!illustrated && !pulse && !leverage) window.FTStoryArt.print(ctx, 1080, 1350, item.kind, report);
      canvas.setAttribute('aria-label', item.share + ' · ' + main);
      const lockup = stage.querySelector('.story-top img');
      // file:// images have opaque origins in Chrome. Use the wordmark fallback
      // for local exports, and the official same-origin SVG on the deployed site.
      if (location.protocol !== 'file:' && lockup.naturalWidth) {
        ctx.save();
        if (leverage) ctx.filter = 'brightness(0)';
        ctx.drawImage(lockup, 64, 64, 292, 48);
        ctx.restore();
      } else write('Frontier Traders', 64, 105, 42, leverage ? ui.background : '#fff');
      function write(text, x, y, size, color = '#fff', width = 952, right = false) {
        ctx.fillStyle = color;
        ctx.textAlign = right ? 'right' : 'left';
        ctx.font = '450 ' + size + 'px "ABC Schengen A", sans-serif';
        const fit = Math.min(1, width / ctx.measureText(text).width);
        ctx.font = '450 ' + Math.floor(size * fit) + 'px "ABC Schengen A", sans-serif';
        ctx.fillText(text, x, y);
      }
      write('Demo', 1016, 105, 36, leverage ? ui.background : '#ccc', 280, true);
      if (!leverage) write(item.share, 64, illustrated ? 982 : rows ? 430 : 550, rows ? 92 : 60);
      if (leverage) copy.push(main);
      else if (rows) {
        rows.forEach(([key, val], i) => {
          const y = 565 + i * 108;
          const value = hide && item.kind !== 'recap' ? '' : val;
          write(key, 64, y, 46, i === 0 ? '#bbff3d' : '#fff', 440);
          write(value, 1016, y, 46, i === 0 ? '#bbff3d' : '#fff', 490, true);
          copy.push(i + 1 + '. ' + key + (value ? ' · ' + value : ''));
        });
      } else {
        write(main, 64, illustrated ? 1142 : 740, 152, '#bbff3d');
        copy.push(main);
        if (!hide && item.detail) {
          write(item.detail, 64, 846, 52);
          copy.push(item.detail);
        }
      }
      if (pulse) {
        ctx.save();
        ctx.globalCompositeOperation = 'difference';
        studio.poster(ctx, item.kind);
        ctx.restore();
      }
      write('frontiertraders.com/wrapped', 64, 1280, 36, leverage ? ui.background : '#fff');
      const intent = new URL('https://twitter.com/intent/tweet');
      intent.searchParams.set('text', copy.join('\n') + '\n@joinfrontier');
      intent.searchParams.set('url', 'https://www.frontiertraders.com/wrapped');
      link.href = intent.href;
    }
    q('.ft-close').onclick = () => dialog.close();
    dialog.onclick = (event) => {
      if (event.target === dialog) dialog.close();
    };
    const download = document.createElement('a');
    q('.share-buttons button').onclick = () => {
      download.href = canvas.toDataURL('image/png');
      download.click();
    };
    return (item) => {
      paint(item);
      download.download = 'frontier-wrapped-2026-demo-' + item.kind + '.png';
      dialog.showModal();
    };
  }
  return { setup };
})();
