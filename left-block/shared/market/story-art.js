// One scroll-linked camera. Each chapter composes its own market geometry.
// Distances in the plotters are CSS pixels relative to the centre of the viewport.
window.FTStoryArt = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const { sin, cos, PI, abs, min, max, sqrt, pow } = Math;
  const clamp = (x) => max(0, min(1, x));
  const smooth = (x) => x * x * (3 - 2 * x);
  const pools = window.FTSolanaPools;
  const mix = (a, b, f) => a + (b - a) * f;
  const tones = {
    night: { paper: window.FTComponents.background, base: '#e1e2df', accent: '#bbff3d' },
    grey: { paper: '#dcdcdd', base: '#171817', accent: '#547e06' },
    lime: { paper: '#bbff3d', base: '#171817', accent: '#0b0d08' },
  };
  const tone = (kind) => (kind === 'rank' ? 'lime' : kind === 'token' ? 'grey' : 'night');

  // The camera moves around the same OHLC prisms as the wallet screen.
  // Keep the full year intact, with the best closed position on the near side.
  function marketCamera(report, ring) {
    const { symbol, start, end } = report.top;
    const series = window.FTHighlights.market(symbol);
    const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
    const months = series.candles.map((_, i) => {
      const d = new Date(Date.UTC(2026, 0, i + 1));
      return d.getUTCDate() === 1 ? month.format(d) : '';
    });
    const orbit = window.createMarketOrbit(series, [], months, '"ABC Schengen A", sans-serif', ring, null);
    const rotation = new window.FTThree.THREE.Euler();
    const center = (-(end + start) * PI) / (ring ? 365 : 136);
    return (ctx, w, h, t, focus, zoomIn, gallery, opening, opacity, landingArc = null) => {
      const { turn, hover, px, py, hit, age } = focus.input;
      const thin = w < h;
      const baseScale = orbit.lens(w, h);
      const drift = sin(0.26 * t) * 0.26 + hover * px * 0.44;
      const pitch = (ring ? (thin ? 0.78 : 0.64) : 1.412) + 0.044 * sin(0.34 * t) + hover * py * 0.18;
      const roll = (ring ? (thin ? 0.12 : 0.21) : -0.066) + 0.062 * sin(0.28 * t);
      rotation.set(
        pitch - zoomIn * 0.064 + gallery * 0.04,
        center + turn + drift * (1 - 0.7 * zoomIn) + 0.12 * zoomIn,
        roll - zoomIn * 0.28 + gallery * 0.04,
        'ZXY',
      );
      orbit.view.setFromEuler(rotation);
      const size = ring
        ? thin
          ? min(w * 0.84, h * 0.452)
          : min(w * 0.492, h * 0.643)
        : thin
          ? min(w * 0.79, h * 0.35)
          : min(w * 0.456, h * 0.474);
      const zoom =
        (size / baseScale) *
        (1 + sin(0.36 * t) * 0.032 + hit * 0.09 * Math.exp(-age * 3)) *
        (1 + zoomIn * (ring ? (thin ? 0.21 : 0.52) : 0.2) + gallery * 0.05) *
        (1.28 - 0.28 * opening);
      if (landingArc) landingArc.yaw = rotation.y;
      const over = zoomIn > 0.75 && focus.day != null ? start + focus.day : -1;
      ctx.save();
      ctx.translate(-w / 2, -h / 2);
      orbit.draw(ctx, w, h, {
        zoom,
        launch: opening < 1 ? { progress: opening, span: focus.scanWidth, y: focus.scanY } : null,
        landingArc,
        panX: ring ? -0.06 * zoomIn : 0,
        panY: ring
          ? thin
            ? 0.006 + zoomIn * 0.017
            : -0.065 - 0.227 * zoomIn - (focus.preview ? 0.2 : 0)
          : (thin ? -0.035 : -0.092) - zoomIn * 0.084,
        flat: 0,
        from: start,
        to: end,
        head: end,
        over,
        story: true,
        preview: focus.preview,
        opacity: opacity * (1 - 0.49 * gallery) * (thin ? 0.9 : 1),
      });
      ctx.restore();
    };
  }

  // Reframe the actual landing chart. Each shot retains the same daily candles,
  // date ticks, volume track and price scale, including in the exported image.
  const chartChapters = ['venues'];
  function chartShots(report) {
    const orbits = new Map();
    const rotation = new window.FTThree.THREE.Euler();
    const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
    const venues = report.venues.map(([name]) => report.ranked.find((trade) => trade.venue === name));
    function get(symbol) {
      const key = symbol;
      if (!orbits.has(key)) {
        const market = window.FTHighlights.market(symbol);
        const months = market.candles.map((_, i) => {
          const d = new Date(Date.UTC(2026, 0, 1 + i));
          return d.getUTCDate() === 1 ? month.format(d) : '';
        });
        orbits.set(
          key,
          window.createMarketOrbit(market, [], months, '"ABC Schengen A",sans-serif', true, null),
        );
      }
      return orbits.get(key);
    }
    return (ctx, w, h, kind, t, focus, opacity = 1, landingArc = null) => {
      const { turn, hover, px, py, hit, age } = focus.input;
      const thin = w < h,
        phi = t * 0.24;
      const trade = venues[focus.venue];
      const pitch = 1.31 + 0.12 * sin(phi),
        roll = 0.2 * sin(phi * 0.86);
      const yaw = 1.27 + focus.venue * 0.31,
        radius = thin ? min(w * 1.05, h * 0.44) : min(w * 0.457, h * 0.72);
      const cx = 0,
        cy = 0.026;
      const orbit = get(trade.symbol);
      const mid = (-(trade.start + trade.end) * PI) / 365;
      const endYaw = turn + yaw + sin(phi) * 0.36 + hover * px * 0.43;
      const approach = landingArc?.tilt ?? 1;
      const swivel = Math.atan2(sin(endYaw), cos(endYaw));
      rotation.set(
        mix(0.086, pitch + py * hover * 0.26, approach),
        mid + swivel * approach + (landingArc?.fly ?? 0) * 0.93,
        mix(-0.114, roll, approach) + (landingArc?.fly ?? 0) * 0.38,
        'ZXY',
      );
      if (landingArc) landingArc.yaw = rotation.y;
      orbit.view.setFromEuler(rotation);
      ctx.save();
      ctx.translate(-w / 2, -h / 2);
      orbit.draw(ctx, w, h, {
        landingArc,
        zoom:
          (radius / orbit.lens(w, h)) *
          (landingArc?.size ?? 1) *
          (1 + 0.044 * sin(t * 0.38) + 0.1 * hit * Math.exp(-age * 2.3)),
        from: trade.start,
        to: trade.end,
        head: trade.end,
        over: -1,
        flat: 0,
        panX: cx,
        panY: cy - (landingArc ? (w < h ? 0.068 : 0.081) * (1 - approach) : 0),
        story: true,
        preview: focus.preview,
        opacity,
      });
      ctx.restore();
    };
  }

  function scene(ctx, w, h, kind, time, report, focus, alpha) {
    if (chartChapters.includes(kind)) focus.shots(ctx, w, h, kind, time, focus, alpha);
    else if (focus.studio) focus.studio.draw(ctx, w, h, kind, time, focus);
    else {
      const charts = window.FTPlates;
      if (kind === 'rank') charts.standings(ctx, w, h, report.season, focus.input, time, 10, true, true);
      if (kind === 'return') charts.inside(ctx, w, h, charts.data(report), focus.input, time, 10, true, true);
      if (kind === 'volume') charts.volume(ctx, w, h, charts.data(report), focus.input, time, 10, true, true);
      if (kind === 'ranking') {
        ctx.save();
        ctx.translate(278, -406);
        charts.ledger(ctx, 412, 356, charts.data(report), focus.input, time, 10, focus.lanes, [], true);
        ctx.restore();
      }
    }
  }

  const glide = (a, b, t) => smooth(clamp((t - a) / (b - a)));
  // The backdrop and both pieces of chrome sample exactly the same exposure.
  // The text and button ink switch independently, retaining full contrast.
  function toolbarColors(stage) {
    return (a, b, exposure, paper = null) => {
      const theme = exposure < 0.5 ? a : b;
      if (stage.hasAttribute('data-plate') !== (paper !== null))
        stage.toggleAttribute('data-plate', paper !== null);
      if (stage.dataset.top !== theme) stage.dataset.top = theme;
      if (stage.dataset.bottom !== theme) stage.dataset.bottom = theme;
      const tint =
        paper ??
        (a !== b && exposure > 0 && exposure < 1
          ? 'color-mix(in srgb, ' +
            tones[a].paper +
            ', ' +
            tones[b].paper +
            ' ' +
            (exposure * 100).toFixed(2) +
            '%)'
          : '');
      if (stage.style.getPropertyValue('--transition-paper') !== tint)
        stage.style.setProperty('--transition-paper', tint);
    };
  }

  // Grow the lime paper outward from the actual silhouette of the ruler.
  // Invert only the part outside the annulus in one pass. No second chart,
  // full-frame texture, or per-candle gradient needs to be composited.
  function drawRank(ctx, w, h, toolbars, amount, fold, paint) {
    const dark = amount === 0;
    toolbars('night', 'lime', glide(0.21, 0.45, amount));
    ctx.fillStyle = dark ? tones.night.paper : tones.lime.paper;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    fold.ink = dark ? '#abed2f' : '#10120e';
    paint();
    if (dark || amount === 1) return;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'difference';
    // Subtract the exact lime from itself so the revealed area is pure black.
    ctx.fillStyle = tones.lime.paper;
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    const outer = 1 + amount * max(3, (2.5 * w) / h, (2.5 * h) / w);
    for (const scale of [outer, 1 - amount]) {
      for (let k = 0; k < 120; k++) {
        const [x, y] = fold.outline((k * TAU) / 120);
        if (k) ctx.lineTo(x * scale, y * scale);
        else ctx.moveTo(x * scale, y * scale);
      }
      ctx.closePath();
    }
    ctx.fill('evenodd');
    ctx.restore();
  }

  function drawStage(ctx, w, h, t, toolbars, report, focus, camera, from, to, phase, opening, inputs, i, j) {
    const first = tone(from),
      second = tone(to);
    const marketKind = (kind) => kind === 'intro' || kind === 'winner' || kind === 'recap';
    const charts = window.FTPlates,
      studio = focus.studio,
      book = studio.book;
    const paper = (key) => {
      toolbars(key, key, 0);
      ctx.fillStyle = tones[key].paper;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    };
    const multiplier = (amount = 1) => {
      const sheet = charts.leverage(ctx, w, h, report.peakLeverage, focus.counter, amount);
      toolbars('night', 'grey', amount > 0.47 ? 1 : 0, sheet);
    };
    const shot = (kind, index) => {
      if (kind === 'leverage') return multiplier();
      focus.input = inputs[index];
      if (marketKind(kind))
        camera(ctx, w, h, t, focus, Number(kind === 'winner'), Number(kind === 'recap'), opening, 1);
      else scene(ctx, w, h, kind, t, report, focus, 1);
    };
    if (phase === 0 || phase === 1) {
      if ((phase ? to : from) !== 'leverage') paper(phase ? second : first);
      if (phase) shot(to, j);
      else shot(from, i);
      return;
    }
    if (first === second && !(from === 'rhythm' && to === 'leverage' && phase >= 0.37)) paper(first);
    if (marketKind(from) && marketKind(to)) {
      const q = smooth(phase);
      const level = (kind) => mix(Number(from === kind), Number(to === kind), q);
      const model = {};
      for (const key of Object.keys(inputs[i])) model[key] = mix(inputs[i][key], inputs[j][key], q);
      focus.input = model;
      camera(ctx, w, h, t, focus, level('winner'), level('recap'), opening, 1);
      return;
    }
    if (from === 'winner' && to === 'ranking') {
      // Pull the unselected days back to the ends of the winning trade.
      // The exact same 41 closes become the top band of the comparison.
      const source = { crop: glide(0.017, 0.41, phase), split: phase >= 0.26 };
      focus.input = inputs[i];
      camera(
        ctx,
        w,
        h,
        t,
        focus,
        1 - 0.28 * glide(0, 0.51, phase),
        0,
        opening,
        source.crop < 1 ? 1 : 0,
        source,
      );
      if (!source.split) return;
      const flight = { source, amount: 1 - glide(0.26, 0.73, phase), unfold: glide(0.29, 0.964, phase) };
      charts.ledger(ctx, w, h, book, inputs[j], t, 10, focus.lanes, studio.tradeAreas, false, flight);
      return;
    }
    if (from === 'ranking' && to === 'return' && book.bestBand >= 0) {
      // Drive the entire zoom from the highlighted trade's original coordinates.
      const flight = {
        focus: glide(0.01, 0.195, phase),
        push: glide(0.075, 0.69, phase),
        amount: 1 - glide(0.195, 0.92, phase),
        wallInput: inputs[j],
        mute: phase < 0.78,
      };
      charts.ledger(ctx, w, h, book, inputs[i], t, 10, focus.lanes, studio.tradeAreas, false, flight);
      return;
    }
    if (from === 'return' && to === 'venues') {
      // Bend the price wall down to the selected venue arc. Only then
      // unroll its neighboring days and turn the whole calendar overhead.
      const flight = {
        tilt: glide(0.34, 0.98, phase),
        size: mix(w < h ? 0.705 : 1.025, 1, glide(0.67, 0.976, phase)),
        amount: glide(0.035, 0.575, phase),
        crop: 1 - glide(0.422, 0.953, phase),
        split: phase < 0.575,
        toVenue: true,
        mute: phase > 0.135,
      };
      focus.input = inputs[j];
      focus.shots(ctx, w, h, to, t, focus, flight.crop < 1 ? 1 : 0, flight);
      if (flight.split) charts.inside(ctx, w, h, book, inputs[i], t, 10, false, false, flight);
      return;
    }
    // Carry the camera through the ring. The metal mark stays in one piece.
    if (
      ((from === 'venues' && to === 'token') || (from === 'token' && to === 'volume')) &&
      studio.canDrawToken()
    ) {
      const reverse = from === 'token';
      const q = reverse ? 1 - phase : phase;
      const bridge = { q, reverse };
      const exposure = glide(0.422, 0.713, q);
      toolbars('night', 'grey', exposure);
      const l = Math.round(220 * exposure);
      ctx.fillStyle = 'rgb(' + l + ',' + l + ',' + Math.round(221 * exposure) + ')';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      // Hold the market rim in the frame until the emblem has passed it.
      const dive = glide(0.113, 0.735, q);
      if (q < 0.735) {
        if (reverse) {
          charts.volume(ctx, w, h, book, { ...inputs[j], bridge: { dive } }, t, 10, false);
        } else {
          focus.input = inputs[i];
          focus.shots(ctx, w, h, from, t, focus, 1 - glide(0.43, 0.735, q), {
            size: 1 + dive * 1.23,
            fly: dive,
          });
        }
      }
      ctx.globalAlpha = 1;
      if (q > 0.125)
        studio.draw(ctx, w, h, 'token', t, { ...focus, input: { ...inputs[reverse ? i : j], bridge } });
      return;
    }
    if (
      from === 'volume' &&
      to === 'style' &&
      studio.portraitScan(ctx, w, h, t, focus, phase, inputs[i], inputs[j])
    )
      return;
    if (from === 'style' && to === 'crates' && studio.passage(ctx, w, h, t, focus, phase, inputs[i], inputs[j]))
      return;
    if (from === 'crates' && to === 'rhythm') {
      studio.unspool(ctx, w, h, t, focus, phase, inputs[i], inputs[j]);
      return;
    }
    if (from === 'rhythm' && to === 'leverage') {
      if (phase < 0.37) {
        focus.input = { ...inputs[i], flatten: glide(0.015, 0.37, phase) };
        scene(ctx, w, h, from, t, report, focus, 1);
      } else multiplier(glide(0.37, 0.97, phase));
      return;
    }
    if (from === 'leverage' && to === 'rank') {
      // Keep the plate in view. Its outer edge becomes the lower rim of the
      // ranking, with the two metrics on opposite sides of the same move.
      const exit = { phase, season: report.season, input: inputs[j], t };
      const paperColor = charts.leverage(ctx, w, h, report.peakLeverage, focus.counter, 1, false, exit);
      toolbars('lime', 'lime', 1, phase < 0.942 ? paperColor : null);
      return;
    }
    if (from === 'rank' && to === 'recap') {
      if (phase >= 0.55) paper('night');
      const market = { band: glide(0.55, 0.944, phase) };
      focus.input = inputs[j];
      camera(ctx, w, h, t, focus, 0, 1, opening, phase < 0.55 ? 0 : 1, market);
      if (phase < 0.55) {
        const fold = {
          market,
          travel: glide(0.055, 0.55, phase),
          band: 1 - glide(0.128, 0.55, phase),
          mute: phase > 0.18,
        };
        drawRank(ctx, w, h, toolbars, 1 - glide(0.16, 0.463, phase), fold, () => {
          charts.standings(ctx, w, h, report.season, { ...inputs[i], fold }, t, 10, false);
        });
      }
      return;
    }
    // Non-adjacent highlight jumps and still-image fallback.
    const travel = glide(0.056, 0.944, phase);
    toolbars(first, second, travel);
    for (const next of [false, true]) {
      ctx.save();
      ctx.translate(0, h * ((next ? 1 : 0) - travel));
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h + 1);
      ctx.clip();
      ctx.fillStyle = tones[next ? second : first].paper;
      ctx.fillRect(-w / 2, -h / 2, w, h + 1);
      shot(next ? to : from, next ? j : i);
      ctx.restore();
    }
    if (from === 'leverage' || to === 'leverage') {
      // Each control changes ink as the boundary moves underneath it.
      const before = from === 'leverage' ? 'grey' : first;
      const after = to === 'leverage' ? 'grey' : second;
      const stage = ctx.canvas.parentElement;
      stage.dataset.top = travel < 0.95 ? before : after;
      stage.dataset.bottom = travel < 0.065 ? before : after;
    }
  }

  const inputState = () => ({ turn: 0, hover: 0, px: 0, py: 0, hit: 0, age: 0, velocity: 0 });
  function winningSeries({ symbol, start, end }) {
    const rows = pools[symbol].candles.slice(start, end + 1);
    const low = min(...rows.map((row) => row[2]));
    return { rows, low, symbol, start, range: max(...rows.map((row) => row[1])) - low || 1 };
  }
  const initialFocus = (report) => ({
    shots: chartShots(report),
    series: winningSeries(report.top),
    day: null,
    venue: 0,
    lanes: [1, 0, 0, 0, 0],
    input: inputState(),
  });

  function start(canvas, reel, sections, reduced, report, onChapter, studio, scanLine) {
    const camera = marketCamera(
      report,
      document.getElementById('ft-market-replay').dataset.geometry !== 'helix',
    );
    const ctx = canvas.getContext('2d', { alpha: false });
    const toolbars = toolbarColors(reel.parentElement);
    const focus = initialFocus(report);
    focus.studio = studio;
    focus.scanWidth = scanLine.width;
    focus.scanY = scanLine.top + scanLine.height / 2;
    const plot = pricePlot(reel.querySelector('.trade-trace'), focus.series.rows);
    const controller = new AbortController();
    const { signal } = controller;
    const inputs = sections.map(inputState);
    let frame = 0,
      w,
      h,
      last = 0,
      elapsed = 0,
      stops = [],
      selected = 0;
    let active = 0,
      drag = null,
      target = null,
      shortcut = null;
    function invalidate() {
      if (!frame && !signal.aborted && !document.hidden) frame = requestAnimationFrame(render);
    }
    function clearPointer() {
      target = null;
      if (drag && reel.hasPointerCapture(drag.id)) reel.releasePointerCapture(drag.id);
      drag = null;
      reel.classList.remove('dragging');
      invalidate();
    }
    function point(e) {
      return { px: clamp(e.clientX / w) - 0.5, py: clamp(e.clientY / h) - 0.5 };
    }
    reel.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isPrimary || e.button !== 0 || e.target.closest('button,a,input,.trade-trace')) return;
        const input = inputs[active];
        drag = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          lastX: e.clientX,
          time: e.timeStamp,
          turned: false,
        };
        target = point(e);
        input.velocity = 0;
        input.px = target.px;
        input.py = target.py;
        invalidate();
      },
      { signal },
    );
    reel.addEventListener(
      'pointermove',
      (e) => {
        if (!e.isPrimary || (e.pointerType === 'touch' && !drag)) return;
        if (!drag && e.target.closest('button,a,input,.trade-trace')) {
          target = null;
          invalidate();
          return;
        }
        target = point(e);
        if (!drag && e.pointerType === 'mouse') studio.pick(target);
        if (drag && drag.id === e.pointerId) {
          const dx = e.clientX - drag.x,
            dy = e.clientY - drag.y;
          if (!drag.turned && abs(dx) > 6 && abs(dx) > abs(dy)) {
            drag.turned = true;
            reel.setPointerCapture(e.pointerId);
            reel.classList.add('dragging');
          }
          if (drag.turned) {
            const input = inputs[active];
            const step = ((e.clientX - drag.lastX) * TAU) / w;
            input.turn += step;
            input.velocity = reduced.matches
              ? 0
              : max(-5, min(5, (step * 1000) / max(12, e.timeStamp - drag.time)));
            drag.lastX = e.clientX;
            drag.time = e.timeStamp;
          }
        }
        invalidate();
      },
      { signal },
    );
    reel.addEventListener(
      'pointerup',
      (e) => {
        if (!drag || drag.id !== e.pointerId) return;
        const input = inputs[active];
        if (!drag.turned && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) {
          studio.pick(point(e), true);
          input.age = 0;
          input.hit = reduced.matches ? 0 : 1;
        }
        if (e.timeStamp - drag.time > 90) input.velocity = 0;
        clearPointer();
        if (e.pointerType === 'mouse') target = point(e);
      },
      { signal },
    );
    reel.addEventListener('pointercancel', clearPointer, { signal });
    reel.addEventListener(
      'pointerleave',
      () => {
        if (!drag) clearPointer();
      },
      { signal },
    );
    window.addEventListener('blur', clearPointer, { signal });
    function advance(input, dt, pointer) {
      const easing = reduced.matches ? 1 : 1 - Math.exp(-dt * 13);
      input.hover = mix(input.hover, pointer ? 1 : 0, easing);
      if (pointer) {
        input.px = mix(input.px, pointer.px, easing);
        input.py = mix(input.py, pointer.py, easing);
      }
      if (reduced.matches) {
        input.velocity = 0;
        input.hit = 0;
      }
      if (!drag) {
        input.turn += input.velocity * dt;
        input.velocity *= Math.exp(-dt * 5);
      }
      input.age += dt;
    }
    const copy = sections.map((s) => s.firstElementChild);
    let previousScroll = -1,
      scrub = null,
      travel = null;
    const jumpDuration = 835;
    const leverageEnd = window.FTPlates.leverageDuration;
    focus.counter = 0;

    function interrupt() {
      reel.classList.remove('travelling');
      scrub = null;
      travel = null;
      shortcut = null;
    }

    // A new gesture can extend or reverse a move at any point. Advance from
    // the visible interval on reversal, not from a previously requested stop.
    function stepBy(direction, pending = travel?.to) {
      if (!stops.length) return;
      const y = max(0, min(stops[stops.length - 1].top, reel.scrollTop));
      const forward = direction > 0;
      const ahead = forward
        ? stops.findIndex((stop) => stop.top > y + 0.5)
        : stops.findLastIndex((stop) => stop.top < y - 0.5);
      const continuing = pending != null && (stops[pending].top - y) * direction > 0;
      // Limit the lead to the next interval. A long flick shouldn't build
      // up a queue that keeps playing after the user has stopped scrolling.
      if (ahead < 0) {
        if (travel && !continuing) interrupt();
        return;
      }
      const extend = continuing && ahead === pending && stops[ahead + direction];
      const to = extend ? ahead + direction : continuing ? pending : ahead;
      if (to !== travel?.to) go(to - direction, to, true);
    }

    // Gesture bounds belong to the active motion. Once it lands, inertia
    // must not lock the next gesture to the previous chapter.
    const nearestStop = (y) =>
      stops.reduce((best, stop, i) => (abs(stop.top - y) < abs(stops[best].top - y) ? i : best), 0);
    const gestureGap = 80;
    let lastWheel = -Infinity,
      previousDelta = 0,
      peak = 0;
    function wheel(e) {
      if (e.ctrlKey || e.metaKey || !e.deltaY || !stops.length) return;
      if (reel.parentElement.querySelector('dialog[open]')) return;
      if (e.cancelable) e.preventDefault();
      const dy = e.deltaY;
      const size = abs(dy);
      if (abs(e.deltaX) > size) return;
      const reverse = dy * previousDelta < 0;
      const pause = e.timeStamp - lastWheel > gestureGap;
      const renewed = abs(previousDelta) < peak * 0.5 && size > max(2, abs(previousDelta));
      const fresh = pause || reverse || renewed;
      lastWheel = e.timeStamp;
      previousDelta = dy;
      peak = fresh ? size : max(peak, size);
      if (e.deltaMode !== 0 || reduced.matches) {
        if (fresh) stepBy(Math.sign(dy));
        return;
      }

      const now = performance.now();
      if (!scrub && !fresh && size < peak * 0.5) return;
      // Only ignore the tail of a fast flick already headed to its stop.
      // Small deltas during a slow drag still count, even after a faster push.
      if (scrub && peak >= max(32, h * 0.05) && size <= 2) {
        const stop = stops[nearestStop(scrub.target)].top;
        if ((stop - scrub.target) * dy >= 0) return;
      }
      if (!scrub || pause || (fresh && now - scrub.last >= gestureGap)) {
        const position = scrub?.position ?? reel.scrollTop;
        const anchor = nearestStop(position);
        const velocity = scrub?.velocity ?? (travel?.velocity ?? 0) * 1000;
        travel = null;
        shortcut = null;
        reel.classList.add('travelling');
        scrub = {
          position,
          velocity,
          target: position,
          low: stops[max(0, anchor - 1)].top,
          high: stops[min(stops.length - 1, anchor + 1)].top,
          last: now,
          interval: 12,
        };
      } else if (reverse) {
        // Brake through zero with the existing spring. Keep fine adjustments
        // cumulative, but trim any large outstanding travel from a flick.
        const lead = 0.035 * h;
        scrub.target = max(scrub.position - lead, min(scrub.position + lead, scrub.target));
      }
      const target = max(scrub.low, min(scrub.high, scrub.target + dy));
      if (target === scrub.target) return;
      scrub.target = target;
      // Keep the cadence of recent sparse samples across a few faster ones.
      // A single short interval doesn't mean the next gap is a release.
      scrub.interval = min(64, max(size <= 3 ? 44 : 12, now - scrub.last, scrub.interval * 0.88));
      scrub.last = now;
      invalidate();
    }
    function followWheel(now, dt) {
      const s = scrub;
      const dest = stops[nearestStop(s.target)].top;
      const remaining = abs(dest - s.target);
      // Leave room to brake before reversing. A forward snap keeps the
      // finger's momentum and the same timing as a completed swipe.
      const returning = (dest - s.target) * previousDelta < 0;
      const distance = remaining / h;
      const duration = returning ? 320 + 840 * distance : 220 + 700 * distance;
      const release = clamp((now - s.last - s.interval) / duration);
      let goal = mix(s.target, dest, returning ? smooth(release) : release * (2 - release));
      // When another sample arrives during a forward snap, the visible
      // position can lead the raw target. Never chase that target backwards.
      if (!returning && s.velocity * previousDelta >= 0 && (goal - s.position) * (dest - s.position) < 0)
        goal = s.position;

      // Critically damped motion in CSS pixels. Limit the distance driving
      // the spring so a large or coalesced wheel event cannot jump a screen.
      const rate = 28;
      const limit = (2 * 1.8 * h) / rate;
      const error = max(-limit, min(limit, goal - s.position));
      const decay = Math.exp(-rate * dt);
      const drift = (s.velocity - rate * error) * dt;
      s.position = max(s.low, min(s.high, s.position + error + (drift - error) * decay));
      s.velocity = (s.velocity - rate * drift) * decay;

      const done = (release === 1 || remaining === 0) && abs(s.position - dest) < 0.35;
      // Keep fractional motion for the canvas even if scrollTop rounds to pixels.
      const y = reduced.matches || done ? dest : s.position;
      reel.scrollTop = y;
      if (reduced.matches || done) interrupt();
      return y;
    }
    // The chapter under a stationary pointer can become inert mid-gesture.
    // Listen for the lifetime of the full-screen recap, including its toolbars.
    window.addEventListener('wheel', wheel, { signal, capture: true, passive: false });
    // Keep native panning under the finger. A short swipe can commit before
    // the browser's half-screen snap threshold. No delayed correction.
    let swipe = null;
    const passive = { signal, passive: true };
    reel.addEventListener(
      'touchstart',
      (e) => {
        const touch = e.touches[0];
        if (scrub) {
          const to = nearestStop(scrub.target);
          const dir = Math.sign(stops[to].top - reel.scrollTop);
          if (dir && stops[to - dir]) go(to - dir, to, true);
          else interrupt();
        }
        if (!travel) reel.classList.remove('travelling');
        swipe = e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
      },
      passive,
    );
    reel.addEventListener(
      'touchmove',
      (e) => {
        if (!swipe || !travel) return;
        const finger = e.touches[0];
        const dy = swipe.y - finger.clientY;
        if (abs(dy) <= max(6, abs(finger.clientX - swipe.x))) return;
        // Hand over only on a vertical drag. A tap or horizontal spin should
        // never snap a half-finished transition to the closest chapter.
        swipe.pending = travel.to;
        travel = null;
      },
      passive,
    );
    reel.addEventListener(
      'touchcancel',
      () => {
        swipe = null;
        if (!travel) reel.classList.remove('travelling');
      },
      passive,
    );
    reel.addEventListener(
      'touchend',
      (e) => {
        if (!swipe) return;
        const { y, x, pending } = swipe;
        swipe = null;
        const finger = e.changedTouches[0];
        const delta = y - finger.clientY;
        const moved = abs(delta) >= max(min(42, h * 0.06), abs(x - finger.clientX));
        if (moved) stepBy(Math.sign(delta), pending);
        else if (pending != null) {
          const dir = Math.sign(stops[pending].top - reel.scrollTop);
          if (dir && stops[pending - dir]) go(pending - dir, pending, true);
        }
        if (!travel) reel.classList.remove('travelling');
      },
      passive,
    );
    function visualScroll(now, dt) {
      if (scrub) return followWheel(now, dt);
      if (!travel) return max(0, reel.scrollTop);
      const { origin, dest, duration, start, entry } = travel;
      const u = reduced.matches ? 1 : clamp((now - start) / duration);
      // Ease at the edges, keeping a steady speed through the morph. Match
      // the current velocity on a second push instead of restarting the ease.
      const ramp = 0.27;
      const speed = ((dest - origin) / duration - (entry * ramp) / 2) / (1 - ramp);
      const rise = min(u, ramp);
      const fall = max(0, u - 1 + ramp);
      const offset =
        entry * rise + ((speed - entry) * rise ** 2) / (2 * ramp) + speed * (u - rise - fall ** 2 / (2 * ramp));
      travel.velocity = mix(entry, speed, rise / ramp) - (speed * fall) / ramp;
      reel.scrollTop = u === 1 ? dest : origin + duration * offset;
      if (u === 1) interrupt();
      return max(0, reel.scrollTop);
    }
    function positionCopy(i, j, phase) {
      for (let k = 0; k < copy.length; k++) {
        const visible = k === i || k === j;
        const node = copy[k];
        if (!visible) {
          if (node.style.transform) node.style.transform = '';
          if (node.style.opacity !== '0') node.style.opacity = '0';
          continue;
        }
        const distance = i === j ? 0 : k === i ? phase : 1 - phase;
        const isRank = stops[k].kind === 'rank';
        if (!reduced.matches && isRank && stops[i].kind === 'leverage') {
          // Bring the rank through the cutout once it clears the digits.
          const reveal = glide(0.549, 0.833, phase);
          node.style.opacity = String(reveal);
          node.style.transform = reveal > 0 && reveal < 1 ? 'scale(' + mix(0.78, 1, reveal) + ')' : '';
          continue;
        }
        const reach = stops[i].kind === 'style' && stops[j].kind === 'crates';
        const opacity = reduced.matches
          ? Number(distance <= 0.5)
          : 1 -
            glide(reach ? 0.018 : 0.075, reach ? (k === i ? 0.201 : 0.277) : isRank ? 0.32 : 0.46, distance);
        const offset = (k === i ? -1 : 1) * distance * min(114, h * 0.13);
        node.style.transform = offset && opacity ? 'translate3d(0,' + offset + 'px,0)' : '';
        node.style.opacity = String(opacity);
      }
    }

    function render(now) {
      frame = 0;
      if (document.hidden || signal.aborted || !w || !h) return;
      const dt = !last || reduced.matches ? 0 : min(64, now - last) / 1000;
      last = now;
      elapsed += dt;
      for (let i = 0; i < 5; i++) {
        const goal = Number(i === selected);
        focus.lanes[i] = goal + (focus.lanes[i] - goal) * (reduced.matches ? 0 : Math.exp(-dt * 7));
      }

      const y = visualScroll(now, dt);
      let i = max(
          0,
          stops.findLastIndex((s) => s.top <= y),
        ),
        j = min(i + 1, stops.length - 1);
      // Brief holds for reading, with no changes to scrollTop on release.
      const fraction = i === j ? 0 : (y - stops[i].top) / max(1, stops[j].top - stops[i].top);
      let phase = clamp((fraction - 0.014) / 0.972);
      // Decelerate briefly at contact on the same timeline for a scrub,
      // a button press, or a reversal. The pose still follows every frame.
      if (stops[i].kind === 'style' && stops[j].kind === 'crates' && phase > 0 && phase < 1) {
        const d = phase - 0.575;
        phase -= 0.46 * d * Math.exp(-((d / 0.104) ** 2));
      }
      // Keep chapter inputs, animations and UI on the same side of the midpoint.
      const chapter = phase < 0.48 ? i : phase > 0.52 ? j : active === j ? j : i;
      if (y !== previousScroll) {
        positionCopy(i, j, phase);
        onChapter(chapter);
        previousScroll = y;
      }
      if (stops[i].kind === 'winner' || stops[j].kind === 'winner') {
        const reveal = stops[i].kind === 'winner' || reduced.matches ? 1 : smooth(clamp((phase - 0.59) / 0.41));
        plot.draw(reveal, focus.day);
      }
      if (shortcut) {
        if (reduced.matches || abs(y - stops[shortcut.to].top) > 1) shortcut = null;
        else {
          i = shortcut.from;
          j = shortcut.to;
          phase = clamp((now - shortcut.start) / jumpDuration);
          if (phase === 1) shortcut = null;
        }
      }
      if (reduced.matches) phase = Math.round(phase);
      const index = shortcut ? (phase < 0.5 ? i : j) : chapter;
      // Begin counting once the ruler has settled. A reverse trip from
      // the ranking opens at the final value and can be replayed on tap.
      if (reduced.matches) focus.counter = leverageEnd;
      else if (stops[index].kind === 'leverage') {
        if (index !== active) focus.counter = stops[active].kind === 'rank' ? leverageEnd : 0;
        if (!shortcut && (i === index || phase > 0.86)) focus.counter = min(leverageEnd, focus.counter + dt);
      } else if (stops[index].kind === 'rhythm') focus.counter = 0;
      if (index !== active) {
        clearPointer();
        active = index;
      }
      focus.input = inputs[index];
      // Let the outgoing hover and inertia settle while it is still visible.
      advance(focus.input, dt, target);
      if (i !== j) advance(inputs[index === i ? j : i], dt, null);
      const from = stops[i].kind,
        to = stops[j].kind;
      const opening = reduced.matches || i !== 0 || j === i ? 1 : glide(0, 1, elapsed / 0.98 + phase * 2.4);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      drawStage(ctx, w, h, elapsed, toolbars, report, focus, camera, from, to, phase, opening, inputs, i, j);
      ctx.restore();
      if (!reduced.matches) invalidate();
    }
    function resize() {
      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = min(devicePixelRatio || 1, 2, max(1, sqrt(2016000 / (width * height))));
      const lastPosition = previousScroll;
      if (width !== w || height !== h) {
        interrupt();
        previousScroll = -1;
      }
      w = width;
      h = height;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      plot.resize(dpr);
      const old = stops;
      stops = sections.map((el) => ({ kind: el.dataset.kind, top: el.offsetTop }));
      if (old.length && old.some((s, i) => s.top !== stops[i].top)) {
        // A browser toolbar or a rotation can change the viewport height.
        // Keep the fraction inside the current scene, including mid-transition.
        // Layout may already have clamped scrollTop on a shrinking viewport.
        const y = lastPosition < 0 ? reel.scrollTop : lastPosition;
        const i = max(
          0,
          old.findLastIndex((s) => s.top <= y),
        );
        const fraction = old[i + 1] ? (y - old[i].top) / max(1, old[i + 1].top - old[i].top) : 0;
        reel.scrollTop = stops[i].top + fraction * ((stops[i + 1]?.top ?? stops[i].top) - stops[i].top);
      }
      invalidate();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    sections.forEach((el) => observer.observe(el));
    window.addEventListener('resize', resize, { signal });
    reduced.addEventListener('change', resize, { signal });
    document.addEventListener('visibilitychange', invalidate, { signal });
    reel.addEventListener('scroll', invalidate, { signal });
    resize();
    cancelAnimationFrame(frame);
    render(performance.now());
    function go(from, to, direct = false) {
      scrub = null;
      shortcut = null;
      const dest = stops[to].top;
      const origin = reel.scrollTop;
      if (reduced.matches || abs(to - from) > 1) {
        interrupt();
        if (!reduced.matches) {
          shortcut = { from, to, start: performance.now() };
          sections[to].firstElementChild.animate(
            [
              { opacity: 0, transform: 'translateY(12px)' },
              { opacity: 0, offset: 0.46 },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: jumpDuration, easing: 'linear' },
          );
        }
        reel.scrollTo({ top: dest, behavior: 'instant' });
      } else {
        // Keep enough time to read the moving cut when navigating by button.
        const pair = [stops[to].kind, stops[from].kind];
        const reach = pair.includes('style') && pair.includes('crates');
        const duration = reach
          ? 2760
          : pair.includes('leverage') && pair.includes('rank')
            ? 1390
            : pair.includes('style') || pair.includes('token') || pair.includes('leverage')
              ? 1170
              : pair.includes('return') || pair.includes('ranking') || pair.includes('rhythm')
                ? 1080
                : 950;
        const span = abs(stops[to].top - stops[from].top) || h;
        const delta = dest - origin;
        const amount = abs(delta) / span;
        // Direct input follows a lighter curve. Give the hand and the lids
        // a little more space when the user lets the transition play out.
        const time = direct
          ? min(duration, reach ? 1550 : 1000) * (0.2 + 0.72 * amount)
          : duration * min(1, amount);
        const ms = max(260, time);
        const entry = travel
          ? Math.sign(delta) * min(max(0, Math.sign(delta) * travel.velocity), (2 * abs(delta)) / ms)
          : ((direct ? 0.52 : 0.4) * delta) / ms;
        reel.classList.add('travelling');
        travel = { to, origin, dest, start: performance.now(), duration: ms, entry, velocity: entry };
      }
      invalidate();
    }
    return {
      invalidate,
      go,
      stepBy,
      replayLeverage() {
        focus.counter = reduced.matches ? leverageEnd : 0;
        invalidate();
      },
      select(index) {
        selected = index;
        invalidate();
      },
      venue(index) {
        focus.venue = index;
        invalidate();
      },
      inspectDay(day) {
        focus.day = day;
        invalidate();
      },
      stop() {
        controller.abort();
        observer.disconnect();
        cancelAnimationFrame(frame);
      },
    };
  }
  // The points are cached at layout size. Only a moving tip or an explicit
  // inspection needs a redraw. Never resize the canvas inside a scroll frame.
  function pricePlot(canvas, rows) {
    const ctx = canvas.getContext('2d');
    const prices = rows.map((row) => row[3]);
    const low = min(...prices),
      span = max(...prices) - low || 1;
    const last = prices.length - 1;
    let w, h, points, lastFraction, lastDay;
    function resize(dpr) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      const width = Math.round(w * dpr),
        height = Math.round(h * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      points = prices.map((price, i) => [6 + ((w - 12) * i) / last, h - 8 - ((h - 16) * (price - low)) / span]);
      lastFraction = null;
    }
    function draw(fraction, day) {
      if (!points || (fraction === lastFraction && day === lastDay)) return;
      lastFraction = fraction;
      lastDay = day;
      ctx.clearRect(0, 0, w, h);
      const position = last * fraction;
      const i = Math.floor(position);
      let [x, y] = points[i];
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#bbff3d';
      ctx.beginPath();
      for (let k = 0; k <= i; k++) ctx.lineTo(...points[k]);
      if (i < last) {
        x = mix(x, points[i + 1][0], position - i);
        y = mix(y, points[i + 1][1], position - i);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (day !== null) {
        [x, y] = points[day];
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.strokeStyle = '#ffffffa8';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, TAU);
        ctx.fillStyle = tones.night.paper;
        ctx.fill();
      }
      ctx.fillStyle = '#bbff3d';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, TAU);
      ctx.fill();
    }
    return { resize, draw };
  }

  function print(ctx, w, h, kind, report) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    const focus = initialFocus(report);
    if (['intro', 'recap', 'winner'].includes(kind))
      marketCamera(report, true)(ctx, w, h, 1.4, focus, 0, 0, 1, 0.29);
    else {
      scene(ctx, w, h, kind, 1.4, report, focus, 0.29);
      if (kind === 'rank' || kind === 'return' || kind === 'volume') {
        ctx.fillStyle = tones.night.paper;
        ctx.globalAlpha = 0.68;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }
    }
    ctx.restore();
  }
  // Reuse the chapter cameras with independent inputs so scrubbing a tile
  // never changes the view the trader returns to in the full-size story.
  function previews(report, book) {
    const winner = marketCamera(report, true);
    const venues = chartShots(report);
    const charts = window.FTPlates;
    const t = 1.54;
    return {
      winner(c, input) {
        c.scale(0.74, 0.74);
        c.translate(-24, -103);
        winner(c, 1440, 900, t, { input, preview: 'winner' }, 1, 0, 1, 1);
      },
      return(c, input) {
        c.translate(-85, -4);
        c.rotate(0.082);
        charts.inside(c, 1072, 528, book, input, t, 10, true, true);
      },
      volume(c, input) {
        c.translate(-142, -338);
        c.rotate(0.24);
        charts.volume(c, 1740, 1060, book, input, t, 10, true, true);
      },
      venues(c, input) {
        c.translate(267, 240);
        venues(c, 835, 819, 'venues', -4, {
          input: { ...input, turn: input.turn - 3.15 },
          preview: 'venues',
          venue: 0,
        });
      },
      rank(c, input) {
        c.translate(479, 94);
        c.rotate(0.22);
        const pose = { ...input, turn: input.turn * 0.45 - 2.4, hover: 0 };
        charts.standings(c, 1180, 810, report.season, pose, t, 10, true);
      },
    };
  }

  return { start, print, winningSeries, previews };
})();
