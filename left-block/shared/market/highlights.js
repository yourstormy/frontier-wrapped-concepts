// The selection is editorial. Return always uses the two quoted daily closes.
window.FTHighlights = (() => {
  'use strict';
  const moments = [
    [223, 264, 'USELESS'],
    [13, 35, 'SOL'],
    [229, 241, 'HNT'],
    [92, 126, 'JTO'],
    [191, 234, 'PUMP'],
    [227, 267, 'SOL'],
  ];
  const scales = {
    USELESS: [0.015, 0.37, [0.05, 0.15, 0.25, 0.35], 5],
    SOL: [47, 155, [60, 90, 120, 150], 2],
    HNT: [0.12, 1.78, [0.3, 0.7, 1.1, 1.5], 4],
    JTO: [0.1, 0.91, [0.2, 0.4, 0.6, 0.8], 4],
    PUMP: [0.001, 0.0135, [0.002, 0.005, 0.008, 0.011], 6],
  };
  const markets = new Map();
  for (const [symbol, [low, high, ticks, digits]] of Object.entries(scales)) {
    const currency = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: digits,
    });
    const pool = window.FTSolanaPools[symbol];
    markets.set(symbol, {
      ...pool,
      symbol,
      pair: symbol + '/' + pool.quote,
      url: 'https://www.geckoterminal.com/solana/pools/' + pool.address,
      low,
      high,
      ticks,
      currency,
    });
  }
  const market = (symbol) => markets.get(symbol);
  const formatPrice = (price, symbol) => market(symbol).currency.format(price);
  const change = new Intl.NumberFormat('en-US', {
    style: 'percent',
    signDisplay: 'exceptZero',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Published Season 1 PnL standings and weekly top-ten finishes, Sep 23 – Nov 7.
  // Source: https://www.frontiertraders.com/seasons/s1/recap
  const leaders = [
    [
      'SpiritedReefPuffin',
      '+$306.3K',
      [
        [1, 1, '+$190.7K'],
        [4, 4, '+$9.1K'],
        [7, 2, '+$9.8K'],
      ],
    ],
    [
      'GOODWIN',
      '+$264.6K',
      [
        [1, 4, '+$65.4K'],
        [5, 5, '+$4.2K'],
        [6, 1, '+$26.5K'],
      ],
    ],
    [
      'Digger',
      '+$220.3K',
      [
        [2, 2, '+$28.4K'],
        [4, 2, '+$16.5K'],
        [5, 3, '+$9.4K'],
        [6, 2, '+$17.8K'],
      ],
    ],
  ];

  function icon(path, size = 18) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${path}"/></svg>`;
  }
  const chevron = icon('M5 9l7 7 7-7', 16);
  const arrow = icon('M5 19 19 5M6 5h13v13', 16);
  // Each trace covers exactly the dates used to compute the displayed change.
  function priceTrace(asset, start, end) {
    const closes = asset.candles.slice(start, end + 1).map((day) => day[3]);
    const low = Math.min(...closes);
    const range = Math.max(...closes) - low;
    const y = (close) => range ? (26 - 22 * (close - low) / range).toFixed(2) : 15;
    const points = closes.map((price, i) => `${(2 + 84 * i / (end - start)).toFixed(2)},${y(price)}`);
    return `<svg class="ft-trace" viewBox="0 0 90 30" fill="none" aria-hidden="true">
      <polyline points="${points.join(' ')}" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
      <circle cx="86" cy="${y(closes.at(-1))}" r="2.4" fill="currentColor"/>
    </svg>`;
  }
  function coins({ symbol, quote }) {
    const img = (token) =>
      `<img alt="" width="28" height="28" src="../../assets/tokens/${token}.${token === 'SOL' || token === 'PUMP' ? 'jpg' : 'png'}">`;
    return `<span class="ft-coins" aria-hidden="true">${img(symbol)}${img(quote)}</span>`;
  }

  function mount(root, dates, choose) {
    const readout = root.querySelector('.ft-readout');
    readout.innerHTML = `<button type="button" class="ft-pair" aria-haspopup="dialog">
        <span class="ft-pair-id"></span></button>
        <div class="ft-detail" hidden></div>`;
    const pair = readout.querySelector('.ft-pair');
    const actions = root.querySelector('.ft-actions');
    actions.insertAdjacentHTML(
      'afterbegin',
      window.FTComponents.dropdown() +
        window.FTComponents.action(
          'traders',
          'Top traders',
          'ft-top',
          'aria-label="Top traders" aria-haspopup="dialog"',
        ),
    );
    const trigger = actions.querySelector('.ft-symbol');
    const dialog = document.createElement('dialog');
    dialog.className = 'ft-choices ft-overlay';
    dialog.setAttribute('aria-label', 'Explore 2026');
    dialog.innerHTML = `
      ${window.FTComponents.dialogBrand()}
      <div class="ft-choice-sheet ft-sheet">
        <div class="ft-choice-head">
          <div class="ft-segments" role="group" aria-label="Explore">
            <button type="button" data-view="markets" aria-controls="ft-markets">Market moves</button>
            <button type="button" data-view="leaders" aria-controls="ft-leaders">Top traders</button>
          </div>
          ${window.FTComponents.closeButton('Close highlights')}
        </div>
      <div id="ft-markets" data-panel="markets">
        <div class="ft-colhead"><span>Solana pairs</span><span>USD change</span></div>
        ${moments
          .map(([start, end, symbol], i) => {
            const asset = market(symbol);
            const gain = asset.candles[end][3] / asset.candles[start][3] - 1;
            return `<div class="ft-choice-row">
            <button class="ft-choice" type="button" data-moment="${i}">
              ${coins(asset)}
              <span class="ft-line"><b>${asset.pair}</b><small>${asset.venue} · ${dates[start]} – ${dates[end]}</small></span>
              ${priceTrace(asset, start, end)}
              <strong>${change.format(gain)}</strong>
            </button>
            <a class="ft-source" href="${asset.url}" target="_blank" rel="noopener noreferrer" aria-label="View ${asset.pair} on ${asset.venue} in GeckoTerminal">${arrow}</a>
          </div>`;
          })
          .join('')}
        <p>Daily closes in USD · 2026 · GeckoTerminal</p>
      </div>
      <div id="ft-leaders" data-panel="leaders" hidden>
        <div class="ft-colhead"><span>Frontier Season 1</span><span>Top 3 by PnL</span></div>
        ${leaders
          .map(
            ([name, total, weeks], i) => `
          <details name="trader" ${i === 0 ? 'open' : ''}>
            <summary><span>0${i + 1}</span><b>${name}</b><strong>${total}</strong>${chevron}</summary>
            <table class="ft-weeks" aria-label="${name} weekly top 10 finishes">
              <thead><tr><th>Top 10 finishes</th><th>Rank</th><th>PnL</th></tr></thead>
              <tbody>
                ${weeks.map(([week, rank, pnl]) => `<tr><td>Week ${week}</td><td>#${rank}</td><td>${pnl}</td></tr>`).join('')}
              </tbody>
            </table>
          </details>`,
          )
          .join('')}
        <p>23 Sep – 7 Nov 2026 · <a href="https://www.frontiertraders.com/seasons/s1/recap" target="_blank" rel="noopener noreferrer">Season standings ${arrow}</a></p>
      </div>
      </div>`;
    document.body.append(dialog);
    function view(name) {
      dialog.querySelectorAll('[data-panel]').forEach((panel) => (panel.hidden = panel.dataset.panel !== name));
      dialog.querySelectorAll('[data-view]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.view === name));
      });
      trigger.setAttribute('aria-expanded', String(name === 'markets'));
      if (!dialog.open) dialog.showModal();
      dialog.querySelector('[data-panel]:not([hidden])').scrollTop = 0;
      dialog.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    }
    trigger.onclick = pair.onclick = () => view('markets');
    actions.querySelector('.ft-top').onclick = () => view('leaders');
    dialog.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button?.dataset.view) view(button.dataset.view);
      if (button?.hasAttribute('data-moment')) {
        dialog.close();
        choose(Number(button.dataset.moment));
      }
      if (button?.classList.contains('ft-close')) dialog.close();
      if (e.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      trigger.setAttribute('aria-expanded', 'false');
      root.dispatchEvent(new Event('highlights-close'));
    });
    const scene = root.querySelector('.ft-scene');
    const description = scene.getAttribute('aria-label').replace(/^SOL /, '');
    let shown;
    return {
      destroy() {
        dialog.remove();
      },
      get open() {
        return dialog.open;
      },
      update(index, custom) {
        const asset = market(moments[index][2]);
        if (shown !== asset) {
          shown = asset;
          readout.querySelector('.ft-pair-id').innerHTML =
            `<span class="ft-line"><b>${asset.pair}</b><small class="ft-quote">Solana · ${asset.venue} · 1D</small></span>`;
          pair.setAttribute('aria-label', 'Market moves, ' + asset.pair + ' on Solana, ' + asset.venue);
          scene.setAttribute('aria-label', asset.pair + ' ' + description);
        }
        dialog.querySelectorAll('[data-moment]').forEach((row, i) => {
          row.setAttribute('aria-current', String(!custom && i === index));
        });
      },
    };
  }
  return { market, moments, formatPrice, mount };
})();
