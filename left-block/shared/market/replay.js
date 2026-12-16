// Solana market ring. The time ruler and both projections share one UTC range.
(() => {
  'use strict';
  let root = document.getElementById('ft-market-replay');
  const ui = window.FTPage.mount({ key: root.dataset.variant, wrapped: true });
  ui.canvas.replaceWith(root);
  let stop = mountMarketReplay(root, ui.art);
  // Swap just the chart. The review URL, wallet fields and scroll position survive.
  ui.nav.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-variant]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    if (link.dataset.variant === root.dataset.variant) return;
    stop();
    const next = root.cloneNode(false);
    next.dataset.variant = link.dataset.variant;
    root.replaceWith(next);
    root = next;
    for (const item of ui.nav.querySelectorAll('a')) {
      item.classList.toggle('on', item === link);
      if (item === link) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    if (!root.hasAttribute('data-review') && location.protocol !== 'file:') {
      history.replaceState(null, '', link.href);
      document.title = link.textContent + ' ' + link.title + ' — Frontier Wrapped 2026';
    }
    stop = mountMarketReplay(root, ui.art);
  });
})();

function mountMarketReplay(root, panel) {
  'use strict';
  const $ = (s) => root.querySelector(s);
  const key = root.dataset.variant;
  const light = key === 'v11-market-ring';
  const homeZoom = light ? 1.075 : 1.135;
  root.dataset.appearance = light ? 'light' : 'dark';
  root.dataset.geometry = 'ring';
  panel.classList.toggle('art-light', light);
  document.body.classList.toggle('market-light', light);
  const rulerMarkup = light
    ? ''
    : `<div class="ft-picker">
        <div class="ft-range">
          <canvas role="img" aria-label="Selected days from January 1 to December 13, 2026"></canvas>
          <input type="range" aria-label="Entry day" min="0" max="346" value="223" />
          <input type="range" aria-label="Exit day" min="0" max="346" value="264" />
        </div>
      </div>`;
  root.innerHTML = `
    <div class="ft-art">
      <div class="ft-readout"></div>
      <div class="ft-actions">
        ${window.FTComponents.action('ui-unwrap', 'Unwrap', 'ft-unroll', 'aria-label="Unwrap into a flat chart" aria-pressed="false"')}
      </div>
      <canvas
        class="ft-scene"
        tabindex="0"
        role="application"
        aria-label="SOL price ring. Move horizontally, drag or use the left and right arrows to rotate. Scroll, pinch or use plus and minus to zoom. Select two candles to measure a move. Space toggles motion and Home resets the view."
      ></canvas>
      <div class="ft-price ft-entry">
        <span><span class="ft-prefix"></span><time></time></span><strong></strong>
      </div>
      <div class="ft-price ft-exit">
        <span><span class="ft-prefix"></span><time></time></span><strong></strong>
      </div>
      <div class="ft-move"><span class="ft-delta"></span><span class="ft-period"></span></div>
    </div>
    ${rulerMarkup}
    <span class="ft-sr" role="status" aria-live="polite"></span>`;
  const title = light ? panel.querySelector('.title') : null;
  const art = $('.ft-art'),
    scene = $('.ft-scene'),
    meter = $('.ft-range'),
    ruler = $('.ft-range canvas'),
    button = $('.ft-unroll'),
    move = $('.ft-move'),
    delta = $('.ft-delta'),
    period = $('.ft-period'),
    style = getComputedStyle(root),
    typeface = style.getPropertyValue('--data-font').trim(),
    background = style.getPropertyValue('--ink').trim();
  const [entry, exit] = root.querySelectorAll('input'),
    [labelA, labelB] = root.querySelectorAll('.ft-price');
  const { moments, market, formatPrice } = window.FTHighlights;
  const n = market('SOL').candles.length,
    end = n - 1,
    DAY = 86400000,
    start = Date.UTC(2026, 0, 1);
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short' });
  const percent = new Intl.NumberFormat('en-US', {
    style: 'percent',
    signDisplay: 'exceptZero',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const date = (i) => fmt.format(start + i * DAY).replace('Sept', 'Sep'),
    clamp = (a, b, v) => Math.min(b, Math.max(a, v));
  const settings = { accent: '#bbff3d' },
    reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canPlay = () => !reduced.matches && !window.FTPage.isShot;
  const initial = canPlay();
  let episode = 0,
    selection = market(moments[episode][2]),
    data = selection.candles,
    [a, b] = moments[episode],
    tour = initial,
    cursor = initial ? a + 1 : b,
    hover = null,
    overDate = false,
    rate = 1,
    paused = false,
    dayAngle = initial ? cameraDay(cursor) - 6 : (a + b) / 2,
    turn = null,
    custom = false,
    preview = 0,
    anchor = -1,
    over = -1,
    unwrapped = false,
    flat = 0,
    zoom = homeZoom,
    targetZoom = homeZoom,
    vx = 0,
    drag = null,
    rangeDrag = null,
    resetting = false,
    visible = true,
    frame = 0,
    prev = 0;
  let w,
    h,
    ctx,
    rctx,
    rw,
    rh,
    titleInset = 0,
    handles = [];
  const datePositions = [];
  const pointers = new Map();
  const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const days = data.map((_, i) => new Date(start + i * DAY));
  const dates = days.map((_, i) => date(i));
  const priceAt = (i) => formatPrice(data[i][3], selection.symbol);
  const volumes = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
  const months = days.map((day) => (day.getUTCDate() === 1 ? monthFormat.format(day) : ''));
  const orbit = window.createMarketOrbit(selection, dates, months, typeface, true, light ? background : null);
  const picker = window.FTHighlights.mount(root, dates, chooseMoment);
  const detail = $('.ft-detail');
  function changeSeries(index) {
    const next = market(moments[index][2]);
    episode = index;
    [a, b] = moments[index];
    selection = next;
    data = next.candles;
    orbit.setMarket(next, a, tour);
    over = -1;
    cursor = tour ? a : b;
    sync();
  }
  function chooseMoment(index) {
    custom = paused = false;
    anchor = over = -1;
    vx = preview = 0;
    tour = canPlay();
    resetting = false;
    if (tour) moveToEntry(index, 0);
    else {
      changeSeries(index);
      dayAngle = cameraDay(b);
      orbit.view.copy(pose());
    }
    announce();
    refresh();
  }
  // All input drives the same axis as autoplay. Compose in model space
  // so the vertical axis and lens centre stay fixed, even during zoom.
  const { travel, follower } = window.FTMotion;
  const pan = follower(),
    unfold = follower(),
    magnify = follower();
  let yaw = 0,
    hoverGoal = 0;
  const pose = () => orbit.autoPose(dayAngle - (yaw * 365) / (2 * Math.PI));
  function rotateView(dx) {
    yaw += dx;
    hoverGoal = pan(yaw, yaw, 0, 0, true);
    orbit.view.copy(pose());
  }
  orbit.view.copy(pose());
  const smooth = (value) => {
    const t = clamp(0, 1, value);
    return t * t * (3 - 2 * t);
  };
  const show = (node, value) => {
    if (node.textContent !== value) node.textContent = value;
  };
  const closeChange = (from, to) => percent.format(data[to][3] / data[from][3] - 1);

  function announce() {
    const label =
      dates[a] + ' – ' + dates[b] + ' 2026, ' + selection.pair + ', change in USD ' + closeChange(a, b);
    $('.ft-sr').textContent = label;
  }
  function setup(el) {
    const box = el.getBoundingClientRect(),
      dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(box.width * dpr);
    el.height = Math.round(box.height * dpr);
    const c = el.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [c, box.width, box.height];
  }
  function resize() {
    if (!scene.clientWidth || !scene.clientHeight) return;
    [ctx, w, h] = setup(scene);
    if (ruler) [rctx, rw, rh] = setup(ruler);
    if (title) {
      titleInset = Math.ceil(scene.getBoundingClientRect().bottom - title.getBoundingClientRect().top);
    }
    if (w > 0 && (!ruler || rw > 0)) render();
  }
  const line = (c, x, y, X, Y, col, width = 1) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.lineWidth = width;
    c.strokeStyle = col;
    c.stroke();
  };
  function track(from, to, head) {
    const c = rctx,
      x = handlesAt;
    c.clearRect(0, 0, rw, rh);
    handles = [x(from), x(to)];
    const [x1, x2] = handles,
      mid = rh * 0.5;
    c.fillStyle = settings.accent;
    c.globalAlpha = 0.14;
    c.fillRect(x1, mid - 12, x(head) - x1, 24);
    c.globalAlpha = 1;
    const step = rw > 480 ? 2 : 4;
    for (let i = 0; i <= end; i += step) {
      const m = days[i],
        isMonth = m.getUTCDate() <= step,
        hh = isMonth ? 10 : i % (step * 4) ? 3 : 6;
      line(
        c,
        x(i),
        mid - hh,
        x(i),
        mid + hh,
        i >= from && i <= to ? (i <= head ? settings.accent : '#718847') : isMonth ? '#bbb' : '#5b5b5b',
        isMonth ? 1.3 : 1,
      );
    }
    if (head < to) {
      line(c, x(head), mid - 15, x(head), mid + 15, '#fff', 1.8);
    }
    if (over >= 0) line(c, x(over), mid - 11, x(over), mid + 11, '#eee', 1);
    for (const [k, xx] of handles.entries()) {
      c.fillStyle = settings.accent;
      c.fillRect(xx - 3, mid - 13, 6, 26);
      c.fillStyle = '#0d0d0d';
      c.fillRect(xx - 0.55, mid - 6, 1.1, 12);
      if (document.activeElement === [entry, exit][k]) {
        c.strokeStyle = 'white';
        c.lineWidth = 1;
        c.strokeRect(xx - 6, mid - 16, 12, 32);
      }
    }
  }
  function render() {
    if (!w || !h) return;
    const editing = Boolean(rangeDrag?.node);
    const selecting = !editing && anchor >= 0,
      other = over < 0 ? anchor : over;
    const from = editing ? rangeDrag.left : selecting ? Math.min(anchor, other) : a,
      to = editing ? rangeDrag.right : selecting ? Math.max(anchor, other) : b;
    const head = editing || selecting ? to : cursor,
      day = Math.floor(head);
    // Ease out the old callouts during the turn. Keep the chart itself
    // fully drawn, including while the new OHLC heights propagate.
    const rebuild = turn && turn.ms >= turn.lead ? clamp(0, 1, (turn.ms - turn.lead) / turn.sweep) : 1;
    const fade =
      selecting || editing
        ? 1
        : preview && tour
          ? smooth(preview / 240)
          : !turn
            ? 1
            : turn.ms < turn.lead
              ? smooth((turn.lead - turn.ms) / 350)
              : smooth((rebuild - 0.39) / 0.36);
    const inspect = rebuild === 1 && over >= 0;
    const reveal = editing || selecting ? Number(to !== from) : tour ? clamp(0, 1, head - from) : 1;
    const labels = orbit.draw(ctx, w, h, {
      zoom,
      panX: 0,
      panY: 0,
      flat,
      from,
      to,
      head,
      over: inspect ? over : -1,
      rebuild,
      fade,
      reveal,
      titleInset,
      fixedLabels: editing ? rangeDrag.labels : null,
    });
    [labelA, labelB, move].forEach((node, i) => {
      const { x, y } = labels[i];
      const opacity = fade * (i ? reveal : 1);
      if (light && i < 2) {
        const inactive = (opacity < 0.25 || selecting) && document.activeElement !== node;
        if (node.inert !== inactive) node.inert = inactive;
        if (!editing) datePositions[i] = labels[i];
      }
      node.style.opacity = String(opacity);
      node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    });
    if (rctx) track(from, to, head);
    show(delta, closeChange(from, day));
    const standout = data[day][3] >= data[from][3] * 3;
    move.classList.toggle('breakout', standout);
    show(period, selection.pair + ' · ' + (day - from) + 'd USD change');
    function price(el, prefix, i) {
      show(el.querySelector('strong'), priceAt(i));
      show(el.querySelector('.ft-prefix'), prefix + ' · ');
      show(el.querySelector('time'), dates[i]);
    }
    price(labelA, 'Start', from);
    price(labelB, head < to ? 'Close' : 'End', day);
    if (light) {
      for (const [el, value, min, max] of [
        [labelA, from, 0, Math.max(0, to - 1)],
        [labelB, day, Math.min(from + 1, day), end],
      ]) {
        const text = dates[value] + ' ' + priceAt(value);
        if (
          el.getAttribute('aria-valuetext') !== text ||
          el.getAttribute('aria-valuemax') !== String(max) ||
          el.getAttribute('aria-valuemin') !== String(min)
        ) {
          el.setAttribute('aria-valuemin', String(min));
          el.setAttribute('aria-valuemax', String(max));
          el.setAttribute('aria-valuenow', String(value));
          el.setAttribute('aria-valuetext', text);
        }
      }
    }
    const hideDetail = !inspect;
    if (detail.hidden !== hideDetail) detail.hidden = hideDetail;
    let info = '';
    if (inspect) {
      const [o, high, low, close, vol] = data[over];
      info = dates[over] + ' · ' + priceAt(over) + '\nVol $' + volumes.format(vol);
      if (zoom > 1.38 && !unwrapped)
        info +=
          '\nO ' +
          formatPrice(o, selection.symbol) +
          '   H ' +
          formatPrice(high, selection.symbol) +
          '\nL ' +
          formatPrice(low, selection.symbol) +
          '   C ' +
          formatPrice(close, selection.symbol);
    }
    show(detail, info);
    art.classList.toggle('inspecting', inspect);
    art.classList.toggle('moving', !!drag?.moved);
  }
  function sync() {
    picker.update(episode, custom);
    if (entry && exit) {
      entry.max = b - 1;
      exit.min = a + 1;
      for (const [el, i] of [
        [entry, a],
        [exit, b],
      ]) {
        el.value = i;
        el.setAttribute('aria-valuetext', dates[i] + ' ' + priceAt(i));
      }
    }
    show(button.querySelector('span'), unwrapped ? 'Rewrap' : 'Unwrap');
    button.setAttribute('aria-pressed', String(unwrapped));
    button.setAttribute('aria-label', unwrapped ? 'Rewrap the year into a ring' : 'Unwrap into a flat chart');
  }
  function active() {
    return (
      tour &&
      !picker.open &&
      (!drag || (drag.moved && !unwrapped)) &&
      !rangeDrag &&
      anchor < 0 &&
      !document.activeElement?.matches('.form-side input')
    );
  }
  // Long user selections can span multiple turns. Follow the cursor rather
  // than aiming the camera several months ahead of the active candle.
  function cameraDay(day, left = a, right = b) {
    const center = (left + right) / 2;
    return day + clamp(-7, 7, (center - day) * 0.32);
  }
  const replayLength = () => clamp(custom ? 2400 : 6000, 24000, (b - a) * 212);
  function cueEntry(index) {
    if (index === null) cursor = a;
    else changeSeries(index);
  }
  // A single flight overlaps the last quote, the change of scale and the
  // first closes of the next interval. Hover only slows the price trace.
  function moveToEntry(index, lead) {
    const [left, right] = index === null ? [a, b] : moments[index];
    const target = cameraDay(left, left, right);
    const start = dayAngle + 365 * Math.round((target - dayAngle) / 365);
    const sweep = custom ? 760 : 1270;
    const duration = lead + sweep + Math.min(740, Math.abs(target - start) * 4.4);
    const carry = lead ? Math.min(12, ((b - a) * duration * rate) / replayLength()) : 0;
    turn = { index, lead, ms: 0, sweep, duration, start, carry, follow: target };
    if (!lead) cueEntry(index);
  }
  function trace(dt) {
    cursor = Math.min(b, cursor + ((b - a) * dt) / replayLength());
  }
  function advance(dt, elapsed) {
    if (preview > 0) {
      dayAngle += elapsed * 0.0028;
      preview = Math.max(0, preview - elapsed);
      if (!preview) moveToEntry(null, 0);
      return;
    }
    if (!turn && cursor >= b) moveToEntry(custom ? null : (episode + 1) % moments.length, 780);
    // Track the incoming cursor with the same lag through the end of the
    // turn, so the camera does not brake as ordinary playback takes over.
    const chase = 1 - Math.exp(-dt / 520);
    if (turn) {
      const { lead, index, duration, sweep, start, carry } = turn;
      const before = turn.ms;
      turn.ms += elapsed;
      if (before < lead && turn.ms >= lead) cueEntry(index);
      const t = clamp(0, 1, turn.ms / duration);
      if (turn.ms >= lead + 0.48 * sweep) {
        trace(dt);
        turn.follow += (cameraDay(cursor) - turn.follow) * chase;
      }
      const launch = start + carry * t;
      dayAngle = launch + (turn.follow - launch) * travel(t, 0.31, 0.45);
      if (t === 1) turn = null;
    } else {
      trace(dt);
      dayAngle += (cameraDay(cursor) - dayAngle) * chase;
    }
  }
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden || picker.open || document.body.classList.contains('show-story')) return;
    const dt = prev ? clamp(0, 64, now - prev) : 16;
    prev = now;
    const smoothing = reduced.matches ? 1 : 1 - Math.exp(-dt / 100);
    if (rangeDrag?.node) {
      render();
      prev = 0;
      return;
    }
    if (!drag && !resetting && yaw !== hoverGoal) {
      yaw = pan(yaw, hoverGoal, dt / 1000, 25, reduced.matches);
      orbit.view.copy(pose());
    }
    if (resetting) {
      const dest = pose();
      orbit.view.slerp(dest, smoothing);
      if (orbit.view.angleTo(dest) < 0.001) {
        resetting = false;
        orbit.view.copy(dest);
      }
    } else if (active()) {
      const speed = hover || overDate || drag ? 0.56 : 1;
      rate += (speed - rate) * (1 - Math.exp(-dt / 190));
      advance(dt * rate, dt);
      orbit.view.copy(pose());
    }
    if (!drag && vx) {
      const f = Math.exp(-dt / 92);
      const travel = 92 * (1 - f);
      rotateView(vx * travel);
      vx *= f;
      if (Math.abs(vx) < 0.00001) vx = 0;
    }
    flat = unfold(flat, Number(unwrapped), dt / 1000, 10.5, reduced.matches);
    zoom = magnify(zoom, targetZoom, dt / 1000, 23, reduced.matches);
    // A stationary cursor can meet a new candle as the chart drifts.
    if (hover && !drag && !resetting && !vx) over = orbit.nearest(hover.x, hover.y, w < 475 ? 14 : 18);
    render();
    if (
      resetting ||
      yaw !== hoverGoal ||
      active() ||
      (!drag && vx) ||
      flat !== Number(unwrapped) ||
      zoom !== targetZoom
    )
      refresh();
    else prev = 0;
  }
  function refresh() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function visibility() {
    prev = 0;
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else refresh();
  }
  function steer() {
    if (!tour && !paused) return takeControl();
    if (resetting) rotateView(0, 0);
    resetting = false;
    vx = 0;
    over = -1;
    refresh();
  }
  function takeControl() {
    paused = false;
    tour = false;
    turn = null;
    preview = 0;
    resetting = false;
    vx = 0;
    over = -1;
    refresh();
  }
  function home() {
    takeControl();
    dayAngle = a + (b - a) * 0.5;
    targetZoom = homeZoom;
    yaw = hoverGoal = pan(0, 0, 0, 0, true);
    anchor = -1;
    resetting = true;
    tour = canPlay();
    if (tour) dayAngle = cameraDay(cursor);
    sync();
    refresh();
  }
  // Range editing suspends the clock only while the user is dragging.
  // Show the full comparison first, then replay those same dates on a loop.
  function manual(left, right) {
    custom = true;
    anchor = over = -1;
    vx = 0;
    turn = null;
    a = left;
    b = cursor = right;
    tour = canPlay() && !paused;
    preview = 820;
    dayAngle = cameraDay(cursor);
    resetting = !unwrapped;
    if (!resetting) orbit.view.copy(pose());
    sync();
    refresh();
  }
  function moveTo(mid, len = b - a) {
    const left = clamp(0, end - len, Math.round(mid - len / 2));
    manual(left, left + len);
  }
  function setPoint(k, value) {
    const t = Math.round(value);
    if (k === 0) manual(clamp(0, b - 1, t), b);
    else manual(a, clamp(a + 1, end, t));
  }
  function handlesAt(i) {
    return 10 + ((rw - 20) * i) / end;
  }
  function position(e, node = scene) {
    const rect = node.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function zoomAt(factor) {
    if (unwrapped) return;
    steer();
    targetZoom = clamp(0.64, 5, targetZoom * factor);
  }
  scene.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && document.documentElement.scrollHeight > innerHeight) return;
      if (rangeDrag || unwrapped || (!e.ctrlKey && e.deltaY > 0 && targetZoom <= 0.64)) return;
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1);
      zoomAt(Math.exp(-clamp(-0.48, 0.48, delta * (e.ctrlKey ? 0.011 : 0.0018))));
    },
    { passive: false },
  );
  function gesture() {
    const [p, q] = pointers.values();
    if (!q) return p;
    return {
      x: (p.x + q.x) / 2,
      y: (p.y + q.y) / 2,
      span: Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)),
    };
  }
  scene.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch') hover = position(e);
    refresh();
  });
  scene.addEventListener('pointerdown', (e) => {
    if (rangeDrag || e.button !== 0 || pointers.size >= 2) return;
    scene.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, position(e));
    const p = gesture();
    vx = 0;
    if (resetting) steer();
    drag = {
      ...p,
      origin: p.x,
      mid: (a + b) / 2,
      length: b - a,
      time: e.timeStamp,

      moved: pointers.size > 1,
    };
    if (pointers.size > 1) steer();
    refresh();
  });
  scene.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') {
      const next = position(e);
      if (hover && !drag && !unwrapped && !resetting && !rangeDrag && anchor < 0 && w && next.x !== hover.x) {
        vx = 0;
        hoverGoal += ((next.x - hover.x) * 1.85) / (w * Math.sqrt(zoom));
        refresh();
      }
      hover = next;
    }
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType !== 'touch' && !drag && !vx && !resetting) {
        const p = position(e);
        const i = orbit.nearest(p.x, p.y, w < 475 ? 14 : 18);
        if (i !== over) {
          over = i;
          refresh();
        }
      }
      return;
    }
    pointers.set(e.pointerId, position(e));
    const p = gesture(),
      dx = p.x - drag.x,
      dy = p.y - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved && e.pointerType === 'touch' && innerWidth <= 900 && Math.abs(dy) > Math.abs(dx)) return;
    if (!drag.moved) {
      steer();
      drag.moved = true;
      anchor = -1;
    }
    if (unwrapped) {
      moveTo(drag.mid + ((p.x - drag.origin) * end) / (w - (w < 475 ? 62 : 76)), drag.length);
    } else if (p.span) {
      zoomAt(p.span / drag.span);
    } else {
      const speed = 4.6 / (Math.min(w, h) * Math.sqrt(zoom));
      const t = clamp(8, 60, e.timeStamp - drag.time);
      rotateView(dx * speed);
      vx = clamp(-0.0024, 0.0024, 0.55 * vx + (0.45 * dx * speed) / t);
    }
    Object.assign(drag, p, { time: e.timeStamp });
    refresh();
  });
  function finish(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) {
      drag = { ...drag, ...gesture(), time: e.timeStamp, moved: true };
      return;
    }
    if (e.type !== 'pointerup' || reduced.matches || e.timeStamp - drag.time > 75) vx = 0;
    if (!drag.moved && e.type === 'pointerup') {
      const p = position(e),
        i = orbit.nearest(p.x, p.y, e.pointerType === 'touch' ? 21 : 18);
      if (i >= 0) {
        vx = 0;
        if (anchor < 0) {
          anchor = i;
          show($('.ft-sr'), dates[i] + ' selected. Pick a second candle.');
        } else if (anchor !== i) {
          manual(Math.min(i, anchor), Math.max(i, anchor));
          announce();
        } else anchor = -1;
      } else if (anchor >= 0) anchor = -1;
    }
    drag = null;
    over = -1;
    refresh();
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    scene.addEventListener(name, finish);
  scene.addEventListener('pointerleave', () => {
    hover = null;
    over = -1;
    refresh();
  });
  scene.addEventListener('contextmenu', (e) => e.preventDefault());
  scene.addEventListener('dblclick', home);
  scene.addEventListener('keydown', (e) => {
    const keys = { ArrowLeft: -1, ArrowRight: 1 };
    if (e.key in keys) {
      if (unwrapped) moveTo((a + b) / 2 + keys[e.key]);
      else {
        steer();
        rotateView(keys[e.key] * 0.13);
      }
    } else if (e.key === '+' || e.key === '=') zoomAt(1.25);
    else if (e.key === '-') zoomAt(0.8);
    else if (e.key === 'Home' || e.key === '0') home();
    else if (e.key === ' ') {
      if (tour || paused) {
        paused = tour;
        tour = !paused && canPlay();
        vx = 0;
        sync();
      } else if (canPlay()) {
        if (custom || anchor >= 0) {
          custom = false;
          [a, b] = moments[episode];
          cursor = a;
          sync();
        }
        home();
      }
    } else return;
    e.preventDefault();
    refresh();
  });
  // On the full-frame layouts the two price labels double as range handles.
  // Keep them under the pointer as the selected candles move behind them.
  if (light)
    [labelA, labelB].forEach((node, k) => {
      node.tabIndex = 0;
      node.setAttribute('role', 'slider');
      node.setAttribute('aria-label', k ? 'End date' : 'Start date');
      // Editing the start preserves the full end date. Editing the moving
      // close scrubs from the day displayed under the user's pointer.
      const currentEnd = () => (k ? Math.max(a + 1, Math.floor(cursor)) : b);
      node.addEventListener('pointerenter', (e) => {
        overDate = e.pointerType !== 'touch';
      });
      node.addEventListener('pointerleave', () => {
        overDate = false;
      });
      node.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !e.isPrimary || rangeDrag || drag || anchor >= 0) return;
        node.setPointerCapture(e.pointerId);
        anchor = over = -1;
        hover = null;
        vx = 0;
        const box = node.getBoundingClientRect();
        const value = k ? currentEnd() : a;
        rangeDrag = {
          id: e.pointerId,
          x: e.clientX,
          node,
          value,
          left: a,
          right: currentEnd(),
          labels: datePositions.slice(),
          step: e.clientX < box.left + 24 ? -1 : e.clientX > box.right - 24 ? 1 : 0,
        };
        node.classList.add('sliding');
        refresh();
      });
      node.addEventListener('pointermove', (e) => {
        const d = rangeDrag;
        if (d?.id !== e.pointerId || d.node !== node) return;
        const delta = Math.round((e.clientX - d.x) / (w < 475 ? 4 : 6));
        if (delta) d.moved = true;
        if (k) d.right = clamp(d.left + 1, end, d.value + delta);
        else d.left = clamp(0, d.right - 1, d.value + delta);
        refresh();
      });
      function finishDate(e) {
        const d = rangeDrag;
        if (d?.id !== e.pointerId || d.node !== node) return;
        rangeDrag = null;
        node.classList.remove('sliding');
        if (e.type === 'pointerup' && (d.moved || d.step)) {
          if (!d.moved) {
            if (k) d.right = clamp(d.left + 1, end, d.value + d.step);
            else d.left = clamp(0, d.right - 1, d.value + d.step);
          }
          manual(d.left, d.right);
          announce();
        }
        refresh();
      }
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
        node.addEventListener(event, finishDate);
      node.addEventListener('keydown', (e) => {
        const step = {
          ArrowLeft: -1,
          ArrowDown: -1,
          ArrowRight: 1,
          ArrowUp: 1,
          PageDown: -7,
          PageUp: 7,
          Home: -end,
          End: end,
        }[e.key];
        if (step == null || rangeDrag) return;
        e.preventDefault();
        const right = currentEnd();
        if (k) manual(a, clamp(a + 1, end, right + step));
        else manual(clamp(0, right - 1, a + step), right);
        announce();
      });
    });
  if (meter) {
    meter.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      const { x } = position(e, meter),
        dist = handles.map((xx) => Math.abs(xx - x)),
        k = dist[0] < dist[1] ? 0 : 1;
      meter.setPointerCapture(e.pointerId);
      const mode = dist[k] < 14 ? k : -1;
      if (mode === -1 && (x < handles[0] || x > handles[1])) moveTo(((x - 10) * end) / (rw - 20));
      rangeDrag = { id: e.pointerId, x, a, b, mode };
      refresh();
    });
    meter.addEventListener('pointermove', (e) => {
      if (e.pointerId !== rangeDrag?.id) return;
      const d = rangeDrag,
        by = ((position(e, meter).x - d.x) * end) / (rw - 20);
      if (d.mode < 0) moveTo((d.a + d.b) / 2 + by, d.b - d.a);
      else setPoint(d.mode, (d.mode ? d.b : d.a) + by);
    });
    function finishRange(e) {
      if (rangeDrag?.id !== e.pointerId) return;
      rangeDrag = null;
      announce();
      refresh();
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      meter.addEventListener(name, finishRange);
    [entry, exit].forEach((input, k) => {
      input.addEventListener('input', () => setPoint(k, Number(input.value)));
      input.addEventListener('change', announce);
    });
  }
  const controller = new AbortController();
  const { signal } = controller;
  document.addEventListener('focusin', refresh, { signal });
  document.addEventListener('focusout', refresh, { signal });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && anchor >= 0) {
        anchor = over = -1;
        refresh();
        announce();
      }
    },
    { signal },
  );
  button.addEventListener('click', () => {
    unwrapped = !unwrapped;
    over = -1;
    vx = 0;
    sync();
    refresh();
    announce();
  });
  reduced.addEventListener(
    'change',
    () => {
      if (reduced.matches) {
        takeControl();
        vx = 0;
      } else if (custom) manual(a, b);
      else if (anchor < 0) home();
      sync();
      refresh();
    },
    { signal },
  );
  document.addEventListener('visibilitychange', visibility, { signal });
  root.addEventListener('highlights-close', refresh);
  document.addEventListener('wrapped-close', visibility, { signal });
  const intersection = new IntersectionObserver(([record]) => {
    if (signal.aborted) return;
    visible = record.isIntersecting;
    visibility();
  });
  intersection.observe(root);
  const observer = new ResizeObserver(resize);
  observer.observe(art);
  if (title) {
    observer.observe(title);
    // A static canvas still needs to redraw when its embedded font arrives.
    document.fonts?.load('12px ' + typeface).then(refresh);
  }
  sync();
  resize();
  refresh();
  return () => {
    visible = false;
    cancelAnimationFrame(frame);
    controller.abort();
    observer.disconnect();
    intersection.disconnect();
    picker.destroy();
  };
}
