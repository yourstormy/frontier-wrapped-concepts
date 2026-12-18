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
  const short = (address) => address.slice(0, 12) + '...' + address.slice(-12);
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
    crates: ['Silver', 'Gold', 'Sapphire', 'Obsidian'],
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
      // Only this fixture matches the four pre-rendered market backgrounds.
      demoArtwork: true,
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
    // On a rotated phone the wallet column can be narrower than in portrait.
    // Keep both ends of the address visible even for wide base58 characters.
    const measure = document.createElement('canvas').getContext('2d');
    let fieldWidth = 0;
    function shortAddress(value) {
      let n = fieldWidth < 275 ? 8 : 12;
      while (n > 0) {
        const label = value.slice(0, n) + '...' + value.slice(-n);
        if (!fieldWidth || measure.measureText(label).width <= fieldWidth - 2) return label;
        n--;
      }
      return '...';
    }
    function validate(force = false) {
      const seen = new Set();
      let invalid = false,
        message = '';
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
        input.nextElementSibling.textContent = shortened ? shortAddress(value) : '';
      }
      q('[data-msg]').textContent = message;
      const badHandle = !!handle.value.trim() && !/^[A-Za-z0-9_]{1,15}$/.test(getHandle());
      q('.handle-error').textContent = badHandle ? 'Use 1–15 letters, numbers or _' : '';
      handle.setAttribute('aria-invalid', String(badHandle));
      cta.disabled = invalid || badHandle || !seen.size;
      cta.setAttribute('aria-disabled', String(cta.disabled));
      return !cta.disabled;
    }
    const fit = () => {
      const style = getComputedStyle(first);
      fieldWidth = first.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      measure.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      validate();
    };
    new ResizeObserver(fit).observe(first);
    document.fonts.ready.then(fit);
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
        (t, i) => `<button type="button" data-trade="${i}" aria-pressed="false">
      <span>${i + 1}</span><b>${t.pair}</b><span>${t.venue}</span><strong>${profit(t)}</strong></button>`,
      )
      .join('');
    const chartModes = `<div class="venue-modes" role="group" aria-label="Venue chart">
      <button type="button" data-view="ring" aria-pressed="true">
        <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M7.5 2a7 7 0 1 0 8.5 8.5h-4.5a3 3 0 1 1-4-4Z"/><path d="M10.5 2a7 7 0 0 1 5.5 5.5h-5.5Z"/></svg>Ring</button>
      <button type="button" data-view="bubbles" aria-pressed="false">
        <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="6" cy="9" r="4.8"/><circle cx="14" cy="5.5" r="2.6"/><circle cx="14" cy="12.5" r="2.6"/></svg>Bubbles</button>
    </div>`;
    const byVolume = venues
      .map(
        ([venue, amount], i) =>
          `<button type="button" aria-pressed="${i === 0}">
          <b>${venue}</b><small>${Math.round((100 * amount) / volume)}%</small><span>${usd.format(amount)}</span>
        </button>`,
      )
      .join('');
    const endpoint = (t, entry) => {
      const day = entry ? t.start : t.end;
      const stamp =
        date(day) + (t.start < 0 ? ' ' + new Date(Date.UTC(2026, 0, day + 1)).getUTCFullYear() : '');
      return `<span class="trade-point"><span>${entry ? 'Entry' : 'Exit'} · ${stamp}</span><b>${formatPrice(entry ? t.entry : t.exit, t.symbol)}</b></span>`;
    };
    const rank = '#' + season.rank;
    // Use ranges from the size of the field. No assumed peer wallets or PnLs.
    const bucket = Math.ceil((100 * season.rank) / season.field);
    const firstBucket = Math.min(96, Math.max(1, bucket - 2));
    const standings = Array.from({ length: 5 }, (_, i) => {
      const n = firstBucket + i;
      const start = Math.floor(((n - 1) * season.field) / 100) + 1;
      const end = Math.floor((n * season.field) / 100);
      if (start > end) return '';
      return `<tr${n === bucket ? ' aria-current="true"' : ''}><th scope="row">Top ${n}%</th>
        <td>${n === bucket ? 'You' : ''}</td><td>#${integer.format(start)} – #${integer.format(end)}</td></tr>`;
    }).join('');
    const { types, days } = window.FTIdentity;
    const archetype = types[identity.match];
    const rhythm = identity.title;
    const stepper = `<div class="type-nav">
      <button type="button" aria-label="Previous archetype">${ui.icon('ui-chevron', 14, 14)}</button>
      <button type="button" class="type-count" aria-label="Return to your archetype">
        <span></span><span>/</span><span>${types.length}</span>
      </button>
      <button type="button" aria-label="Next archetype">${ui.icon('ui-chevron', 14, 14)}</button></div>`;
    const week = `<div class="week" role="group" aria-label="Entries by weekday in UTC">${days
      .map((day, i) => {
        const count = identity.week[i];
        const busiest = count > 0 && count === identity.week[identity.peak];
        const label = day + ', ' + count + (count === 1 ? ' entry' : ' entries') + (busiest ? ', busiest day' : '');
        const caption = busiest ? '<span class="peak-day" aria-hidden="true">Busiest</span>' : '';
        return `<button type="button" aria-label="${label}" aria-pressed="${i === identity.peak}">${day.slice(0, 3)}${caption}</button>`;
      })
      .join('')}</div><div class="week-readout" role="status" aria-live="polite"></div>`;
    const firstPair = season.crates.slice(0, 2).join(' & ');
    const tiers = `<div class="tiers" role="group" aria-label="Replay crate openings">${season.crates
      .map(
        (name, i) =>
          `<button type="button" data-tier="${i}" aria-pressed="${i === 0}" aria-label="Replay ${name} crate opening">${name}</button>`,
      )
      .join('')}</div>`;
    const mult = (best.change + 1).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '×';
    return [
      {
        kind: 'intro',
        heading: `${name}${count > 1 ? ' · ' + count + ' wallets' : ''}`,
        big: `<span>${lots.length} trades,</span><br>${lots.filter((d) => d.profit > 0).length} wins`,
        extra: `<p class="market-caption">${top.pair} · ${top.venue} · Daily candles, 2026</p>`,
        share: 'Your 2026, traded.',
      },
      {
        kind: 'winner',
        heading: 'Your biggest win',
        big: profit(top),
        sub: `${top.pair} · ${top.venue} · ${date(top.start)} – ${date(top.end)}`,
        extra: `<div class="price-history"><canvas class="trade-trace" aria-hidden="true"></canvas><input type="range" min="0" max="${top.end - top.start}" value="${top.end - top.start}" aria-label="Daily closing price"></div>
          <div class="trade-ends">${endpoint(top, true)}<span class="trade-day"></span>${endpoint(top, false)}</div>`,
        share: 'Biggest win',
      },
      {
        kind: 'style',
        heading: 'What Frontier trader are you?',
        big: archetype.name,
        sub: archetype.copy,
        extra: stepper,
        share: 'My Frontier archetype',
      },
      {
        kind: 'crates',
        heading: 'Your Frontier crates',
        big: firstPair,
        sub: season.crates.length + ' opened in Season 1',
        extra: tiers,
        share: 'My Frontier crates',
      },
      {
        kind: 'ranking',
        heading: 'Your top 5 trades',
        sub: 'Ranked by realized profit',
        extra: `<div class="trade-list">${rows}</div><div class="trade-info" aria-live="polite"></div>`,
        details: leader.map(
          (t) =>
            `${endpoint(t, true)}<span class="trade-yield">${percent.format(t.change)}</span>${endpoint(t, false)}`,
        ),
        share: 'Top 5 trades',
      },
      {
        kind: 'return',
        heading: 'Your biggest return',
        caption: 'Ranked by percentage gain',
        big: percent.format(best.change),
        sub: best.pair + ' · ' + mult + ' in ' + (best.end - best.start) + ' days',
        extra: '<p class="price-pair">' + line(best) + '</p>',
        share: 'Best return',
      },
      {
        kind: 'venues',
        heading: 'Where you traded',
        sub: 'Buy and sell volume by venue',
        switcher: chartModes,
        extra: '<div class="venue-list">' + byVolume + '</div>',
        share: 'Top venues',
      },
      {
        kind: 'token',
        heading: 'You kept coming back to',
        big: favorite[0],
        sub: favorite[1] + ' of your ' + lots.length + ' trades',
        share: 'Most-traded token',
      },
      {
        kind: 'volume',
        heading: 'Your Solana spot volume',
        big: usd.format(volume),
        sub: 'Across ' + venues.length + ' venues on Solana',
        share: 'Trading volume',
      },
      {
        kind: 'rhythm',
        heading: 'Your trading rhythm',
        big: rhythm,
        extra: week,
        share: 'My trading rhythm',
      },
      {
        kind: 'leverage',
        heading: 'Peak leverage',
        big: report.peakLeverage + 'x',
        extra: '<button type="button" class="leverage-replay" aria-label="Replay peak leverage"></button>',
        share: 'Peak leverage',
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
        table: `<table class="rank-table" aria-label="Season 1 leaderboard by percentile"><thead><tr><th scope="col">Percentile</th><th scope="col" colspan="2">Rank range</th></tr></thead><tbody>${standings}</tbody></table>`,
        share: 'Season 1 rank',
      },
      {
        kind: 'recap',
        heading: 'Your highlights',
        share: 'My highlights',
      },
    ];
  }

  // The captions and compact summaries are visible without a pointer.
  // Focus and hover expand the underlying fills and amounts.
  function highlights(report) {
    const { top, best, ranked, venues, volume, favorite, season, identity, lots } = report;
    const five = ranked.slice(0, 5);
    const buys = lots.reduce((sum, t) => sum + t.entry * t.units, 0);
    const weekday = window.FTIdentity.days[identity.peak];
    const captions = {
      winner: [top.pair, formatPrice(top.entry, top.symbol) + ' → ' + formatPrice(top.exit, top.symbol)],
      style: identity.evidence,
      token: [favorite[0], Math.round((100 * favorite[1]) / lots.length) + '% of trades'],
      rhythm: [
        weekday + 's',
        Math.round((100 * identity.week[identity.peak]) / lots.length) + '% of entries',
      ],
      venues: [venues[0][0], usd.format(venues[0][1])],
      crates: ['Season 1', season.crates.join(' · ')],
    };
    const cards = [
      ['winner', 'Biggest win', profit(top), top.pair + ' · ' + date(top.start) + ' – ' + date(top.end)],
      [
        'return',
        'Best return',
        percent.format(best.change),
        best.pair + ' · ' + (best.end - best.start) + ' days',
        [
          ['Entry', formatPrice(best.entry, best.symbol)],
          ['Exit', formatPrice(best.exit, best.symbol)],
        ],
      ],
      [
        'ranking',
        'Top 5 trades',
        profit({ profit: five.reduce((sum, t) => sum + t.profit, 0) }),
        'Realized profit',
        five.slice(0, 2).map((t, i) => [i + 1 + '  ' + t.pair, profit(t)]),
      ],
      ['venues', 'Top venue', venues[0][0], Math.round((100 * venues[0][1]) / volume) + '% of volume'],
      ['token', 'Most traded', favorite[0], favorite[1] + ' of ' + lots.length + ' trades'],
      [
        'volume',
        'Spot volume',
        usd.format(volume),
        venues.length + ' venues',
        [
          ['Buys', usd.format(buys)],
          ['Sells', usd.format(volume - buys)],
        ],
      ],
      ['style', 'Trader type', window.FTIdentity.types[identity.match].name],
      ['crates', 'Crates', season.crates.length + ' opened'],
      [
        'rhythm',
        'Trading rhythm',
        identity.title,
        identity.week[identity.peak] + ' entries on ' + weekday + 's',
      ],
      [
        'leverage',
        'Leverage',
        report.peakLeverage + 'x',
        '',
        [['Perpetuals', report.peakLeverage + 'x peak']],
      ],
      [
        'rank',
        'Frontier rank',
        '#' + season.rank,
        'Top ' + Math.ceil((season.rank / season.field) * 100) + '%',
        [['Season 1', integer.format(season.field) + ' traders']],
      ],
    ];
    return `<div class="highlights">${cards
      .map(
        ([key, label, value, pair, detail]) => `
        <button type="button" class="highlight" data-chapter="${key}">
          <span class="highlight-label">${label}${ui.icon(['winner', 'rank', 'leverage'].includes(key) ? 'ui-primary' : 'ui-open')}</span>
          <span class="highlight-value">${value}</span>
          ${pair ? `<span class="highlight-pair">${pair}</span>` : ''}
          ${
            detail
              ? `<span class="highlight-more">${detail.map(([label, number]) => `<span>${label}<b>${number}</b></span>`).join('')}</span>`
              : key === 'rhythm'
                ? ''
                : '<canvas class="highlight-art" aria-hidden="true"></canvas>'
          }
          ${captions[key] ? '<span class="highlight-more"><span>' + captions[key][0] + '<b>' + captions[key][1] + '</b></span></span>' : ''}
        </button>`,
      )
      .join('')}</div>
      <div class="highlight-scrollbar" aria-hidden="true" hidden><span></span></div>`;
  }

  // Both controls navigate the same stops as the wheel and the final grid.
  function storyNavigation(stage, items, jump) {
    const names = {
      intro: 'Overview', style: 'Trader type', crates: 'Frontier crates',
      venues: 'Where you traded', rhythm: 'Trading rhythm', rank: 'PnL rank', recap: 'Highlights',
    };
    const labels = items.map((item) => names[item.kind] || item.share);
    const last = items.length - 1;
    const number = (index) => String(index + 1).padStart(2, '0');
    const count = `<span class="chapter-count" aria-hidden="true"><b></b><span>/</span>${number(last)}</span>`;
    const grid = `<svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
      <rect x="1" y="1" width="8" height="6" rx="1"/><rect x="11" y="1" width="4" height="6" rx="1"/>
      <rect x="1" y="9" width="4" height="6" rx="1"/><rect x="7" y="9" width="8" height="6" rx="1"/></svg>`;
    const open = `<button type="button" class="chapter-open" aria-haspopup="dialog" aria-controls="chapters">${count}</button>`;
    const rail = document.createElement('nav');
    rail.className = 'chapter-rail';
    rail.setAttribute('aria-label', 'Wrapped chapters');
    const menu = document.createElement('dialog');
    menu.id = 'chapters';
    menu.className = 'ft-overlay';
    menu.setAttribute('aria-labelledby', 'chapter-title');
    const links = (compact) => labels.map((name, i) => {
      const icon = i === last ? grid : '<i aria-hidden="true"></i>';
      return `<button type="button" data-stop="${i}" aria-label="${i + 1} of ${items.length}, ${name}">
        ${compact ? '<span class="chapter-no">' + number(i) + '</span>' : ''}
        <span class="chapter-name">${name}</span>${icon}</button>`;
    }).join('');
    rail.innerHTML = open + links(false);
    menu.innerHTML = `<div class="chapter-panel ft-dialog-content">
      <div class="chapter-head">
        <h2 id="chapter-title">Chapters</h2>
        ${ui.closeButton('Close chapters')}
      </div>
      <nav aria-label="Wrapped chapters">${links(true)}</nav>
    </div>`;
    const popup = ui.modal(menu);
    const footer = stage.querySelector('.story-bottom');
    footer.insertAdjacentHTML('beforeend', `${open}
      <button class="chapter-skip" type="button">${grid}<span>Highlights</span>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M8 14V2m-5 5 5-5 5 5"/></svg>
      </button>`);
    stage.append(rail, menu);
    const openers = [rail, footer].map((node) => node.querySelector('.chapter-open'));
    const skip = footer.querySelector('.chapter-skip');
    const rows = [...menu.querySelectorAll('[data-stop]')];
    const ticks = [...rail.querySelectorAll('[data-stop]')];
    let index = -1;
    for (const button of openers) {
      button.onclick = () => {
        popup.open();
        rows[index].focus({ preventScroll: true });
        rows[index].scrollIntoView({ block: 'nearest' });
      };
    }
    skip.onclick = () => jump(index === last ? 0 : last);
    menu.addEventListener('keydown', (event) => {
      const i = rows.indexOf(document.activeElement);
      const target = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: last }[event.key];
      if (target == null) return;
      event.preventDefault();
      rows[Math.max(0, Math.min(last, target))].focus();
    });
    for (const node of [rail, menu]) {
      node.addEventListener('click', (event) => {
        const button = event.target.closest('[data-stop]');
        if (!button) return;
        const destination = Number(button.dataset.stop);
        if (menu.open) popup.close(() => jump(destination));
        else jump(destination);
      });
    }
    return (next) => {
      index = next;
      const label = `Open chapters, ${labels[next]}, ${next + 1} of ${items.length}`;
      for (const opener of openers) {
        opener.querySelector('b').textContent = number(next);
        opener.setAttribute('aria-label', label);
      }
      skip.setAttribute('aria-label', next === last ? 'Back to overview' : 'Jump to highlights');
      for (const [i, tick] of ticks.entries()) {
        tick.classList.toggle('passed', i < next);
        for (const button of [tick, rows[i]]) {
          if (i === next) button.setAttribute('aria-current', 'step');
          else button.removeAttribute('aria-current');
        }
      }
    };
  }

  function openStory(name, count, restore, previewChapter) {
    const report = sampleReport();
    const items = chapters(report, name, count);
    const stage = document.createElement('main');
    stage.className = 'wrapped-stage scanning';
    stage.setAttribute('aria-label', 'Your Wrapped preview');
    stage.innerHTML = `
      <canvas class="story-orbit" aria-hidden="true"></canvas>
      <header class="story-top">
        <button class="story-back" type="button" aria-label="Back to wallets">${ui.icon('ui-back', 14, 14)}<span>Wallets</span></button>
        ${ui.logo(true)}
        <button class="story-sound" type="button" hidden aria-label="Sound" aria-pressed="false" title="Turn sound on">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none"
            stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <mask id="story-sound-gap" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16">
              <rect width="16" height="16" fill="white" stroke="none"/>
              <path class="sound-slash" pathLength="1" d="M1.5 1.5 14.5 14.5" stroke="black" stroke-width="3.6"/>
            </mask>
            <g mask="url(#story-sound-gap)">
              <path d="M1 5.5h2.7L7.5 2v12l-3.8-3.5H1Z"/>
              <path class="sound-waves" d="M10.5 5.5a4 4 0 0 1 0 5M13 3a7.8 7.8 0 0 1 0 10"/>
            </g>
            <path class="sound-slash" pathLength="1" d="M1.5 1.5 14.5 14.5"/>
          </svg>
        </button>
      </header>
      ${ui.loader(report.lots.length)}
      <div class="story-scroll" aria-label="Year in review" tabindex="0" hidden></div>
      <footer class="story-bottom" hidden>
        <button type="button" class="story-share" aria-label="Share this moment">
          <span aria-hidden="true" class="share-label">Share <span class="share-choice"><span>this moment</span><span>my highlights</span></span></span>
        </button>
      </footer>`;
    const q = (selector) => stage.querySelector(selector);
    const frame = document.querySelector('.frame');
    const before = window.scrollY;
    document.body.classList.add('scan-active');
    function finishScan() {
      document.body.classList.remove('scan-active');
      frame.querySelector('.art').style.removeProperty('--scan-width');
    }
    frame.inert = true;
    document.body.append(stage);
    document.body.classList.add('show-story');
    const audio = window.FTAudio?.create(stage);
    const reel = q('.story-scroll'),
      share = q('.story-share');
    const sections = items.map((item, i) => {
      const section = document.createElement('section');
      section.className = 'story-section ' + item.kind;
      section.dataset.kind = item.kind;
      section.setAttribute('aria-label', item.share);
      const copy = `<h2>${item.heading}</h2>
        ${item.caption ? '<p class="story-caption">' + item.caption + '</p>' : ''}${item.big ? '<div class="story-big">' + item.big + '</div>' : ''}
        ${item.sub ? '<p class="story-sub">' + item.sub + '</p>' : ''}${item.extra || ''}`;
      let content = copy;
      if (item.kind === 'recap') content = highlights(report);
      if (item.kind === 'rank')
        content = `<div class="rank-ends" aria-hidden="true"><span>#1</span><span>#${integer.format(report.season.field)}</span></div><div class="rank-summary">${copy}</div>${item.table}`;
      const block = `<div class="story-content">${content}</div>`;
      section.innerHTML = `<div class="story-rail"><div class="story-surface">${item.switcher || ''}${block}</div></div>`;
      reel.append(section);
      return section;
    });
    const controls = { type: report.identity.match, day: report.identity.peak, tier: 0 };
    controls.onInteraction = audio?.interaction;
    controls.chartPoint = (kind, point) => {
      if (stage.dataset.scene === kind)
        audio?.chart(point == null || point === -1 ? null : kind + ':' + point);
    };
    const studio = window.FTStudio.create(report, controls, reduced, () => art?.invalidate());
    const typeItem = items.find((item) => item.kind === 'style');
    const navButtons = q('.type-nav').querySelectorAll('button');
    q('.style .story-big').setAttribute('aria-live', 'polite');
    function chooseType(index, manual = false) {
      const { types } = window.FTIdentity;
      const previous = controls.type;
      controls.type = (index + types.length) % types.length;
      if (manual && previous !== controls.type) audio?.interaction('style');
      const example = controls.type !== report.identity.match;
      const type = types[controls.type];
      q('.style .story-big').textContent = type.name;
      q('.style .story-sub').textContent = type.copy;
      q('.type-count span').textContent = String(controls.type + 1).padStart(2, '0');
      q('.type-count').setAttribute(
        'aria-label',
        `${controls.type + 1} of ${types.length}. Return to your archetype`,
      );
      navButtons[0].disabled = controls.type === 0;
      navButtons[2].disabled = controls.type === types.length - 1;
      typeItem.share = example ? 'Frontier archetypes' : 'My Frontier archetype';
      studio.changeType();
    }
    navButtons[0].onclick = () => chooseType(controls.type - 1, true);
    navButtons[2].onclick = () => chooseType(controls.type + 1, true);
    navButtons[1].onclick = () => chooseType(report.identity.match, true);
    const week = [...q('.week').children];
    const rhythmTitle = q('.rhythm .story-big');
    function weekday(i) {
      const next = report.identity.rhythms[i];
      if (i !== controls.day) {
        rhythmTitle.textContent = next.name;
        if (!reduced.matches) {
          rhythmTitle.animate(
            [{ transform: 'translateY(0.055em)', opacity: 0.67 }, { transform: 'none', opacity: 1 }],
            { duration: 275, easing: 'cubic-bezier(.22,.7,.15,1)' },
          );
        }
      }
      controls.day = i;
      const amount = report.identity.week[i];
      const day = window.FTIdentity.days[i];
      const pct = Math.round((amount * 100) / report.lots.length);
      q('.week-readout').textContent =
        day + 's · ' + amount + (amount === 1 ? ' entry' : ' entries') + ' · ' + pct + '% of trades';
      q('.week-readout').setAttribute('aria-label', next.name + '. ' + q('.week-readout').textContent);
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
      btn.onclick = () => {
        audio?.chart('week:' + i);
        weekday(i);
      };
      btn.onpointermove = (e) => {
        if (e.pointerType === 'mouse' && controls.day !== i) weekday(i);
      };
    });
    const tiers = [...q('.tiers').children];
    controls.select = (i) => {
      controls.tier = i;
      const start = i - (i % 2);
      const pair = report.season.crates.slice(start, start + 2).join(' & ');
      const crates = items.find((item) => item.kind === 'crates');
      if (crates.big !== pair) {
        crates.big = pair;
        q('.crates').dataset.pair = start / 2;
        const title = q('.crates .story-big');
        title.textContent = pair;
        if (!reduced.matches)
          title.animate(
            [
              { opacity: 0.05, transform: 'translateY(5px)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 450, easing: 'cubic-bezier(.25,.66,.24,1)' },
          );
      }
      tiers.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    };
    tiers.forEach((b, i) => (b.onclick = () => studio.play(i)));
    const gallery = items.length - 1;
    const tiles = [...q('.highlights').children];
    let revisit = null;
    q('.leverage-replay').onclick = () => art.replayLeverage();
    for (const tile of tiles) {
      tile.onclick = () => {
        revisit = tile;
        go(items.findIndex((item) => item.kind === tile.dataset.chapter));
      };
    }
    let art;
    const tradeBtns = [...q('.trade-list').children];
    function inspectTrade(index) {
      controls.trade = index;
      art?.select(index);
      tradeBtns.forEach((row, i) => row.setAttribute('aria-pressed', String(index === i)));
      q('.trade-info').innerHTML = items.find((item) => item.kind === 'ranking').details[index];
    }
    tradeBtns.forEach((button, i) => {
      button.onclick = button.onfocus = () => {
        audio?.chart('trade-list:' + i);
        inspectTrade(i);
      };
      button.onpointermove = (e) => {
        if (e.pointerType === 'mouse' && button.getAttribute('aria-pressed') !== 'true') inspectTrade(i);
      };
    });
    controls.inspectPlate = (kind, index, candle) => {
      if (kind === 'ranking') controls.chartPoint(kind, index < 0 ? null : index + ':' + candle);
      if (kind === 'venues') selectVenue(index);
      if (kind === 'ranking' && tradeBtns[index]?.getAttribute('aria-pressed') === 'false')
        inspectTrade(index);
    };
    const modes = [...q('.venue-modes').children];
    const panel = q('.venues');
    function setView(mode) {
      const view = mode.dataset.view;
      if (view !== controls.view) audio?.venue(-1);
      controls.view = view;
      for (const tab of modes) tab.setAttribute('aria-pressed', String(tab === mode));
      if (art) art.venueView(view);
      else panel.dataset.view = view;
    }
    for (const mode of modes) mode.onclick = () => setView(mode);
    const preferredView = previewChapter != null && new URLSearchParams(location.search).get('view');
    setView(modes.find((tab) => tab.dataset.view === preferredView) || modes[0]);
    const venues = [...q('.venue-list').children];
    // Keep each sound attached to the same venue in the legend, ring and bubbles.
    function selectVenue(index) {
      audio?.venue(index);
      if (!venues[index] || controls.venue === index) return;
      venues.forEach((row, j) => row.setAttribute('aria-pressed', String(index === j)));
      controls.venue = index;
      art.venue(index);
    }
    venues.forEach((button, i) => {
      button.onclick = button.onfocus = () => selectVenue(i);
      button.onpointerenter = (e) => {
        if (e.pointerType === 'mouse') selectVenue(i);
      };
      button.onpointerleave = button.onblur = () => {
        if (controls.venue === i) audio?.venue(-1);
      };
    });
    reel.addEventListener('pointerleave', () => {
      audio?.venue(-1);
      audio?.chart(null);
    });
    let current = -1,
      stopped = false,
      opening = true,
      scanFrame;
    const controller = new AbortController();
    const { signal } = controller;
    chooseType(report.identity.match);
    weekday(report.identity.peak);
    const shareBox = window.FTShare.create(stage, report, studio, controls, {
      usd,
      percent,
      integer,
      profit,
      date,
    });
    function go(i) {
      art.go(current, Math.max(0, Math.min(i, items.length - 1)));
    }
    const chapterAt = storyNavigation(stage, items, (destination) => {
      if (opening || destination === current) return;
      revisit = null;
      go(destination);
    });
    const slider = q('.price-history input'),
      readout = q('.trade-day');
    const winningChapter = items.find((item) => item.kind === 'winner');
    function inspectDay(day = null) {
      controls.chartPoint('winner', day);
      const { start, end, symbol } = report.top;
      const key = start + (day ?? end - start);
      const value = date(key) + ' · ' + formatPrice(market(symbol).candles[key][3], symbol);
      slider.setAttribute('aria-valuetext', value);
      slider.value = key - start;
      readout.textContent = day === null ? '' : value;
      art?.inspectDay(day);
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
      if (current >= 0) audio?.transition(i - current);
      const fromGrid = items[current]?.kind === 'recap';
      current = i;
      const item = items[i],
        section = sections[i],
        last = i === items.length - 1;
      stage.dataset.scene = item.kind;
      audio?.selectScreen(item.kind, item.share, i, items.length);
      chapterAt(i);
      const backButton = q('.story-back');
      const destination = revisit && !last ? 'Highlights' : 'Wallets';
      backButton.querySelector('span').textContent = destination;
      backButton.setAttribute('aria-label', 'Back to ' + destination.toLowerCase());
      sections.forEach((node, j) => {
        node.classList.toggle('current', j === i);
        node.inert = j !== i;
      });
      if (fromGrid && item.kind === 'style') chooseType(report.identity.match);
      if (fromGrid && item.kind === 'rhythm') weekday(report.identity.peak);
      studio.enter(item.kind);
      if (last && revisit) {
        revisit.focus({ preventScroll: true });
        revisit = null;
      } else if (!last && document.activeElement?.closest('.highlights')) reel.focus({ preventScroll: true });
      share.setAttribute('aria-label', last ? 'Share my highlights' : 'Share this moment');
      if (item === winningChapter) inspectDay();
      art?.invalidate();
    }
    function close() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(scanFrame);
      controller.abort();
      audio?.destroy();
      studio.dispose();
      art?.stop();
      finishScan();
      stage.remove();
      document.body.classList.remove('show-story');
      frame.inert = false;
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
        audio?.countLeverage,
      );
      inspectTrade(0);
      if (!reduced.matches) {
        const incoming = [
          { opacity: 0, transform: 'translateY(22px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ];
        if (startIndex === gallery) {
          for (const tile of tiles)
            tile.animate(incoming, {
              duration: 480,
              delay: 310 + Number(tile.dataset.delay) * 1300,
              easing: 'cubic-bezier(.18,.8,.24,1)',
              fill: 'backwards',
            });
        }
        const copy = sections[startIndex].querySelector('.story-content').animate(incoming, {
          duration: 570,
          delay: 315,
          easing: 'cubic-bezier(.18,.8,.24,1)',
          fill: 'backwards',
        });
        for (const el of stage.querySelectorAll('.story-bottom, .story-top button, .chapter-rail')) {
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 490, delay: 300, fill: 'backwards' });
        }
        if (innerWidth > 900)
          q('.story-top .lockup').animate(
            [{ transform: 'translateY(12px)' }, { transform: 'translateY(0)' }],
            {
              duration: 520,
              easing: 'cubic-bezier(.16,.7,.24,1)',
            },
          );
        reel.addEventListener('scroll', () => copy.updatePlaybackRate(2), { once: true, signal });
      }
      update(startIndex);
      audio?.reveal();
      reel.focus({ preventScroll: true });
    }
    if (location.protocol !== 'file:') history.pushState({ ftWrapped: true }, '', location.href);
    window.addEventListener('popstate', close, { signal });
    q('.story-back').onclick = () => (revisit ? go(gallery) : back());
    q('.story-opening').focus({ preventScroll: true });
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
    const tip = q('.scan-headphones'),
      scanCenter = q('.scan-center'),
      sources = q('.scan-sources');
    const secondVenue = sources.querySelector('span:last-child');
    const rows = [...report.lots].sort((a, b) => a.end - b.end);
    const start = performance.now();
    const tipDuration = 2050;
    let scanStart,
      previous = -1,
      lastCut = -1;
    const ease = (t) => t * t * (3 - 2 * t);
    const unit = (t) => Math.max(0, Math.min(1, t));
    function scan(now) {
      if (stopped) return;
      const elapsed = Math.max(0, now - start);
      const travel = window.FTMotion.travel(elapsed / 770, 0.135, 0.715);
      const cut = innerWidth <= 900 ? 0 : Math.round(((1 - travel) * (innerWidth - 16)) / 2);
      if (cut !== lastCut) {
        openingPanel.style.left = cut + 'px';
        hero.style.setProperty('--scan-width', Math.max(0, cut - 8) + 'px');
        lastCut = cut;
      }
      // Slide the hero away during the listening cue. Start the scan clock
      // only when the counter is visible, so its first frame is always zero.
      if (scanStart == null) {
        if (!reduced.matches && elapsed < tipDuration) {
          const remaining = tipDuration - elapsed;
          if (remaining < 380) {
            const exit = ease(1 - remaining / 380);
            tip.style.opacity = 1 - exit;
            tip.style.transform = 'translateY(' + -14 * exit + 'px)';
          }
          scanFrame = requestAnimationFrame(scan);
          return;
        }
        openingPanel.removeAttribute('aria-labelledby');
        tip.remove();
        scanCenter.hidden = false;
        sources.hidden = false;
        scanStart = now;
        if (!reduced.matches) audio?.scan(scanStart);
      }
      const ms = now - scanStart;
      const run = unit(ms / 2530);
      const fraction = run * 0.36 + ease(run) * 0.64;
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
        reveal();
        return;
      }
      scanFrame = requestAnimationFrame(scan);
    }
    scanFrame = requestAnimationFrame(scan);
  }

  return { setup };
})();
