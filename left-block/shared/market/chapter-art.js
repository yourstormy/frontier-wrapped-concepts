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
  const fmt = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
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
      links: venueLinks(report),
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
    const thin = w <= h,
      { turn, hit, age: clickAge } = input;
    const span = print
      ? h * 0.68
      : thin
        ? min(w * 0.814, h * (h < 716 ? 0.415 : 0.52))
        : min(w * 0.41, h * 0.876);
    const H = print ? h * 0.51 : thin ? h * (h < 716 ? 0.188 : 0.224) : min(h * 0.573, span * 0.889);
    const cx = print || thin ? 0 : w * 0.242,
      cy = print ? 0 : thin ? -(h < 716 ? 0.28 : 0.226) * h : 0;
    const push = flight?.push || 0,
      focus = flight?.focus || 0;
    const zoom = 1 + push * (thin ? 0.34 : 0.66);
    // Move the neighbouring lanes out through the frame while their shared
    // boundaries open into the price scale. Keep log-height data intact.
    const lift = push * h * 0.91;
    const axis = book.bestBand - 2;
    const elevate = (v) => v * band + (v - axis) * lift;
    const pitch = thin ? 0.076 : 0.165;
    const yaw = 0.068 * sin(time * 0.33) + 0.59 * sin(turn);
    const spin = 0.08 * hit * exp(-clickAge * 2.4);
    const R = span * 0.452;
    const band = H / 5;
    function pt(theta, y, bias = 0) {
      const x = (R + bias) * sin(theta);
      const depth = (R + bias) * cos(theta);
      const Y = y * cos(pitch) + depth * sin(pitch);
      const z = depth * cos(pitch) - y * sin(pitch);
      const k = 1 / (1 - (0.213 * z) / R);
      return [
        cx * (1 - push) + x * k * zoom,
        cy * (1 - push) + Y * k * zoom - push * (R * sin(pitch) + band * (book.bestBand - 2)) * zoom,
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
          const pin = i === 0 ? ink : col;
          circle(c, dot, thin ? 1.5 : 3.2, pin, visible);
          if (weight > 0.01 && !print) circle(c, dot, thin ? 3.8 : 7, pin, visible * weight, thin ? 1 : 1.45);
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
          const endLabel = index === 0 ? 'Entry' : index === n - 1 ? 'Exit' : '';
          const prefix = endLabel || (near ? trade.pair : '');
          const caption = (prefix ? prefix + ' · ' : '') + date.format(dayIndex(d.day));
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
    const { px, hover, hit, age: delay, turn } = input;
    const open = smooth(age / 1.23),
      burst = hit * exp(-delay * 3.1);
    const orbit = 0.37 * sin(turn) + 0.066 * sin(t * 0.35);
    const bend = 1.19 + 0.12 * orbit + 0.08 * (1 - open) + 0.038 * burst;
    const eye = 0.63 + 0.11 * orbit;
    const f = ((eye + cos(bend)) / sin(bend)) * (print ? 0.36 : 0.438);
    const shift = 0.04 * orbit;

    const y0 = thin && !print ? 0.102 : 0.002;
    const size = (thin && !print ? 0.314 : 0.492) * (0.85 + 0.15 * open);
    const project = (i, v, z = 0, origin = null) => {
      const a = ((2 * i) / (n - 1) - 1) * bend;
      const Z = eye + (1 - z) * cos(a);
      const x = (f * ((1 - z) * sin(a) + shift)) / Z;
      const y = ((0.5 - v) * size * (1 + eye)) / Z;
      const wall = [x * w, h * (y0 + y + z * 0.36)];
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
      return project(i, flight?.toVenue ? mix(v, 0.5 + (p - 0.5) * 0.21, amount) : v);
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
    // Project a rear plane through the same cylinder lens as the front.
    // Limit its depth by the local candle spacing at the edges of the frame.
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
      const k = (0.89 + 0.1 * exp(-abs(head - i) * 0.65)) * (flight?.toVenue ? 1 - ease(0.75, 1, amount) : 1);
      const r = 0.326;
      const wickHigh = P(i, d.h, 1, i),
        wickLow = P(i, d.l, 2, i);
      const left = P(i - r, d.o, 0, i),
        right = P(i + r, d.o, 0, i);
      const leftEnd = P(i - r, d.p, 3, i),
        rightEnd = P(i + r, d.p, 3, i);
      const width = Math.hypot(right[0] - left[0], right[1] - left[1]);
      const height = Math.hypot(leftEnd[0] - left[0], leftEnd[1] - left[1]);
      const depth = min(0.033, (width * 0.42) / (h * 0.36 + abs(i / (n - 1) - 0.5) * w * 0.48));
      const back = (p, index, v) => {
        const a = project(index, 0.085 + 0.83 * v, depth);
        const b = project(index, 0.085 + 0.83 * v);
        return [p[0] + a[0] - b[0], p[1] + a[1] - b[1]];
      };
      if (hot === i && !flight?.mute) line(c, project(i, 1.2), project(i, -0.18), ink, 0.65, 0.87);
      line(c, wickHigh, wickLow, color, k, max(0.86, min(width * 0.14, 1.55)));
      const A = up ? leftEnd : left,
        B = up ? rightEnd : right;
      const C = up ? right : rightEnd,
        D = up ? left : leftEnd;
      const hi = max(d.p, d.o),
        lo = min(d.p, d.o);
      const rearD = back(D, i - r, lo),
        rearC = back(C, i + r, lo);
      const side = up || amber > 0.5 ? shade : steel;
      face(c, D, C, rearC, rearD, side, k * 0.78);
      if (rearC[0] > C[0]) face(c, B, C, rearC, back(B, i + r, hi), side, k);
      else face(c, A, D, rearD, back(A, i - r, hi), side, k);
      if (height < 1.65) line(c, between(A, D, 0.5), between(B, C, 0.5), color, k, 1.65);
      else {
        face(c, A, B, C, D, color, k);
        line(c, A, B, up ? '#dbff91' : '#fff', k, min(1.3, height * 0.24));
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
      sign *
      min(h * 0.5 - max(101, h * 0.125), max(min(h * 0.297, unit * 0.36), abs(anchor[1]) + font * 2.54));
    quote(c, picked.name + ' · Volume', fmt.format(picked.total), anchor, tx, ty, font, -w * 0.47, w * 0.47);
  }
  // The full-frame layouts use the same sorted venue indices as the ring.
  // Derive the links once, before any animation or hit testing.
  function venueLinks(report) {
    return report.venues.map(([name, total]) => {
      const pairs = new Map();
      for (const trade of report.lots) {
        if (trade.venue === name) pairs.set(trade.pair, (pairs.get(trade.pair) || 0) + trade.volume);
      }
      return {
        name,
        total,
        share: total / report.volume,
        pairs: [...pairs].sort((a, b) => b[1] - a[1]),
      };
    });
  }
  function venueColor(active, neutral) {
    return 'rgb(' + [187, 255, 61].map((v) => round(mix(neutral, v, active))).join(',') + ')';
  }

  // Pack the three venue disks along the long axis of the viewport.
  // Radii are proportional to sqrt(volume), so area carries the value.
  function bubbles(c, w, h, rows, focus, reveal) {
    const portrait = w <= h;
    const length = max(w, h),
      breadth = min(w, h);
    const pad = max(5, breadth * 0.01);
    const ratio = sqrt((rows[1]?.share ?? 0) / rows[0].share);
    const reach = 1 + sqrt(1 + 2 * ratio) + ratio;
    const radius = min(breadth * 0.636, max(breadth * 0.447, (length * 1.064) / reach));
    const split = radius * ratio + pad / 2;
    const distance = (r) => sqrt((radius + r + pad) ** 2 - split ** 2);
    const start =
      rows.length === 1 ? length / 2 : (length - distance(radius * ratio) + radius - radius * ratio) / 2;
    const shift = portrait ? min(12, length * 0.014) : 0;
    const disks = rows.map((row, i) => {
      const r = radius * sqrt(row.share / rows[0].share);
      const u = start + (i ? distance(r) : 0) + shift;
      const v = breadth / 2 + (i === 0 ? 0 : i === 1 ? -split : split);
      const x = portrait ? v : u,
        y = portrait ? u : v;
      return { x, y, r };
    });
    c.save();
    c.translate(-w / 2, -h / 2);
    disks.forEach(({ x, y, r }, i) => {
      const local = ease(i * 0.082, 0.83 + i * 0.082, reveal);
      if (!local) return;
      const { name, total, share } = rows[i];
      const active = focus.shares[i];
      const size = min(r, breadth * 0.49);
      const figure = min(size * (i ? 0.52 : 0.565), w * (i ? 0.128 : 0.36));
      const nameSize = max(12, min(38, size * (i ? 0.135 : 0.095)));
      const valueSize = max(11, min(25, size * (i ? 0.102 : 0.064)));
      c.save();
      c.translate(x, y);
      c.scale(local, local);
      // All three labels stay in place when the selection changes.
      circle(c, [0, 0], r - (1 - active) * pad * 0.4, venueColor(active, i === 2 ? 150 : 220));
      c.letterSpacing = '-0.5px';
      if (!i) {
        const heading = min(28, max(15, size * 0.079));
        const labelY = portrait ? max(-size * 0.73, max(129, h * 0.148) - y) : -size * 0.73;
        txt(c, 'Where you traded', [0, labelY], heading, '#000');
        if (!portrait || h > 680)
          txt(c, 'Buy and sell volume', [0, labelY + heading * 1.25], max(11, heading * 0.64), '#000', 0.65);
      }
      const top = i
        ? portrait
          ? min(0, h - max(70, h * 0.098) - y - figure * 0.52 - valueSize)
          : i === 1
            ? max(0, (h <= 540 ? 50 : 80) + figure * 0.51 + nameSize * 1.1 - y)
            : 0
        : size * (portrait ? 0.138 : 0.07);
      txt(c, name, [0, top - figure * 0.51 - nameSize * 0.54], nameSize, '#000');
      c.letterSpacing = -0.045 * figure + 'px';
      txt(c, round(share * 100) + '%', [0, top], figure, '#000');
      c.letterSpacing = '-0.3px';
      txt(c, fmt.format(total), [0, top + figure * 0.51 + valueSize * 0.52], valueSize, '#000', 0.76);
      c.restore();
    });
    c.restore();
    return (px, py) =>
      disks.findIndex(({ x, y, r }) => Math.hypot((px + 0.5) * w - x, (py + 0.5) * h - y) <= r);
  }

  // Linear USD scale on both sides. Pair ribbons meet at the venue
  // in order, without crossings. The hairlines move along the same curves.
  function flow(c, w, h, rows, focus, reveal, t) {
    const portrait = w <= h;
    const short = h <= 520;
    const fs = min(28, max(11, w * 0.03), h * 0.043);
    const amountSize = max(10, fs * 0.69);
    const left = portrait ? max(100, w * 0.293) : min(w * 0.29, max(216, w * 0.235));
    const right = w - (portrait ? w * 0.244 : min(w * 0.29, max(190, w * 0.224)));
    const top = portrait ? max(163, h * 0.295) : h * (short ? 0.262 : 0.248);
    const height = h - top - max(short ? 55 : 88, h * (short ? 0.176 : 0.163));
    const scale = height * (short ? 0.39 : 0.46);
    const pairCount = rows.reduce((n, row) => n + row.pairs.length, 0);
    const slot = (height - scale) / pairCount;
    const step = (height - scale) / rows.length;
    const margin = min(28, w * 0.023);
    const rail = max(2, min(5, w * 0.005));
    const hits = [];
    let source = top,
      target = top,
      core = top + (height - scale) / 2;
    const easeX = (u) => (3 - 2 * u) * u * u;
    c.save();
    c.translate(-w / 2, -h / 2);
    rows.forEach(({ name, share, pairs, total }, i) => {
      const power = focus.shares[i];
      const hue = venueColor(power, i === 1 ? 172 : 210);
      const band = scale * share;
      const middle = target + (band + step) * 0.5;
      let cursor = target + step / 2;
      const section = target;
      target += step + band;
      const cut = cursor;
      hits.push({ i, side: 1, from: section, to: target });
      pairs.forEach(([pair, amount]) => {
        const thickness = (band * amount) / total;
        const y1 = source + slot * 0.5,
          y2 = cursor;
        // Bundle the streams into a single volume column at the centre.
        // Split it at the same USD scale into the three venue totals.
        const mid = core;
        core += thickness;
        const path = (u) => (u < 0.5 ? mix(y1, mid, easeX(u * 2)) : mix(mid, y2, easeX(u * 2 - 1)));
        hits.push({ i, side: 0, from: source, to: source + slot + thickness, path, thickness });
        source += slot + thickness;
        cursor += thickness;
        const span = right - left;

        const half = span / 2;
        const center = left + half;
        function ribbon(offset) {
          c.moveTo(left, y1 + offset);
          c.bezierCurveTo(
            left + half / 3,
            y1 + offset,
            center - half / 3,
            mid + offset,
            center,
            mid + offset,
          );
          c.bezierCurveTo(center + half / 3, mid + offset, right - half / 3, y2 + offset, right, y2 + offset);
        }
        c.save();
        c.beginPath();
        c.rect(left, top, span * reveal, height);
        c.clip();
        c.beginPath();
        ribbon(0);
        c.lineTo(right, y2 + thickness);
        c.bezierCurveTo(
          right - half / 3,
          y2 + thickness,
          center + half / 3,
          mid + thickness,
          center,
          mid + thickness,
        );
        c.bezierCurveTo(
          center - half / 3,
          mid + thickness,
          left + half / 3,
          y1 + thickness,
          left,
          y1 + thickness,
        );
        c.closePath();
        c.globalAlpha = reveal * (0.15 + 0.21 * power);
        c.fillStyle = hue;
        c.fill();
        const count = max(2, round(thickness / (portrait ? 3.5 : 5)));
        c.beginPath();
        for (let k = 1; k < count; k++) ribbon((thickness * k) / count);
        c.strokeStyle = hue;
        c.globalAlpha = reveal * (0.28 + 0.32 * power);
        c.lineWidth = 1;
        c.stroke();
        c.beginPath();
        ribbon(0);
        ribbon(thickness);
        c.globalAlpha = reveal * 0.94;
        c.stroke();
        if (power > 0.01) {
          for (let k = 0; k < max(1, floor(count / 3)); k++) {
            const u = tau(t * 0.235 + k * 0.382 + y1 / height);
            const d = ((k + 0.5) * thickness) / max(1, floor(count / 3));
            const a = max(0, u - 0.039);
            const opacity = power * ease(0, 0.06, u) * (1 - ease(reveal - 0.06, reveal, u));
            line(c, [left + a * span, d + path(a)], [left + u * span, d + path(u)], lime, opacity, 1.5);
          }
        }
        c.restore();
        c.globalAlpha = reveal;
        c.fillStyle = hue;
        c.fillRect(left - rail, y1, rail, thickness);
        const y = y1 + thickness / 2;
        if (short) txt(c, pair, [left - margin, y], fs, hue, reveal, 'right');
        else {
          txt(c, pair, [left - margin, y - amountSize * 0.69], fs, hue, reveal, 'right');
          txt(c, fmt.format(amount), [left - margin, y + fs * 0.69], amountSize, ink, reveal * 0.72, 'right');
        }
      });
      const end = ease(0.64, 1, reveal);
      c.globalAlpha = end;
      c.fillStyle = hue;
      c.fillRect(right, cut, rail, band);
      const big = min(fs * 2.27, step * 0.44);
      txt(c, name, [right + margin, middle - big * 0.625 - fs * 0.39], fs, hue, end, 'left');
      txt(c, round(share * 100) + '%', [right + margin, middle], big, hue, end, 'left');
      txt(
        c,
        fmt.format(total),
        [right + margin, middle + big * 0.62 + amountSize * 0.47],
        amountSize,
        ink,
        end * 0.72,
        'left',
      );
    });
    c.restore();
    return (px, py) => {
      const x = (px + 0.5) * w,
        y = (py + 0.5) * h;
      const u = clamp((x - left) / (right - left));
      for (const hit of hits) {
        if (x <= left || x >= right) {
          if (hit.side === Number(x >= right) && y >= hit.from && y < hit.to) return hit.i;
        } else if (!hit.side) {
          const offset = y - hit.path(u);
          if (offset >= 0 && offset <= hit.thickness) return hit.i;
        }
      }
      return -1;
    };
  }

  // The seven case orbits converge into a twelve-month pulse trace.
  function week(c, w, h, book, selected, input, t, beat, still, print = false) {
    const { unspool: guide, flatten = 0, origin, px, py, hover } = input;
    const curve = flatten;
    const unfurl = guide?.amount ?? 1;
    const flat = unfurl * (1 - curve);
    const short = h <= 520;
    const baseline = print ? 0 : h * mix(short ? 0.076 : 0.105, short ? 0.032 : 0.058, curve);
    const height = print ? w * 0.097 : h * (short ? 0.105 : 0.123);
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
      // One pulse per calendar month. Keep the sample positions and peaks
      // fixed, animate the attack and recovery to preserve a readable scale.
      const inspecting = !print && hover > 0.28 && abs(py - 0.048) < 0.125 && !guide && !curve;
      const hot = inspecting ? min(11, max(0, floor((px + 0.5) * 12))) : -1;
      const strengthY = strength * (1 - curve);
      const fs = min(16, max(10, w / 76), h * 0.033);
      const X = (i) => (i - 5.5) * gap;
      const Y = (i) => (-height * strengthY * value(i)) / book.peakEntries;
      // A beat advances through the months. The narrow attack opens into
      // a broad recovery, followed by a smaller echo on the same trace.
      // The labelled apex is always the measured value, including zero.
      const energy = (i) => {
        if (still) return 0;
        const phase = tau(t / 3.4 - i / 12 + 0.24) - 0.24;
        return (
          (exp(-pow(phase * (phase < 0 ? 21 : 11), 2)) + 0.48 * exp(-pow((phase - 0.168) * 18, 2))) *
          strengthY
        );
      };
      c.translate(0, baseline);
      if (!print && strengthY > 0.001) {
        for (let i = 0; i < 12; i++) {
          const x = X(i);
          line(c, [x, 0], [x, -height], ink, (hot === i ? 0.37 : 0.095) * strengthY, 0.85);
          for (let k = -2; k <= 2; k++) {
            const u = x + (k * gap) / 5;
            line(c, [u, 0], [u, (k ? 3 : 7) * strengthY], ink, (k ? 0.22 : 0.62) * strengthY);
          }
          txt(c, month[i], [x, fs * 1.56], fs, hot === i ? lime : ink, (hot === i ? 1 : 0.64) * strengthY);
        }
      }
      c.beginPath();
      c.moveTo(-w / 2, 0);
      for (let i = 0; i < 12; i++) {
        const x = X(i),
          y = Y(i);
        const kick = energy(i);
        // Two smooth halves meet at the measured high. The flat ends join
        // the next beat without a seam, even for a month with no trades.
        const width = 0.073 + kick * 0.234;
        const steps = 24;
        for (let k = -steps + 1; k <= steps; k++) {
          const u = k / (2 * steps);
          const edge = 1 - 4 * u * u;
          const z = u / (width * (u > 0 ? 1.27 : 1));
          c.lineTo(x + gap * u, (y * edge * edge) / (1 + z * z * 1.52));
        }
      }
      c.globalAlpha = strength;
      c.lineWidth = print ? 4 : min(3.2, max(1.85, w / 470));
      c.lineJoin = 'round';
      c.strokeStyle = lime;
      c.stroke();
      if (!print && strengthY > 0.001) {
        for (let i = 0; i < 12; i++) {
          const p = [X(i), Y(i)];
          const glow = energy(i),
            focus = hot === i;
          circle(c, p, (focus ? 5 : 2.5 + 2.4 * glow) * strengthY, focus ? ink : lime, strengthY);
          const count = round(value(i));
          const label = focus && w > 820 ? count + (count === 1 ? ' entry' : ' entries') : String(count);
          txt(
            c,
            label,
            [p[0], p[1] - fs * 1.25],
            fs * 1.16,
            focus ? ink : lime,
            strengthY * (focus || count ? 1 : 0.48),
          );
        }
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
  function paintMultiple(c, size, n, peak, part, y, tracking) {
    c.font = '450 ' + size + 'px "ABC Schengen A",sans-serif';
    c.letterSpacing = tracking * size + 'px';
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

  function plateSize(w, h) {
    const width = min(w * (w <= h ? 0.91 : 0.8), h * 1.44);
    const height = max(100, min(w <= h ? w * 1.05 : w * 0.48, h * 0.695, h - max(146, h * 0.23)));
    return { width, height, center: -min(11, h * 0.012) };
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
    const {
      width,
      height: H,
      center,
    } = print ? { width: w * 0.9, height: h * 0.78, center: 0 } : plateSize(w, h);
    const r = ease(0, 1, reveal);
    const lift = 1 - (1 - r) ** 2;
    const paper = ease(0.085, 0.765, r);
    // Keep the paper and its aperture registered while the scale changes.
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
    c.beginPath();
    c.roundRect(-sheetW / 2, panelT - sheetH / 2, sheetW, sheetH, radius);
    c.fillStyle = plateColor;
    c.fill();
    if (exit) {
      // The boost scale widens to the ruler above the ranking. The inner
      // panel stays fixed throughout, including when dragging backwards.
      const unfold = ease(0.18, 0.76, turn);
      const extent = min(width * 0.36, H * 0.495);
      const y = center - H * 0.304;
      rankScale(
        c,
        mix(extent, width * 0.426, unfold),
        mix(y, center - H * 0.382, unfold),
        H,
        exit.season,
        unfold,
        ease(0.09, 0.23, turn),
      );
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
      // 300/270 counter and 40/40 caption on the 1440 × 900 results frame.
      // Keep the original print layout for the independent share artwork.
      const size = print ? min(H * 0.515, width * 0.354) : min(300, H * 0.48, width * 0.34);
      paintMultiple(c, size, n, peak, part, print ? panelT - 0.02 * H : 0, print ? -0.062 : -0.02);
      c.globalAlpha = labels;
      if (print) text('Peak leverage', 0, panelT + H * 0.305, min(width * 0.088, H * 0.125), -0.042);
      else text('Peak leverage', 0, H * 0.352, min(40, H * 0.075, width * 0.088), -0.01);
    }
    c.restore();
    return outer;
  }

  function rankScale(c, half, y, height, season, reveal, opacity, dark = false) {
    const edge = dark ? '#121410' : ink;
    const ratio = season.rank / season.field;
    const x = (fraction) => half * (2 * fraction - 1);
    const size = min(height * 0.054, half * 0.065);
    c.save();
    line(c, [-half, y], [half, y], edge, 0.46 * opacity);
    const cursor = x(mix(1, ratio, reveal));
    const accent = dark ? black : lime;
    line(c, [-half, y], [cursor, y], accent, opacity, 2.2);
    for (let i = 0; i <= 100; i++) {
      const dx = x(i / 100);
      const span = size * (i % 10 === 0 ? 1 : i % 5 === 0 ? 0.62 : 0.28);
      const power = ease(i / 150, i / 150 + 0.32, reveal);
      line(
        c,
        [dx, y - span * 0.5],
        [dx, y + span * 0.5],
        dx < cursor ? accent : edge,
        opacity * power * (i % 5 ? 0.42 : 0.94),
        i % 5 ? 0.85 : 1.35,
      );
    }
    const mark = max(3, min(8, size * 0.34));
    circle(c, [cursor, y], mark, accent, opacity);
    circle(c, [cursor, y], mark * 0.5, dark ? '#dcdcdd' : '#000', opacity);
    c.restore();
  }
  function standings(c, w, h, season, reveal = 1) {
    const { width: W, height: H, center: y } = plateSize(w, h);
    c.save();
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    c.beginPath();
    c.roundRect(
      -mix(w, W, reveal) / 2,
      y * reveal - mix(h, H, reveal) / 2,
      mix(w, W, reveal),
      mix(h, H, reveal),
      min(W, H) * 0.04 * reveal,
    );
    c.fill();
    if (reveal > 0) rankScale(c, W * 0.426, y - H * 0.382, H, season, 1, reveal);
    c.restore();
  }
  return {
    data,
    ledger,
    inside,
    volume,
    bubbles,
    flow,
    week,
    standings,
    rankScale,
    plateSize,
    leverage,
    leverageDuration,
  };
})();
