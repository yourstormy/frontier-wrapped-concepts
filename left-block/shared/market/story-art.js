// A band of daily trading volume bent into a perspective loop. The hole through
// the loop is the reading area. Scrolling moves the camera through each setting.
window.FTStoryArt = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const bars = window.FTSolanaPools.SOL.candles;
  const max = Math.max(...bars.map((candle) => candle[4]));
  const volume = bars.map((candle) => Math.sqrt(candle[4] / max));
  const shots = [
    // rotation, vertical radius, centre x/y, twist, accent start, width
    [-0.34, 0.41, 0.5, 0.5, 0.11, 0.68, 0.61],
    [0.27, 0.5, 0.5, 0.5, 0.06, 0.25, 0.56],
    [-0.16, 0.51, 0.5, 0.5, 0.08, 0.33, 0.63],
    [0.4, 0.42, 0.5, 0.5, 0.09, 0.53, 0.62],
    [-0.56, 0.54, 0.5, 0.5, 0.12, 0.12, 0.67],
    [0.09, 0.35, 0.5, 0.5, 0.12, 0.23, 0.55],
    [-0.24, 0.4, 0.5, 0.5, 0.13, 0.8, 0.66],
    [0.37, 0.43, 0.5, 0.5, 0.07, 0.26, 0.64],
    [-0.16, 0.39, 0.5, 0.5, 0.09, 0.66, 0.57],
    [0.46, 0.44, 0.5, 0.5, 0.08, 0.35, 0.63],
    [-0.32, 0.38, 0.5, 0.5, 0.11, 0.2, 0.57],
    [0.02, 0.55, 0.5, 0.5, 0.08, 0.44, 0.66],
  ];
  function band(ctx, w, h, shot, time, ink, opening = 1, print = false) {
    const [tilt, ry, x, y, twist, start, rx] = shot;
    const wide = Math.max(w, h),
      short = Math.min(w, h);
    const angle = tilt * (w < h ? 0.54 : 1) + 0.045 * Math.sin(time * 0.32);
    const ca = Math.cos(angle),
      sa = Math.sin(angle);
    const radX = w * rx,
      radY = h * ry;
    const phase = time * 0.085 + 0.65;
    const count = bars.length;
    // Project each radial bar with a thickness and a distinct near-facing side.
    const positions = [];
    for (let i = 0; i < count; i++) {
      const t = (i / count) * TAU + phase;
      const depth = Math.cos(t * 2 + time * 0.22 + 0.2);
      const perspective = 1 / (1 - depth * 0.14);
      const bend = 1 + twist * Math.cos(3 * t + time * 0.17);
      const x0 = Math.cos(t) * radX * bend;
      const y0 = Math.sin(t) * radY * bend;
      const px = (x0 * ca - y0 * sa) * perspective;
      const py = (y0 * ca + x0 * sa) * perspective;
      const length = (0.07 + 0.2 * volume[i]) * short * perspective;
      const offset = t + angle + Math.sin(t * 2 + time * 0.28) * 0.65;
      const dx = Math.cos(offset) * length;
      const dy = Math.sin(offset) * length;
      const cx = w * x + px * opening,
        cy = h * y + py * opening;
      const size = ((Math.hypot(Math.sin(t) * radX, Math.cos(t) * radY) * TAU) / count) * perspective;
      positions.push({ cx, cy, dx, dy, depth, size, index: i });
    }
    positions.sort((a, b) => a.depth - b.depth);
    ctx.save();
    ctx.lineCap = 'butt';
    const accent = ink ? '#11140b' : '#bbff3d';
    const base = ink ? '#151610' : '#dededc';
    for (const p of positions) {
      const { cx, cy, dx, dy, depth, size, index } = p;
      if (cx < -wide * 0.25 || cx > w + wide * 0.25 || cy < -wide * 0.25 || cy > h + wide * 0.25) continue;
      const rel = (index / count - start + 1) % 1;
      const lit = rel < 0.145 || (rel > 0.53 && rel < 0.57);
      const shade = 0.36 + 0.32 * (depth + 1);
      const alpha = Math.min(1, (lit ? 1.2 : 0.76) * shade) * (print ? 0.48 : 1);
      function stroke(from, to, weight, color, opacity) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * from, cy + dy * from);
        ctx.lineTo(cx + dx * to, cy + dy * to);
        ctx.strokeStyle = color;
        ctx.globalAlpha = opacity;
        ctx.lineWidth = Math.max(0.5, size * weight);
        ctx.stroke();
      }
      stroke(-0.09, 1.16, 0.105, lit ? accent : base, alpha * 0.65);
      stroke(0, 0.72, 0.68, lit ? accent : base, alpha);
      stroke(0.72, 0.8, 0.68, lit ? accent : base, alpha * 0.45);
      stroke(-0.28, -0.22, 0.5, base, alpha * 0.48);
    }
    ctx.restore();
  }

  function start(canvas, reel, sections, reduced) {
    const ctx = canvas.getContext('2d');
    let frame,
      w,
      h,
      last = 0,
      elapsed = 0,
      disposed = false;
    const opened = performance.now();
    function render(now) {
      frame = 0;
      if (document.hidden || disposed) return;
      if (last && !reduced.matches) elapsed += Math.min(64, now - last) / 1000;
      last = now;
      const page = Math.min(shots.length - 1, Math.max(0, reel.scrollTop / (reel.clientHeight || 1)));
      const index = Math.floor(page);
      const next = shots[Math.min(index + 1, shots.length - 1)];
      const current = shots[index].map((a, i) => a + (next[i] - a) * (page - index));
      const progress = reduced.matches ? 1 : Math.min(1, (now - opened) / 1100);
      const spread = 0.22 + 0.78 * (1 - Math.pow(1 - progress, 3));
      ctx.clearRect(0, 0, w, h);
      const scene = sections[Math.round(page)];
      const ink = scene.matches('.return,.rank,.token,.stops');
      band(ctx, w, h, current, elapsed, ink, spread);
      if (!reduced.matches) invalidate();
    }
    function invalidate() {
      if (!frame && !disposed && !document.hidden) frame = requestAnimationFrame(render);
    }
    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      invalidate();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    reduced.addEventListener('change', invalidate);
    document.addEventListener('visibilitychange', invalidate);
    reel.addEventListener('scroll', invalidate);
    resize();
    return {
      invalidate,
      trace,
      stop() {
        disposed = true;
        observer.disconnect();
        cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange', invalidate);
        reel.removeEventListener('scroll', invalidate);
        reduced.removeEventListener('change', invalidate);
      },
    };
  }

  function trace(canvas, trade, fraction) {
    const prices = window.FTSolanaPools[trade.symbol].candles
      .slice(trade.start, trade.end + 1)
      .map((row) => row[3]);
    const min = Math.min(...prices),
      range = Math.max(...prices) - min || 1;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.lineWidth = 2;
    c.lineJoin = 'round';
    c.strokeStyle = '#bbff3d';
    c.beginPath();
    const last = Math.floor((prices.length - 1) * fraction);
    let x, y;
    for (let i = 0; i <= last; i++) {
      x = 6 + ((w - 12) * i) / (prices.length - 1);
      y = h - 8 - ((h - 16) * (prices[i] - min)) / range;
      c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = '#bbff3d';
    c.beginPath();
    c.arc(x, y, 5, 0, TAU);
    c.fill();
  }
  return {
    start,
    print: (ctx, w, h) => band(ctx, w, h, [-0.22, 0.58, 0.5, 0.5, 0.06, 0.65, 0.71], 0, false, 1, true),
  };
})();
