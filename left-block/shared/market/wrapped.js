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
  const walletLabels = { one: 'wallet', other: 'wallets' };
  const plurals = new Intl.PluralRules('en-US');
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
  ];
  const season = {
    crates: 2,
    tier: 'Sapphire',
    perpsVolume: 2100000,
    events: ['Seoul', 'London'],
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
      venues: [...venues].sort(descending),
      favorite: [...counts].sort(descending)[0],
      long: lots.filter((t) => t.end - t.start >= 7).length,
      season,
    };
  }

  const arrow =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3v17m-7-7 7 7 7-7"/></svg>';
  function setup(form) {
    const q = (selector) => form.querySelector(selector);
    const input = q('[data-input]'),
      handle = q('input[aria-label^="X handle"]');
    const msg = q('[data-msg]'),
      chips = q('[data-chips]'),
      cta = q('[data-cta]');
    const plus = q('[data-plus]');
    const wallets = [];
    const hint = matchMedia('(max-width: 420px)');
    function fit() {
      input.placeholder = hint.matches ? 'Wallet address' : 'Paste a Solana wallet address';
    }
    hint.addEventListener('change', fit);
    fit();
    const note = q('.note');
    const defaultNote = note.textContent;
    const info = q('.lab img');
    const help = document.createElement('button');
    help.type = 'button';
    help.className = 'wallet-help';
    help.setAttribute('aria-label', 'Wallet help');
    help.title = info.title;
    info.replaceWith(help);
    help.append(info);
    help.onclick = () => input.focus();
    q('.lab').insertAdjacentHTML(
      'beforeend',
      '<button type="button" class="demo-wallet">Use demo wallet</button>',
    );
    const demo = q('.demo-wallet');
    q('.lab .opt').insertAdjacentHTML('afterend', '<span class="handle-error" role="status"></span>');
    input.setAttribute('aria-describedby', 'wallet-error');
    msg.id = 'wallet-error';
    handle.autocapitalize = 'none';
    const getHandle = () => handle.value.trim().replace(/^@/, '');
    function validate(showErrors = false) {
      const value = input.value.trim();
      let issue = '';
      if (value && !validAddress(value)) issue = 'Enter a valid Solana wallet address.';
      else if (wallets.includes(value)) issue = 'That wallet is already added.';
      const badHandle = handle.value.trim() && !/^[A-Za-z0-9_]{1,15}$/.test(getHandle());
      msg.textContent = showErrors ? issue : '';
      msg.classList.toggle('show', Boolean(msg.textContent));
      q('[data-fld]').classList.toggle('err', Boolean(msg.textContent));
      input.setAttribute('aria-invalid', String(Boolean(msg.textContent)));
      q('.handle-error').textContent = badHandle ? 'Use 1–15 letters, numbers or _' : '';
      handle.setAttribute('aria-invalid', String(Boolean(badHandle)));
      cta.disabled = !!(issue || badHandle || (!wallets.length && !value));
      note.textContent =
        value || wallets.length
          ? 'Demo preview · Sample trades only. Wallets stay on this device.'
          : defaultNote;
      cta.classList.toggle('ready', !cta.disabled);
      cta.setAttribute('aria-disabled', String(cta.disabled));
      return !issue && !!value;
    }
    function render() {
      demo.disabled = wallets.includes(demoWallet);
      demo.textContent = demo.disabled ? 'Demo added' : 'Use demo wallet';
      chips.replaceChildren();
      for (const address of wallets) {
        const chip = document.createElement('div');
        chip.className = 'chip';
        chip.textContent = short(address);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '×';
        remove.setAttribute('aria-label', 'Remove ' + short(address));
        remove.onclick = () => {
          wallets.splice(wallets.indexOf(address), 1);
          render();
          input.focus();
        };
        chip.append(remove);
        chips.append(chip);
      }
      validate(true);
    }
    function add() {
      if (validate(true)) {
        wallets.push(input.value.trim());
        input.value = '';
        render();
      }
      input.focus();
    }
    // Keep a pending blur error from moving the button between press and click.
    demo.addEventListener('pointerdown', (event) => event.preventDefault());
    function fillDemo() {
      input.value = demoWallet;
      input.scrollLeft = 0;
      validate(true);
    }
    demo.onclick = () => {
      fillDemo();
      (cta.disabled ? handle : cta).focus();
    };
    plus.onclick = add;
    input.oninput = (e) => validate(e.inputType === 'insertFromPaste' || input.value.length >= 32);
    input.onblur = (event) => {
      if (event.relatedTarget !== demo) validate(true);
    };
    handle.oninput = () => validate(true);
    input.onkeydown = (e) => {
      if (e.key === 'Enter') add();
    };
    handle.onkeydown = (e) => {
      if (e.key === 'Enter') cta.click();
    };
    cta.onclick = () => {
      validate(true);
      if (cta.disabled) return;
      const addresses = input.value.trim() ? [...wallets, input.value.trim()] : wallets.slice();
      const name = getHandle() ? '@' + getHandle() : short(addresses[0]);
      openStory(name, addresses.length, () => cta.focus({ preventScroll: true }));
    };
    render();
    if (new URLSearchParams(location.search).has('demo')) {
      fillDemo();
      requestAnimationFrame(() => cta.click());
    }
  }

  const profit = (t) => (t.profit > 0 ? '+' : '') + usd.format(t.profit);
  function chapters(report, name, count) {
    const { top, ranked, best, venues, favorite, volume, long, lots, season } = report;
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
    const archetype = long > lots.length / 2 ? 'The patient one' : 'The quick draw';
    const mult = (best.change + 1).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '×';
    return [
      {
        kind: 'intro',
        heading: name,
        big: 'Your 2026,<br>traded.',
        sub: `${count} ${walletLabels[plurals.select(count)]} · ${lots.length} sample trades across Solana`,
        share: 'Your 2026, traded.',
        public: 'A year on Solana',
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
        number: best.change,
        format: percent,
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
        number: volume,
        format: usd,
        sub: 'Across ' + venues.length + ' venues on Solana',
        share: 'Trading volume',
        public: venues.length + ' venues',
      },
      {
        kind: 'style',
        heading: 'Your trading style',
        big: archetype,
        sub: 'You held ' + long + ' of ' + lots.length + ' positions for at least a week.',
        share: 'Trading style',
        public: archetype,
      },
      {
        kind: 'crates',
        heading: 'Your Frontier crates',
        big: season.tier,
        sub: season.crates + ' crates opened · ' + usd.format(season.perpsVolume) + ' in perps volume',
        share: 'Frontier crates',
        public: season.tier,
        detail: season.crates + ' opened in Season 1',
      },
      {
        kind: 'stops',
        heading: 'Your Season 1 stops',
        big: season.events.join('<br>'),
        sub: 'Two live showdowns with Frontier',
        share: 'Season 1 stops',
        public: season.events.join(' · '),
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
        share: 'Season 1 rank',
        public: 'Frontier Season 1',
      },
      {
        kind: 'recap',
        heading: 'Your 2026, traded.',
        sub: name,
        list: [
          ['Top trade', top.pair + ' ' + profit(top)],
          ['Best return', best.pair + ' ' + percent.format(best.change)],
          ['Trading style', archetype],
          ['Frontier rank', rank],
        ],
        share: 'My 2026, traded.',
        public: archetype,
        safeList: [
          ['Top trade', top.pair],
          ['Best return', best.pair],
          ['Trading style', archetype],
        ],
      },
    ];
  }

  function openStory(name, count, restore) {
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
      <section class="story-opening" tabindex="-1" aria-label="Scanning Solana demo">
        <div class="scan-center">
          <div class="scan-label"><h2>Scanning Solana</h2><p>Pricing each trade at the moment it happened.</p></div>
          <div class="scan-count"><strong>0</strong><p>Trades read</p></div>
          <div class="scan-track" role="progressbar" aria-label="Demo progress" aria-valuenow="0"><div></div></div>
        </div>
        <div class="scan-sources">
          <p>Venues found</p>
          <div><span><img src="../../assets/chosen/jupiter.svg" alt="">Jupiter</span>
            <span><img src="../../assets/chosen/raydium.svg" alt="">Raydium</span></div>
        </div>
      </section>
      <div class="story-scroll" aria-label="Year in review" tabindex="0" hidden></div>
      <footer class="story-bottom" hidden>
        <button type="button" class="story-end">Summary</button>
        <button type="button" class="story-share">Share this moment</button>
        <button type="button" class="story-next" aria-label="Next moment">${arrow}</button>
      </footer>
      <div class="story-progress"></div>`;
    const q = (selector) => stage.querySelector(selector);
    const frame = document.querySelector('.frame'),
      nav = document.querySelector('.vnav');
    const before = window.scrollY;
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
      const summary =
        item.kind === 'recap'
          ? '<div class="recap-list">' +
            item.list
              .map(([lab, value]) => '<div><span>' + lab + '</span><b>' + value + '</b></div>')
              .join('') +
            '</div>'
          : '';
      section.innerHTML = `<div class="story-content">
        <h2>${item.heading}</h2>${item.big ? '<div class="story-big">' + item.big + '</div>' : ''}
        <p class="story-sub">${item.sub}</p>${item.extra || summary}</div>`;
      reel.append(section);
      return section;
    });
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
    tradeBtns.forEach((button, i) => (button.onclick = () => inspectTrade(i)));
    inspectTrade(0);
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
      scanFrame,
      roll = 0,
      hiddenValues = true;
    const controller = new AbortController();
    const { signal } = controller;
    const shareBox = makeShare(
      stage,
      report,
      () => items[current],
      () => hiddenValues,
      (value) => (hiddenValues = value),
    );
    const next = q('.story-next');
    let journey = 0;
    function interrupt() {
      cancelAnimationFrame(journey);
      journey = 0;
      reel.classList.remove('travelling');
    }
    reel.addEventListener('wheel', interrupt, { signal, passive: true });
    reel.addEventListener('pointerdown', interrupt, { signal, passive: true });
    function go(i) {
      const index = Math.max(0, Math.min(i, items.length - 1));
      const dest = sections[index].offsetTop;
      interrupt();
      const skip = Math.abs(index - current) > 1;
      if (reduced.matches || skip) {
        if (skip) art.jump(current, index);
        reel.scrollTo({ top: dest, behavior: 'instant' });
        return;
      }
      const start = performance.now(),
        origin = reel.scrollTop;
      const duration = Math.max(280, (1000 * Math.abs(dest - origin)) / reel.clientHeight);
      reel.classList.add('travelling');
      function travel(now) {
        const phase = reduced.matches ? 1 : Math.min(1, (now - start) / duration);
        reel.scrollTop = origin + (dest - origin) * (0.5 - 0.5 * Math.cos(Math.PI * phase));
        if (phase < 1) journey = requestAnimationFrame(travel);
        else interrupt();
      }
      journey = requestAnimationFrame(travel);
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
      if (current >= 0) {
        const outgoing = items[current];
        if (outgoing.number != null) sections[current].querySelector('.story-big').textContent = outgoing.big;
      }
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
      end.textContent = last ? 'Start over' : 'Summary';
      share.textContent = last ? 'Share my Wrapped' : 'Share this moment';
      next.setAttribute('aria-label', last ? 'Replay from the beginning' : 'Next moment');
      next.classList.toggle('replay', last);
      cancelAnimationFrame(roll);
      // The winning trade stays fixed. Its price trace is driven by the same
      // scroll sample as the two background rails, including on reverse scroll.
      if (item === winningChapter) inspectDay();
      if (item.number != null) {
        const value = section.querySelector('.story-big');
        const start = performance.now();
        function countUp(time) {
          const progress = reduced.matches ? 1 : Math.min(1, (time - start) / 860);
          value.textContent = item.format.format(item.number * (1 - Math.pow(1 - progress, 3)));
          if (progress < 1) roll = requestAnimationFrame(countUp);
        }
        countUp(start);
      }
      art.invalidate();
    }
    function close() {
      if (stopped) return;
      stopped = true;
      interrupt();
      cancelAnimationFrame(scanFrame);
      controller.abort();
      cancelAnimationFrame(roll);
      art?.stop();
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
      opening = false;
      stage.classList.remove('scanning');
      q('.story-opening').remove();
      reel.hidden = false;
      q('.story-bottom').hidden = false;
      art = window.FTStoryArt.start(q('.story-orbit'), reel, sections, reduced, report, update);
      update(0);
      reel.focus({ preventScroll: true });
    }
    if (location.protocol !== 'file:') history.pushState({ ftWrapped: true }, '', location.href);
    window.addEventListener('popstate', close, { signal });
    q('.story-back').onclick = back;
    q('.story-opening').focus({ preventScroll: true });
    next.onclick = () => go(current === items.length - 1 ? 0 : current + 1);
    end.onclick = () => (current === items.length - 1 ? back() : go(items.length - 1));
    share.onclick = () => shareBox();
    document.addEventListener(
      'keydown',
      (e) => {
        if (stage.querySelector('dialog[open]')) return;
        if (e.key === 'Escape') return back();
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
          go(current + step);
        }
      },
      { signal },
    );
    window.addEventListener(
      'resize',
      () => {
        if (opening) return;
        interrupt();
        reel.scrollTo({ top: sections[current].offsetTop, behavior: 'instant' });
      },
      { signal },
    );
    // Prototype scan. The Figma frame shows 186 fills at 143/440 completion.
    // This readout is independent of the 16 example positions in the story.
    const counter = q('.scan-count strong');
    const progress = q('.scan-track');
    const fill = progress.firstElementChild;
    const start = performance.now();
    function scan(now) {
      if (stopped) return;
      const t = reduced.matches ? 1 : Math.max(0, (now - start) / 2350);
      const read = Math.min(1, t / 0.32);
      const price = Math.min(1, Math.max(0, (t - 0.5) / 0.43));
      const done = (143 * read + 297 * price * price * (3 - 2 * price)) / 440;
      counter.textContent = Math.round(186 * read);
      fill.style.transform = 'scaleX(' + done + ')';
      progress.setAttribute('aria-valuenow', Math.round(100 * done));
      if (t >= 1) reveal();
      else scanFrame = requestAnimationFrame(scan);
    }
    scanFrame = requestAnimationFrame(scan);
  }

  function makeShare(stage, report, readItem, hiddenValues, setHidden) {
    const dialog = document.createElement('dialog');
    dialog.className = 'share-preview';
    dialog.setAttribute('aria-label', 'Share preview');
    dialog.innerHTML = `<div class="share-head">Share preview<button type="button" class="ft-close" aria-label="Close preview">×</button></div>
      <canvas width="1080" height="1350" aria-label="Preview of the exported image"></canvas>
      <label><input type="checkbox" checked> Hide values</label>
      <div class="share-buttons"><button type="button">Download PNG</button>
        <a target="_blank" rel="noopener noreferrer">Share on X ↗</a></div>
      <p>To include the image on X, attach the downloaded PNG.</p>`;
    stage.append(dialog);
    const q = (selector) => dialog.querySelector(selector);
    const canvas = q('canvas'),
      check = q('input'),
      link = q('a');
    const ctx = canvas.getContext('2d');
    function paint() {
      const item = readItem();
      const hide = hiddenValues();
      const rows = item.kind === 'recap' && hide ? item.safeList : item.list;
      const main = hide || !item.big || item.kind === 'intro' ? item.public : item.big.replace('<br>', ' ');
      const copy = ['Frontier Wrapped 2026 · Demo', item.share];
      ctx.fillStyle = '#101010';
      ctx.fillRect(0, 0, 1080, 1350);
      window.FTStoryArt.print(ctx, 1080, 1350, item.kind, report);
      const lockup = stage.querySelector('.story-top img');
      // file:// images have opaque origins in Chrome. Use the wordmark fallback
      // for local exports, and the official same-origin SVG on the deployed site.
      if (location.protocol !== 'file:' && lockup.naturalWidth) ctx.drawImage(lockup, 64, 64, 292, 48);
      else write('Frontier Traders', 64, 105, 42);
      function write(text, x, y, size, color = '#fff', width = 952, right = false) {
        ctx.fillStyle = color;
        ctx.textAlign = right ? 'right' : 'left';
        ctx.font = '450 ' + size + 'px "ABC Schengen A", sans-serif';
        const fit = Math.min(1, width / ctx.measureText(text).width);
        ctx.font = '450 ' + Math.floor(size * fit) + 'px "ABC Schengen A", sans-serif';
        ctx.fillText(text, x, y);
      }
      write('Demo', 1016, 105, 36, '#ccc', 280, true);
      write(item.share, 64, rows ? 430 : 550, rows ? 92 : 60);
      if (rows) {
        rows.forEach(([key, val], i) => {
          const y = 565 + i * 108;
          const value = hide && item.kind !== 'recap' ? '' : val;
          write(key, 64, y, 46, i === 0 ? '#bbff3d' : '#fff', 440);
          write(value, 1016, y, 46, i === 0 ? '#bbff3d' : '#fff', 490, true);
          copy.push(i + 1 + '. ' + key + (value ? ' · ' + value : ''));
        });
      } else {
        write(main, 64, 740, 152, '#bbff3d');
        copy.push(main);
        if (!hide && item.detail) {
          write(item.detail, 64, 846, 52);
          copy.push(item.detail);
        }
      }
      write('frontiertraders.com/wrapped', 64, 1280, 36);
      const intent = new URL('https://twitter.com/intent/tweet');
      intent.searchParams.set('text', copy.join('\n') + '\n@joinfrontier');
      intent.searchParams.set('url', 'https://www.frontiertraders.com/wrapped');
      link.href = intent.href;
      canvas.setAttribute('aria-label', copy.join('. '));
    }
    q('.ft-close').onclick = () => dialog.close();
    check.onchange = () => {
      setHidden(check.checked);
      paint();
    };
    q('.share-buttons button').onclick = () => {
      const download = document.createElement('a');
      download.href = canvas.toDataURL('image/png');
      download.download = 'frontier-wrapped-2026-demo-' + readItem().kind + '.png';
      download.click();
    };
    return () => {
      check.checked = hiddenValues();
      paint();
      dialog.showModal();
    };
  }
  return { setup };
})();
