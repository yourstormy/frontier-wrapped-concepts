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
  const ring = true;
  root.dataset.appearance = light ? 'light' : 'dark';
  root.dataset.geometry = ring ? 'ring' : 'helix';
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
        aria-label="SOL price ${ring ? 'ring' : 'helix'}. Drag or use the arrow keys to orbit. Scroll, pinch or use plus and minus to zoom. Shift and drag to pan. Select two candles to measure a move. Space toggles motion and Home resets the view."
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
    cursor = b,
    hover = null,
    overDate = false,
    rate = 1,
    userZoom = null,
    shiftX = 0,
    shiftY = 0,
    paused = false,
    hold = 0,
    clock = 0,
    dayAngle = ring ? (a + b) / 2 : cameraDay(b),
    focusDay = cursor,
    focusPrice = data[cursor][3],
    turn = null,
    custom = false,
    preview = 0,
    anchor = -1,
    over = -1,
    unwrapped = false,
    flat = 0,
    zoom = 1,
    targetZoom = 1,
    panX = 0,
    panY = 0,
    targetX = 0,
    targetY = 0,
    vx = 0,
    vy = 0,
    drag = null,
    rangeDrag = null,
    resetting = false,
    dirty = false,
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
  const makeOrbit = () =>
    window.createMarketOrbit(selection, dates, months, typeface, ring, light ? background : null);
  let orbit = makeOrbit();
  const picker = window.FTHighlights.mount(root, dates, chooseMoment);
  const detail = $('.ft-detail');
  function changeSeries(index) {
    coverWeight = 0;
    const next = market(moments[index][2]);
    if (selection !== next) {
      const previous = orbit;
      // Preserve screen-space framing when two assets use different dollar scales.
      const fraction = (focusPrice - selection.low) / (selection.high - selection.low);
      focusPrice = next.low + fraction * (next.high - next.low);
      selection = next;
      data = selection.candles;
      orbit = makeOrbit();
      orbit.view.copy(previous.view);
      over = -1;
      // Introduce each new series without interpolating prices across markets.
      if (!reduced.matches && !window.FTPage.isShot) {
        scene.animate([{ opacity: 0.18 }, { opacity: 1 }], { duration: 520, easing: 'ease-out' });
      }
    }
    episode = index;
    [a, b] = moments[index];
  }
  function chooseMoment(index) {
    changeSeries(index);
    custom = paused = false;
    anchor = over = -1;
    vx = vy = hold = 0;
    cursor = b;
    focusDay = b;
    focusPrice = data[b][3];
    dayAngle = cameraDay(b);
    tour = canPlay();
    turn = null;
    preview = 2000;
    resetting = !unwrapped;
    if (resetting) autoLens(false, pose());
    sync();
    announce();
    refresh();
  }
  // Compose the user's orientation with the moving shot. The offset lives in
  // screen coordinates, so the next trade can orbit without levelling the camera.
  const offset = orbit.view.clone();
  // Match the two helix cover shots from the artboards. Ease their framing
  // into the moving lens without ever resetting the user's orbit offset.
  const cover = offset.clone(),
    correction = offset.clone();
  let coverWeight = ring ? 0 : 1;
  if (!ring) {
    orbit.rotate(light ? -0.26 : -0.39, light ? -0.39 : 0);
    cover.copy(orbit.view);
  }
  function autoPose() {
    const q = orbit.autoPose(dayAngle, clock);
    if (coverWeight) q.premultiply(correction.identity().slerp(cover, coverWeight));
    return q;
  }
  const pose = () => autoPose().premultiply(offset);
  function rotateView(dx, dy, roll) {
    orbit.rotate(dx, dy, roll);
    offset.copy(orbit.view).multiply(autoPose().invert()).normalize();
  }
  orbit.view.copy(pose());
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
  function framing(rotation) {
    const frame = orbit.framing(w, h, focusDay, focusPrice, clock, rotation, userZoom);
    if (ring) return frame;
    if (coverWeight) {
      const base = orbit.framing(w, h, focusDay, focusPrice, clock, orbit.autoPose(dayAngle, clock), null);
      const scale = light ? 1 : 0.8;
      frame.x += (base.x * scale - frame.x) * coverWeight;
      frame.y += (base.y * scale + (light ? 0.24 : 0) - frame.y) * coverWeight;
      frame.zoom += (base.zoom * scale - frame.zoom) * coverWeight;
    }
    if (turn) {
      // Traverse the seam between November and January without rewinding the year.
      const previous = orbit.framing(w, h, turn.day, turn.price, clock, rotation, userZoom);
      const scale = !ring && userZoom === null ? 1 - 0.24 * Math.sin(Math.PI * turn.blend) ** 2 : 1;
      frame.zoom *= scale;
      frame.x = (previous.x + (frame.x - previous.x) * turn.blend) * scale;
      frame.y = (previous.y + (frame.y - previous.y) * turn.blend) * scale;
    }
    return frame;
  }
  function autoLens(immediate = false, rotation = orbit.view) {
    if (!w || !h) return;
    const frame = framing(rotation);
    targetZoom = frame.zoom;
    targetX = frame.x + shiftX;
    targetY = frame.y + shiftY;
    if (immediate) {
      zoom = targetZoom;
      panX = targetX;
      panY = targetY;
    }
  }
  function resize() {
    if (!scene.clientWidth || !scene.clientHeight) return;
    const first = !w;
    [ctx, w, h] = setup(scene);
    if (ruler) [rctx, rw, rh] = setup(ruler);
    if (title) {
      titleInset = Math.ceil(scene.getBoundingClientRect().bottom - title.getBoundingClientRect().top);
    }
    if (first || (tour && !resetting)) autoLens(true);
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
    // Let the completed result rest, then introduce the next entry before
    // revealing its running return. Never interpolate prices between closes.
    const fade =
      !tour || selecting || editing
        ? 1
        : preview
          ? clamp(0, 1, preview / 200)
          : turn
            ? clamp(0, 1, (turn.blend - 0.35) / 0.45)
            : clamp(0, 1, (2100 - hold) / 370);
    const reveal = editing || selecting ? Number(to !== from) : tour ? clamp(0, 1, head - from) : 1;
    const labels = orbit.draw(ctx, w, h, {
      zoom,
      panX,
      panY,
      flat,
      from,
      to,
      head,
      over,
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
    const hideDetail = over < 0;
    if (detail.hidden !== hideDetail) detail.hidden = hideDetail;
    let info = '';
    if (over >= 0) {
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
    art.classList.toggle('inspecting', over >= 0);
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
    button.setAttribute(
      'aria-label',
      unwrapped
        ? ring
          ? 'Rewrap the year into a ring'
          : 'Rewrap the year into a helix'
        : 'Unwrap into a flat chart',
    );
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
  function cameraDay(day) {
    const center = (a + b) / 2;
    return day + clamp(-7, 7, (center - day) * 0.32);
  }
  function startReplay() {
    cursor = a;
    hold = 0;
    const end = cameraDay(a);
    const period = ring ? 365 : 136;
    dayAngle += Math.round((end - dayAngle) / period) * period;
    turn = { start: dayAngle, end, day: focusDay, price: focusPrice, ms: 0, blend: 0 };
    focusDay = a;
    focusPrice = data[a][3];
    sync();
  }
  function advance(dt, elapsed) {
    clock += dt;
    if (coverWeight) {
      const t = clamp(0, 1, clock / 2100);
      coverWeight = 1 - t * t * (3 - 2 * t);
    }
    if (preview > 0) {
      preview = Math.max(0, preview - elapsed);
      if (!preview) startReplay();
    } else if (turn) {
      turn.ms += custom ? elapsed : dt;
      const t = clamp(0, 1, turn.ms / (custom ? 1200 : 2450)),
        v = t * t * t * (10 - 15 * t + 6 * t * t);
      dayAngle = turn.start + (turn.end - turn.start) * v;
      turn.blend = v;
      if (t === 1) turn = null;
    } else if (cursor < b) {
      cursor = Math.min(b, cursor + ((b - a) * dt) / clamp(custom ? 2400 : 6000, 24000, (b - a) * 212));
      const chase = 1 - Math.exp(-dt / 520);
      dayAngle += (cameraDay(cursor) - dayAngle) * chase;
      focusDay += (cursor - focusDay) * (1 - Math.exp(-dt / 280));
      focusPrice += (data[Math.floor(cursor)][3] - focusPrice) * chase;
    } else if ((hold += dt) > 2100) {
      if (!custom) {
        changeSeries((episode + 1) % moments.length);
      }
      startReplay();
    }
  }
  function tick(now) {
    frame = 0;
    if (!visible || document.hidden || picker.open || document.body.classList.contains('show-story')) return;
    const dt = prev ? clamp(0, 64, now - prev) : 16;
    prev = now;
    const smoothing = reduced.matches ? 1 : 1 - Math.exp(-dt / 100);
    const toward = (value, target) =>
      Math.abs(target - value) < 0.0001 ? target : value + (target - value) * smoothing;
    if (rangeDrag?.node) {
      render();
      prev = 0;
      return;
    }
    if (resetting) {
      const dest = pose();
      orbit.view.slerp(dest, smoothing);
      if (orbit.view.angleTo(dest) < 0.001) {
        resetting = false;
        orbit.view.copy(dest);
      }
    } else if (active()) {
      const speed = hover || overDate || drag ? 0.28 : 1;
      rate += (speed - rate) * (1 - Math.exp(-dt / 190));
      advance(dt * rate, dt);
      orbit.view.copy(pose());
    }
    if (!drag && (vx || vy)) {
      const f = Math.exp(-dt / 92);
      const travel = 92 * (1 - f);
      rotateView(vx * travel, vy * travel);
      vx *= f;
      vy *= f;
      if (Math.hypot(vx, vy) < 0.00001) vx = vy = 0;
    }
    if (active() && !resetting) autoLens(!dirty);
    flat = toward(flat, Number(unwrapped));
    zoom = toward(zoom, targetZoom);
    panX = toward(panX, targetX);
    panY = toward(panY, targetY);
    // A stationary cursor can meet a new candle as the chart drifts.
    if (hover && !drag && !resetting && !vx && !vy) over = orbit.nearest(hover.x, hover.y, w < 475 ? 10 : 13);
    render();
    if (
      resetting ||
      active() ||
      (!drag && (vx || vy)) ||
      flat !== Number(unwrapped) ||
      zoom !== targetZoom ||
      panX !== targetX ||
      panY !== targetY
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
  function releaseCover() {
    if (!coverWeight) return;
    coverWeight = 0;
    rotateView(0, 0);
    const base = framing(orbit.view);
    shiftX = targetX - base.x;
    shiftY = targetY - base.y;
  }
  function steer() {
    releaseCover();
    if (!tour && !paused) return takeControl();
    if (resetting) rotateView(0, 0);
    dirty = true;
    resetting = false;
    vx = vy = 0;
    over = -1;
    refresh();
  }
  function takeControl() {
    releaseCover();
    paused = false;
    tour = false;
    turn = null;
    preview = 0;
    resetting = false;
    dirty = true;
    vx = vy = 0;
    over = -1;
    refresh();
  }
  function home() {
    takeControl();
    dayAngle = a + (b - a) * 0.5;
    offset.identity();
    userZoom = null;
    shiftX = shiftY = 0;
    targetZoom = 1;
    targetX = targetY = 0;
    anchor = -1;
    hold = 0;
    resetting = true;
    tour = canPlay();
    if (tour || !ring) {
      focusDay = cursor;
      focusPrice = data[Math.floor(cursor)][3];
      dayAngle = cameraDay(cursor);
      autoLens(false, pose());
    }
    dirty = false;
    sync();
    refresh();
  }
  // Range editing suspends the clock only while the user is dragging.
  // Show the full comparison first, then replay those same dates on a loop.
  function manual(left, right) {
    releaseCover();
    custom = true;
    dirty = true;
    anchor = over = -1;
    vx = vy = hold = 0;
    turn = null;
    a = left;
    b = cursor = right;
    focusDay = cursor;
    focusPrice = data[cursor][3];
    tour = canPlay() && !paused;
    preview = light ? 2000 : 700;
    dayAngle = cameraDay(cursor);
    resetting = !unwrapped;
    if (resetting) autoLens(false, pose());
    else orbit.view.copy(pose());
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
  function pan(x, y) {
    const bound = Math.max(0.08, (targetZoom - 1) * 0.5 + 0.14);
    if (tour || paused) {
      const base = framing(orbit.view);
      shiftX = clamp(-bound, bound, x - base.x);
      shiftY = clamp(-bound, bound, y - base.y);
      targetX = base.x + shiftX;
      targetY = base.y + shiftY;
    } else {
      targetX = clamp(-bound, bound, x);
      targetY = clamp(-bound, bound, y);
    }
    refresh();
  }
  // Pan against the current pose, even if a rotation or pinch arrived
  // since the last animation frame.
  function panBy(dx, dy) {
    if (!tour && !paused) return pan(targetX + dx, targetY + dy);
    const base = framing(orbit.view);
    pan(base.x + shiftX + dx, base.y + shiftY + dy);
  }
  function zoomAt(factor, x = w * 0.5, y = h * 0.5 + 15) {
    if (unwrapped) return;
    steer();
    const next = clamp(0.64, 5, targetZoom * factor),
      ratio = next / targetZoom;
    targetZoom = next;
    userZoom = next;
    // Keep the ray through the pointer fixed while the field of view changes.
    const dx = x / w - 0.5,
      dy = ring ? y / h - 0.448 : (y - (w < 475 ? 13 : 15)) / h - 0.5;
    if (ring && (tour || paused)) {
      const base = framing(orbit.view);
      pan(base.x + dx + (shiftX - dx) * ratio, base.y + dy + (shiftY - dy) * ratio);
    } else pan(dx + (targetX - dx) * ratio, dy + (targetY - dy) * ratio);
  }
  scene.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && document.documentElement.scrollHeight > innerHeight) return;
      if (rangeDrag || unwrapped || (!e.ctrlKey && e.deltaY > 0 && targetZoom <= 0.64)) return;
      e.preventDefault();
      const { x, y } = position(e);
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1);
      zoomAt(Math.exp(-clamp(-0.48, 0.48, delta * (e.ctrlKey ? 0.011 : 0.0018))), x, y);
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
      angle: Math.atan2(q.y - p.y, q.x - p.x),
    };
  }
  scene.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'touch') hover = position(e);
    refresh();
  });
  scene.addEventListener('pointerdown', (e) => {
    if (rangeDrag || (e.button !== 0 && e.button !== 2) || pointers.size >= 2) return;
    scene.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, position(e));
    const p = gesture();
    vx = vy = 0;
    if (resetting) steer();
    drag = {
      ...p,
      origin: p.x,
      mid: (a + b) / 2,
      length: b - a,
      time: e.timeStamp,
      pan: e.shiftKey || e.button === 2,
      moved: pointers.size > 1,
    };
    if (pointers.size > 1) steer();
    refresh();
  });
  scene.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') hover = position(e);
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType !== 'touch' && !drag && !vx && !vy && !resetting) {
        const p = position(e);
        const i = orbit.nearest(p.x, p.y, w < 475 ? 10 : 13);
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
      zoomAt(p.span / drag.span, drag.x, drag.y);
      panBy(dx / w, dy / h);
      rotateView(0, 0, drag.angle - p.angle);
    } else if (drag.pan) {
      panBy(dx / w, dy / h);
    } else {
      const speed = 4.6 / (Math.min(w, h) * Math.sqrt(zoom));
      const t = clamp(8, 60, e.timeStamp - drag.time);
      rotateView(dx * speed, dy * speed);
      vx = clamp(-0.0024, 0.0024, 0.55 * vx + (0.45 * dx * speed) / t);
      vy = clamp(-0.0024, 0.0024, 0.55 * vy + (0.45 * dy * speed) / t);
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
    if (e.type !== 'pointerup' || reduced.matches || e.timeStamp - drag.time > 75) vx = vy = 0;
    if (!drag.moved && e.type === 'pointerup') {
      const p = position(e),
        i = orbit.nearest(p.x, p.y, e.pointerType === 'touch' ? 19 : 14);
      if (i >= 0) {
        vx = vy = 0;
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
    const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (e.key in keys) {
      const [x, y] = keys[e.key];
      if (unwrapped) moveTo((a + b) / 2 + x + y);
      else {
        steer();
        if (e.shiftKey) panBy(x * 0.06, y * 0.06);
        else rotateView(x * 0.13, y * 0.13);
      }
    } else if (e.key === '+' || e.key === '=') zoomAt(1.25);
    else if (e.key === '-') zoomAt(0.8);
    else if (e.key === 'Home' || e.key === '0') home();
    else if (e.key === ' ') {
      if (tour || paused) {
        paused = tour;
        tour = !paused && canPlay();
        vx = vy = 0;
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
        vx = vy = 0;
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
    vx = vy = 0;
    sync();
    refresh();
    announce();
  });
  reduced.addEventListener(
    'change',
    () => {
      if (reduced.matches) {
        takeControl();
        vx = vy = 0;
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
