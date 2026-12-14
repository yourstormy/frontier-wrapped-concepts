// One scroll-linked camera. Each chapter composes its own market geometry.
// Distances in the plotters are CSS pixels relative to the centre of the viewport.
window.FTStoryArt = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const { sin, cos, PI, abs, min, max, sqrt, pow } = Math;
  const clamp = (x) => max(0, min(1, x));
  const wrap = (x) => x - Math.floor(x);
  const smooth = (x) => x * x * (3 - 2 * x);
  const pulse = (x, width) => pow(max(0, 1 - abs(wrap(x + 0.5) - 0.5) / width), 2);
  const pools = window.FTSolanaPools;
  const bars = pools.SOL.candles;
  const maxV = max(...bars.map((row) => row[4]));
  const volume = bars.map((row) => sqrt(row[4] / maxV));
  const vol = (i) => volume[((i % volume.length) + volume.length) % volume.length];
  const mix = (a, b, f) => a + (b - a) * f;
  const tones = {
    night: { paper: '#080908', base: '#e1e2df', accent: '#bbff3d' },
    grey: { paper: '#dcdcdd', base: '#171817', accent: '#547e06' },
    lime: { paper: '#bbff3d', base: '#171817', accent: '#0b0d08' },
  };
  const tone = (kind) =>
    ['return', 'rank'].includes(kind) ? 'lime' : ['token', 'stops'].includes(kind) ? 'grey' : 'night';

  // Both neighbours reach exactly the same 432 marks at the centre of a scroll.
  // The spine moves through the handoff, even when the scroll direction changes.
  const samples = 432;
  function bridge(pair, u, w, h, t, phase) {
    const side = u < 0.5 ? -1 : 1,
      a = u * TAU,
      s = wrap(u * 2);
    const lane = Math.floor(u * 3) - 1,
      v = wrap(u * 3);
    const wave = t * 0.47 + (phase - 0.5) * 2.8;
    const z = sin(2 * a + wave);
    let x, y, angle, length;
    const osc = sin(s * TAU + wave);
    switch (pair) {
      case 'winner': // The opening loop straightens into two price rails.
        x = 0.59 * cos(a);
        y = 0.235 * sin(a) + 0.08 * cos(a + wave);
        angle = PI / 2 + 0.48 * cos(a);
        break;
      case 'ranking':
        x = side * (0.04 + 0.54 * s);
        y = (0.11 + 0.19 * s) * sin(PI * s * 2 + wave + side * 0.8);
        angle = PI / 2 + side * 0.54 * osc;
        break;
      case 'return':
        x = 0.32 * cos(a + 0.06 * wave);
        y = 0.33 * sin(a + 0.06 * wave);
        angle = a + 0.06 * wave;
        length = 0.08 + 0.065 * cos(5 * a + wave);
        break;
      case 'venues':
        x = 0.49 * cos(a);
        y = sin(a) * (0.12 + 0.18 * cos(2 * a + wave)) + 0.075 * sin(a * 3);
        angle = 0.34 * sin(2 * a + wave);
        break;
      case 'token':
        x = (v - 0.5) * 1.14;
        y = lane * 0.16 + 0.09 * sin(5 * v + lane + wave);
        angle = (lane === 0 ? 1 : -1) * 0.72 + 0.25 * cos(5 * v + wave);
        break;
      case 'volume':
        x = (v - 0.5) * 1.08;
        y = lane * (0.19 + 0.09 * sin(6 * v + wave)) + 0.055 * cos(v * 8 + wave);
        angle = PI / 2 + 0.34 * cos(5 * v + wave + lane);
        length = 0.07 + vol(Math.floor(v * 300)) * 0.17;
        break;
      case 'style':
        y = (s - 0.5) * 1.18;
        x = side * (0.058 + y * y * 1.35) + 0.074 * osc;
        angle = 0.35 + side * y * 2.1;
        break;
      case 'crates': {
        const b = s * TAU + wave * 0.5;
        x = side * 0.21 + 0.22 * cos(b);
        y = -0.12 * side + 0.22 * sin(b) * cos(b);
        angle = b * 0.5 + side * 0.78;
        break;
      }
      case 'stops':
        x = 0.4 * cos(a);
        y = 0.27 * sin(a) + 0.108 * cos(a + wave);
        angle = PI / 2 + 0.48 * sin(a);
        length = 0.11 + 0.072 * cos(2 * a - wave);
        break;
      case 'rank':
        y = (s - 0.5) * 1.1;
        x = side * (0.19 + 0.18 * cos(y * 5 + wave * 0.35));
        angle = side * 0.63 * sin(4 * y + wave);
        break;
      default: // Rank to summary, and the direct summary/replay shortcuts.
        x = 0.47 * cos(a);
        y = 0.24 * sin(2 * a) + 0.12 * cos(a + wave);
        angle = a + wave * 0.25;
    }
    const unit = min(w, h);
    const size = unit * (length ?? 0.038 + 0.065 * vol(Math.floor(u * samples))) * (1 + 0.23 * z);
    const dx = cos(angle) * size,
      dy = sin(angle) * size;
    return {
      x: x * w - dx / 2,
      y: y * h - dy / 2,
      dx,
      dy,
      width: max(1, unit * (0.0032 + 0.0022 * z)),
      ink:
        pulse(u - t * 0.058 - phase * 0.19, 0.19) > 0.1 ||
        pulse(u - t * 0.058 - phase * 0.19 - 0.5, 0.1) > 0.12,
      opacity: 0.65 + 0.31 * z,
      wick: 0.17,
    };
  }

  function paintTape(ctx, marks, w, h, progress, pair, phase, time, palette, alpha, hair) {
    if (!marks.length) return;
    const total = progress ? max(samples, marks.length) : marks.length;
    const stride = marks.length / total,
      step = samples / total;
    let prevA = -1,
      prevB = -1;
    function stroke(x, y, dx, dy, width, opacity) {
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha * clamp(opacity);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
    }
    for (let i = 0; i < total; i++) {
      const ia = Math.floor(i * stride),
        ib = Math.floor(i * step);
      const mark = marks[ia];
      let { x, y, dx, dy, width, opacity, ink, wick } = mark;
      if (progress) {
        const u = ib / samples;
        const mid = bridge(pair, u, w, h, time, phase);
        // Slightly stagger the shoulders. Duplicate samples carry zero ink
        // at the corresponding endpoint, so density never jumps when counts differ.
        const f = smooth(clamp(progress + 0.075 * sin(TAU * u * 2) * sin(PI * progress)));
        // Only one line in each bundle grows into the full daily candle.
        if (pair === 'winner' && ia === prevA) width = mid.width;
        opacity = mix(ia === prevA ? 0 : opacity, ib === prevB ? 0 : mid.opacity, f);
        prevA = ia;
        prevB = ib;
        if (opacity < 0.002) continue;
        const cx = mix(x + dx / 2, mid.x + mid.dx / 2, f);
        const cy = mix(y + dy / 2, mid.y + mid.dy / 2, f);
        // Choose the nearest axis so turning a bar never shortens it to a dot.
        const sign = dx * mid.dx + dy * mid.dy < 0 ? -1 : 1;
        const ux = mix(dx, mid.dx * sign, f),
          uy = mix(dy, mid.dy * sign, f);
        const ratio = mix(Math.hypot(dx, dy), Math.hypot(mid.dx, mid.dy), f) / max(0.001, Math.hypot(ux, uy));
        dx = ux * ratio;
        dy = uy * ratio;
        x = cx - dx / 2;
        y = cy - dy / 2;
        width = mix(width, mid.width, f);
        wick = mix(wick, mid.wick, f);
        if (ink !== mid.ink && f > 0.5 - 0.24 * sin(TAU * u + time)) ink = mid.ink;
      }
      if (opacity < 0.002) continue;
      const paper = palette(y + dy * 0.5, x + dx * 0.5);
      ctx.strokeStyle = ink ? paper.accent : paper.base;
      if (wick > 0)
        stroke(x - dx * wick, y - dy * wick, dx * (1 + wick * 2), dy * (1 + wick * 2), hair, opacity * 0.58);
      stroke(x, y, dx, dy, width, opacity);
    }
  }

  function scene(ctx, w, h, kind, time, report, focus, opening, alpha, transition) {
    const t = time,
      mobile = w < h,
      unit = min(w, h);
    const { palette, progress, pair, phase } = transition;
    const { turn, hover, px, py, hit, age } = focus.input;
    const mx = px * hover,
      my = py * hover;
    const impact = hit * Math.exp(-age * 2.8);
    const marks = [];
    const { base, accent } = palette(0, 0);
    const hair = max(0.65, unit * 0.001);
    const detail = alpha * (1 - smooth(clamp(progress * 1.32)));
    function mark(x, y, dx, dy, width, color, brightness, wick = 0.17) {
      marks.push({ x, y, dx, dy, width, ink: color === accent, opacity: clamp(brightness), wick });
    }
    function line(points, color = base, strength = 0.55, width = hair, fill = false) {
      if (detail < 0.001) return;
      ctx.globalAlpha = detail * clamp(strength);
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      if (fill) {
        ctx.fillStyle = color;
        ctx.fill();
      } else {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    }
    function curve(fn, segments = 90, color = base, strength = 0.24, width = hair) {
      if (detail < 0.001) return;
      const path = [];
      for (let i = 0; i <= segments; i++) path.push(fn(i / segments));
      line(path, color, strength, width);
    }
    function beacon([x, y], phase, color = accent, scale = 1) {
      if (detail < 0.001) return;
      const r = max(3, unit * 0.006) * scale;
      ctx.globalAlpha = detail;
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = hair;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = detail * (1 - phase);
      ctx.beginPath();
      ctx.arc(x, y, r * (1.8 + phase * 3.6), 0, TAU);
      ctx.stroke();
    }

    function intro() {
      const tilt = -0.34 * (mobile ? 0.54 : 1) + 0.045 * sin(t * 0.32) + my * 0.34;
      const angle = t * 0.085 + 0.65 + turn + mx * 0.45;
      // Keep the seam of the ring at the right edge when it unfolds,
      // even if the user turned the ring before scrolling.
      if (!progress) focus.alignment = null;
      else if (focus.alignment === null) focus.alignment = Math.round(wrap(-angle / TAU) * bars.length);
      for (let slot = 0; slot < bars.length; slot++) {
        const i = (slot + (focus.alignment ?? 0)) % bars.length;
        const u = i / bars.length,
          a = u * TAU + angle;
        const z = cos(a * 2 + t * 0.22 + 0.2);
        const k = 1 / (1 - z * 0.14);
        const bend = (1 + 0.11 * cos(3 * a + t * 0.17)) * k * opening;
        const X = cos(a) * w * 0.61 * bend,
          Y = sin(a) * h * 0.41 * bend;
        const x = X * cos(tilt) - Y * sin(tilt),
          y = Y * cos(tilt) + X * sin(tilt);
        const near = hover * clamp(1 - Math.hypot(x / w - px, y / h - py) * 4);
        const size = (0.07 + 0.2 * volume[i]) * unit * k * (1 + 0.65 * near + impact * 0.44);
        const dir = a + tilt + sin(a * 2 + t * 0.28) * 0.65;
        const dx = cos(dir) * size,
          dy = sin(dir) * size;
        const width = (Math.hypot(sin(a) * w * 0.61, cos(a) * h * 0.41) * TAU * k) / bars.length;
        const lit = pulse(u - 0.75, 0.118) > 0.09 || pulse(u - 0.23, 0.048) > 0.18 || near > 0.3;
        const opacity = (lit ? 1.2 : 0.76) * (0.68 + 0.32 * z);
        mark(x, y, dx * 0.72, dy * 0.72, width * 0.68, lit ? accent : base, opacity, 0.32);
        line(
          [
            [x - dx * 0.28, y - dy * 0.28],
            [x - dx * 0.22, y - dy * 0.22],
          ],
          base,
          opacity * 0.48,
          width * 0.5,
        );
      }
    }
    function winner() {
      const { rows, low, range } = focus.series;
      const span = w * 1.14,
        pitch = span / (rows.length - 1);
      for (const side of [-1, 1]) {
        const pos = (u, value) => {
          const phase = TAU * u + t * 0.52;
          const height = (value - low) / range;
          return [(u - 0.5) * span, h * (side * (0.34 + 0.045 * sin(phase)) + (0.5 - height) * 0.185)];
        };
        for (let i = 0; i < 6; i++) curve((u) => pos(u, low + (range * i) / 5), 84, base, 0.12);
        const path = [];
        rows.forEach(([o, hi, lo, close], i) => {
          const u = i / (rows.length - 1),
            glow = pulse(u - t * 0.11, 0.24);
          const color = close >= o ? accent : base;
          const [x, y] = pos(u, o),
            end = pos(u, close);
          const selected = i === focus.day;
          const vis = selected ? 1 : 0.48 + 0.33 * glow;
          if (selected) {
            line([pos(u, low), pos(u, low + range)], accent, 0.84, hair * 1.55);
            beacon(end, wrap(t * 0.92), accent, 1.35);
          }
          line([pos(u, hi), pos(u, lo)], color, vis, 1.1 * hair);
          mark(
            x,
            y,
            0,
            (Math.sign(end[1] - y) || 1) * max(2, abs(end[1] - y)),
            pitch * (selected ? 0.84 : 0.6),
            selected ? accent : color,
            vis,
            0,
          );
          path.push(end);
          if (i % 4 === 0) line([pos(u, low), pos(u, low + range)], base, 0.16);
        });
        line(path, base, 0.32);
        if (focus.day !== null) continue;
        const head = wrap(0.11 * t) * (rows.length - 1),
          i = Math.floor(head);
        beacon(
          pos(head / (rows.length - 1), rows[i][3] + (rows[i + 1][3] - rows[i][3]) * (head - i)),
          wrap(t),
        );
      }
    }

    function ranking() {
      // Five independent depth lanes. Inspecting a row pushes that lane forward.
      for (let j = 0; j < 5; j++) {
        const weight = focus.lanes[j];
        const trade = report.ranked[j],
          rows = pools[trade.symbol].candles;
        const length = trade.end - trade.start;
        for (const sign of [-1, 1]) {
          const point = (u) => {
            if (mobile) {
              const x = (u - 0.5) * w * 1.05;
              return [x, sign * h * (0.305 + j * 0.027 + 0.032 * sin(t * 0.49 + u * 3 + j * 0.38))];
            }
            const z = 1 / (1.62 - u);
            return [
              sign * w * (0.122 + 0.298 * z),
              h * ((j - 2) * 0.145 * z + 0.07 + 0.045 * sin(t * 0.54 + u * 3 + j * 0.55)),
            ];
          };
          curve(point, 60, base, 0.32);
          for (let i = 0; i < 64; i++) {
            const u = wrap((i + t * 2 + turn * 3) / 64),
              [x, y] = point(u);
            const d = rows[trade.start + Math.round(u * length)];
            const size =
              (mobile ? w * 0.54 : h) * (0.009 + min(0.11, abs(d[3] / d[0] - 1) * 0.41)) * (0.7 + u);
            const bright =
              pulse(u - t * 0.195, 0.16) + hover * clamp(1 - 6 * Math.hypot(px - x / w, py - y / h));
            mark(
              x,
              y,
              sign * size * 0.33,
              -size * (1 + weight * 0.32),
              mobile ? w * 0.009 : max(1, w * 0.0036 * (0.4 + u * u * 3)),
              weight > 0.35 ? accent : base,
              (0.25 + 0.65 * weight + bright * 0.38) * clamp(u * 6),
            );
          }
          if (weight > 0.6) beacon(point(wrap(t * 0.195)), wrap(t));
        }
      }
    }

    function burst() {
      const rows = pools[report.best.symbol].candles;
      const days = report.best.end - report.best.start;
      // An expanding shock front built from the winning period's returns.
      for (let level = 0; level < 3; level++) {
        const z = wrap(t * 0.108 + level / 3 + turn * 0.09),
          r = 0.236 + z * z * 0.47 + impact * 0.115;
        const fade = sin(z * PI);
        const N = days * 6;
        for (let i = 0; i < N; i++) {
          const a = (TAU * i) / N + t * 0.028 + turn + mx * 0.45,
            u = cos(a) * w * (mobile ? 1.42 : 1.13),
            v = sin(a) * h;
          const j = report.best.start + (i % days);
          const gain = abs(rows[j + 1][3] / rows[j][3] - 1);
          const size =
            (0.018 + min(0.23, gain * 0.47)) *
            (0.5 + z) *
            (1 + hover * 1.28 * pulse((a - Math.atan2(py, px)) / TAU, 0.135));
          const p = r + 0.012 * sin(a * 6 + t);
          mark(
            u * p,
            v * p,
            u * size,
            v * size,
            max(1, unit * 0.012 * z),
            accent,
            fade * (0.55 + 0.45 * Number(i % 3 === 0)),
          );
        }
      }
    }
    function venues() {
      // Parallel strands converge on each venue. More volume carries more strands.
      report.venues.forEach(([, amount], j) => {
        const highlighted = focus.venue === j;
        const count = 5 + Math.round((25 * amount) / report.volume);
        for (const side of [-1, 1]) {
          for (let i = 0; i < count; i++) {
            const phase = i / (count - 1);
            const point = (u) =>
              mobile
                ? [
                    w *
                      ((j - 1) * (0.19 + 0.25 * u) +
                        0.16 * sin(4 * u + phase * 2 + t * 0.48 + j) +
                        (phase - 0.5) * u * 0.28),
                    side * (min(h * 0.29, max(156, h * 0.207)) + h * 0.39 * u),
                  ]
                : [
                    side * (min(w * 0.44, 300) + w * 0.45 * u),
                    h *
                      (0.06 +
                        (j - 1) * (0.08 + 0.32 * u) +
                        u * (0.13 * sin(u * 5 + phase * 2 + t * 0.48 + j) + (phase - 0.5) * 0.27)),
                  ];
            const color = highlighted ? accent : base;
            curve(point, 52, color, highlighted ? 0.38 : 0.19, max(0.9, hair));
            const pos = wrap(phase * 2.23 - t * (0.138 + 0.045 * sin(i)) + turn * 0.15);
            const dash = max(0, pos - 0.048);
            const start = point(dash),
              end = point(pos);
            mark(
              start[0],
              start[1],
              end[0] - start[0],
              end[1] - start[1],
              unit * (highlighted ? 0.006 : 0.003),
              color,
              highlighted ? 0.94 : 0.52,
              0,
            );
            if (i % 5 === 0) beacon(point(pos), wrap(t + phase), color, 0.65);
          }
        }
      });
    }

    function token() {
      // Three offset tapes follow the recurring Solana mark.
      for (let j = -1; j <= 1; j++) {
        const dir = j === 0 ? -1 : 1;
        const cy = j * h * (0.283 + my * 0.08),
          skew = unit * (0.17 + mx * 0.17 + sin(turn) * 0.086) * dir;
        const lift = h * (j === 0 ? (mobile ? 0.108 : 0.139) : 0.164) * (1 + 0.095 * sin(t * 0.71 + j));
        const n = mobile ? 54 : 122;
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1),
            x = (u - 0.5) * w * 0.88 - skew * 0.5;
          const near = hover * clamp(1 - 5 * abs(u - 0.5 - px));
          const y =
            cy +
            lift * 0.5 +
            h *
              ((j === 0 ? 0.012 : 0.026) * sin(u * 5 + t * 0.5 + turn * dir) +
                near * 0.027 * dir +
                impact * 0.039 * sin(u * 12 - age * 11));
          const wave = max(near, pulse(u - dir * (t * 0.16 + turn * 0.17) - j * 0.15, 0.25));
          const len = 0.86 + 0.23 * vol(i * 2 + j) + wave * 0.21;
          const color = wave > 0.22 || i % 19 === 0 ? accent : base;
          mark(
            x,
            y,
            skew * len,
            -lift * len,
            (w * (j === 0 ? 0.35 : 0.52)) / n,
            color,
            (j === 0 ? 0.32 : 1) * (0.34 + 0.49 * wave + 0.2 * vol(i * 2)),
          );
        }
      }
    }

    function volumeField() {
      // Rows of SOL pool volume move from the horizon past the camera.
      const count = mobile ? 37 : 55;
      const travel = t * 0.46 + turn * 0.74;
      for (const sign of [-1, 1]) {
        for (let layer = 0; layer < 9; layer++) {
          const z = (layer + wrap(travel)) / 9,
            p = 0.17 + 0.86 * z * z;
          const y = h * sign * ((mobile ? 0.117 : 0.173) + 0.385 * p);
          const dx = (w * (0.28 + p)) / count;
          const fade = sin(PI * z);
          const row = Math.floor(travel) - layer;
          for (let i = 0; i < count; i++) {
            const x = (i - count / 2 + sin(t * 0.37) * 6) * dx;
            const v = vol(i + row * 17 + (sign + 1) * 50);
            const dist = abs(x / w - px);
            const near = hover * clamp(1 - 5.5 * dist) ** 2;
            const crest = impact * clamp(1 - 9 * abs(dist - age * 0.68));
            const high = h * p * (0.024 + 0.22 * v + near * 0.09 + crest * 0.14);
            const glow = max(near, crest, pulse(i / count + t * 0.1 + row * 0.07, 0.25));
            mark(
              x,
              y,
              0,
              -sign * high,
              dx * 0.69,
              glow > 0.24 ? accent : base,
              fade * (0.34 + 0.6 * glow + 0.19 * v),
            );
          }
        }
      }
    }

    function style() {
      // Each position traces its holding time on the hourglass.
      for (const trade of report.lots) {
        const a = (TAU * trade.start) / 365;
        const span = trade.end - trade.start;
        const point = (u) => {
          const y = (u - 0.5) * 1.16;
          const theta = a + t * 0.24 + turn + mx * 0.75 + y * (2.1 + my * 4 + impact * 2);
          const radius = 0.048 + 1.55 * y * y;
          const z = 1 / (1 - radius * 0.65 * cos(theta));
          return [w * radius * sin(theta) * z, h * y * z];
        };
        const c = span >= 30 ? accent : base;
        curve(point, 100, c, 0.115);
        const pos = wrap(t / (4 + span * 0.18) + trade.end / 365);
        for (let i = 0; i < 72; i++) {
          const u = i / 72;
          const s = pulse(u - pos, 0.14);
          const [x, y] = point(u),
            [X, Y] = point(u + 0.009);
          const depth = clamp(abs(u - 0.5) * 2.5);
          mark(
            x,
            y,
            X - x,
            Y - y,
            unit * (0.0013 + depth * (0.003 + s * 0.009)),
            c,
            0.14 + depth * (0.39 + 0.45 * s),
            0,
          );
        }
        beacon(point(pos), wrap(t + a), c, 0.78 * clamp(abs(pos - 0.5) * 2.8));
      }
    }
    function crates() {
      // Exploded wireframes: the lid travels on its local vertical axis.
      for (const side of [-1, 1]) {
        const phi = t * 0.28 + 0.64 * side + turn + mx * 0.84,
          tilt = 0.46 + 0.16 * sin(0.45 * t + side) + my * 0.45;
        const R = unit * (mobile ? 0.166 : 0.15);
        const x0 = side * w * (mobile ? 0.235 : 0.397),
          y0 = -side * h * (mobile ? 0.264 : 0.049);
        const gap =
          0.1 +
          (0.5 + 0.5 * sin(t * 0.94 + side)) * 0.66 +
          focus.lids[side === 1 ? 1 : 0] * 0.61 +
          (px * side > 0 ? 0.26 * hover : 0);
        const vertex = ([x, y, z]) => {
          const X = x * cos(phi) + z * sin(phi),
            Z = z * cos(phi) - x * sin(phi);
          const k = R / (1 - (Z * cos(tilt) - y * sin(tilt)) * 0.1);
          return [x0 + X * k, y0 + (y * cos(tilt) + Z * sin(tilt)) * k];
        };
        function slice(y, start, height, lit) {
          const square = [
            [-1, y, -1],
            [1, y, -1],
            [1, y, 1],
            [-1, y, 1],
            [-1, y, -1],
          ].map(vertex);
          line(square, lit ? accent : base, lit ? 0.92 : 0.26, lit ? hair * 1.8 : hair);
          if (height)
            for (let j = 0; j < 4; j++) {
              const a = square[j],
                b = square[j + 1];
              const point = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
              for (let k = 0; k < 32; k++) {
                const p = point(k / 32),
                  q = point((k + 0.56) / 32);
                const dy = R * height;
                const bright = pulse(k / 32 - t * 0.15, 0.16);
                line(
                  [p, q, [q[0], q[1] + dy], [p[0], p[1] + dy]],
                  lit ? accent : base,
                  (start ? 0.24 : 0.06) + bright * 0.35,
                  1,
                  true,
                );
              }
            }
          return square;
        }
        const top = slice(-0.86 - gap, true, 0.17, true),
          rim = slice(-0.63, false, 0, false);
        const floor = slice(0.91, false, 0, true);
        for (let i = 0; i < 4; i++) {
          line([top[i], rim[i]], accent, 0.32);
          line([rim[i], floor[i]], base, 0.69);
          beacon(top[i], wrap(t * 0.48 + i * 0.25), accent, 0.65);
        }
        for (let j = 0; j <= 12; j++)
          slice(-0.63 + (1.54 * j) / 12, false, 0, j === Math.floor(wrap(t * 0.33) * 13));
        for (let i = 0; i < 4; i++)
          for (let k = 1; k < 26; k++) {
            const edge = (p) => [0, 1].map((n) => p[i][n] + ((p[i + 1][n] - p[i][n]) * k) / 26);
            const [x, y] = edge(rim),
              [X, Y] = edge(floor);
            mark(
              x,
              y,
              X - x,
              Y - y,
              k % 5 === 0 ? hair * 2 : hair,
              focus.crate === side ? accent : base,
              0.26,
              0,
            );
          }
      }
    }
    function stops() {
      // Two points on the same rotating graticule, joined by an elevated route.
      const rad = PI / 180,
        meridian = 63 + 16 * sin(t * 0.28) - turn / rad - mx * 32;
      const tilt = 33 * rad + my * 0.7;
      function xyz(lat, lon) {
        const phi = lat * rad,
          theta = (lon - meridian) * rad;
        return [cos(phi) * sin(theta), sin(phi), cos(phi) * cos(theta)];
      }
      function project([x, y, z]) {
        const depth = y * sin(tilt) + z * cos(tilt);
        const k = (mobile ? min(w * 0.54, h * 0.29) : min(w * 0.489, h * 0.79)) / (1 - 0.16 * depth);
        return [k * x, h * (mobile ? -0.171 : 0.32) - k * (y * cos(tilt) - z * sin(tilt))];
      }
      for (let lat = -80; lat <= 80; lat += 5) {
        if (lat % 20) curve((u) => project(xyz(lat, 360 * u)), 96, base, 0.135);
        else {
          let [x, y] = project(xyz(lat, 0));
          for (let i = 1; i <= 84; i++) {
            const [X, Y] = project(xyz(lat, (360 * i) / 84));
            mark(x, y, X - x, Y - y, hair, base, 0.36, 0);
            x = X;
            y = Y;
          }
        }
      }
      for (let lon = 0; lon < 360; lon += 6)
        curve((u) => project(xyz(u * 180 - 90, lon)), 60, base, lon % 30 ? 0.135 : 0.34);
      const london = xyz(51.51, -0.13),
        seoul = xyz(37.57, 126.98);
      const route = (u) => {
        const p = seoul.map((v, i) => v + (london[i] - v) * u);
        const r = (1 + 0.24 * sin(u * PI)) / Math.hypot(...p);
        return project(p.map((v) => v * r));
      };
      curve(route, 80, accent, 1, hair * 3);
      for (let i = 0; i < 2; i++) beacon(route(i), wrap(t * 0.7 + i * 0.5), accent, 1.62);
      const lead = wrap(t * 0.19 + 0.5);
      for (let i = 0; i < 18; i++) {
        const offset = wrap(lead - i * 0.007);
        line([route(offset), route(min(1, offset + 0.003))], base, 1 - i / 18, hair * 6);
      }
    }
    function rank() {
      // Two vertical scales rush past, then settle on the highlighted rank.
      const n = 64,
        height = h / n;
      const focusY = h * mix(0.06 * sin(t * 0.58) - 0.19, py, hover);
      const speed = t * 3 + turn * 6;
      for (const side of [-1, 1]) {
        for (let i = -n; i < n; i++) {
          const y = (i + wrap(speed)) * height;
          const step = i - Math.floor(speed);
          const lane = abs(y - focusY) / h;
          const size = (step % 5 === 0 ? 0.175 : 0.07) + 0.033 * vol(step) + 0.085 * pulse(lane, 0.12);
          const x = side * w * (0.48 + 0.06 * sin((y * 6) / h + t * 0.42));
          const dy = -size * h * 0.44;
          const width = height * (step % 5 === 0 ? 0.74 : 0.31);
          mark(x, y, -side * size * w, dy, width, base, 0.32 + 0.6 * pulse(lane, 0.3));
        }
        const x = side * w * (mobile ? 0.382 : 0.358);
        line(
          [
            [x, -0.54 * h],
            [x, 0.54 * h],
          ],
          base,
          0.2,
        );
        line(
          [
            [side * w * 0.55, focusY],
            [x, focusY],
            [x - side * unit * 0.09, focusY - unit * 0.06],
          ],
          base,
          1,
          hair * 2,
        );
        beacon([x, focusY], wrap(t * 0.6), accent, 1.35);
      }
    }
    function recap() {
      // A second winding closes the opening orbit around the recap table.
      const N = 660;
      const path = (a, off = 0) => {
        const knot = 3 * a + t * 0.31;
        const z = sin(knot);
        const k = (1 + 0.124 * cos(knot)) / (1 - 0.075 * z);
        const theta = 2 * a + turn * 0.5 + my * 0.54;
        const rx = (mobile ? 0.575 : 0.487) * w;
        const ry = h * (mobile ? 0.39 : 0.426);
        return [
          rx * k * cos(theta) + off * cos(theta + 0.72 * z),
          ry * k * sin(theta) + off * sin(theta + 0.72 * z),
          z,
        ];
      };
      for (const off of [-0.019, 0, 0.103]) curve((u) => path(u * TAU, unit * off), 220, base, 0.2);
      for (let i = 0; i < N; i++) {
        const u = wrap(i / N + t * 0.009 + turn * 0.145 + mx * 0.12);
        const [x, y, z] = path(u * TAU);
        const near = hover * clamp(1 - 6 * Math.hypot(px - x / w, py - y / h));
        const l = unit * (0.029 + vol(i) * 0.101) * (1 + near * 0.64 + impact * 0.41);
        const [X, Y] = path(u * TAU, l);
        const lit = pulse(u - 0.07 * t, 0.16) > 0.09 || pulse(u - 0.07 * t - 0.5, 0.09) > 0.12;
        mark(
          x,
          y,
          X - x,
          Y - y,
          (0.005 + z * 0.003) * unit,
          lit || near > 0.3 ? accent : base,
          0.52 + 0.29 * z,
        );
      }
    }
    const draw = {
      intro,
      winner,
      ranking,
      return: burst,
      venues,
      token,
      volume: volumeField,
      style,
      crates,
      stops,
      rank,
      recap,
    };

    draw[kind]();
    // Match the order along each ribbon, instead of connecting the end of
    // one row to the start of the next. All permutations are stable over time.
    if (progress) {
      function weave(rows, cols) {
        const initial = marks.slice();
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < cols; i++) marks[i * rows + j] = initial[j * cols + i];
      }
      if (kind === 'return') weave(3, marks.length / 3);
      if (kind === 'style') weave(report.lots.length, 72);
      if (kind === 'volume' && pair === 'volume') {
        const n = mobile ? 37 : 55;
        for (let row = 0; row < 3; row++) {
          const offset = row * 6 * n;
          const field = marks.slice(offset, offset + 6 * n);
          for (let i = 0; i < n; i++)
            for (let j = 0; j < 6; j++) marks[offset + i * 6 + j] = field[j * n + i];
        }
      }
      if (kind === 'stops' && pair === 'stops') weave(9, 84);
      if (kind === 'winner' && pair === 'winner') {
        const middle = marks.length / 2;
        const upper = marks.splice(0, middle);
        marks.reverse();
        marks.push(...upper);
      }
      if (kind === 'ranking') {
        const rows = marks.slice();
        for (let i = 0; i < 5; i++) {
          for (let side = 0; side < 2; side++) {
            for (let j = 0; j < 64; j++) marks[side * 320 + j * 5 + i] = rows[i * 128 + side * 64 + j];
          }
        }
      }
    }
    paintTape(ctx, marks, w, h, progress, pair, phase, t, palette, alpha, hair);
  }

  const inputState = () => ({ turn: 0, hover: 0, px: 0, py: 0, hit: 0, age: 0, velocity: 0 });
  function winningSeries({ symbol, start, end }) {
    const rows = pools[symbol].candles.slice(start, end + 1);
    const low = min(...rows.map((row) => row[2]));
    return { rows, low, range: max(...rows.map((row) => row[1])) - low || 1 };
  }
  const initialFocus = (report) => ({
    alignment: null,
    series: winningSeries(report.top),
    day: null,
    venue: 0,
    crate: 0,
    lids: [0, 0],
    lanes: [1, 0, 0, 0, 0],
    input: inputState(),
  });

  // Scroll carries a single edge between paper colours. Header and controls
  // pick up the colour at their own edges of the viewport.
  function paper(ctx, w, h, from, to, phase, t, stage) {
    const first = tone(from),
      second = tone(to);
    const a = tones[first],
      b = tones[second];
    const top = phase > 0.93 ? second : first;
    const bottom = phase > 0.07 ? second : first;
    if (stage.dataset.top !== top) stage.dataset.top = top;
    if (stage.dataset.bottom !== bottom) stage.dataset.bottom = bottom;
    ctx.fillStyle = a.paper;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    if (first === second || phase <= 0) return () => a;
    const edge = (x) =>
      h * (0.5 - phase + sin(PI * phase) * (0.072 * sin((4 * x) / w + t * 0.39) + (0.067 * x) / w));
    ctx.fillStyle = b.paper;
    ctx.beginPath();
    ctx.moveTo(-w / 2, h / 2);
    for (let i = 0; i <= 56; i++) {
      const x = w * (i / 56 - 0.5);
      ctx.lineTo(x, edge(x));
    }
    ctx.lineTo(w / 2, h / 2);
    ctx.fill();
    return (y, x) => (y > edge(x) ? b : a);
  }

  function start(canvas, reel, sections, reduced, report, onChapter) {
    // paper() fills the entire viewport each frame.
    const ctx = canvas.getContext('2d', { alpha: false });
    const stage = reel.parentElement;
    const focus = initialFocus(report);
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
          input.age = 0;
          input.hit = reduced.matches ? 0 : 1;
          if (stops[active].kind === 'crates') {
            const side = input.px < 0 ? -1 : 1;
            focus.crate = focus.crate === side ? 0 : side;
          }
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
    function advance(input, dt) {
      const easing = reduced.matches ? 1 : 1 - Math.exp(-dt * 13);
      input.hover = mix(input.hover, target ? 1 : 0, easing);
      if (target) {
        input.px = mix(input.px, target.px, easing);
        input.py = mix(input.py, target.py, easing);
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
    // Track normal scrolling exactly. A large wheel delta can jump an entire
    // chapter in a single frame. In that case only, interpolate the missing
    // frames for the first two titles and their shared graphic together.
    const openingCopy = sections.slice(0, 2).map((section) => section.firstElementChild);
    let previousScroll = -1,
      jump = null;
    function visualScroll(now) {
      const raw = reel.scrollTop;
      const limit = stops[1].top + 0.14 * h;
      if (reduced.matches || shortcut || previousScroll < 0 || raw > limit || previousScroll > limit)
        jump = null;
      else if (!jump && abs(raw - previousScroll) > 0.16 * h) {
        jump = {
          from: previousScroll,
          start: now,
          duration: min(360, (420 * abs(raw - previousScroll)) / h),
        };
      }
      let y = raw;
      if (jump) {
        const f = clamp((now - jump.start) / jump.duration);
        y = mix(jump.from, raw, smooth(f));
        if (f === 1 || abs(raw - y) < 0.5) {
          jump = null;
          y = raw;
        }
      }
      const shift = jump ? 'translate3d(0,' + (raw - y) + 'px,0)' : '';
      for (const node of openingCopy) if (node.style.transform !== shift) node.style.transform = shift;
      return y;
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
      for (let k = 0; k < 2; k++) {
        const goal = Number(focus.crate === (k === 0 ? -1 : 1));
        focus.lids[k] = mix(focus.lids[k], goal, reduced.matches ? 1 : 1 - Math.exp(-dt * 9));
      }
      const y = visualScroll(now);
      let i = max(
          0,
          stops.findLastIndex((s) => s.top <= y),
        ),
        j = min(i + 1, stops.length - 1);
      let phase = i === j ? 0 : clamp((y - stops[j].top + h) / h);
      if (y !== previousScroll) {
        onChapter(phase < 0.5 ? i : j);
        // Leave the middle of the viewport to the moving chart as each title departs.
        for (const k of [i, j]) {
          const distance = i === j ? 0 : k === i ? phase : 1 - phase;
          const visible = reduced.matches ? 1 : 1 - smooth(clamp((distance - 0.12) / 0.32));
          sections[k].firstElementChild.style.opacity = String(visible);
        }
        previousScroll = y;
      }
      if (stops[i].kind === 'winner' || stops[j].kind === 'winner') {
        const reveal =
          stops[i].kind === 'winner' || reduced.matches ? 1 : smooth(clamp((phase - 0.59) / 0.41));
        plot.draw(reveal, focus.day);
      }
      if (shortcut) {
        if (reduced.matches || abs(y - stops[shortcut.to].top) > 1) shortcut = null;
        else {
          i = shortcut.from;
          j = shortcut.to;
          phase = smooth(clamp((now - shortcut.start) / 850));
          if (phase === 1) shortcut = null;
        }
      }
      if (reduced.matches) phase = Math.round(phase);
      const index = phase < 0.5 ? i : j;
      if (index !== active) {
        clearPointer();
        const old = inputs[active];
        old.hover = old.hit = old.velocity = 0;
        active = index;
      }
      focus.input = inputs[index];
      advance(focus.input, dt);
      const from = stops[i].kind,
        to = stops[j].kind;
      const opening = 0.22 + 0.78 * (1 - pow(1 - (reduced.matches ? 1 : min(1, elapsed / 1.1)), 3));
      const progress = 2 * min(phase, 1 - phase);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      const palette = paper(ctx, w, h, from, to, phase, elapsed, stage);
      scene(ctx, w, h, stops[index].kind, elapsed, report, focus, opening, 1, {
        palette,
        progress,
        pair: shortcut ? 'recap' : to,
        phase,
      });
      ctx.restore();
      if (!reduced.matches) invalidate();
    }
    function resize() {
      previousScroll = -1;
      const dpr = min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      plot.resize(dpr);
      stops = sections.map((el) => ({ kind: el.dataset.kind, top: el.offsetTop }));
      invalidate();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    sections.forEach((el) => observer.observe(el));
    reduced.addEventListener('change', resize, { signal });
    document.addEventListener('visibilitychange', invalidate, { signal });
    reel.addEventListener('scroll', invalidate, { signal });
    resize();
    return {
      invalidate,
      jump(from, to) {
        shortcut = reduced.matches ? null : { from, to, start: performance.now() };
        if (shortcut) {
          sections[to].firstElementChild.animate(
            [
              { opacity: 0, transform: 'translateY(12px)' },
              { opacity: 0, offset: 0.46 },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 850, easing: 'linear' },
          );
        }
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
      points = prices.map((price, i) => [
        6 + ((w - 12) * i) / last,
        h - 8 - ((h - 16) * (price - low)) / span,
      ]);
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
        ctx.fillStyle = '#080908';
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
    scene(ctx, w, h, kind, 1.4, report, initialFocus(report), 1, 0.29, {
      palette: () => tones.night,
      progress: 0,
    });
    ctx.restore();
  }
  return { start, print };
})();
