// Projected OHLC prisms. Each chart supplies its own camera and prices.
// Front and side run from the high end of the body to the low end.
window.FTGlass = (() => {
  'use strict';
  const reflections = (rgb) => [0.30, 0.10, 0.03, 0.08, 0.16].map((a) => 'rgba(' + rgb + ',' + a + ')');
  const night = {
    rim: '#f4f6f6', glint: '#fff', wick: '#e4e6e7', tint: reflections('255,255,255'),
    core: '#bbff3d', light: '#dbff91', side: '#76a52b', lip: '#eaffb8',
  };
  // On the light hero, compensate for the wick's higher opacity (78% vs 62%).
  const paper = {
    rim: '#515256', glint: '#414245', wick: '#6e6e72', volume: '#252629', tint: reflections('19,20,24'),
    core: '#8ac418', light: '#d2ff77', side: '#55751b', lip: '#507309', down: '#243608',
  };
  const inverse = {
    rim: '#242529', glint: '#101114', wick: '#252629', tint: paper.tint,
    core: '#10120e', light: '#709821', side: '#344411', lip: '#344411',
  };
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  function path(c, a, b, d, e) {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineTo(d[0], d[1]);
    c.lineTo(e[0], e[1]);
    c.closePath();
  }
  function paint(c, color, alpha) {
    c.fillStyle = color;
    c.globalAlpha = alpha;
    c.fill();
  }
  function stroke(c, color, alpha, width) {
    c.strokeStyle = color;
    c.globalAlpha = alpha;
    c.lineWidth = width;
    c.stroke();
  }
  function line(c, a, b, color, alpha, width) {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    stroke(c, color, alpha, width);
  }

  function draw(c, {
    front, side, cap, high, low, wick, alpha, fill, material = night,
    core = material.core, pulse = 0, depth = 1, edge = 0.72, underside = false, falling = false,
  }) {
    if (alpha < 0.003) return;
    const [a, b, d, e] = front;
    const top = mix(a, b, 0.5), bottom = mix(e, d, 0.5);
    const full = fill >= 0.999, lit = fill > 0.001;
    const rim = material.rim;
    // Keep both wicks outside the glass even for small, minimum-height bodies.
    const dx = top[0] - bottom[0], dy = top[1] - bottom[1];
    if (dx * dx + dy * dy < 0.01) {
      const color = lit ? core : rim;
      line(c, low, high, color, alpha * 0.8, wick);
      line(c, a, b, color, alpha, Math.max(1, edge));
      return;
    }
    if ((high[0] - top[0]) * dx + (high[1] - top[1]) * dy > 0)
      line(c, top, high, full ? core : material.wick, alpha * (full ? 0.94 : 0.78), wick);
    if ((bottom[0] - low[0]) * dx + (bottom[1] - low[1]) * dy > 0)
      line(c, bottom, low, lit ? core : material.wick, alpha * (lit ? 0.94 : 0.78), wick);

    // Only the advancing candles need an intermediate liquid surface.
    if (side && depth > 0.01) {
      path(c, ...side);
      if (!full) {
        paint(c, rim, alpha * depth * 0.055);
        stroke(c, rim, alpha * depth * 0.30, edge);
      }
      if (lit) {
        if (!full) path(c, mix(side[3], side[0], fill), mix(side[2], side[1], fill), side[2], side[3]);
        paint(c, material.side, alpha * depth);
      }
    }
    if (cap && depth > 0.01) {
      path(c, ...cap);
      if (!full) paint(c, rim, alpha * depth * 0.16 * (1 - fill));
      if (lit) paint(c, underside ? material.side : material.light, alpha * depth * fill);
    }
    if (lit) {
      const l = full ? a : mix(e, a, fill), r = full ? b : mix(d, b, fill);
      path(c, l, r, d, e);
      if (pulse > 0.015) {
        c.save();
        c.shadowColor = core;
        c.shadowBlur = Math.min(28, 6 + 10 * wick) * pulse;
        paint(c, core, alpha * 0.55 * pulse);
        c.restore();
      }
      paint(c, core, alpha);
      if (full) stroke(c, material.lip, alpha * 0.35 * depth, edge);
      // Inset the down-day mark within the filled face, fading it out edge-on.
      if (falling && material.down) {
        const height = Math.sqrt(dx * dx + dy * dy);
        const span = Math.abs((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / height;
        const weight = Math.min(0.36 * span, Math.max(0.85, wick));
        const inset = Math.max(0.9, weight * 0.75) / height;
        if (span > 1.5 && fill > 2 * inset) {
          line(c, mix(bottom, top, inset), mix(bottom, top, fill - inset),
            material.down, alpha * 0.86 * Math.min(1, (span - 1.5) / 2), weight);
        }
      }
      if (full) return;
      line(c, l, r, '#fff', alpha * 0.94, Math.max(0.95, edge * 1.6));
    }

    const x = (b[0] + d[0] - a[0] - e[0]) / 2, y = (b[1] + d[1] - a[1] - e[1]) / 2;
    const width = Math.sqrt(x * x + y * y);
    const gain = alpha * Math.min(1, 0.55 + width * 0.18);
    path(c, ...front);
    // A flat tint is enough on the narrowest edges of the distant wall.
    if (width > 3 && alpha > 0.18) {
      const x0 = (a[0] + e[0]) / 2, y0 = (a[1] + e[1]) / 2;
      const sheen = c.createLinearGradient(x0, y0, x0 + x, y0 + y);
      sheen.addColorStop(0, material.tint[0]);
      sheen.addColorStop(0.18, material.tint[1]);
      sheen.addColorStop(0.55, material.tint[2]);
      sheen.addColorStop(0.86, material.tint[3]);
      sheen.addColorStop(1, material.tint[4]);
      paint(c, sheen, gain);
    } else paint(c, rim, gain * 0.12);
    stroke(c, rim, gain * 0.62, edge);
    line(c, e, a, material.glint, gain * 0.92, edge * 1.55);
    if (width > 3) {
      const reflection = Math.min(1, (width - 3) / 1.8);
      line(c, lit ? mix(bottom, top, fill) : bottom, top, material.wick, alpha * reflection * 0.16, wick * 0.55);
      if (material !== night) line(c, d, b, '#fff', gain * reflection * 0.84, edge);
    }
  }
  return { draw, night, paper, inverse };
})();
