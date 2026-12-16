// Solana market ring. Both projections share one UTC range.
(() => {
  'use strict';
  const root = document.getElementById('ft-market-replay');
  mountMarketReplay(root, window.FTPage.mount(root));
})();

function mountMarketReplay(root, panel) {
  'use strict';
  const $ = (s) => root.querySelector(s);
  const homeZoom = 1.075;
  root.dataset.appearance = 'light';
  root.dataset.geometry = 'ring';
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
    <span class="ft-sr" role="status" aria-live="polite"></span>`;
  const title = panel.querySelector('.title');
  const art = $('.ft-art'),
    scene = $('.ft-scene'),
    button = $('.ft-unroll'),
    move = $('.ft-move'),
    delta = $('.ft-delta'),
    period = $('.ft-period'),
    style = getComputedStyle(root),
    typeface = style.getPropertyValue('--data-font').trim(),
    background = style.getPropertyValue('--ink').trim();
  const [labelA, labelB] = root.querySelectorAll('.ft-price');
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
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
    titleInset = 0;
  const datePositions = [];
  const pointers = new Map();
  const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const days = data.map((_, i) => new Date(start + i * DAY));
  const dates = days.map((_, i) => date(i));
  const priceAt = (i) => formatPrice(data[i][3], selection.symbol);
  const volumes = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
  const months = days.map((day) => (day.getUTCDate() === 1 ? monthFormat.format(day) : ''));
  const orbit = window.createMarketOrbit(selection, dates, months, typeface, true, background);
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
  const rotation = window.FTSound.dial(Math.PI / 12);
  const redraw = window.FTSound.dial(1 / 6);
  const scrub = window.FTSound.dial(3);
  const pose = () => orbit.autoPose(dayAngle - (yaw * 365) / (2 * Math.PI));
  function rotateView(dx) {
    rotation(dx);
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
    titleInset = Math.ceil(scene.getBoundingClientRect().bottom - title.getBoundingClientRect().top);
    if (w > 0) render();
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
      if (i < 2) {
        const inactive = (opacity < 0.25 || selecting) && document.activeElement !== node;
        if (node.inert !== inactive) node.inert = inactive;
        if (!editing) datePositions[i] = labels[i];
      }
      node.style.opacity = String(opacity);
      node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    });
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
      const progress = travel(t, 0.31, 0.45);
      // Only a series chosen by the visitor turns the ratchet. The tour
      // and automatic replay of a custom range stay silent.
      if (!lead && index !== null) redraw(progress - travel(before / duration, 0.31, 0.45));
      dayAngle = launch + (turn.follow - launch) * progress;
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
      const previous = yaw;
      yaw = pan(yaw, hoverGoal, dt / 1000, 25, reduced.matches);
      rotation(yaw - previous);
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
    const wasFlat = flat;
    flat = unfold(flat, Number(unwrapped), dt / 1000, 10.5, reduced.matches);
    if (canPlay()) redraw(flat - wasFlat);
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
      const previous = a;
      moveTo(drag.mid + ((p.x - drag.origin) * end) / (w - (w < 475 ? 62 : 76)), drag.length);
      scrub(a - previous);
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
      const previous = k ? d.right : d.left;
      if (k) d.right = clamp(d.left + 1, end, d.value + delta);
      else d.left = clamp(0, d.right - 1, d.value + delta);
      scrub((k ? d.right : d.left) - previous);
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
