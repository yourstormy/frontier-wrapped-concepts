// One scroll-linked camera. Each chapter composes its own market geometry.
// Distances in the plotters are CSS pixels relative to the centre of the viewport.
window.FTStoryArt = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const { sin, cos, PI, abs, min, max, sqrt, pow } = Math;
  const clamp = (x) => max(0, min(1, x));
  const smooth = (x) => x * x * (3 - 2 * x);
  const { travel: move, ramp, settle, follower } = window.FTMotion;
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
    return (ctx, w, h, t, focus, zoomIn, opening, opacity, landingArc = null) => {
      const { turn } = focus.input;
      const thin = w < h;
      const baseScale = orbit.lens(w, h);
      // Rotate the series around one plumb axis. The pitch changes only
      // on the controlled push in from the overview to the winning trade.
      const pitch = ring ? mix(thin ? 0.94 : 0.65, thin ? 0.71 : 0.5, zoomIn) : 1.412;
      const yaw = turn + sin(0.21 * t) * (0.115 - 0.064 * zoomIn);
      rotation.set(pitch, center + yaw, 0, 'ZXY');
      orbit.view.setFromEuler(rotation);
      const size = ring
        ? thin
          ? min(w * 0.84, h * 0.452)
          : min(w * 0.45, h * 0.614)
        : thin
          ? min(w * 0.79, h * 0.35)
          : min(w * 0.456, h * 0.474);
      const zoom =
        (size / baseScale) * (1 + zoomIn * (ring ? (thin ? 0.21 : 0.52) : 0.2)) * (1.28 - 0.28 * opening);
      const over = zoomIn > 0.75 && focus.day != null ? start + focus.day : -1;
      ctx.save();
      ctx.translate(-w / 2, -h / 2);
      orbit.draw(ctx, w, h, {
        zoom,
        launch: opening < 1 ? { progress: opening, span: focus.scanWidth, y: focus.scanY } : null,
        landingArc,
        panX: 0,
        panY: focus.preview === 'winner' ? -0.44 : thin ? 0.01 - 0.053 * zoomIn : -0.035 - zoomIn * 0.133,
        flat: 0,
        from: start,
        to: end,
        head: end,
        lightProgress: focus.lightProgress,
        over,
        story: true,
        titleInset: focus.footerInset,
        preview: focus.preview,
        opacity: opacity * (thin ? 0.9 : 1),
      });
      ctx.restore();
    };
  }

  // Each sector occupies its exact fraction of the turn. The opening
  // between sectors is cut inside it, so small venues keep their place.
  function venueDial(ctx, w, h, report, focus, opacity, bridge = {}) {
    const still = !focus.studio;
    const beside = !still && w > h && h <= 540;
    const compact = w <= h || beside;
    const cx = beside ? w * 0.224 * (1 - (bridge.dive || 0)) : 0;
    const radius = still
      ? min(w, h) * 0.445
      : beside
        ? min(w * 0.194, h * 0.326)
        : compact
          ? min(w * 0.432, (h / 2 - max(112, h * 0.12)) / 1.12)
          : min(w * 0.442, h * 0.79);
    const squash = still
      ? 0.79 + (focus.input.hover || 0) * (focus.input.py || 0) * 0.28
      : compact
        ? 1
        : min(0.85, (h / 2 - max(42, h * 0.08)) / radius / 1.15);
    const morph = bridge.morph ?? 0;
    const r = radius * (bridge.size ?? 1);
    const cy = still || compact ? 0 : radius * squash * 0.045;
    const facing = focus.input.turn - PI * 0.72;
    const target = (compact ? 0 : -PI * 0.5) - (PI * report.venues[0][1]) / report.volume;
    const delta = target - facing;
    const axis = facing + Math.atan2(sin(delta), cos(delta)) * glide(0, 0.48, morph);
    const at = (u, d, y = 0) => {
      const a = axis + TAU * u;
      return [cx + r * d * sin(a), cy - r * (d * cos(a) * squash + y)];
    };
    const winding = bridge.candles && bridge.amount < 1;
    const marks = glide(0.67, 0.99, bridge.amount ?? 1) * (1 - glide(0, 0.32, morph));
    const split = glide(0.42, 0.69, bridge.amount ?? 1);
    if (!opacity) return;
    const rows = report.venues;
    const links = focus.links ?? focus.studio?.book.links ?? window.FTPlates.venueLinks(report);
    const detail = glide(0.5, 0.97, bridge.amount ?? 1) * (1 - glide(0, 0.55, morph));
    const clock = focus.time ?? 0;
    const disks = morph ? window.FTPlates.bubbleLayout(w, h, links, false, focus.insets) : null;
    if (focus.studio && !winding && !bridge.size && !morph) {
      focus.studio.venueAt = (x, y) => {
        const dx = (w * x - cx) / r,
          dy = (cy - h * y) / (r * squash);
        const distance = Math.hypot(dx, dy);
        if (distance < 0.69 || distance > 1.13) return -1;
        const u = (Math.atan2(dx, dy) - axis) / TAU;
        let v = (u - Math.floor(u)) * report.volume;
        return rows.findIndex(([, amount]) => (v -= amount) <= 0);
      };
    }
    ctx.save();
    const ribOpacity = opacity * glide(0, 0.29, split);
    const polygon = (points, color, alpha) => {
      ctx.globalAlpha = alpha * ribOpacity;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const p of points) ctx.lineTo(...p);
      ctx.closePath();
      ctx.fill();
    };
    const rule = (p, q, alpha, width = 1) => {
      if (!marks) return;
      ctx.globalAlpha = alpha * opacity * marks;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(...p);
      ctx.lineTo(...q);
      ctx.stroke();
    };
    const count = still ? 156 : compact ? 200 : 360;
    const ribs = [];
    const trades = [];
    let cursor = 0;
    rows.forEach(([, amount], i) => {
      const part = amount / report.volume;
      const n = max(1, Math.round(count * part));
      const active = focus.shares?.[i] ?? Number(i === focus.venue);
      const { profile } = links[i];
      // The length of a sector always measures its share. Its elevation
      // follows the trades within it, in order of entry.
      const elevation = squash * (0.035 + 0.043 * active);
      const grey = mix([220, 169, 104][i % 3], i === 2 ? 176 : 220, morph);
      const rgb = [187, 255, 61].map((v) => Math.round(mix(grey, v, active)));
      const color = 'rgb(' + rgb.join(',') + ')';
      const gap = min(0.0045, part * 0.08);
      const step = (part - gap * 2) / n;
      const mid = cursor + part * 0.5;
      // The ribs of one sector fan out around its own midpoint. The
      // endpoints stay registered to the exact, area-scaled bubble.
      const disk = disks?.[i];
      const fan = glide(0.24, 0.81, morph);
      const fill = glide(0.43 + i * 0.035, 0.89 + i * 0.035, morph);
      const spread = mix(1, 1 / (part - 2 * gap), fan);
      // First move the midpoints clear of one another, then wind each
      // sector. Contract around the outer edge to keep the fans separate.
      const separate = glide(0.17, 0.81, morph);
      const curl = glide(0.16, 0.63, morph);
      const radiusTo = disk?.r ?? r;
      const radial = mix(r, radiusTo, curl) * (1 - (i ? 0.21 : 0.16) * sin(PI * separate));
      const offset = mix(r, radiusTo, separate) - radial;
      const bearing = axis + TAU * mid;
      const aspect = mix(squash, 1, separate);
      const project = !disk
        ? at
        : (u, d, e = 0) => {
            const theta = axis + TAU * (mid + (u - mid) * spread);
            const dist = d * radial;
            return [
              mix(cx, disk.x - w / 2, separate) + offset * sin(bearing) + dist * sin(theta),
              mix(cy, disk.y - h / 2, separate) -
                aspect * (offset * cos(bearing) + dist * cos(theta)) -
                r * e * (1 - morph),
            ];
          };
      const measure = (k) => profile[min(profile.length - 1, Math.floor(k * profile.length))] || 0;
      for (let k = 0; k < n; k++) {
        const a = cursor + gap + k * step,
          b = a + step * 0.76;
        const weight = measure((k + 0.5) / n);
        const height = elevation + squash * weight * 0.044 * detail;
        const d = (0.806 - 0.044 * active) * (1 - fill);
        const y = project(a, 1)[1];
        ribs.push({
          a,
          b: b + step * 0.27 * fill,
          d,
          y,
          elevation: height,
          color,
          rgb,
          weight,
          active,
          project,
        });
      }
      profile.forEach((weight, k) => {
        const u = cursor + gap + ((k + 0.5) * (part - gap * 2)) / profile.length;
        trades.push({ u, weight, active, color });
      });
      rule(at(cursor, 0.774), at(cursor, 1.104), 0.45);
      cursor += part;
    });
    if (winding) {
      // Unwrap at the far edge of the dial. Each price candle owns one
      // contiguous group of ribs, even after the user has rotated the ring.
      const fold = glide(0, 0.42, bridge.amount);
      const span = mix(0.38, 1, glide(0.28, 0.96, bridge.amount));
      const bars = bridge.candles;
      const seam = -axis / TAU;
      const wind = (u) => seam + 0.5 + (u - seam - 0.5) * span;
      for (const rib of ribs) {
        const offset = Math.floor((rib.a + rib.b) / 2 - seam);
        rib.a -= offset;
        rib.b -= offset;
      }
      ribs.sort((l, r) => r.a - l.a);
      const groups = [];
      for (let i = 0; i < bars.length; i++) {
        const start = Math.round((i * ribs.length) / bars.length);
        const end = Math.round(((i + 1) * ribs.length) / bars.length);
        const weight = (i + 0.5) / bars.length;
        const center = seam + 0.5 + (0.5 - weight) * span;
        const half = (span * 0.38) / bars.length;
        const rib = ribs[Math.floor((start + end) / 2)];
        if (split < 0.49) {
          const a = center - half,
            b = center + half,
            d = rib.d,
            e = rib.elevation;
          window.FTPlates.foldCandle(
            ctx,
            bars[i],
            fold,
            [at(b, d, e), at(a, d, e), at(a, 1, e), at(b, 1, e), at(a, 1), at(b, 1)],
            rib.rgb,
            1 - glide(0, 0.49, split),
          );
          if (!split) continue;
        }
        const left = (j) => center + half - (2 * half * (j - start)) / (end - start);
        for (let k = start; k < end; k++) {
          const child = ribs[k];
          const a = mix(left(k + 1), wind(child.a), split);
          const b = mix(left(k), wind(child.b), split);
          const rgb = rib.rgb.map((v, j) => Math.round(mix(v, child.rgb[j], split)));
          groups.push({
            a,
            b,
            y: at(a, 1)[1],
            d: mix(rib.d, child.d, split),
            elevation: mix(rib.elevation, child.elevation, split),
            weight: child.weight,
            active: child.active,
            color: 'rgb(' + rgb.join(',') + ')',
          });
        }
      }
      ribs.length = 0;
      ribs.push(...groups);
    }
    ribs.sort((a, b) => a.y - b.y);
    // A narrow channel separates the machined rim from the trade heads.
    // Interpolate the facets from the price strip before the engraving
    // comes into view. The back wall and the front wall face opposite ways.
    const light = clock * 0.54;
    for (const { a, b, d, elevation: e, color, weight, active, project = at } of ribs) {
      const angle = axis + a * TAU;
      const side = cos(angle);
      const glow = 0.5 + 0.5 * sin(angle - light);
      const lip = 1 - (0.095 - weight * 0.075 + 0.058 * max(0, side)) * detail;
      const D = project(a, d, e),
        A = project(a, lip, e),
        B = project(b, lip, e),
        C = project(b, d, e);
      const bottomA = project(a, lip),
        bottomB = project(b, lip);
      if (side > 0) polygon([C, D, project(a, d), project(b, d)], color, 0.27 + 0.19 * glow);
      else polygon([A, B, bottomB, bottomA], color, 0.32 + 0.23 * glow);
      if (sin(angle) > 0) polygon([B, C, project(b, d), bottomB], color, 0.17);
      else polygon([D, A, bottomA, project(a, d)], color, 0.21);
      const shine = 0.69 + 0.18 * glow + 0.13 * active;
      polygon([A, B, C, D], color, mix(1, shine, detail));
      if (detail > 0) {
        // Fine bevel and a continuous sub-track cut into the same extrusion.
        const crown = lip - 0.017 * detail;
        polygon([A, B, project(b, crown, e), project(a, crown, e)], '#fff', detail * (0.12 + glow * 0.4));
        polygon([D, C, project(b, d + 0.019, e), project(a, d + 0.019, e)], '#000', detail * 0.38);
        const rail = squash * (0.003 + max(0, side) * 0.042);
        polygon(
          [
            project(a, 1.027, rail),
            project(b, 1.027, rail),
            project(b, 1.009, rail),
            project(a, 1.009, rail),
          ],
          color,
          detail * (0.48 + active * 0.44),
        );
      }
    }
    if (marks) {
      // Keep the scale on the outside of the volume band.
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.052, r * 1.052 * squash, 0, 0, TAU);
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = '#fff';
      ctx.globalAlpha = marks * opacity * 0.28;
      ctx.stroke();
      for (let k = 0; k < count; k++) {
        const u = k / count;
        const major = k % (compact || still ? 5 : 10) === 0;
        rule(at(u, 1.052), at(u, major ? 1.114 : 1.075), major ? 0.78 : 0.32, major ? 1.05 : 0.77);
      }
      for (const { u, weight, color, active } of trades) {
        if (weight <= 0.26) continue;
        const peak = at(u, 1.06 + 0.052 * weight);
        const hot = 0.5 + 0.5 * cos(TAU * u - clock * 1.25);
        const shine = 0.36 + active * (0.32 + 0.32 * hot ** 8);
        ctx.fillStyle = color;
        ctx.globalAlpha = opacity * marks * shine;
        const size = compact || still ? 2.1 : 3.5;
        ctx.fillRect(peak[0] - size / 2, peak[1] - size / 2, size, size);
      }
    }
    ctx.restore();
  }

  function venueScene(ctx, w, h, report, focus, alpha, time, bridge = {}) {
    if (!focus.studio) return venueDial(ctx, w, h, report, focus, alpha, bridge);
    const { studio, views } = focus;
    const morph = (1 - glide(0, 0.48, bridge.dive || 0)) * views.bubbles;
    const reveal = glide(0.78, 0.998, morph);
    if (morph || bridge.size) studio.venueAt = null;
    if (reveal < 1)
      venueDial(ctx, w, h, report, focus, alpha * (1 - glide(0.92, 0.998, morph)), { ...bridge, morph });
    if (reveal > 0) {
      const pick = window.FTPlates.bubbles(ctx, w, h, studio.book.links, focus, reveal);
      if (focus.view === 'bubbles' && reveal > 0.82) studio.venueAt = pick;
    }
  }

  function scene(ctx, w, h, kind, time, report, focus, alpha) {
    if (kind === 'venues') venueScene(ctx, w, h, report, focus, alpha, time);
    else focus.studio.draw(ctx, w, h, kind, time, focus);
  }

  const glide = (a, b, t) => move((t - a) / (b - a));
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

  function drawStage(ctx, w, h, t, toolbars, report, focus, camera, from, to, phase, opening, inputs, i, j) {
    const first = tone(from),
      second = tone(to);
    const marketKind = (kind) => kind === 'intro' || kind === 'winner';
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
      // Follow the actual opening around the plate, also on a red replay.
      const edge = h <= 540 ? 10 : max(16, min(32, h * 0.0356));
      const { height, center } = charts.plateSize(w, h);
      const progress = amount;
      const margin = ((h - height) * progress * (2 - progress)) / 2 + center * progress;
      toolbars('night', 'grey', margin >= edge + 6 && progress > 0.46 ? 1 : 0, sheet);
    };
    const shot = (kind, index) => {
      if (kind === 'leverage') return multiplier();
      if (kind === 'recap') return;
      focus.input = inputs[index];
      if (marketKind(kind)) camera(ctx, w, h, t, focus, Number(kind === 'winner'), opening, 1);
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
      const q = move(phase, 0.27, 0.4);
      const level = (kind) => mix(Number(from === kind), Number(to === kind), q);
      const model = {};
      for (const key of Object.keys(inputs[i])) model[key] = mix(inputs[i][key], inputs[j][key], q);
      const delta = inputs[j].turn - inputs[i].turn;
      model.turn = inputs[i].turn + Math.atan2(sin(delta), cos(delta)) * q;
      focus.input = model;
      camera(ctx, w, h, t, focus, level('winner'), opening, 1);
      return;
    }
    if (from === 'winner' && to === 'style' && studio.canDrawPortrait()) {
      // Use the current yaw of the price cylinder to trace the portrait.
      const source = { band: 1 - glide(0.045, 0.4, phase) };
      focus.input = inputs[i];
      camera(
        ctx,
        w,
        h,
        t,
        focus,
        1 - 0.42 * glide(0, 0.56, phase),
        opening,
        1 - glide(0.18, 0.52, phase),
        source,
      );
      studio.portraitScan(ctx, w, h, t, focus, phase, source, inputs[j]);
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
      focus.input = inputs[j];
      const amount = clamp((phase - 0.018) / 0.96);
      if (!amount) return shot(from, i);
      if (amount === 1) {
        venueScene(ctx, w, h, report, focus, 1, t);
        return;
      }
      const flight = { amount, candles: [], mute: phase > 0.125 };
      charts.inside(ctx, w, h, book, inputs[i], t, 10, false, false, flight);
      if (focus.view === 'bubbles') charts.bubbles(ctx, w, h, book.links, focus, 1, flight);
      else venueDial(ctx, w, h, report, focus, 1, flight);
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
          venueScene(ctx, w, h, report, focus, 1 - glide(0.43, 0.735, q), t, {
            size: 1 + dive * 1.62,
            dive,
          });
        }
      }
      ctx.globalAlpha = 1;
      if (q > 0.125)
        studio.draw(ctx, w, h, 'token', t, { ...focus, input: { ...inputs[reverse ? i : j], bridge } });
      return;
    }
    if (from === 'volume' && to === 'rhythm') {
      const bridge = { q: phase };
      charts.volume(ctx, w, h, book, { ...inputs[i], bridge }, t, 10, false);
      const rows = [0.697, 0.35, 0.2, -0.05, -0.3, -0.55, -0.65];
      const unspool = {
        amount: glide(0.08, 0.7, phase),
        sweep: glide(0.51, 0.94, phase),
        opacity: glide(0.03, 0.24, phase),
        point: (i, a) => bridge.rim(a, rows[i]),
      };
      studio.draw(ctx, w, h, 'rhythm', t, { ...focus, input: { ...inputs[j], unspool } });
      return;
    }
    if (
      from === 'style' &&
      to === 'crates' &&
      studio.passage(ctx, w, h, t, focus, phase, inputs[i], inputs[j])
    )
      return;
    if (from === 'crates' && to === 'ranking') {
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
      const exit = { phase, season: report.season };
      const counter = mix(focus.counter, charts.leverageDuration, glide(0.004, 0.21, phase));
      const paperColor = charts.leverage(ctx, w, h, report.peakLeverage, counter, 1, false, exit);
      toolbars('lime', 'lime', 1, paperColor);
      return;
    }
    if (from === 'rank' && to === 'recap') {
      const reveal = 1 - glide(0.1, 0.64, phase);
      paper(reveal > 0 ? 'lime' : 'night');
      const { height } = charts.rankPlateSize(w, h);
      const margin = (h - height) * reveal * 0.5;
      const edge = max(16, min(32, h * 0.0356));
      toolbars('night', 'lime', margin > edge + 18 ? 1 : 0);
      charts.standings(ctx, w, h, report.season, reveal);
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
      const edge = h <= 540 ? 10 : max(16, min(32, h * 0.0356));
      stage.dataset.top = (1 - travel) * h > edge + 20 ? before : after;
      stage.dataset.bottom = travel * h < edge + 20 ? before : after;
    }
  }

  const inputState = () => ({ turn: 0, hover: 0, px: 0, py: 0, hit: 0, age: 0, velocity: 0, tapped: false });
  // Use the same light response on the full canvas and its cropped preview.
  // Keep the last pointer position during release so the object does not
  // change direction while returning to rest.
  function pointerMotion() {
    const strength = follower(),
      x = follower(),
      y = follower();
    return (input, point, dt, instant) => {
      const start = !input.hover;
      input.hover = strength(input.hover, Number(!!point), dt, 21, instant);
      if (!point) return;
      input.px = x(input.px, point.px, dt, 30, instant || start);
      input.py = y(input.py, point.py, dt, 30, instant || start);
    };
  }
  function winningSeries({ symbol, start, end }) {
    const rows = pools[symbol].candles.slice(start, end + 1);
    const low = min(...rows.map((row) => row[2]));
    return { rows, low, symbol, start, range: max(...rows.map((row) => row[1])) - low || 1 };
  }
  const initialFocus = (report) => ({
    shares: report.venues.map((_, i) => Number(i === 0)),
    series: winningSeries(report.top),
    day: null,
    venue: 0,
    view: 'ring',
    views: { bubbles: 0 },
    lanes: [1, 0, 0, 0, 0],
    input: inputState(),
  });

  function start(canvas, reel, sections, reduced, report, onChapter, studio, scanLine, onLeverage) {
    const camera = marketCamera(
      report,
      document.getElementById('ft-market-replay').dataset.geometry !== 'helix',
    );
    const ctx = canvas.getContext('2d', { alpha: false });
    const toolbars = toolbarColors(reel.parentElement);
    const focus = initialFocus(report);
    focus.studio = studio;
    const venuePanel = reel.querySelector('.venues');
    const view = venuePanel.dataset.view;
    if (view && view !== 'ring') {
      focus.view = view;
      focus.views[view] = 1;
    }
    focus.scanWidth = scanLine.width;
    focus.scanY = scanLine.top + scanLine.height / 2;
    const plot = pricePlot(reel.querySelector('.trade-trace'), focus.series.rows);
    const controller = new AbortController();
    const { signal } = controller;
    const inputs = sections.map(inputState);
    const portrait = sections.findIndex((s) => s.dataset.kind === 'style');
    const token = sections.findIndex((s) => s.dataset.kind === 'token');
    const resetOnExit = [portrait, token].filter((k) => k >= 0);
    const handoff = sections[portrait + 1]?.dataset.kind === 'crates' ? portrait : -1;
    const ranking = sections.findIndex((s) => s.dataset.kind === 'ranking');
    const rankingList = sections[ranking].querySelector('.story-content');
    const readouts = ['return', 'volume'].map((kind) => {
      const index = sections.findIndex((s) => s.dataset.kind === kind);
      return { input: inputs[index], content: sections[index].querySelector('.story-content') };
    });
    const header = reel.parentElement.querySelector('.story-top');
    const chapters = reel.parentElement.querySelector('.chapter-rail');
    const followInputs = inputs.map(pointerMotion);
    const laneMotion = focus.lanes.map(follower);
    const shareMotion = focus.shares.map(follower);
    let viewPhase = focus.views.bubbles;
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
        if (input.hover === 0) {
          input.px = target.px;
          input.py = target.py;
        }
        invalidate();
      },
      { signal },
    );
    reel.addEventListener(
      'pointermove',
      (e) => {
        if (!e.isPrimary || (e.pointerType === 'touch' && (!drag || swipe?.vertical))) return;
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
          const fixed = stops[active].kind === 'venues' && focus.view !== 'ring';
          if (!fixed && !drag.turned && abs(dx) > 6 && abs(dx) > abs(dy)) {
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
          input.tapped = !reduced.matches;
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
    function advance(index, dt, pointer) {
      const input = inputs[index];
      followInputs[index](input, pointer, dt, reduced.matches);
      if (reduced.matches) {
        input.velocity = 0;
        input.hit = 0;
      }
      if (!drag) {
        const coast = Math.exp(-dt * 5.6);
        input.turn += (input.velocity * (1 - coast)) / 5.6;
        input.velocity *= coast;
      }
      input.age += dt;
      if (reduced.matches) input.tapped = false;
      if (input.tapped) input.hit = settle(input.age / 0.145);
    }
    const copy = sections.map((s) => s.firstElementChild);
    const shareButton = reel.parentElement.querySelector('.story-share');
    const dialogs = [...reel.parentElement.querySelectorAll('dialog')];
    const dialogOpen = () => dialogs.some((dialog) => dialog.open);
    const strip = reel.querySelector('.highlights');
    const gallery = [...strip.children];
    const scrollbar = reel.querySelector('.highlight-scrollbar');
    const thumb = scrollbar.firstElementChild;
    let stripWidth = 0, overflow = 0;
    // One viewport of horizontal travel moves the thumb by its own width.
    // Clamp native bounce without altering the scroll position or momentum.
    function positionThumb() {
      if (!overflow) return;
      const offset = max(0, min(overflow, strip.scrollLeft));
      thumb.style.transform = 'translateX(' + (100 * offset) / stripWidth + '%)';
    }
    strip.addEventListener('scroll', positionThumb, { passive: true, signal });
    const previews = highlightPreviews(gallery, report, studio, camera, reduced, signal, invalidate);
    let growth = -1;
    // Offset a card by its position in the grid, independent of DOM order.
    function revealGallery(progress) {
      for (const tile of gallery) {
        const delay = Number(tile.dataset.delay);
        const show = reduced.matches ? Number(progress >= 0.5) : settle((progress - 0.44 - delay) / 0.39);
        tile.style.opacity = String(show);
        tile.style.transform = show === 1 ? '' : 'translate3d(0,' + (1 - show) * 22 + 'px,0)';
      }
    }
    let previousScroll = -1,
      layoutChanged = true,
      scrub = null,
      travel = null;
    const jumpDuration = 880;
    const leverageEnd = window.FTPlates.leverageDuration;
    let pendingCount = false;
    focus.counter = 0;

    function interrupt() {
      reel.classList.remove('travelling');
      scrub = null;
      travel = null;
      shortcut = null;
    }

    // Keyboard commands can be repeated deliberately. A wheel stroke gets
    // just the first stop ahead of the current position, never a queued step.
    function nextStop(y, direction) {
      return direction > 0
        ? stops.findIndex((stop) => stop.top > y + 0.5)
        : stops.findLastIndex((stop) => stop.top < y - 0.5);
    }
    function stepBy(direction, pending = travel?.to) {
      if (!stops.length) return;
      const y = max(0, min(stops[stops.length - 1].top, reel.scrollTop));
      const ahead = nextStop(y, direction);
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
    // Classify each stroke independently. Pixel values alone cannot tell
    // a high-resolution wheel from a straight two-finger swipe.
    function precisionStream(step, event, size, gap) {
      if (event.deltaX || event.momentum) return true;
      const elapsed = event.timeStamp - step.started;
      if (abs(size - step.size) > 0.01) step.changes++;
      step.size = size;
      step.samples++;
      // A short, evenly spaced run with varying speed is characteristic
      // of a trackpad. Require more evidence after a discrete wheel tick.
      const fine = event.wheelDeltaY && abs(event.wheelDeltaY + event.deltaY * 3) < 1;
      const threshold = fine ? 48 : step.afterWheel ? 240 : 80;
      return (
        gap < 34 &&
        elapsed <= (step.samples - 1) * 24 &&
        elapsed >= threshold &&
        step.samples >= 5 &&
        (step.changes >= 3 || elapsed >= 240)
      );
    }
    let lastWheel = -Infinity,
      lastDetent = -Infinity,
      previousDelta = 0,
      peak = 0,
      wheelDirection = 0;

    function wheelStep(direction, to = nearestStop(reel.scrollTop) + direction) {
      lastDetent = lastWheel;
      wheelDirection = direction;
      if (!stops[to]) {
        if (scrub) interrupt();
        return;
      }
      if (travel?.to !== to) go(to - direction, to, true);
    }

    function wheel(e) {
      if (e.target.closest?.('.ft-mix')) return;
      const mode = e.deltaMode;
      const dy = e.deltaY;
      if (e.ctrlKey || e.metaKey || !dy || !stops.length || dialogOpen()) return;
      if (abs(e.deltaX) > abs(dy) && e.target.closest?.('.highlights')) return;
      if (e.cancelable) e.preventDefault();
      const size = abs(dy);
      if (abs(e.deltaX) > size) return;
      const direction = Math.sign(dy);
      const gap = e.timeStamp - lastWheel;
      const reverse = dy * previousDelta < 0;
      // Momentum can finish an existing swipe, never start another one.
      if (e.momentum && !scrub) return;
      const pause = gap > gestureGap && !e.momentum;
      const renewed = abs(previousDelta) < peak * 0.5 && size > max(2, abs(previousDelta));
      const fresh = pause || reverse || renewed;
      lastWheel = e.timeStamp;
      previousDelta = dy;
      peak = fresh ? size : max(peak, size);

      // Keep the whole burst on one destination, even with acceleration,
      // coalesced events or momentum after the animation has finished.
      if (wheelDirection) {
        if (direction === wheelDirection && (travel || gap < 180)) return;
        // Even before the first frame, reversing goes back to the departure.
        if (travel && reverse) return wheelStep(direction, travel.to + direction);
        wheelDirection = 0;
      }
      const now = performance.now();
      const first = (pause || reverse) && (!scrub || gap > 180);
      const wheelDelta = abs(e.wheelDeltaY || 0);
      const notch = wheelDelta > 0 && wheelDelta % 120 === 0 && wheelDelta !== size * 3;
      if (mode !== 0 || reduced.matches || (first && notch && !e.deltaX)) return wheelStep(direction);
      if (e.deltaX || e.momentum) lastDetent = -Infinity;
      if (!scrub && !fresh) return;

      // Start moving immediately. Keep the adjacent stop reserved until
      // the samples identify a swipe, then stay in precision mode for it.
      if (scrub?.step) {
        if (reverse || precisionStream(scrub.step, e, size, gap)) {
          scrub.step = null;
          lastDetent = -Infinity;
        } else if (gap >= 34 && scrub.step.samples <= 3) return wheelStep(direction, scrub.step.to);
      }
      // Only ignore the tail of a fast flick already headed to its stop.
      // Small deltas during a slow drag still count, even after a faster push.
      if (scrub && peak >= max(32, h * 0.05) && size <= 2) {
        const stop = stops[nearestStop(scrub.target)].top;
        if ((stop - scrub.target) * dy >= 0) return;
      }
      if (!scrub || pause) {
        const position = scrub?.position ?? reel.scrollTop;
        const anchor = nearestStop(position);
        const velocity = scrub?.velocity ?? (travel?.velocity ?? 0) * 1000;
        travel = null;
        shortcut = null;
        reel.classList.add('travelling');
        scrub = {
          position,
          velocity,
          step:
            first && !e.deltaX && stops[anchor + direction]
              ? {
                  direction,
                  to: anchor + direction,
                  started: e.timeStamp,
                  afterWheel: e.timeStamp - lastDetent < 3000,
                  size,
                  samples: 1,
                  changes: 0,
                }
              : null,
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
      const dest = stops[s.step?.to ?? nearestStop(s.target)].top;
      const remaining = abs(dest - s.target);
      // A short stroke continues from the current velocity. A full swipe
      // is already headed there and keeps its existing spring and timing.
      if (s.step && remaining > 0 && now - s.last >= 42) {
        wheelStep(s.step.direction, s.step.to);
        return s.position;
      }
      // Leave room to brake before reversing. A forward snap keeps the
      // finger's momentum and the same timing as a completed swipe.
      const returning = (dest - s.target) * previousDelta < 0;
      const distance = remaining / h;
      const duration = returning ? 320 + 840 * distance : 220 + 700 * distance;
      const release = s.step ? 0 : clamp((now - s.last - s.interval) / duration);
      let goal = mix(s.target, dest, returning ? smooth(release) : release * (2 - release));
      // When another sample arrives during a forward snap, the visible
      // position can lead the raw target. Never chase that target backwards.
      if (!returning && s.velocity * previousDelta >= 0 && (goal - s.position) * (dest - s.position) < 0)
        goal = s.position;

      // Critically damped motion in CSS pixels. Limit the distance driving
      // the spring so a large or coalesced wheel event cannot jump a screen.
      const rate = 28;
      let speed = 1.8;
      if (handoff >= 0) {
        // Ease into the camera move before the hand appears. The fingers
        // stay on the latch from 55% to 63%, then the cases settle.
        const start = stops[handoff].top;
        const span = stops[handoff + 1].top - start;
        const progress = (s.position + s.velocity / (2 * rate) - start) / max(1, span);
        const crossing = glide(0, 0.25, progress) * (1 - glide(0.74, 1, progress));
        const contact = 1 - glide(0.04, 0.2, abs(progress - 0.59));
        speed = mix(speed, 0.82, crossing) - 0.31 * contact;
      }
      const limit = (2 * speed * h) / rate;
      const error = max(-limit, min(limit, goal - s.position));
      const decay = Math.exp(-rate * dt);
      const drift = (s.velocity - rate * error) * dt;
      s.position = max(s.low, min(s.high, s.position + error + (drift - error) * decay));
      s.velocity = (s.velocity - rate * drift) * decay;

      const done = (release === 1 || remaining === 0) && abs(s.position - dest) < 0.35;
      // Keep fractional motion for the canvas even if scrollTop rounds to pixels.
      const y = reduced.matches || done ? dest : s.position;
      reel.scrollTop = y;
      if (reduced.matches || done) {
        if (s.step) wheelDirection = s.step.direction;
        interrupt();
      }
      return y;
    }
    // The chapter under a stationary pointer can become inert mid-gesture.
    // Listen for the lifetime of the full-screen recap, including its toolbars.
    window.addEventListener('wheel', wheel, { signal, capture: true, passive: false });
    // One axis owner per gesture. Native inertia followed by a second
    // scripted snap could move the copy backwards while the chart advanced.
    let swipe = null;
    const passive = { signal, passive: true };
    reel.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) return releaseSwipe(e);
        const finger = e.touches[0];
        swipe = { x: finger.clientX, y: finger.clientY, time: e.timeStamp, velocity: 0 };
      },
      passive,
    );
    reel.addEventListener(
      'touchmove',
      (e) => {
        if (!swipe || !stops.length) return;
        const finger = e.touches[0];
        const dx = abs(finger.clientX - swipe.x);
        const dy = swipe.y - finger.clientY;
        if (!swipe.vertical) {
          if (max(dx, abs(dy)) < 6) return;
          if (dx >= abs(dy) || drag?.turned) {
            swipe = null;
            return;
          }
          const origin = travel?.position ?? scrub?.position ?? reel.scrollTop;
          const anchor = nearestStop(origin);
          swipe.vertical = true;
          swipe.follow = follower();
          swipe.drawn = origin;
          swipe.origin = origin;
          swipe.anchor = anchor;
          swipe.last = origin;
          swipe.low = stops[max(0, anchor - 1)].top;
          swipe.high = stops[min(stops.length - 1, anchor + 1)].top;
          clearPointer();
          travel = scrub = shortcut = null;
          reel.classList.add('travelling');
        }
        if (e.cancelable) e.preventDefault();
        const position = max(swipe.low, min(swipe.high, swipe.origin + dy));
        const ms = max(8, e.timeStamp - swipe.time);
        swipe.velocity = mix(swipe.velocity, (position - swipe.last) / ms, min(1, ms / 45));
        swipe.last = position;
        swipe.time = e.timeStamp;
        invalidate();
      },
      { signal, passive: false },
    );
    function releaseSwipe(e) {
      const gesture = swipe;
      swipe = null;
      if (!gesture?.vertical) return;
      const { anchor, last, origin } = gesture;
      const velocity = e.type === 'touchend' && e.timeStamp - gesture.time < 96 ? gesture.velocity : 0;
      const delta = last - origin;
      const flick = abs(delta) > 30 && delta * velocity > 0 && abs(velocity) > 0.28;
      const dir = Math.sign(delta);
      let to = nearestStop(last);
      if (flick || abs(delta) > min(120, h * 0.16)) {
        // On reversal the original stop can still be ahead of the finger.
        // Don't skip past it into the chapter before the one we just left.
        const ahead = (stops[anchor].top - origin) * dir > h * 0.06;
        if (to === anchor && !ahead && stops[anchor + dir]) to = anchor + dir;
      }
      // Start from the last drawn frame, even on a coalesced quick flick.
      const position = gesture.drawn;
      if (abs(stops[to].top - position) < 0.5) {
        reel.scrollTop = stops[to].top;
        interrupt();
        invalidate();
      } else {
        go(anchor, to, true, { position, velocity });
      }
    }
    reel.addEventListener('touchend', releaseSwipe, passive);
    reel.addEventListener('touchcancel', releaseSwipe, passive);
    function visualScroll(now, dt) {
      if (swipe?.vertical) {
        // Interpolate sparse touch samples on the same clock as the canvas.
        swipe.drawn = swipe.follow(swipe.drawn, swipe.last, dt, 54, reduced.matches);
        reel.scrollTop = swipe.drawn;
        return swipe.drawn;
      }
      if (scrub) return followWheel(now, dt);
      if (!travel) return max(0, reel.scrollTop);
      const { origin, dest, duration, start, entry } = travel;
      const u = reduced.matches ? 1 : clamp((now - start) / duration);
      // Ease at the edges, keeping a steady speed through the morph. Match
      // the current velocity on a second push instead of restarting the ease.
      const rise = 0.24,
        fall = 0.29;
      const speed = ((dest - origin) / duration - (entry * rise) / 2) / (1 - (rise + fall) / 2);
      const a = min(1, u / rise);
      const b = max(0, (u - 1 + fall) / fall);
      const offset =
        entry * rise * a + (speed - entry) * rise * ramp(a) + speed * (max(0, u - rise) - fall * ramp(b));
      travel.velocity = mix(entry, speed, smooth(a)) - speed * smooth(b);
      // Keep subpixel precision at either end, including on 1x displays.
      const y = u === 1 ? dest : origin + duration * offset;
      travel.position = reel.scrollTop = y;
      if (u === 1) interrupt();
      return max(0, y);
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
        if (stops[k].kind === 'recap') {
          node.style.transform = '';
          node.style.opacity = String(
            reduced.matches ? Number(distance <= 0.5) : glide(0.41, 0.78, 1 - distance),
          );
          revealGallery(1 - distance);
          continue;
        }
        const isRank = stops[k].kind === 'rank';
        if (!reduced.matches && isRank && stops[i].kind === 'leverage') {
          const reveal = glide(w <= h ? 0.46 : 0.36, 0.84, phase);
          const { shift } = window.FTPlates.rankPlateSize(w, h, phase);
          node.style.opacity = String(reveal);
          node.style.transform = reveal && shift ? 'translateY(' + shift + 'px)' : '';
          continue;
        }
        const reach = stops[i].kind === 'crates' || (stops[i].kind === 'style' && stops[j].kind === 'crates');
        const opacity = reduced.matches
          ? Number(distance <= 0.5)
          : 1 -
            glide(reach ? 0.018 : 0.075, reach ? (k === i ? 0.201 : 0.277) : isRank ? 0.32 : 0.46, distance);
        const switching = stops[k].kind === 'venues' && viewPhase > 0 && viewPhase < 1;
        const exposure = switching ? 1 - glide(0, 0.26, viewPhase) + glide(0.65, 1, viewPhase) : 1;
        const offset =
          (k === i ? -1 : 1) * distance * min(114, h * 0.13) + (viewPhase < 0.5 ? -16 : 10) * (1 - exposure);
        node.style.transform = !isRank && offset && opacity ? 'translate3d(0,' + offset + 'px,0)' : '';
        node.style.opacity = String(opacity * exposure);
      }
    }

    function render(now) {
      frame = 0;
      if (document.hidden || signal.aborted || !w || !h || dialogOpen()) return;
      const dt = !last || reduced.matches ? 0 : min(64, now - last) / 1000;
      last = now;
      elapsed += dt;
      focus.time = elapsed;
      for (let i = 0; i < 5; i++) {
        const goal = Number(i === selected);
        focus.lanes[i] = laneMotion[i](focus.lanes[i], goal, dt, 16, reduced.matches);
      }

      focus.shares.forEach((v, i) => {
        const goal = Number(i === focus.venue);
        focus.shares[i] = shareMotion[i](v, goal, dt, 17, reduced.matches);
      });
      const previousView = viewPhase;
      const openingBubbles = focus.view === 'bubbles';
      viewPhase = reduced.matches
        ? Number(openingBubbles)
        : clamp(viewPhase + (openingBubbles ? dt : -dt) / 0.88);
      focus.views.bubbles = move(viewPhase, 0.22, 0.25);
      // Switch the layout inside the invisible part of the same motion.
      // Rapid reversals follow the current phase without a second timer.
      const viewChanged = viewPhase !== previousView;
      if (viewChanged) {
        const layout = viewPhase >= 0.5 ? 'bubbles' : 'ring';
        if (venuePanel.dataset.view !== layout) venuePanel.dataset.view = layout;
      }
      const y = visualScroll(now, dt);
      // WebKit can clamp scrollTop before ResizeObserver reports a rotation.
      // Remap the last position before a shorter viewport changes chapters.
      if (y !== previousScroll && !travel && !scrub && !swipe && canvas.clientHeight !== h) {
        resize();
        return;
      }
      let i = max(
          0,
          stops.findLastIndex((s) => s.top <= y),
        ),
        j = min(i + 1, stops.length - 1);
      // Brief holds for reading, with no changes to scrollTop on release.
      const fraction = i === j ? 0 : (y - stops[i].top) / max(1, stops[j].top - stops[i].top);
      let phase = clamp((fraction - 0.014) / 0.972);
      // Give the approach and contact more of this chapter's scroll range.
      // Use the same curve under the finger and after release so a reversal
      // retraces the hand's path without a jump at the latch.
      if (i === handoff && phase > 0 && phase < 1) {
        const d = phase - 0.575;
        phase += 0.019 * sin(TAU * phase) - 0.28 * d * Math.exp(-((d / 0.11) ** 2));
      }
      // Keep chapter inputs, animations and UI on the same side of the midpoint.
      const chapter = phase < 0.48 ? i : phase > 0.52 ? j : active === j ? j : i;
      if (layoutChanged || y !== previousScroll || viewChanged) {
        layoutChanged = false;
        positionCopy(i, j, reduced.matches ? Math.round(phase) : phase);
        onChapter(chapter);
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
          phase = clamp((now - shortcut.start) / jumpDuration);
          if (phase === 1) shortcut = null;
        }
      }
      if (reduced.matches) phase = Math.round(phase);
      const index = shortcut ? (phase < 0.5 ? i : j) : chapter;
      // Start the sound and the counter together after the ruler arrives,
      // including reverse navigation and direct jumps from Highlights.
      if (reduced.matches) {
        focus.counter = leverageEnd;
        if (index !== active && stops[index].kind === 'leverage') onLeverage?.();
      } else if (stops[index].kind === 'leverage') {
        if (index !== active) {
          pendingCount = true;
          focus.counter = stops[active].kind === 'rank' ? leverageEnd : 0;
        }
        if (pendingCount && !shortcut && (i === index ? phase < .015 : phase > .86)) {
          pendingCount = false;
          focus.counter = 0;
          onLeverage?.();
        }
        if (!pendingCount && !shortcut && (i === index || phase > .86))
          focus.counter = min(leverageEnd, focus.counter + dt);
      } else if (stops[index].kind === 'rhythm') focus.counter = 0;
      else if (stops[index].kind === 'rank') focus.counter = leverageEnd;
      if (index !== active) {
        clearPointer();
        active = index;
      }
      focus.input = inputs[index];
      // Start each visit at the composed angle. Preserve the pose through
      // both transitions so reversing a partial scroll never resets a turn.
      for (const k of resetOnExit) {
        const visible = (i === k && phase < 1) || (j === k && phase > 0);
        if (!visible) {
          inputs[k].turn = 0;
          inputs[k].velocity = 0;
        } else if (k === token && !drag) {
          inputs[k].turn += dt * 0.2;
        }
      }
      // Let the outgoing hover and inertia settle while it is still visible.
      advance(index, dt, target);
      if (i !== j) advance(index === i ? j : i, dt, null);
      const from = stops[i].kind,
        to = stops[j].kind;
      const grow =
        from === 'recap' && to === 'recap'
          ? 1
          : to === 'recap'
            ? glide(0.15, 0.975, phase)
            : from === 'recap'
              ? 1 - glide(0.025, 0.85, phase)
              : 0;
      if (from === 'rank' && to === 'recap' && phase > 0 && phase < 1) {
        const { height, center } = window.FTPlates.rankPlateSize(w, h);
        const lowerRim = ((h - height) * 0.5 - center) * (1 - glide(0.1, 0.64, phase));
        shareButton.classList.add('inverting');
        shareButton.style.setProperty('--paper-height', lowerRim + 'px');
      } else if (shareButton.style.getPropertyValue('--paper-height')) {
        shareButton.classList.remove('inverting');
        shareButton.style.removeProperty('--paper-height');
      }
      if (growth !== grow) {
        shareButton.style.setProperty('--growth', String(grow));
        growth = grow;
      }
      if (from === 'recap' || (to === 'recap' && phase > 0.32)) {
        previews(dt, focus.view, !shortcut && stops[index].kind === 'recap');
      }
      // No extra scroll lock. Scrubbing ahead completes the fill immediately.
      focus.lightProgress = reduced.matches || i !== 0 || j === i
        ? 1
        : max(focus.lightProgress || 0, clamp((elapsed - 0.48) / 1.52 + phase * 2.4));
      const opening = reduced.matches || i !== 0 || j === i ? 1 : settle(elapsed / 1.08 + phase * 2.4);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      drawStage(ctx, w, h, elapsed, toolbars, report, focus, camera, from, to, phase, opening, inputs, i, j);
      // Keep the wordmark legible when the back of the chart crosses it.
      const shade = (kind) => Number(kind === 'intro' || kind === 'winner');
      const shadeAlpha = mix(shade(from), shade(to), phase);
      if (shadeAlpha > 0) {
        ctx.globalAlpha = shadeAlpha;
        const band = min(112, h * 0.16);
        const shadeInk = ctx.createLinearGradient(0, -h / 2, 0, band - h / 2);
        shadeInk.addColorStop(0, '#000e');
        shadeInk.addColorStop(0.48, '#000b');
        shadeInk.addColorStop(1, '#0000');
        ctx.fillStyle = shadeInk;
        ctx.fillRect(-w / 2, -h / 2, w, band);
      }
      ctx.restore();
      if (!reduced.matches) invalidate();
    }
    function resize() {
      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = min(devicePixelRatio || 1, 2, max(1, sqrt(2016000 / (width * height))));
      if (width !== w || height !== h) {
        swipe = null;
        interrupt();
        // Width and height can arrive in separate resize callbacks on iOS.
        // Keep the last position until both have been remapped.
        layoutChanged = true;
      }
      w = width;
      h = height;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      plot.resize(dpr);
      // Reserve the actual copy and controls for canvas callouts. Read layout
      // on resize only, independently of scroll transforms on the rails.
      const footer = shareButton.parentElement;
      focus.insets = { top: header.offsetTop, bottom: h - footer.offsetTop - footer.offsetHeight };
      // The button grows on Highlights. A rotation there must not change
      // the room reserved for labels when returning to earlier chapters.
      const buttonHeight = parseFloat(getComputedStyle(shareButton).getPropertyValue('--start-height'));
      focus.footerInset = focus.insets.bottom + buttonHeight;
      for (const { input, content } of readouts) {
        input.calloutInset = focus.footerInset + 26;
        input.copyTop = content.offsetTop - h / 2;
        input.copyBottom = input.copyTop + content.offsetHeight;
      }
      if (w <= h) {
        const top = header.offsetTop + header.querySelector('.story-back').offsetHeight + 12;
        const bottom = rankingList.offsetTop - max(14, h * 0.027);
        inputs[ranking].ledgerSlot = {
          height: max(76, bottom - top),
          center: (top + bottom - h) / 2 - min(w * 0.03, 12),
        };
      } else {
        // Share the list's actual inset, including the extra gutters on
        // ultrawide screens, with the interactive five-band projection.
        inputs[ranking].ledgerSlot = {
          centerX: (w / 2 - rankingList.offsetLeft) / 2,
          height: max(76, h - 2 * (focus.footerInset + 12)),
          right: chapters?.offsetWidth ? chapters.offsetLeft - w / 2 - 14 : w / 2,
        };
      }
      const plate = window.FTPlates.rankPlateSize(w, h);
      const board = reel.querySelector('.rank');
      board.style.setProperty('--board-w', plate.width + 'px');
      board.style.setProperty('--board-h', plate.height + 'px');
      board.style.setProperty('--board-y', plate.center + 'px');
      stripWidth = strip.clientWidth;
      overflow = stripWidth ? max(0, strip.scrollWidth - stripWidth) : 0;
      scrollbar.hidden = !overflow;
      if (overflow) {
        thumb.style.width = (100 * stripWidth) / strip.scrollWidth + '%';
        positionThumb();
      }
      for (const tile of gallery) {
        tile.dataset.delay = String(
          (0.12 * tile.offsetTop) / tile.parentElement.offsetHeight +
            (0.065 * tile.offsetLeft) / tile.parentElement.scrollWidth,
        );
      }
      const old = stops;
      stops = sections.map((el) => ({ kind: el.dataset.kind, top: el.offsetTop }));
      if (old.length && old.some((s, i) => s.top !== stops[i].top)) {
        // A browser toolbar or a rotation can change the viewport height.
        // Keep the fraction inside the current scene, including mid-transition.
        // Layout may already have clamped scrollTop on a shrinking viewport.
        const y = previousScroll < 0 ? reel.scrollTop : previousScroll;
        const i = max(
          0,
          old.findLastIndex((s) => s.top <= y),
        );
        const fraction = old[i + 1] ? (y - old[i].top) / max(1, old[i + 1].top - old[i].top) : 0;
        previousScroll = stops[i].top + fraction * ((stops[i + 1]?.top ?? stops[i].top) - stops[i].top);
        reel.scrollTop = previousScroll;
        layoutChanged = true;
      }
      invalidate();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    observer.observe(strip);
    observer.observe(rankingList);
    for (const { content } of readouts) observer.observe(content);
    sections.forEach((el) => observer.observe(el));
    window.addEventListener('resize', resize, { signal });
    reduced.addEventListener('change', resize, { signal });
    document.addEventListener('visibilitychange', invalidate, { signal });
    for (const dialog of dialogs) dialog.addEventListener('close', invalidate, { signal });
    reel.addEventListener('scroll', invalidate, { signal });
    resize();
    cancelAnimationFrame(frame);
    render(performance.now());
    function go(from, to, direct = false, release = null) {
      // A fine mouse wheel may already have moved the precision spring.
      // Continue from its fractional position and velocity (px/s to px/ms).
      const previous = release ?? travel ?? (scrub && { position: scrub.position, velocity: scrub.velocity / 1000 });
      swipe = null;
      scrub = null;
      shortcut = null;
      const dest = stops[to].top;
      const origin = previous?.position ?? reel.scrollTop;
      if (reduced.matches || abs(to - from) > 1) {
        interrupt();
        if (!reduced.matches) {
          shortcut = { from, to, start: performance.now() };
          if (stops[to].kind === 'recap') {
            for (const tile of gallery)
              tile.animate(
                [
                  { opacity: 0, transform: 'translateY(20px)' },
                  { opacity: 1, transform: 'none' },
                ],
                {
                  duration: jumpDuration * 0.48,
                  delay: jumpDuration * (0.38 + Number(tile.dataset.delay)),
                  easing: 'cubic-bezier(.18,.8,.24,1)',
                  fill: 'backwards',
                },
              );
          }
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
          ? min(duration, reach ? 2200 : 1000) * (0.2 + 0.72 * amount)
          : duration * min(1, amount);
        const swipeTime = reach ? 290 + 1100 * amount : 215 + 515 * amount;
        const ms = max(260, release ? min(time, swipeTime) : time);
        const entry = previous
          ? Math.sign(delta) * min(max(0, Math.sign(delta) * previous.velocity), (2 * abs(delta)) / ms)
          : ((direct ? 0.32 : 0) * delta) / ms;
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
        pendingCount = false;
        focus.counter = reduced.matches ? leverageEnd : 0;
        onLeverage?.();
        invalidate();
      },
      select(index) {
        selected = index;
        invalidate();
      },
      venueView(view) {
        focus.view = view;
        studio.venueAt = null;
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
        ctx.fillStyle = tones.night.paper;
        ctx.fill();
      }
      const pin = ([cx, cy], color) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, TAU);
        ctx.fillStyle = tones.night.paper;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = color;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 2, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
      };
      pin(points[0], '#fff');
      pin([x, y], '#bbff3d');
      if (fraction === 1 && day !== null) pin(points[last], '#bbff3d');
    }
    return { resize, draw };
  }

  // A tile holds its last frame in a 2D canvas. The three solid models
  // borrow the reel's one WebGL renderer at a common resolution. Only the
  // current interaction (and its short release) needs further draws.
  function highlightPreviews(tiles, report, studio, camera, reduced, signal, invalidate) {
    const states = [];
    const shares = report.venues.map((_, i) => Number(i === 0));
    const { symbol, start, end } = report.top;
    const stamp = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    const closes = pools[symbol].candles
      .slice(start, end + 1)
      .map(
        (row, i) =>
          stamp.format(Date.UTC(2026, 0, 1 + start + i)) +
          ' · ' +
          window.FTHighlights.formatPrice(row[3], symbol),
      );
    for (const tile of tiles) {
      const canvas = tile.querySelector('.highlight-art');
      if (!canvas) continue;
      const kind = tile.dataset.chapter;
      const state = {
        kind,
        canvas,
        ctx: canvas.getContext('2d'),
        input: inputState(),
        x: 0,
        y: 0,
        pointing: false,
        focused: false,
        time: 1.54,
        follow: pointerMotion(),
        revision: null,
      };
      if (kind === 'winner') {
        state.readout = tile.querySelector('.highlight-more b');
        state.range = state.readout.textContent;
      }
      states.push(state);
      const point = (event) => {
        if (event.pointerType === 'touch') return;
        const r = tile.getBoundingClientRect();
        state.x = clamp((event.clientX - r.left) / r.width) - 0.5;
        state.y = clamp((event.clientY - r.top) / r.height) - 0.5;
        state.pointing = true;
        invalidate();
      };
      const leave = () => {
        state.pointing = false;
        invalidate();
      };
      tile.addEventListener('pointerenter', point, { signal });
      tile.addEventListener('pointermove', point, { signal });
      tile.addEventListener('pointerleave', leave, { signal });
      tile.addEventListener('pointercancel', leave, { signal });
      tile.addEventListener(
        'focus',
        () => {
          state.focused = tile.matches(':focus-visible');
          invalidate();
        },
        { signal },
      );
      tile.addEventListener(
        'blur',
        () => {
          state.focused = false;
          invalidate();
        },
        { signal },
      );
    }
    return (dt, view, enabled) => {
      for (const state of states) {
        const { kind, canvas, ctx, input } = state;
        const active = enabled && (state.pointing || state.focused) && !reduced.matches;
        // The current view and tier can change while visiting other chapters.
        const revision =
          kind === 'venues'
            ? view
            : kind === 'winner'
              ? 0
              : studio.previewRevision + ':' + (kind === 'crates' ? studio.tier : '');
        if (!active && !input.hover && revision === state.revision) continue;
        state.revision = revision;
        const pointing = active && state.pointing;
        const point = active ? { px: pointing ? state.x : 0, py: pointing ? state.y : 0 } : null;
        state.follow(input, point, dt, reduced.matches);
        if (!active && input.hover < 0.003) {
          state.follow(input, null, dt, true);
        }
        input.age = input.hover ? input.age + dt : 0;
        state.time += dt * input.hover;
        const { px, py, hover, age } = input;
        const w = kind === 'winner' ? 800 : 512;
        const h = kind === 'winner' ? 612 : kind === 'venues' && view === 'bubbles' ? 320 : 512;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.save();
        ctx.clearRect(0, 0, w, h);
        ctx.translate(w / 2, h / 2);
        if (kind === 'winner') {
          input.turn = hover * (-px * 0.42 + 0.036 * sin(age * 2));
          const day = pointing ? Math.round((px + 0.5) * (closes.length - 1)) : null;
          const price = closes[day] ?? state.range;
          if (state.readout.textContent !== price) state.readout.textContent = price;
          camera(ctx, w, h, state.time, { input, preview: 'winner', day }, 1, 1, 1);
        } else if (kind === 'venues') {
          canvas.dataset.view = view;
          input.turn = 1.13 + hover * (px * 2.7 + 0.34 * sin(age * 1.8));
          const focus = { input, venue: 0, shares, links: studio.book.links, time: state.time };
          if (view === 'bubbles') window.FTPlates.bubbles(ctx, w, h, studio.book.links, focus, 1, null, true);
          else venueDial(ctx, w, h, report, focus, 1);
        } else {
          const yaw = kind === 'style' ? 1.54 : kind === 'token' ? 1.02 : 0.65;
          input.turn = hover * (yaw * px + 0.26 * sin(age * 1.8));
          studio.draw(ctx, w, h, kind, state.time, { input }, false, true);
        }
        ctx.restore();
      }
    };
  }
  return { start, marketCamera, venueDial, winningSeries };
})();
