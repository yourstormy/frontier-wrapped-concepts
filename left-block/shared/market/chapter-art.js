// One perspective drawing vocabulary for the price ribbon, trade comparison,
// weekly calendar, traded volume and standings. CSS pixels about the stage centre.
window.FTPlates = (() => {
  'use strict';
  const { cos, sin, PI, min, max, abs, round, floor, sqrt, exp, pow } = Math,
    T = PI * 2;
  const lime = '#bbff3d',
    ink = '#e7e8e6',
    black = '#10120e',
    shade = '#6f9627',
    steel = '#818582';
  const clamp = (x) => min(1, max(0, x)),
    smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, x) => smooth((x - a) / (b - a));
  const between = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  const fmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const date = new Intl.DateTimeFormat('en-GB', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayIndex = (n) => new Date(Date.UTC(2026, 0, n + 1));
  const tau = (i) => i - floor(i);
  function line(c, p, q, col, a = 1, l = 1) {
    if (a < 0.003) return;
    c.strokeStyle = col;
    c.globalAlpha = clamp(a);
    c.lineWidth = l;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.lineTo(q[0], q[1]);
    c.stroke();
  }
  function face(c, p, q, r, s, col, a) {
    c.fillStyle = col;
    c.globalAlpha = clamp(a);
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.lineTo(q[0], q[1]);
    c.lineTo(r[0], r[1]);
    c.lineTo(s[0], s[1]);
    c.closePath();
    c.fill();
  }
  function circle(c, [x, y], r, col, a = 1, stroke = 0) {
    c.globalAlpha = clamp(a);
    c.beginPath();
    c.arc(x, y, r, 0, T);
    if (stroke) {
      c.strokeStyle = col;
      c.lineWidth = stroke;
      c.stroke();
    } else {
      c.fillStyle = col;
      c.fill();
    }
  }
  function txt(c, text, [x, y], size, col, a = 1, align = 'center') {
    c.globalAlpha = clamp(a);
    c.fillStyle = col;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.font = '450 ' + size + 'px "ABC Schengen A", sans-serif';
    c.fillText(text, x, y);
  }
  function marker(c, p, size, t, col = lime) {
    const f = tau(t);
    circle(c, p, size + 1, black);
    circle(c, p, size * 0.66, col);
    circle(c, p, size * (1.4 + f * 1.9), col, 0.8 * (1 - f), 1);
  }
  function normalise(symbol, start = 0, end = 364, linear = false) {
    const rows = window.FTHighlights.market(symbol).candles.slice(start, end + 1);
    const low = min(...rows.map((d) => d[2])),
      high = max(...rows.map((d) => d[1]));
    const scale = (v) =>
      linear ? (v - low) / (high - low || 1) : Math.log(v / low) / (Math.log(high / low) || 1);
    const peak = max(...rows.map((d) => d[4])) || 1;
    return rows.map(([o, h, l, p, v], i) => ({
      o: scale(o),
      h: scale(h),
      l: scale(l),
      p: scale(p),
      v: sqrt(v / peak),
      close: p,
      day: start + i,
    }));
  }
  // One point per month, measured in entries on the selected UTC weekday.
  function data(report) {
    const bands = report.ranked.slice(0, 5).map((t) => normalise(t.symbol, t.start, t.end));
    const sol = normalise('SOL');
    const first = report.top;
    const active = window.FTHighlights.market(first.symbol).candles.slice(first.start, first.end + 1);
    const minPrice = min(...active.map((r) => r[2]));
    const factor = max(...active.map((r) => r[1])) / minPrice;
    const { symbol, start, end } = report.best;
    const candles = window.FTHighlights.market(symbol).candles.slice(start, end + 1);
    const base = min(...candles.map((row) => row[2]));
    const span = max(...candles.map((row) => row[1])) - base;
    const extent = Math.log1p(span / base) || 1;
    const months = month.map((name) => ({ name, buy: 0, sell: 0 }));
    const days = Array.from({ length: 365 }, (_, i) => ({
      i,
      first: dayIndex(i).getUTCDate() === 1,
      volume: 0,
      month: dayIndex(i).getUTCMonth(),
    }));
    for (const lot of report.lots) {
      months[days[lot.start].month].buy += lot.entry * lot.units;
      months[days[lot.end].month].sell += lot.exit * lot.units;
      days[lot.start].volume += lot.entry * lot.units;
      days[lot.end].volume += lot.exit * lot.units;
    }
    months.forEach((m) => (m.total = m.buy + m.sell));
    const { pulses } = report.identity;
    return {
      bands,
      firstPrice: (p) => minPrice * pow(factor, p),
      leaders: report.ranked.slice(0, 5),
      bestBand: report.ranked.slice(0, 5).indexOf(report.best),
      toLedger: (p) => Math.log1p((max(0, p) * span) / base) / extent,
      months,
      sol,
      maxVolume: max(1, ...days.map((d) => d.volume)),
      trade: normalise(report.best.symbol, report.best.start, report.best.end, true),
      days,
      best: report.best,
      pulses,
      pulseClock: { last: 0, rate: 1, offset: 0 },
      peakEntries: max(1, ...pulses.map((row) => max(...row))),
    };
  }

  // Match the floating hero readouts. Keep the two baselines in screen
  // space while the fine leader stays attached to its world-space anchor.
  function quote(c, caption, number, point, x, y, size, left, right, light = false) {
    c.save();
    const font = min(19, max(13, size)),
      small = max(11, font * 0.77);
    const tone = light ? black : '#fff';
    const face = (weight, s) => weight + ' ' + s + 'px "ABC Schengen A",sans-serif';
    const heading = face(400, small),
      value = face(450, font);
    c.font = heading;
    const a = c.measureText(caption).width;
    c.font = value;
    const half = Math.ceil(max(a, c.measureText(number).width) / 2) + 10;
    const X = max(left + half, min(right - half, x));
    const dir = point[1] < y ? -1 : 1;
    const H = Math.ceil((small + font) * 0.5) + 8;
    const end = [X, y + dir * H];
    line(c, point, end, tone, 0.69, 0.86);
    // Shield both rows from candles and volume bars, including lime on white.
    c.globalAlpha = 0.96;
    c.fillStyle = light ? lime : window.FTComponents.background;
    c.beginPath();
    c.roundRect(X - half, y - H, half * 2, H * 2, 5);
    c.fill();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (!light) c.globalCompositeOperation = 'difference';
    c.fillStyle = tone;
    for (const [text, fontFace, Y, alpha] of [
      [caption, heading, y - font * 0.58, 0.8],
      [number, value, y + small * 0.59, 1],
    ]) {
      c.font = fontFace;
      c.globalAlpha = alpha;
      c.fillText(text, X, Y);
    }
    c.restore();
  }
  const price = (d, symbol) => window.FTHighlights.formatPrice(d.close, symbol);
  // Compare five price paths on the outside of one open cylinder. The scale
  // within each band is local to that trade, so unlike quotes can be compared.
  function ledger(c, w, h, book, input, time, age, lanes, hitAreas, print = false, flight = null) {
    const thin = w < 930 || w <= h,
      { hover, px, py, turn, hit, age: clickAge } = input;
    const span = print
      ? h * 0.68
      : thin
        ? min(w * 0.814, h * (h < 716 ? 0.415 : 0.52))
        : min(w * 0.432, h * 0.876);
    const H = print ? h * 0.51 : thin ? h * (h < 716 ? 0.188 : 0.224) : min(h * 0.573, span * 0.889);
    const cx = print || thin ? 0 : w * 0.253,
      cy = print ? 0 : thin ? -(h < 716 ? 0.28 : 0.226) * h : 0;
    const push = flight?.push || 0,
      focus = flight?.focus || 0;
    const zoom = 1 + push * (thin ? 0.34 : 0.66);
    // Move the neighbouring lanes out through the frame while their shared
    // boundaries open into the price scale. Keep log-height data intact.
    const lift = push * h * 0.91;
    const axis = book.bestBand - 2;
    const elevate = (v) => v * band + (v - axis) * lift;
    const pitch = thin ? 0.076 : 0.196 + sin(time * 0.32) * 0.038 + hover * py * 0.095;
    const roll = thin ? -0.056 : -0.13 + 0.044 * sin(time * 0.37) - 0.065 * px * hover;
    const yaw = 0.18 * sin(time * 0.33) + 0.25 * hover * px + 0.59 * sin(turn);
    const spin = 0.08 * hit * exp(-clickAge * 2.4);
    const R = span * 0.452;
    const band = H / 5;
    function pt(theta, y, bias = 0) {
      const x = (R + bias) * sin(theta);
      const depth = (R + bias) * cos(theta);
      const Y = y * cos(pitch) + depth * sin(pitch);
      const z = depth * cos(pitch) - y * sin(pitch);
      const k = 1 / (1 - (0.213 * z) / R);
      // Dolly towards the best return band as its axis levels out.
      const tilt = roll * (1 - push);
      return [
        cx * (1 - push) + (x * cos(tilt) - Y * sin(tilt)) * k * zoom,
        cy * (1 - push) +
          (Y * cos(tilt) + x * sin(tilt)) * k * zoom -
          push * (R * sin(pitch) + band * (book.bestBand - 2)) * zoom,
      ];
    }

    const source = flight?.source;
    const unfold = source ? flight.unfold : 1;
    const grid = source ? ease(0.19, 0.88, unfold) : 1 - ease(0.05, 0.63, push);
    if (grid > 0) {
      // Rear meridians and section cuts remain visible between the open tracks.
      for (let k = 0; k <= 5; k++) {
        const y = elevate(-2.5 + k * (source ? grid : 1));
        for (let i = 0; i < 104; i++) {
          const a = (i * T) / 104;
          line(c, pt(a, y), pt(a + T / 104, y), ink, grid * (0.105 + 0.16 * max(0, cos(a))), 0.74);
        }
      }
      for (let j = 0; j < 72; j++) {
        const a = (j * T) / 72 + yaw;
        const major = j % 6 === 0,
          front = cos(a) > 0;
        const top = elevate(-2.5),
          bottom = elevate((source ? grid : 1) * 5 - 2.5);
        const P = pt(a, top),
          Q = pt(a, bottom);
        if (major) line(c, P, Q, ink, grid * (front ? 0.19 : 0.066), 0.78);
        for (const s of [-1, 1])
          line(
            c,
            pt(a, s < 0 ? top : bottom),
            pt(a, (s < 0 ? top : bottom) + s * (major ? 0.18 : 0.077) * band),
            ink,
            grid * (front ? 0.52 : 0.19),
            major ? 1.1 : 0.83,
          );
      }
    }
    hitAreas.length = 0;
    let label;
    book.bands.forEach((rows, j) => {
      // The winner is the first rail. Release the other four from it in order.
      const leader = source && j === 0;
      const visible = leader
        ? 1
        : source
          ? ease(0.12 + j * 0.075, 0.62 + j * 0.095, unfold)
          : j === book.bestBand
            ? 1
            : 1 - ease(0.15, 0.76, push);
      if (!visible && j !== book.bestBand) return;
      const weight = source
          ? mix(Number(j === 0), lanes[j], ease(0.46, 1, unfold))
          : lanes[j] * (1 - focus) + (j === book.bestBand ? focus : 0),
        col =
          weight < 0.001
            ? ink
            : weight > 0.999
              ? lime
              : 'rgb(' +
                round(mix(231, 187, weight)) +
                ',' +
                round(mix(232, 255, weight)) +
                ',' +
                round(mix(230, 61, weight)) +
                ')';
      const dy = elevate(j * (source ? grid : 1) - 2),
        n = rows.length;
      const r = smooth((age - 0.064 * j) / 0.83),
        swell = weight * (0.047 + spin) * R;
      // The active rail slides out of the cylinder without altering its OHLC.
      const a0 = -1.335 + yaw,
        da = 2.67 / n;
      const pos = (i, p, z = 0) => {
        const dest = pt(
          a0 + (i + 0.5) * da,
          dy + (0.5 - p) * (band + lift * (thin ? 0.28 : 0.48)) * 0.799 * r * (source ? visible : 1),
          swell + z,
        );
        if (!leader || !flight.amount) return dest;
        return between(
          dest,
          source.project(i / (n - 1), source.level(book.firstPrice(p)), (z / R) * 0.2),
          flight.amount,
        );
      };
      if (flight?.wallInput && j === book.bestBand && flight.focus === 1) {
        // The same projected positions drive candles, ticks and volume until
        // the camera reaches the interior. Grid heights are not prices.
        flight.project = (i, v, z) => pos(i, mix(-0.108, 1.13, (v + 0.18) / 1.38), -z * 0.19 * R);
        flight.price = (i, p, field, day) => {
          const d = rows[day];
          const high = field === 0 ? d.o > d.p : field === 3 && d.p >= d.o;
          return pos(i, high ? max(book.toLedger(p), min(d.p, d.o) + 0.074) : book.toLedger(p));
        };
        inside(c, w, h, book, flight.wallInput, time, age, false, false, flight);
        return;
      }
      const cursor = tau(time * 0.115 + 0.12);
      const ref = pos(0, 0.5);
      for (let i = 0; i < n; i++) {
        const d = rows[i],
          bright = exp(-abs(i / n - cursor) * 16);
        const v = (0.53 + weight * 0.47) * visible * (leader ? 1 - flight.amount : 1);
        const lo = min(d.o, d.p),
          hi = max(d.o, d.p, lo + (leader ? mix(0.074, 0.009, flight.amount) : 0.074));
        const a = pos(i - 0.325, hi),
          b = pos(i + 0.325, hi),
          D = pos(i + 0.325, lo),
          e = pos(i - 0.325, lo);
        const k = clamp((r * 1.24 - i / n) / 0.24);
        const thick = R * 0.019;
        const alpha = visible * k * clamp((0.78 + 0.21 * weight + 0.24 * bright) * (d.p >= d.o ? 1 : 0.76));
        if (i > 0) line(c, pos(i - 1, rows[i - 1].p), pos(i, d.p), col, alpha * 0.32, 0.86);
        line(c, pos(i, d.l), pos(i, d.h), col, alpha * 0.93, thin ? 0.65 : 1);
        face(c, a, b, pos(i + 0.325, hi, -thick), pos(i - 0.325, hi, -thick), col, alpha * 0.68);
        face(
          c,
          b,
          D,
          pos(i + 0.325, lo, -thick),
          pos(i + 0.325, hi, -thick),
          weight > 0.48 ? shade : steel,
          alpha,
        );
        face(c, a, b, D, e, col, alpha);
        line(c, pos(i, -0.108), pos(i, -0.108 + d.v * 0.117), col, v * 0.48, max(1, (span * 0.55) / n));
        if (i % 4 === 0) line(c, pos(i, 1.13, -swell), pos(i, -0.11, -swell), col, 0.14 * v, 0.64);
        const [x, y] = pos(i, 0.5);
        const candle = pos(i, d.p);
        hitAreas.push([candle[0] / w, candle[1] / h, j, i], [x / w, y / h, j, i]);
        if (i === 0 || i === n - 1) {
          const dot = pos(i, d.p);
          line(c, pos(i, -0.1), pos(i, 1.18), col, 0.57 * v, 0.9);
          circle(c, dot, thin ? 2.4 : 4.6, black, visible);
          circle(c, dot, thin ? 1.5 : 3.2, col, visible);
        }
      }
      if (weight > 0.45 && (!source || unfold > 0.75)) {
        const near = input.probe?.[2] === j;
        const index = near ? input.probe[3] : min(n - 1, round(cursor * (n - 1)));
        const mark = pos(index, rows[index].p);
        const alpha = 0.25 + 0.55 * weight;
        line(c, pos(index, -0.12), pos(index, 1.23), ink, alpha * 0.66, 0.9);
        if (!print && (!flight || focus < 0.22)) {
          if (!thin) txt(c, '0' + (j + 1), [ref[0] - 10, ref[1]], min(16, band * 0.165), ink, 0.81, 'right');
          const d = rows[index],
            trade = book.leaders[j];
          const caption = near
            ? trade.pair + ' · ' + date.format(dayIndex(d.day))
            : date.format(dayIndex(d.day));
          const number = near ? price(d, trade.symbol) : trade.pair;
          const fs = thin ? min(14, max(11, w * 0.031)) : min(19, max(14, span * 0.028));
          // Track the gap between the actual projected traces, including
          // their tilt. Read the full hit map only after the last band draws.
          label = () => {
            const x = mark[0] + (mark[0] > cx ? -1 : 1) * span * 0.112;
            const below = mark[1] - band * 0.6 < -h * 0.5 + max(66, h * 0.093);
            const side = below ? 1 : -1;
            // Bound the label by the two nearest candle envelopes across
            // its whole width, including the extremes of a sloping band.
            let inner = side * mark[1],
              outer = inner + band * 1.29;
            const half = max(caption.length * 0.23, number.length * 0.31) * fs + 9;
            for (let a = 0; a < hitAreas.length; a += 2) {
              const [ux, uy, k] = hitAreas[a];
              const reach = clamp((half + 14 - abs(ux * w - x)) / 14);
              if (!reach) continue;
              const v = uy * h * side;
              if (k === j) inner = max(inner, v - band * (1 - reach));
              if (k === j + side) outer = min(outer, v + band * (1 - reach));
            }
            const y = side * max(side * mark[1] + fs * 1.67, (inner + max(outer, inner + fs * 2.18)) * 0.5);
            quote(c, caption, number, mark, x, y, fs, thin ? -w * 0.47 : w * 0.009, w * 0.482);
            marker(c, mark, thin ? 3.1 : 5.3, time, ink);
          };
        }
      }
    });
    label?.();
  }

  // An inside view of the price wall. The eye is inside the radius, looking
  // across the cylinder. Both lips run past the screen edges, with one daily
  // candle for each UTC close from entry to exit.
  function inside(c, w, h, book, input, t, age, still, print = false, flight = null) {
    const { trade, best } = book,
      n = trade.length,
      thin = w <= h,
      unit = min(w, h);
    const { px, py, hover, hit, age: delay, turn } = input;
    const open = smooth(age / 1.23),
      burst = hit * exp(-delay * 3.1);
    const orbit = 0.37 * sin(turn) + 0.093 * sin(t * 0.35);
    const bend = 1.19 + 0.12 * orbit + 0.08 * (1 - open) + 0.038 * burst;
    const eye = 0.63 + 0.11 * orbit;
    const f = ((eye + cos(bend)) / sin(bend)) * (print ? 0.36 : 0.438);
    const shift = 0.024 * hover * px + 0.036 * orbit;
    const tilt = 0.075 + hover * py * 0.035 + 0.019 * sin(0.32 * t);
    const y0 = thin && !print ? 0.102 : 0.002;
    const size = (thin && !print ? 0.314 : 0.492) * (0.85 + 0.15 * open);
    const project = (i, v, z = 0, origin = null) => {
      const a = ((2 * i) / (n - 1) - 1) * bend;
      const Z = eye + (1 - z) * cos(a);
      const x = (f * ((1 - z) * sin(a) + shift)) / Z;
      const y = ((0.5 - v) * size * (1 + eye)) / Z;
      const wall = [x * w, h * (y0 + y - x * tilt + z * 0.36 + 0.024 * hover * py)];
      if (!flight?.project || !flight.amount) return wall;
      const q = flight.amount;
      const foot = origin || flight.project(flight.toVenue ? i / (n - 1) : i, v, z);
      return [wall[0] + q * (foot[0] - wall[0]), wall[1] + q * (foot[1] - wall[1])];
    };
    const amount = flight?.amount || 0;
    const carried = flight?.price ? amount : 0;
    const wallDetail = flight?.price ? 1 - ease(0.53, 1, amount) : 1 - ease(0.32, 1, amount);
    // Match the four prices independently: wicks and bodies never exchange roles.
    const P = (i, p, field = 3, day = i) => {
      const v = 0.085 + 0.83 * p;
      if (carried) return project(i, v, 0, flight.price(i, p, field, day));
      if (!flight?.toVenue) return project(i, v);
      const u = day / (n - 1);
      const index = flight.start + (flight.end - flight.start) * u;
      const a = floor(index),
        b = Math.ceil(index);
      const value = flight.level(mix(flight.rows[a][field], flight.rows[b][field], index - a));
      return project(i, mix(v, value, amount));
    };
    // A calibrated outer scale and an inner lip cast through the same lens.
    if (wallDetail > 0)
      for (let i = -4; i < n + 4; i++) {
        const active = i >= 0 && i < n;
        const col = active ? lime : ink;
        const major = i % 7 === 0 || i === n - 1;
        const a = project(i, -0.18),
          b = project(i, 1.2);
        if (major) line(c, a, b, ink, 0.19 * wallDetail, 0.86);
        else line(c, a, b, ink, 0.065 * wallDetail, 0.67);
        for (const v of [-0.24, -0.18, 0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.26]) {
          const edge = v === -0.18 || v === 1.2;
          line(c, project(i, v), project(i + 1, v), ink, (edge ? 0.33 : 0.123) * wallDetail, edge ? 1 : 0.77);
        }
        for (const side of [1, -1]) {
          const v = side === 1 ? 1.2 : -0.18;
          const intensity = (thin && side === 1 && !print ? 0.36 : 1) * wallDetail;
          for (let q = 0; q < 5; q++) {
            const x = i + q * 0.2;
            const tall = q ? 0.014 : major ? 0.086 : 0.042;
            line(
              c,
              project(x, v),
              project(x, v + side * tall),
              major && !q ? col : ink,
              (q ? 0.29 : 0.7) * intensity,
              q ? 0.78 : 1.12,
            );
          }
          if (major) circle(c, project(i, v + side * 0.086), max(1.7, unit * 0.0024), col, 0.88 * intensity);
        }
      }
    let hot = -1,
      distance = Infinity;
    const head = still ? n - 1 : (age < 1.42 ? smooth(age / 1.42) : tau((age - 1.42) * 0.125)) * (n - 1);
    for (let i = 0; i < n; i++) {
      const d = trade[i],
        x = P(i, d.p, 3, i)[0];
      if (!print && hover > 0.32 && Math.abs(x - px * w) < distance) {
        hot = i;
        distance = abs(x - px * w);
      }
      if (carried) {
        if (i) line(c, P(i - 1, trade[i - 1].p), P(i, d.p), lime, 0.32 * carried, 0.86);
        if (i % 4 === 0 || i === n - 1)
          line(
            c,
            project(i, -0.18),
            project(i, 1.2),
            lime,
            carried * (i === 0 || i === n - 1 ? 0.57 : 0.14),
            0.8,
          );
        if (!i || i === n - 1) circle(c, P(i, d.p), thin ? 1.5 : 3.2, lime, carried);
      }
      const v = -0.18 + mix(0.169, 0.13, carried) * d.v;
      face(
        c,
        project(i - 0.306, -0.18),
        project(i + 0.306, -0.18),
        project(i + 0.306, v),
        project(i - 0.306, v),
        lime,
        (0.32 + 0.19 * d.v) * (carried ? 1 : wallDetail),
      );
    }
    // A square-cut body on the price wall with a small, constant-screen
    // chamfer. A world-depth extrusion used to engulf small intraday moves.
    for (let i = 0; i < n; i++) {
      const d = trade[i],
        up = d.p >= d.o;
      const amber = ease(0.35, 0.85, amount);
      const color = up
        ? lime
        : amber === 0
          ? ink
          : amber === 1
            ? lime
            : 'rgb(' +
              round(mix(231, 187, amber)) +
              ',' +
              round(mix(232, 255, amber)) +
              ',' +
              round(mix(230, 61, amber)) +
              ')';
      const k = 0.89 + 0.1 * exp(-abs(head - i) * 0.65);
      const r = 0.326;
      const wickHigh = P(i, d.h, 1, i),
        wickLow = P(i, d.l, 2, i);
      const left = P(i - r, d.o, 0, i),
        right = P(i + r, d.o, 0, i);
      const leftEnd = P(i - r, d.p, 3, i),
        rightEnd = P(i + r, d.p, 3, i);
      const width = Math.hypot(right[0] - left[0], right[1] - left[1]);
      const height = Math.hypot(leftEnd[0] - left[0], leftEnd[1] - left[1]);
      const lip = min(2.2, width * 0.13, height * 0.21);
      if (hot === i && !flight?.mute) line(c, project(i, 1.2), project(i, -0.18), ink, 0.65, 0.87);
      line(c, wickHigh, wickLow, color, k, max(0.86, min(width * 0.14, 1.55)));
      if (height < 1.65) {
        line(c, between(left, leftEnd, 0.5), between(right, rightEnd, 0.5), color, k, 1.65);
      } else {
        face(c, left, right, rightEnd, leftEnd, color, k);
        line(c, right, rightEnd, up ? shade : steel, 0.88, lip);
        line(c, up ? leftEnd : left, up ? rightEnd : right, '#fff', 0.66, min(1, lip));
      }
    }
    if (print || flight?.mute) return;
    if (!still && hot < 0) marker(c, P(round(head), trade[round(head)].p), max(3, unit * 0.006), t, ink);
    const fs = max(12, min(19, unit * 0.022));
    const annotate = (i) => {
      const d = trade[i],
        p = P(i, d.p);
      const isStart = i === 0,
        isEnd = i === n - 1;
      const side = isStart ? 1 : isEnd ? -1 : i < n / 2 ? 1 : -1;
      const caption = (isStart ? 'Start · ' : isEnd ? 'End · ' : '') + date.format(dayIndex(d.day));
      let y = p[1] + (p[1] > h * 0.19 ? -1 : 1) * max(36, h * 0.083);
      if (!isStart && !isEnd) y = h * (p[1] > h * 0.21 ? 0.09 : 0.293);
      const bound = h * 0.5 - max(95, h * 0.129);
      y = min(bound, max(-bound, y));
      quote(
        c,
        caption,
        price(d, best.symbol),
        p,
        p[0] + side * min(110, w * 0.12),
        y,
        fs,
        -w * 0.474,
        w * 0.474,
      );
      marker(c, p, max(3.3, unit * 0.0066), t, ink);
    };
    if (hot >= 0) annotate(hot);
    else {
      annotate(0);
      annotate(n - 1);
    }
  }
  // Shared perspective for two cylindrical scales. Units along the axis are
  // in screen pixels. Each projected point retains its camera depth for picking.
  function cylinder(radius, pitch, roll, base, lens = 0.19) {
    const cp = cos(pitch),
      sp = sin(pitch),
      cr = cos(roll),
      sr = sin(roll);
    return (a, v, r = 1) => {
      const x = radius * r * sin(a),
        depth = radius * r * cos(a);
      const y = cp * v + depth * sp,
        z = cp * depth - v * sp;
      const k = 1 / (1 - (lens * z) / radius);
      return [(x * cr - y * sr) * k, base + (y * cr + x * sr) * k, z];
    };
  }
  // The outer track carries market context (SOL daily candles). Only the
  // inner track and its readout use the wallet's executed dollar volume.
  function volume(c, w, h, book, input, t, age, still, print = false) {
    const { sol, months, days, maxVolume } = book;
    const thin = w <= h;
    const { px, py, turn, hit, hover, age: delay } = input;
    const unit = min(w, h),
      n = days.length;
    const a = smooth(age / 1.33),
      burst = hit * exp(-delay * 3);
    const radius =
      min(w * (thin ? 0.524 : 0.416), h * (print ? 0.55 : 0.73)) * (1 + 0.117 * (1 - a) + 0.028 * burst);
    const bridge = input.bridge,
      q = bridge?.q || 0;
    const dive = bridge?.dive ?? 0;
    const detail = (1 - ease(0.086, 0.38, q)) * (1 - ease(0.55, 1, dive));
    const track = unit * (thin ? 0.305 : 0.224) * (1 + 0.74 * dive);
    const pitch =
      Math.asin(min(0.82, thin ? 0.74 : (0.258 * h) / radius)) + 0.037 * cos(t * 0.35) + 0.107 * hover * py;
    const roll = (thin ? -0.24 : -0.145) + 0.066 * sin(t * 0.33) - 0.17 * hover * px;
    const yaw = turn + 0.27 * sin(t * 0.21) - 0.12 * hover * px + 0.55 * (1 - a);
    const point = cylinder(
      radius * (1 + 1.28 * dive),
      mix(pitch, 1.35, dive),
      roll - 0.51 * dive,
      -unit * 0.036,
    );
    if (bridge) {
      bridge.rim = (angle, v) => point(angle, v * track);
      if (!detail) return;
    }
    const theta = (i) => T * ((i - 255) / n) + yaw - dive * 0.69;
    const pos = (i, v, r = 1) => point(theta(i), track * v, r);
    const level = (d) => Math.sqrt(d.volume / maxVolume);
    let selected = months.reduce((best, m, i) => (m.total > months[best].total ? i : best), 0);
    let dist = Infinity;
    if (!print && hover > 0.29) {
      for (const day of days) {
        const p = pos(day.i, 0);
        const gap = Math.hypot(w * px - p[0], h * py - p[1]);
        if (gap < dist && gap < track * 0.97) {
          dist = gap;
          selected = day.month;
        }
      }
    }
    const picked = months[selected];
    const front = round(255 - (yaw * n) / T);
    // Two ordered half-runs, rear to front, avoid a depth sort on every frame.
    const peak = days.reduce(
      (candidate, d) => (d.month === selected && (!candidate || d.volume > candidate.volume) ? d : candidate),
      null,
    );
    for (let j = 0; j < n; j++) {
      const i = (((front + floor(n / 2) + (j % 2 ? (j + 1) / 2 : -j / 2)) % n) + n) % n;
      const day = days[i],
        d = sol[i];
      const facing = 0.5 + 0.5 * cos(theta(i)),
        chosen = day.month === selected;
      const tone = chosen ? lime : ink,
        power = detail * (0.29 + 0.63 * facing);
      const tick = day.first;
      for (const v of [-0.65, -0.55, -0.3, -0.05, 0.2, 0.35, 0.68]) {
        const k = v === 0.35 || v === -0.55;
        line(c, pos(i, v), pos(i + 1, v), tone, power * (k ? 0.48 : 0.17), k ? 0.94 : 0.7);
      }
      const mark = tick || i % 7 === 0;
      line(
        c,
        pos(i, -0.55),
        pos(i, mark ? -0.715 : -0.605),
        tone,
        power * (mark ? 0.92 : 0.47),
        mark ? 1.22 : 0.86,
      );
      if (tick) {
        line(c, pos(i, -0.714), pos(i, 0.68), tone, power * 0.57, 0.92);
        circle(c, pos(i, -0.715), max(1.36, unit * 0.0028), tone, power);
      }
      if (d) {
        const mid = 0.267 - 0.74 * (d.o + d.p) * 0.5;
        const dy = max(0.012, abs(d.o - d.p) * 0.37);
        const color = chosen ? lime : ink;
        const opacity = (chosen ? 0.97 * detail : power * 0.86) * (d.p > d.o ? 1 : 0.69);
        line(
          c,
          pos(i, 0.267 - 0.74 * d.h),
          pos(i, 0.267 - 0.74 * d.l),
          color,
          opacity,
          max(0.75, unit * 0.00122),
        );
        face(
          c,
          pos(i - 0.34, mid - dy),
          pos(i + 0.34, mid - dy),
          pos(i + 0.34, mid + dy),
          pos(i - 0.34, mid + dy),
          color,
          opacity,
        );
        if (i > 0)
          line(
            c,
            pos(i - 1, 0.267 - 0.74 * sol[i - 1].p),
            pos(i, 0.267 - 0.74 * d.p),
            color,
            opacity * 0.48,
            0.85,
          );
      }
      const v = 0.68 - 0.314 * level(day) * a;
      if (day.volume) {
        face(
          c,
          pos(i - 0.42, 0.68),
          pos(i + 0.42, 0.68),
          pos(i + 0.42, v),
          pos(i - 0.42, v),
          lime,
          detail * (0.64 + 0.34 * facing),
        );
        line(c, pos(i, v), pos(i, 0.328), lime, detail * 0.41, 0.75);
        circle(c, pos(i, v), max(1.3, unit * 0.0022), lime, detail * 0.97);
      } else line(c, pos(i, 0.68), pos(i, 0.646), tone, power * 0.41, 1);
      if (chosen) line(c, pos(i, 0.697), pos(i + 1, 0.697), lime, detail * 0.94, 1.3);
    }
    if (print || q > 0.108 || dive > 0.04) return;
    const font = max(13, min(20, unit * 0.021));
    const anchor = pos(peak.i, 0.68 - 0.314 * level(peak) * a);
    marker(c, anchor, max(4, unit * 0.0064), t, ink);
    // Keep the month callout on its own side of the readout.
    const sign = anchor[1] < 0 ? -1 : 1;
    const tx = anchor[0] * 0.78;
    const ty =
      sign * min(h * 0.5 - max(101, h * 0.125), max(min(h * 0.297, unit * 0.36), abs(anchor[1]) + font * 2.54));
    quote(c, picked.name + ' · Volume', fmt.format(picked.total), anchor, tx, ty, font, -w * 0.47, w * 0.47);
  }
  // The seven case orbits converge into the scrolling twelve-month trace.
  function week(c, w, h, book, selected, input, t, beat, still, print = false) {
    const { unspool: guide, flatten = 0, origin, px, py, hover } = input;
    const curve = flatten;
    const unfurl = guide?.amount ?? 1;
    const flat = unfurl * (1 - curve);
    const baseline = print ? 0 : h * (h <= 520 ? 0.032 : 0.058);
    const height = print ? w * 0.079 : min((h <= 520 ? 0.066 : 0.078) * h, 0.146 * w);
    const gap = w / 12;
    const trace = book.pulses[selected];
    const q = still ? 1 : smooth(beat / 0.34);
    const value = (i) => mix(origin?.[i] ?? trace[i], trace[i], q);
    c.save();
    if (guide && flat < 1) {
      // Reproject only during a handoff. There are no idle 3D rails.
      for (let track = 0; track < 7; track++) {
        const hot = track === 0;
        c.strokeStyle = hot ? lime : ink;
        c.lineWidth = hot ? 1.35 : 0.8;
        c.globalAlpha = (hot ? 0.87 : 0.4) * (1 - ease(0.68, 1, flat));
        c.beginPath();
        for (let i = 0; i <= 112; i++) {
          const u = i / 112 - 0.5;
          const source = guide.point(track, 1.5 * PI + u * T * (1 - flat * 0.5));
          const x = mix(source[0], u * w, flat),
            y = mix(source[1], baseline, flat);
          if (i === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
      }
    }
    const strength = guide?.sweep ?? 1;
    if (strength > 0.001) {
      // The paper advances under the pen. Track time locally so hovering a
      // month or leaving the scene never makes the chart skip ahead.
      const clock = book.pulseClock;
      const inspecting =
        !print && curve === 0 && hover > 0.35 && abs(py - baseline / h) < 0.075 && strength > 0.98;
      if (!still) {
        const dt = min(0.065, max(0, t - clock.last));
        clock.last = t;
        clock.rate += ((inspecting ? 0 : 1) - clock.rate) * (1 - exp(-dt * 13));
        clock.offset = (clock.offset + dt * 0.92 * clock.rate) % 12;
      }
      const shift = still ? 0 : clock.offset;
      const xAt = (slot) => (slot + 0.5 - shift) * gap - w * 0.5;
      const first = floor(shift);
      const last = Math.ceil(shift + w / gap) - 1;
      const selectedSlot = max(
        Math.ceil(shift - 0.5),
        min(floor(shift + w / gap - 0.5), floor(shift + ((px + 0.5) * w) / gap)),
      );
      const index = (slot) => (slot + 12) % 12;
      // Retain the original filled lobes and signed monthly deviations.
      // Move the whole year under the pointer instead of drawing a cursor.
      let mean = 0;
      for (let i = 0; i < 12; i++) mean += value(i) / 12;
      const peak = (i) => ((height * strength * (value(i) - mean)) / book.peakEntries) * (1 - curve);
      c.translate(0, baseline);
      c.globalAlpha = strength;
      c.fillStyle = c.strokeStyle = lime;
      c.lineWidth = print ? 3 : clamp(w / 1280) * 0.8 + 1.6;
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(xAt(first) - gap * 0.5, 0);
      for (let slot = first; slot <= last; slot++) {
        const i = index(slot),
          x = xAt(slot);
        const k = still || (inspecting && slot === selectedSlot) ? 0 : sin(4.5 * t - i * 1.57) * 0.56;
        const a = peak(i) * (1 + 0.32 * k);
        const tip = gap * (0.05 + 0.055 * abs(sin(i * 1.74))) * (1 - 0.33 * k);
        // A long swell, narrow attack and a slower return to baseline.
        c.bezierCurveTo(x - gap * 0.33, 0, x - gap * 0.31, -a * 0.32, x - gap * 0.21, -a * (0.39 - 0.126 * k));
        c.bezierCurveTo(x - tip, -a * 0.48, x - tip * 0.48, -a * 0.56, x, -a);
        c.bezierCurveTo(x + tip, -a * 0.25, x + gap * 0.29, -a * 0.15, x + gap * 0.5, 0);
      }
      c.stroke();
      c.closePath();
      c.fill();
      if (inspecting) {
        const i = index(selectedSlot);
        const x = xAt(selectedSlot);
        const y = -peak(i);
        const count = trace[i];
        const text = month[i] + ' · ' + count + (count === 1 ? ' entry' : ' entries');
        const size = min(16, max(12, w * 0.013));
        c.font = '450 ' + size + 'px "ABC Schengen A", sans-serif';
        const half = c.measureText(text).width * 0.5 + 9,
          edge = w / 2 - half - 4;
        const tx = max(-edge, min(edge, x)),
          ty = h <= 520 ? -h * 0.052 : min(h * 0.069, 66);
        c.fillStyle = window.FTComponents.background;
        c.fillRect(tx - half, ty - size, half * 2, size * 2);
        txt(c, text, [tx, ty], size, ink);
        circle(c, [x, y], 4.5, ink);
        circle(c, [x, y], 2.1, black);
      }
    }
    c.restore();
  }

  const scale = [0, 5, 10, 25, 50, 100, 250, 500];
  const leverageDuration = 2.08;

  // The tick marks are equally spaced but the numbers aren't. Move the tip
  // in screen space first, then read the unrounded value from the scale.
  const slopes = scale.map((v, i) => {
    const left = v - scale[i - 1],
      right = scale[i + 1] - v;
    if (i === 0) return right;
    if (i === scale.length - 1) return left;
    return (2 * left * right) / (left + right);
  });
  function readScale(position) {
    const i = min(scale.length - 2, floor(position));
    const u = position - i;
    // Monotone cubic interpolation keeps the rate of change continuous
    // at each tick and lands exactly on its printed value.
    return mix(scale[i], scale[i + 1], smooth(u)) + u * (1 - u) * ((1 - u) * slopes[i] - u * slopes[i + 1]);
  }
  function tickFor(value) {
    let lo = 0,
      hi = scale.length - 1;
    const mark = scale.indexOf(value);
    if (mark >= 0) return mark;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (readScale(mid) < value) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // Match the proportional type of the final artwork while keeping each
  // place steady during the count. Make room for tens and hundreds gradually.
  function paintMultiple(c, size, n, peak, part, y) {
    c.font = '450 ' + size + 'px "ABC Schengen A",sans-serif';
    c.letterSpacing = -0.062 * size + 'px';
    const slots = String(peak) + 'x';
    const label = String(n) + 'x';
    const full = c.measureText(slots);
    const base = y + (full.actualBoundingBoxAscent - full.actualBoundingBoxDescent) * 0.5;
    if (n === peak) {
      c.fillText(slots, 0, base);
      return;
    }
    let left = -full.width / 2;
    const offset = slots.length - label.length;
    for (let i = 0; i < slots.length; i++) {
      const places = slots.length - 2 - i;
      const slotWidth = c.measureText(slots[i]).width;
      const tick = places > 0 ? tickFor(10 ** places) : 0;
      const exposure = places > 0 ? ease(tick - 0.32, tick + 0.31, part) : 1;
      const advance = slotWidth * (1 + exposure) * 0.5;
      if (i >= offset) {
        const digit = label[i - offset];
        // The narrow leading 1 moves in as a new place opens up.
        const inset = i === offset && digit === '1' ? 0.35 * (slotWidth - c.measureText(digit).width) : 0;
        c.fillText(digit, left + advance - slotWidth * 0.5 + inset, base);
      }
      left += advance;
    }
  }

  function leverage(c, w, h, peak, age, reveal = 1, print = false, exit = null) {
    const t = print ? 1 : clamp((age - 0.07) / (leverageDuration - 0.07));
    // Front-load a little distance, keeping zero velocity at both ends.
    const wash = smooth(t);
    const progress = wash + 2.4 * (t * (1 - t)) ** 2;
    const part = tickFor(peak) * progress;
    const n = t === 1 ? peak : max(0, min(peak - 1, round(readScale(part))));
    const tint = [255 - round(13 * wash), 255 - round(210 * wash), 255 - round(186 * wash)];
    const turn = exit?.phase ?? 0;
    const liftInk = ease(0.069, 0.335, turn);
    const red = 'rgb(' + tint.map((v) => round(mix(v, 255, liftInk))).join(',') + ')';
    const plateColor = window.FTComponents.background;
    const width = print ? w * 0.9 : min(w * (w < h ? 0.91 : 0.8), h * 1.44);
    const height = print ? h * 0.78 : min(w < h ? w * 1.05 : w * 0.48, h * 0.695, h - max(146, h * 0.23));
    const H = max(100, height),
      center = print ? 0 : -min(11, h * 0.012);
    const r = ease(0, 1, reveal);
    const lift = 1 - (1 - r) ** 2;
    const paper = ease(0.085, 0.765, r);
    // Run the boost paper through its starting white as the black surface
    // pitches away. The lime belongs to the ranking, not to the multiplier.
    const rankInk = ease(0.316, 0.607, turn);
    const rankRGB = [187, 255, 61];
    const outer =
      'rgb(' +
      tint.map((v, i) => round(mix(mix(v * paper, 255, liftInk), rankRGB[i], rankInk))).join(',') +
      ')';
    const sheetW = mix(w, width, r),
      sheetH = mix(h, H, lift);
    const panelT = center * r,
      radius = min(width, H) * 0.04 * r;
    c.save();
    c.globalAlpha = 1;
    c.fillStyle = outer;
    c.fillRect(-w / 2, -h / 2, w, h);
    if (exit) {
      // The panel becomes a foreshortened disc. Its final ellipse is also
      // the first, orthographic pose of the ranking's lower face.
      const rx = min(0.414 * w, 0.692 * h),
        ry = min(0.229 * h, 0.795 * rx);
      const base = -0.023 * min(w, h);
      const roll = -0.111;
      if (turn >= 0.32) {
        const fold = {
          plate: { turn, rx, ry, roll, outer },
          band: ease(0.482, 0.851, turn),
          mute: true,
        };
        standings(c, w, h, exit.season, { ...exit.input, fold }, exit.t, 10, false);
        c.restore();
        return outer;
      }
      const q = ease(0, 0.32, turn);
      const W = mix(sheetW, rx * 2, q);
      const D = mix(sheetH, ry * 2, q);
      c.translate(0, mix(panelT, base, q));
      c.rotate(roll * q);
      c.beginPath();
      c.roundRect(-W / 2, -D / 2, W, D, { x: mix(radius, W / 2, q), y: mix(radius, D / 2, q) });
      c.fillStyle = 'rgb(' + [16, 18, 14].map((v) => round(v * q)).join(',') + ')';
      c.fill();
      c.clip();
      // Start engraving before the numbers have left the surface. Intersect
      // rays with the straight edges or the quarter circle at the corner.
      const k = mix((2 * radius) / D, 1, q);
      const imprint = (a, r) => {
        const x = sin(a),
          y = cos(a);
        const u = abs(x),
          v = abs(y);
        const edge = max(u, v),
          m = 1 - k;
        const reach = min(u, v) <= m * edge ? 1 / edge : m * (u + v) + sqrt(max(0, k * k - (m * (u - v)) ** 2));
        return [x * reach * r * W * 0.5, y * reach * r * D * 0.5];
      };
      const { t, input } = exit;
      engrave(c, imprint, turn, outer, rankOrigin(t, input), w <= h ? 300 : 400, 0, 0);
      // Fold the printed face into the centre before the aperture opens.
      // The pitch shortens its vertical axis while the edge stays in place.
      const rise = ease(0.093, 0.32, turn);
      c.scale(1 - 0.54 * rise, (D / sheetH) * cos(0.5 * PI * rise));
      c.translate(0, -panelT);
    } else {
      c.beginPath();
      c.roundRect(-sheetW / 2, panelT - sheetH / 2, sheetW, sheetH, radius);
      c.fillStyle = plateColor;
      c.fill();
    }
    const barY = mix(h * (h <= 520 ? 0.032 : 0.058), center - H * 0.304, lift);
    const extent = min(width * 0.36, H * 0.495);
    const L = mix(w * 0.5, extent, lift);
    const strength = ease(0.47, 0.94, reveal);
    const labels = strength * (1 - ease(0.089, 0.229, turn));
    const markSize = min(21, max(10, min(H * 0.04, L * 0.087)));
    const X = (index) => -L + (2 * L * index) / (scale.length - 1);
    const end = X(part);
    c.lineWidth = print ? 3 : min(2.6, max(1.55, H * 0.0037));
    c.fillStyle = c.strokeStyle = red;
    const text = (value, x, y, fs, tracking = 0) => {
      c.font = '450 ' + fs + 'px "ABC Schengen A",sans-serif';
      c.letterSpacing = tracking * fs + 'px';
      const metrics = c.measureText(value);
      c.fillText(value, x, y + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) * 0.5);
    };
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    // The trace from the previous moment is the zero line of this scale.
    c.fillStyle = lime;
    c.globalAlpha = 1 - strength;
    c.fillRect(-L, barY - 1.2, L * 2, 2.4);
    if (strength > 0.001) {
      c.globalAlpha = labels * 0.34;
      c.fillStyle = red;
      c.fillRect(-L, barY - 0.75, 2 * L, 1.5);
      c.globalAlpha = labels;
      const tip = markSize * 0.38;
      c.fillRect(-L, barY - c.lineWidth / 2, end + L, c.lineWidth);
      c.beginPath();
      c.moveTo(end + tip * 0.6, barY);
      c.lineTo(end - tip, barY - tip);
      c.lineTo(end - tip, barY + tip);
      c.closePath();
      c.fill();
      scale.forEach((v, i) => {
        const active = i === 0 ? 1 : ease(i - 0.32, i, part);
        c.globalAlpha = labels * mix(0.62, 1, active);
        c.fillStyle =
          active === 1
            ? red
            : active === 0
              ? '#ededed'
              : 'rgb(' + tint.map((v) => round(mix(237, mix(v, 255, liftInk), active))).join(',') + ')';
        text(v + 'x', X(i), barY - markSize * 1.45, markSize, -0.022);
      });
      c.fillStyle = red;
      c.globalAlpha = strength * (1 - ease(0.233, 0.316, turn));
      const size = min(H * 0.515, width * 0.354);
      const top = panelT - 0.02 * H;
      paintMultiple(c, size, n, peak, part, top);
      c.globalAlpha = labels;
      text('Peak leverage', 0, panelT + H * 0.305, min(width * 0.088, H * 0.125), -0.042);
    }
    c.restore();
    return outer;
  }

  // The existing plate is the solid stock of the percentile ruler. Cut the
  // middle out and engrave the same 100 divisions before lifting the bars.
  function plateRim(c, plate, center, H, angle, n) {
    const { turn, outer } = plate;
    const open = ease(0.32, 0.684, turn);
    const cut = ease(0.51, 0.766, turn);
    const inner = 0.948 * open;
    const at = (a, r) => center(a, 0.475 * H, r);
    const angle0 = angle(0);
    const interval = rankSpan(turn) / n;
    c.save();
    c.fillStyle = black;
    c.globalAlpha = 1 - cut;
    c.beginPath();
    for (let j = 0; j <= n; j++) {
      const p = at(angle0 + interval * j, 1);
      if (j) c.lineTo(p[0], p[1]);
      else c.moveTo(p[0], p[1]);
    }
    for (let j = n; j >= 0; j--) {
      const p = at(angle0 + interval * j, inner);
      c.lineTo(p[0], p[1]);
    }
    c.closePath();
    c.fill();
    engrave(c, at, turn, outer, angle0, n, inner, cut);
    c.restore();
  }

  const rankSpan = (turn) => T - 0.164 * ease(0.4, 0.577, turn);
  const rankOrigin = (t, input) => 0.365 + 0.129 * sin(t * 0.23) + input.turn + 0.15 * input.hover * input.px;
  function engrave(c, at, turn, outer, angle0, n, inner, cut) {
    const stamp = ease(0.11, 0.377, turn);
    const interval = rankSpan(turn) / n;
    if (stamp > 0 && cut < 1) {
      // Each engraving extends from the lip into the surface. Its direction
      // and depth match the corresponding prism in the finished rank.
      for (let j = 0; j < n; j++) {
        const a = angle0 + j * interval;
        const major = j % (n / 100) === 0;
        const depth = major ? 0.044 + stamp * 0.142 : 0.017 + stamp * 0.043;
        const end = max(inner, 1 - depth * stamp);
        line(c, at(a, 1), at(a, end), outer, stamp * (1 - cut) * (major ? 0.92 : 0.54), major ? 1.33 : 0.82);
      }
    }
  }

  // A single open percentile ruler. Each long notch is 1% of the full field.
  // Use the precise rank fraction for the pin, without rounding to a notch.
  function standings(c, w, h, season, input, t, age, still, print = false) {
    const { rank, field } = season,
      unit = min(w, h),
      thin = w <= h;
    const { px, py, hover, hit, age: tap } = input;
    const arrive = smooth(age / 1.37),
      impact = hit * exp(-tap * 3.6);
    const fold = input.fold;
    const col = print ? lime : fold?.ink || black;
    const band = fold?.band ?? 1;
    const plate = fold?.plate;
    const settle = plate ? ease(0.32, 0.884, plate.turn) : 1;
    const finalRadius = min(w * (thin ? 0.57 : 0.455), h * 0.806) * (1 + 0.21 * (1 - arrive) + 0.042 * impact);
    const radius = plate ? mix(plate.rx, finalRadius, settle) : finalRadius;
    const pitch =
      Math.asin(min(0.84, thin ? 0.795 : (0.306 * h) / finalRadius)) +
      0.031 * sin(0.447 * t) +
      0.088 * py * hover;
    const roll = (thin ? -0.312 : -0.224) + 0.041 * sin(0.373 * t) + 0.083 * px * hover;
    const center = cylinder(
      radius,
      plate ? mix(Math.asin(plate.ry / plate.rx), pitch, settle) : pitch,
      plate ? mix(plate.roll, roll, settle) : roll,
      (print ? 0 : -0.023) * unit,
      0.153 * settle,
    );
    const H = (thin ? 0.298 : 0.196) * unit * band;
    const origin = rankOrigin(t, input) - 1.57 * (1 - arrive);
    const span = plate ? rankSpan(plate.turn) : T - 0.164;
    const a = (f) => origin + span * f;
    const atAngle = (angle, v, r = 1) => {
      const p = center(angle, v * H, 1 + (r - 1) * band);
      if (!fold?.market) return p;
      const dest = fold.market.rim(angle - fold.market.yaw, 0.33 / 0.755 - v * band * 0.3, (r - 1) * band);
      return between(p, dest, fold.travel);
    };
    const P = (f, v, r = 1) => atAngle(a(f), v, r);
    if (fold) fold.outline = (angle) => atAngle(angle, 0);
    const pin = (rank - 0.5) / field;
    // A finer measuring track sits above the blocks, and the lower edge
    // has an inset return face. Both follow the same perspective as the pin.
    const n = thin ? 300 : 400;
    if (plate && plate.turn < 0.766) {
      plateRim(c, plate, center, H, a, n);
      if (band < 0.003) return;
    }
    if (!plate && band < 0.32) {
      c.globalAlpha = 1 - ease(0, 0.32, band);
      c.beginPath();
      for (let i = 0; i <= 180; i++) {
        const [x, y] = atAngle((i * T) / 180, 0);
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.lineWidth = 1.65;
      c.strokeStyle = col;
      c.stroke();
      if (band < 0.015) return;
    }
    // Draw connected rails as runs, avoiding thousands of separate strokes.
    for (const v of [-0.472, -0.39, -0.201, 0, 0.2, 0.39, 0.473, 0.475]) {
      const rim = abs(v) > 0.38;
      for (let start = 0; start < n; start += 10) {
        const opacity = 0.645 + 0.315 * cos(a((start + 5) / n));
        c.strokeStyle = col;
        c.lineWidth = rim ? 0.99 : 0.76;
        c.globalAlpha = opacity * (rim ? 0.61 : 0.31);
        c.beginPath();
        for (let k = 0; k <= 10; k++) {
          const q = P((start + k) / n, v, v === 0.475 ? 0.948 : 1);
          if (k) c.lineTo(q[0], q[1]);
          else c.moveTo(q[0], q[1]);
        }
        c.stroke();
      }
    }
    let near = null,
      least = 0.107 * unit;
    for (let j = 0; j < n; j++) {
      const f = j / n,
        g = (j + 1) / n;
      const front = 0.5 + 0.5 * cos(a(f)),
        over = f < pin;
      const opacity = 0.33 + 0.63 * front;
      const major = j % (n / 100) === 0;
      const decade = j % (n / 10) === 0;
      const mark = decade ? -0.84 : major ? -0.637 : -0.55;
      if (major) {
        line(c, P(f, -0.47), P(f, 0.465), col, (decade ? 0.83 : 0.36) * opacity, 0.87);
        if (decade) circle(c, P(f, mark), max(1.8, unit * 0.00335), col, opacity);
      }
      const ref = P(f, 0);
      if (!print && hover > 0.35) {
        const distance = Math.hypot(px * w - ref[0], py * h - ref[1]);
        if (distance < least) {
          near = f;
          least = distance;
        }
      }
      line(c, P(f, -0.47), P(f, mark), col, major ? 0.89 : opacity * 0.54, major ? 1.14 : 0.82);
      face(
        c,
        P(f, 0.475),
        P(g, 0.475),
        P(g, 0.475, 0.948),
        P(f, 0.475, 0.948),
        col,
        opacity * (major ? 0.36 : 0.1),
      );
      line(c, P(f, 0.475), P(f, 0.475, 0.948), col, opacity * 0.49, 0.68);
      // Tangential prisms read as a contiguous run through the winning ranks.
      const gleam = pow(0.5 + 0.5 * cos(a(f) * 3 - 0.66 * t), 4);
      const start = f + 0.165 / n,
        end = f + 0.835 / n;
      const top = over ? -0.36 : major ? -0.229 : -0.14;
      const bottom = over ? 0.36 : major ? 0.229 : 0.14;
      const strength = over ? 1 : opacity * (major ? 0.93 : 0.48 + 0.24 * gleam);
      const side = sin(a(f)) < 0 ? end : start;
      face(c, P(side, top), P(side, bottom), P(side, bottom, 0.971), P(side, top, 0.971), col, strength * 0.49);
      face(c, P(start, top), P(end, top), P(end, top, 0.971), P(start, top, 0.971), col, strength * 0.37);
      face(c, P(start, top), P(start, bottom), P(end, bottom), P(end, top), col, strength);
    }
    for (const f of [0, 1]) line(c, P(f, -0.75), P(f, 0.53), col, 0.85, 1.13);
    const point = P(pin, 0);
    line(c, P(pin, -0.63), P(pin, 0.745), col, 1, 1.6);
    const size = max(5.4, 0.011 * unit) * band;
    if (band < 0.03) return;
    circle(c, point, size * 1.7, col);
    circle(c, point, size, print ? black : lime);
    circle(c, point, size * 0.59, col);
    if (!still) circle(c, point, size * (1.81 + tau(t * 0.6) * 2), col, 1 - tau(t * 0.6), 1);
    if (!print && near !== null && !fold?.mute) {
      const onPin = Math.hypot(px * w - point[0], py * h - point[1]) < max(19, unit * 0.039);
      const index = onPin ? Math.ceil((rank * 100) / field) : max(1, round(near * 100));
      const f = onPin ? pin : index / 100;
      const ref = P(f, 0),
        sign = ref[1] < 0 ? -1 : 1;
      const y = sign * min(0.5 * h - 101, max(0.29 * h, abs(P(f, sign * 0.73)[1])));
      const limit = onPin ? rank : Math.floor((index * field) / 100);
      quote(
        c,
        'Top ' + index + '%',
        '#' + limit.toLocaleString('en-US'),
        ref,
        ref[0],
        y,
        max(12, min(18, unit * 0.022)),
        -w * 0.48,
        w * 0.48,
        true,
      );
    }
  }

  // Small projections for the five highlights. They share the full chapter's
  // price and volume samples, but keep the silhouettes legible at card size.
  function gradient(c, x, y, X, Y, colors) {
    const ramp = c.createLinearGradient(x, y, X, Y);
    colors.forEach((color, i) => ramp.addColorStop(i / (colors.length - 1), color));
    return ramp;
  }

  function tradeArc(c, rows, x, y) {
    const depth = 0.33 + y * 0.105;
    const pos = (u, v, r = 0) => {
      const a = (u - 0.5) * 1.92 + x * 0.1;
      const z = (207 + r) * cos(a) - 156;
      return [200 + (207 + r) * sin(a) + 0.095 * v, 145 + z * depth - v - (u - 0.5) * 10];
    };
    const rail = (v, a, weight) => {
      c.beginPath();
      for (let i = -32; i <= 132; i++) c.lineTo(...pos(i / 100, v));
      c.lineWidth = weight;
      c.strokeStyle = black;
      c.globalAlpha = a;
      c.stroke();
    };
    for (let i = 0; i <= 4; i++) rail(30 * i, i === 4 ? 0.5 : 0.21, 0.75);
    for (let i = -16; i < 100; i++) {
      const u = i / 80;
      if (i % 10 === 0) line(c, pos(u, -5), pos(u, 120), black, 0.21, 0.75);
      line(c, pos(u, 120), pos(u, 120 + (i % 10 === 0 ? 12 : i % 2 === 0 ? 6 : 3)), black, 0.59, 0.85);
    }
    const step = 1 / (rows.length - 1);
    const level = (v) => 21 + 85 * v;
    rows.forEach(({ o, p, h, l, v }, i) => {
      const u = step * i,
        a = u - step * 0.34,
        b = u + step * 0.34;
      const top = level(max(o, p)) + 2,
        low = level(min(o, p)) - 2;
      const side = u < 0.5 ? a : b;
      face(c, pos(a, 0), pos(a, v * 16), pos(b, v * 16), pos(b, 0), black, 0.49);
      line(c, pos(u, level(l) - 2), pos(u, level(h) + 2), black, 0.98, 1.18);
      face(c, pos(side, top, -6), pos(side, top), pos(side, low), pos(side, low, -6), '#314012', 1);
      face(c, pos(a, top), pos(b, top), pos(b, top, -6), pos(a, top, -6), '#687e3c', 1);
      face(c, pos(a, top), pos(b, top), pos(b, low), pos(a, low), p >= o ? '#050604' : '#45591f', 1);
    });
    for (const u of [0, 1]) {
      const point = pos(u, level(rows[u * (rows.length - 1)].p));
      line(c, pos(u, 0), pos(u, 137), black, 0.64, 1);
      circle(c, point, 5.6, black);
      circle(c, point, 3.6, lime);
      circle(c, point, 2, black);
    }
  }

  // The front edge follows the series of closes. Repeated depth sections
  // reveal the slope of the trade even when the card is only 100px tall.
  function returnRibbon(c, rows, x, y) {
    const N = rows.length - 1;
    const at = (i, d) => {
      const u = i / N;
      return [40 + u * 145 - d * (32 + 12 * x), 154 - rows[i].p * 86 - 18 * u - d * (31 + 11 * y)];
    };
    const surface = gradient(c, 0, 18, 0, 156, ['#edffc7', lime, '#8ec322', '#446414']);
    const wall = gradient(c, 0, 55, 0, 156, ['#a3e22d', '#39570a', '#172304']);
    // Draw one slice at a time, from back to front. The close-price
    // profile stays visible on the leading edge even on steep drops.
    for (let i = 0; i < N; i++) {
      const a = at(i, 0),
        b = at(i + 1, 0);
      const bottom = ([X, Y]) => [X, Y + 7 + (X - 40) * 0.08];
      const normal = (b[1] - a[1]) / 12;
      face(c, a, b, bottom(b), bottom(a), wall, 1);
      line(c, a, bottom(a), black, 0.7, 0.86);
      face(c, a, b, at(i + 1, 1), at(i, 1), surface, 1);
      face(c, a, b, at(i + 1, 1), at(i, 1), '#121c04', clamp(0.24 + normal * 0.65) * 0.84);
      line(c, a, at(i, 1), '#0d1805', 0.52, 0.8);
      line(c, a, b, '#e0ff95', 0.94, 1.25);
      line(c, at(i, 1), at(i + 1, 1), lime, 0.93, 0.94);
    }
    const end = at(N, 0);
    line(c, end, [end[0], 154], lime, 0.52, 0.8);
    line(c, at(0, 0), [end[0], 154], lime, 0.3, 0.75);
    for (let i = 1; i <= N; i++) {
      const [X] = at(i, 0);
      line(c, [X, 154], [X, i % 7 ? 158 : 162], lime, i % 7 ? 0.28 : 0.7, 0.9);
    }
    for (const i of [0, N]) {
      const p = at(i, 0);
      circle(c, p, 5.8, black);
      circle(c, p, 4.9, lime, 1, 1);
      circle(c, p, 2.2, lime);
    }
  }

  // Twelve monthly bars, with a light catching the top of each metal face.
  function monthlyBars(c, months, x, y) {
    const peak = max(1, ...months.map((m) => m.total));
    const dx = 6 + 3 * x,
      dy = 9 + 6 * y;
    const p = (i, h = 0, d = 0) => [8 + i * 16.6 + d * dx, 150 - 2.45 * i - h - d * dy];
    const metal = gradient(c, 0, 47, 0, 156, ['#fff', '#aaaead', '#474a48']);
    const acid = gradient(c, 0, 16, 0, 148, ['#eaffb5', lime, '#76a71c']);
    for (let i = 0; i < 4; i++) line(c, p(-0.4, i * 31, 1), p(12.2, i * 31, 1), ink, 0.16, 0.75);
    for (let i = 11; i >= 0; i--) {
      const value = months[i].total,
        hot = value === peak;
      const a = i,
        b = i + 0.57,
        v = 92 * pow(value / peak, 0.65);
      if (value) {
        face(c, p(b, v), p(b, v, 1), p(b, 0, 1), p(b), hot ? '#638b16' : '#444646', 1);
        face(c, p(a, v), p(b, v), p(b, v, 1), p(a, v, 1), hot ? '#e0ff99' : '#eff0ed', 1);
        face(c, p(a, v), p(b, v), p(b), p(a), hot ? acid : metal, 1);
        line(c, p(a, v), p(b, v), '#fff', 0.55, 0.9);
      }
      line(c, p(i + 0.285, -4), p(i + 0.285, i % 3 ? -8 : -13), hot ? lime : ink, 0.8, 1);
    }
  }

  // One bevel per percentage point. The leading venue occupies its actual
  // share of the ring, with the remaining exchanges in brushed graphite.
  function venueRing(c, share, x, y) {
    const count = round(100 * share);
    c.translate(110, 78);
    c.rotate(-0.46 + x * 0.24);
    const pitch = 0.48 + 0.12 * y;
    const p = (a, r, h = 0) => [sin(a) * r, -cos(a) * r * pitch + h];
    const start = -0.36 + x * 0.65;
    for (const r of [49, 97]) {
      c.beginPath();
      c.ellipse(0, 0, r, pitch * r, 0, 0, T);
      c.strokeStyle = ink;
      c.globalAlpha = 0.42;
      c.lineWidth = 0.84;
      c.stroke();
    }
    const order = Array.from({ length: 100 }, (_, i) => [i, start + (i * T) / 100]);
    order.sort((a, b) => cos(b[1]) - cos(a[1]));
    for (const [i, a] of order) {
      const on = i < count;
      const b = a + 0.055;
      const R = 92,
        r = 54,
        depth = 21;
      const f = 0.5 - 0.5 * sin(3 * a - 0.5);
      const cap = on ? lime : '#d4d6d3',
        side = on ? '#729b22' : '#565956';
      const rim = cos(a) < 0 ? R : r;
      const edge = sin(a) < 0 ? b : a;
      face(c, p(edge, r), p(edge, R), p(edge, R, depth), p(edge, r, depth), '#202320', 1);
      face(c, p(a, rim), p(b, rim), p(b, rim, depth), p(a, rim, depth), side, 0.58 + f * 0.42);
      face(c, p(a, r), p(b, r), p(b, R), p(a, R), cap, 0.78 + 0.22 * f);
      const shine = pow(f, 8);
      face(c, p(a, r), p(b, r), p(b, R), p(a, R), '#fff', shine * 0.37);
      line(c, p(a, R), p(b, R), '#fff', 0.61, 0.95);
      if (i % 5 === 0) line(c, p(a, 41), p(a, 48), ink, 0.65, 1);
    }
  }

  // The deck carries the Frontier mark in the same plane as its top plate.
  const ftMark = new Path2D(
    'M16.4941 24H14.25V13.2852H16.4941V24ZM2.24512 17.1924H0V4.2373H2.24512V17.1924Z' +
      'M13.5371 11.2305H4.65039V8.9873H13.5371V11.2305ZM26.0869 11.2305H17.207V8.9873H26.0869V11.2305Z' +
      'M14.3594 2.24316H3.6377V0H14.3594V2.24316Z',
  );
  function rankPlates(c, season, x, y) {
    const angle = 0.63 + x * 0.52;
    const pitch = 0.54 + 0.1 * y;
    const u = cos(angle),
      v = sin(angle);
    const pos = (i, j, h) => [89 + (u * i - v * j), 48 + (v * i + u * j) * pitch + h];
    const lift = 19 + 10 * y;
    const percentile = Math.ceil((100 * season.rank) / season.field);
    const sides = [
      gradient(c, 9, 0, 96, 0, ['#6b6c6b', '#e4e5e4', '#828485', '#282a2a']),
      gradient(c, 89, 0, 161, 0, ['#171918', '#4f5250', '#919493']),
    ];
    const cap = gradient(c, 64, 10, 94, 79, ['#373a38', '#121412', '#212321']);
    for (let i = 7; i >= 0; i--) {
      const h = i ? lift + (i - 1) * 10 : 0,
        t = i ? 6 : 8;
      const plane = (z) =>
        [
          [-56, -56],
          [56, -56],
          [56, 56],
          [-56, 56],
        ].map(([a, b]) => pos(a, b, z));
      const [a, b, d, e] = plane(h),
        [, B, D, E] = plane(h + t);
      face(c, a, b, d, e, !i ? cap : i === 1 ? lime : '#161815', 1);
      face(c, e, d, D, E, sides[0], 1);
      face(c, d, b, B, D, sides[1], 1);
      line(c, e, d, '#fff', 0.75, 1);
      line(c, d, b, '#fff', 0.41, 0.8);
      if (i === 1) {
        for (let j = 0; j < 100; j++) {
          const a = -56 + j * 1.12;
          line(c, pos(a, 56, h + 1), pos(a, 56, h + 5), j < percentile ? lime : black, 0.8, 0.65);
        }
      }
    }
    c.transform(u, v * pitch, -v, u * pitch, 89, 48);
    c.scale(1.92, 1.92);
    c.translate(-13, -12);
    c.fillStyle = '#fff';
    c.globalAlpha = 1;
    c.fill(ftMark);
  }

  function bento(c, kind, report, book, x, y) {
    switch (kind) {
      case 'winner':
        return tradeArc(c, book.bands[0], x, y);
      case 'return':
        return returnRibbon(c, book.trade, x, y);
      case 'volume':
        return monthlyBars(c, book.months, x, y);
      case 'venues':
        return venueRing(c, report.venues[0][1] / report.volume, x, y);
      case 'rank':
        return rankPlates(c, report.season, x, y);
    }
  }

  return { bento, data, ledger, inside, volume, week, standings, leverage, leverageDuration };
})();
