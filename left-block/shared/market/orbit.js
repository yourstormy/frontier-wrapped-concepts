// A perspective, depth-sorted renderer. Geometry lives in world space;
// labels and the fine reticle stay in screen space at every magnification.
window.createMarketOrbit = function createMarketOrbit(market, dates, months, typeface, ring, paper) {
  'use strict';
  const { candles: data, ticks, low, high } = market;
  // Each asset has its own dollar scale, shared by the camera and both projections.
  const toChart = (value) => 47 + (108 * (value - low)) / (high - low);
  const priceR = (value) => 0.72 + (toChart(value) - 45) * 0.0069;
  const { Vector3, Quaternion, Euler, Matrix4, PerspectiveCamera } = window.FTThree.THREE;
  const axisX = new Vector3(1, 0, 0),
    axisY = new Vector3(0, 1, 0),
    axisZ = new Vector3(0, 0, 1);
  const model = new Matrix4(),
    camera = new PerspectiveCamera(34, 1, 0.01, 25);
  const view = new Quaternion(),
    tmp = new Quaternion(),
    euler = new Euler();
  const clamp = (min, max, x) => Math.max(min, Math.min(max, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const TAU = 2 * Math.PI,
    last = data.length - 1,
    daysPerTurn = ring ? 365 : 136;
  const maxV = Math.max(...data.map((d) => d[4]));
  const lime = '#bbff3d';
  const pending = paper ? '#6c793f' : '#94b550';
  const accent = paper ? '#55751b' : lime;
  const ref = data.map(([open, high, low, close, vol], i) => {
    const angle = (i * TAU) / daysPerTurn;
    return {
      i,
      s: Math.sin(angle),
      c: Math.cos(angle),
      level: (i - last / 2) / daysPerTurn,
      o: open,
      h: high,
      l: low,
      p: close,
      volume: Math.sqrt(vol / maxV),
      up: close >= open,
    };
  });
  // Both shots use the same lens and date basis. V9 maps price to height;
  // V10 maps price to radius and advances one pitch every 136 days.
  function autoPose(day, time) {
    if (ring) {
      // A slow arc keeps the comparison on the near side of the cylinder.
      return tmp.setFromEuler(
        euler.set(
          0.475 + 0.118 * Math.sin(time * 0.00049),
          (-day * TAU) / 365 + 0.74 * Math.sin(time * 0.000355),
          0.205 - 0.16 * Math.sin(time * 0.00041),
          'ZXY',
        ),
      );
    }
    return tmp.setFromEuler(
      euler.set(
        0.79 + 0.39 * Math.sin(time * 0.00024 + 0.16),
        (-day * TAU) / daysPerTurn + 0.47 * Math.sin(time * 0.00034 - 0.9),
        -0.97 + 0.53 * Math.sin(time * 0.00022 - 0.14),
        'ZXY',
      ),
    );
  }
  const spot = new Vector3();
  const pitch = 1.18,
    dist = ring ? 3.7 : 6.9;
  function lens(w, h) {
    if (paper) return ring ? Math.min(w * 0.49, h * 0.54) : Math.min(w * 0.253, h * 0.258);
    return ring ? Math.min(w * 0.399, h * 0.495) : Math.min(w * 0.239, (h - (w < 475 ? 82 : 91)) * 0.268);
  }
  // Frame a smoothed close, rather than letting individual wicks shake the camera.
  // The animated offset is expressed in the same units as manual pan, so grabbing
  // the chart mid-flight doesn't jump to a different orbit centre.
  function framing(w, h, day, price, time, rotation, userZoom) {
    const z = userZoom ?? 2.62 + 0.54 * Math.sin(time * 0.00037 - 0.6) + 0.17 * Math.sin(time * 0.00082 + 0.9);
    const angle = (day * TAU) / daysPerTurn,
      radius = priceR(price);
    if (ring) {
      // At high magnification, track only enough to keep the active close
      // inside the viewport. Never change the chosen inclination or scale.
      const zoom = userZoom ?? 1;
      spot.set(Math.sin(angle), (radius - 1.065) * 0.93, Math.cos(angle)).applyQuaternion(rotation);
      const k = (lens(w, h) * zoom * dist) / (dist - spot.z);
      const x = 0.5 + (spot.x * k) / w;
      const y = 0.448 - (spot.y * k) / h;
      return { zoom, x: clamp(0.12, 0.88, x) - x, y: clamp(0.24, 0.79, y) - y };
    }
    spot
      .set(Math.sin(angle) * radius, ((day - last / 2) / daysPerTurn) * pitch, Math.cos(angle) * radius)
      .applyQuaternion(rotation);
    const k = (lens(w, h) * z * dist) / (dist - spot.z);
    return {
      zoom: z,
      x: (-spot.x * k) / w + 0.11 * Math.sin(0.00036 * time - 0.48),
      y: (spot.y * k) / h + 0.08 * Math.cos(0.00039 * time) - 0.03,
    };
  }
  function rotate(dx, dy, dz = 0) {
    view.premultiply(tmp.setFromAxisAngle(axisY, dx));
    view.premultiply(tmp.setFromAxisAngle(axisX, dy));
    view.premultiply(tmp.setFromAxisAngle(axisZ, dz));
    view.normalize();
  }
  let targets = [];
  function nearest(x, y, radius = 15) {
    let index = -1,
      min = radius * radius;
    for (const { i, hi, lo, depth } of targets) {
      const ax = hi.x - lo.x,
        ay = hi.y - lo.y;
      const t = clamp(0, 1, ((x - lo.x) * ax + (y - lo.y) * ay) / (ax * ax + ay * ay || 1));
      const dist = (x - lo.x - ax * t) ** 2 + (y - lo.y - ay * t) ** 2 + (1 - depth) * 4;
      if (dist < min) {
        min = dist;
        index = i;
      }
    }
    return index;
  }
  function draw(
    c,
    w,
    h,
    {
      zoom,
      panX,
      panY,
      flat,
      from,
      to,
      head,
      over,
      fade = 1,
      reveal = 1,
      titleInset = 0,
      fixedLabels,
      story = false,
      preview = false,
      launch = null,
      landingArc = null,
      opacity = 1,
    },
  ) {
    // The winner tile inverts the original orbit against a lime background.
    const negative = preview === 'winner';
    const litInk = negative ? '#10120e' : paper ? '#73a315' : lime;
    const rule = negative ? litInk : paper ? '#4e4e50' : '#ccc';
    const axis = negative ? litInk : paper ? '#636366' : '#aaa';
    const small = w < 475,
      normal = 1 - flat;
    const r = lens(w, h),
      midY = ring ? h * 0.448 : h * 0.5 + (small ? 13 : 15);
    const magnify = 1 + (zoom - 1) * normal;
    const density = clamp(0, 1, (magnify - 1) / 2.4);
    const distance = dist;
    camera.position.z = distance;
    camera.aspect = w / h;
    camera.fov = (2 * Math.atan(h / (2 * r * distance * magnify)) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    model.makeRotationFromQuaternion(view);
    const m = model.elements;
    const focal = camera.projectionMatrix.elements[5] * h * 0.5;
    const originX = w * (0.5 + panX * normal),
      originY = midY + h * panY * normal;
    const flatWidth = w - (small ? 62 : 76),
      flatLeft = small ? 14 : 24;
    const chartTop = small ? 78 : 82,
      chartH = h - chartTop - 72 - titleInset,
      labelFloor = h - titleInset;
    const priceY = (p) => chartTop + (chartH * (155 - p)) / 108;

    const floor = ring ? 0.735 : story ? 0.694 : 0.545;
    // Sample the exact same camera without building a second display list.
    // Chapters can carry a single run of candles off this ring and back.
    const band = landingArc?.band ?? 1;
    const crop = landingArc?.crop ?? 0;
    const mid = (from + to) / 2;
    const half = (to - from) / 2;
    const arc = half + (daysPerTurn / 2 + 8 - half) * (1 - crop);
    const wrap = (day) => Math.abs(day - mid - daysPerTurn * Math.round((day - mid) / daysPerTurn));
    if (landingArc) {
      landingArc.rows = data;
      landingArc.start = from;
      landingArc.end = to;
      landingArc.level = (value) => (priceR(value) - 0.735) / 0.755;
      landingArc.rim = (a, v, z = 0) => {
        const x = Math.sin(a) * (1 + z),
          y = (0.735 + 0.755 * v - 1.065) * 0.93,
          Z = Math.cos(a) * (1 + z);
        const k = focal / (distance - x * m[2] - y * m[6] - Z * m[10]);
        return [
          originX - w / 2 + (x * m[0] + y * m[4] + Z * m[8]) * k,
          originY - h / 2 - (x * m[1] + y * m[5] + Z * m[9]) * k,
        ];
      };
      landingArc.project = (u, v, z) => landingArc.rim((mix(from, to, u) * TAU) / daysPerTurn, v, z);
      if (!opacity) return;
    }
    // The meter at the end of the scan is the unwrapped time axis.
    // Its samples bend onto the very same positions the year ring uses.
    const winding = launch ? launch.progress : 1;
    const lift = clamp(0, 1, (winding - 0.14) / 0.86);
    const strip = ref.map((d) => {
      const { i, s, c: cos, level } = d,
        y = level * pitch;
      // Local basis: increasing price, time tangent, thickness along the helix axis.
      const ux = s * m[0] + cos * m[8],
        uy = s * m[1] + cos * m[9],
        uz = s * m[2] + cos * m[10],
        vx = cos * m[0] - s * m[8],
        vy = cos * m[1] - s * m[9],
        vz = cos * m[2] - s * m[10];
      const fx = flatLeft + (flatWidth * i) / last;
      function point(rad, tan = 0, z = 0, fy = priceY(45 + (rad - 0.72) / 0.0069)) {
        const radius = ring ? 1 + z * band : rad,
          height = ring ? (rad - 1.065) * 0.93 * band : y + z;
        const depth = uz * radius + vz * tan + m[6] * height,
          scale = focal / (distance - depth);
        if (launch) {
          const px = originX + (ux * radius + vx * tan + m[4] * height) * scale;
          const py = originY - (uy * radius + vy * tan + m[5] * height) * scale;
          const cx = originX + (ux * focal) / (distance - uz);
          const cy = originY - (uy * focal) / (distance - uz);
          return {
            x: mix(w / 2 + launch.span * (i / last - 0.5), cx, winding) + (px - cx) * lift,
            y: mix(launch.y, cy, winding) + (py - cy) * lift,
            z: depth,
            scale,
          };
        }
        return {
          x: mix(
            originX + (ux * radius + vx * tan + m[4] * height) * scale,
            fx + ((tan * flatWidth) / last) * (ring ? 65 : 25),
            flat,
          ),
          y: mix(originY - (uy * radius + vy * tan + m[5] * height) * scale, fy, flat),
          z: depth,
          scale,
        };
      }
      const p = point(priceR(d.p)),
        lo = point(priceR(d.l)),
        hi = point(priceR(d.h));
      const depth = mix(clamp(0, 1, (p.z + 1.7) / 3.4), 1, flat);
      return {
        d,
        i,
        point,
        p,
        lo,
        hi,
        depth,
        uz: ring ? m[6] : uz,
        vz,
        normalZ: ring ? uz : m[6],
        growth: crop && (i < from || i > to) ? clamp(0, 1, (arc - wrap(i)) / 7) : 1,
        focus: i >= from && i <= to,
        lit: i >= from && i <= head,
      };
    });
    if (launch) {
      c.save();
      c.globalAlpha = 1 - lift * lift;
      c.strokeStyle = '#bbff3d';
      c.lineWidth = 2 - winding;
      c.beginPath();
      for (const item of strip) {
        const axis = item.point(1.065);
        c.lineTo(axis.x, axis.y);
      }
      c.stroke();
      c.restore();
      opacity *= Math.sqrt(lift);
    }
    // Sample between adjacent projected candles, including the final UTC day.
    function at(day, radius) {
      const i = Math.floor(day),
        j = Math.ceil(day);
      const a = radius == null ? strip[i].p : strip[i].point(radius);
      if (i === j) return a;
      const b = radius == null ? strip[j].p : strip[j].point(radius);
      return { x: mix(a.x, b.x, day - i), y: mix(a.y, b.y, day - i) };
    }
    const live = at(head);
    const visible = crop ? strip.filter((q) => q.growth > 0) : strip;
    if (band < 0.32) {
      c.save();
      c.globalAlpha = opacity * (1 - clamp(0, 1, band / 0.32));
      c.strokeStyle = '#abed2f';
      c.lineWidth = 1.65;
      c.beginPath();
      for (let k = 0; k <= 180; k++) {
        const [x, y] = landingArc.rim((k * TAU) / 180, 0.33 / 0.755);
        if (k) c.lineTo(x + w / 2, y + h / 2);
        else c.moveTo(x + w / 2, y + h / 2);
      }
      c.stroke();
      c.restore();
      if (band < 0.015) return;
    }
    const sorted = visible.slice().sort((a, b) => a.p.z - b.p.z);
    targets = sorted;
    if (!story) c.clearRect(0, 0, w, h);
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h - (story || paper || ring ? 0 : 24));
    c.clip();
    if (paper) {
      c.fillStyle = paper;
      c.fillRect(0, 0, w, h);
    }
    function line(a, b, color, width, alpha = 1) {
      if (alpha <= 0.002) return;
      c.globalAlpha = opacity * alpha;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    }
    function dot(p, radius, color, alpha = 1) {
      c.globalAlpha = opacity * alpha;
      c.fillStyle = color;
      c.beginPath();
      c.arc(p.x, p.y, radius, 0, TAU);
      c.fill();
    }
    function face(points, color, alpha) {
      c.globalAlpha = opacity * alpha;
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(points[0].x, points[0].y);
      for (let j = 1; j < points.length; j++) c.lineTo(points[j].x, points[j].y);
      c.closePath();
      c.fill();
    }
    function label(p, text, color, alpha = 1, align = 'center') {
      c.globalAlpha = opacity * alpha;
      c.font = (small ? '10.5' : '11.5') + 'px ' + typeface;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.globalCompositeOperation = 'difference';
      c.fillStyle = paper ? '#fff' : color;
      c.fillText(text, p.x, p.y);
      c.globalCompositeOperation = 'source-over';
    }
    // A constant-dollar ruler travels through the same transform as the OHLC geometry.
    if (flat > 0) {
      for (const v of ticks) {
        const y = priceY(toChart(v));
        line({ x: flatLeft, y }, { x: flatLeft + flatWidth, y }, paper ? '#959598' : '#444', 0.8, flat);
        label({ x: flatLeft + flatWidth + 6, y }, String(v), '#aaa', flat, 'left');
      }
    }
    for (const { i, point, depth, focus, lit, growth } of visible) {
      if (crop === 1) break;
      const intensity =
        (ring ? 0.08 + 0.92 * depth ** 1.6 : 0.2 + 0.8 * depth) * growth * band * (1 - crop * crop);
      if (i < last && normal > 0.001) {
        const next = strip[i + 1].point;
        for (const radius of ring ? [floor, 1.49] : [floor, 0.7, 1.49]) {
          line(point(radius), next(radius), rule, 0.75, normal * intensity * (radius === floor ? 0.32 : 0.17));
        }
        if (ring || magnify > 1.18)
          for (const price of ticks) {
            const radius = priceR(price);
            line(point(radius), next(radius), axis, 0.7, (ring ? 0.29 : density * 0.34) * intensity * normal);
          }
      }
      const month = !!months[i],
        major = month || i % 7 === 0;
      const color = lit ? litInk : focus ? pending : paper || negative ? rule : '#ddd';
      const power =
        (ring && !month ? 0.14 : 1) * (month ? 0.38 : major ? 0.21 : 0.095) * (focus ? 1.5 : 1) * intensity;
      line(point(0.71), point(1.49), color, 0.8, normal * power + flat * (month ? 0.17 : 0));
      line(
        point(1.49),
        point(major ? 1.548 : 1.51),
        color,
        major ? 1.2 : 0.8,
        normal * intensity * (major ? 0.72 : 0.45),
      );
      if (month) dot(point(1.55), 1.7, color, normal * 0.75);
    }
    // Connect only the selected closes, leaving the rest of the year as candles.
    if (!landingArc?.split)
      for (let i = from; i < Math.floor(head); i++)
        line(strip[i].p, strip[i + 1].p, litInk, 1.08, 0.4 * normal * band);
    // The dark ring masks its far wall. The light ring uses candle depth alone
    // so its background stays uniform as the camera rotates.
    const veil =
      ring && !paper && !story
        ? normal *
          clamp(0, 1, (Math.abs(m[6]) - 0.14) / 0.26) *
          clamp(0, 1, (strip[from].p.z + strip[to].p.z) / 0.95)
        : 0;
    let fadeBack = veil > 0;
    for (const q of sorted) {
      if (fadeBack && q.p.z >= 0) {
        fadeBack = false;
        // Keep the far side of the cylinder behind the return readout.
        const fog = c.createRadialGradient(originX, originY, 0, originX, originY, Math.min(w * 0.29, h * 0.39));
        fog.addColorStop(0, '#0d0d0d');
        fog.addColorStop(0.54, 'rgba(13,13,13,.97)');
        fog.addColorStop(1, 'rgba(13,13,13,0)');
        c.globalAlpha = veil;
        c.fillStyle = fog;
        c.fillRect(0, 0, w, h);
      }

      const { d, i, point, p, depth, hi, lo, uz, vz, lit, focus } = q;
      if (landingArc?.split && focus) continue;
      const inspect = i === over,
        up = d.up;
      let ink = paper
        ? inspect
          ? '#151516'
          : lit
            ? litInk
            : focus
              ? pending
              : up
                ? '#323234'
                : '#56565a'
        : inspect
          ? '#fff'
          : lit
            ? lime
            : focus
              ? '#9ac959'
              : up
                ? '#fafafa'
                : '#b4b6b7';
      if (negative) ink = lit ? litInk : '#639022';
      const power =
        q.growth *
        clamp(0, 1, band * 3.4) *
        (inspect
          ? 1
          : focus
            ? 0.88 + depth * 0.12
            : ring
              ? mix(story ? 0.44 : 0.13, 1, clamp(0, 1, (p.z + 1) * 0.56 + flat))
              : 0.24 + 0.76 * Math.sqrt(depth));
      const scale = p.scale,
        volBase = priceY(47) + 8;
      line(
        point(floor, 0, 0, volBase),
        point(floor + d.volume * (ring ? 0.104 : 0.12), 0, 0, volBase + 22 * d.volume),
        ink,
        mix(Math.max(0.8, (ring ? 0.008 : 0.0105) * scale), Math.max(0.7, (flatWidth / last) * 0.68), flat),
        power * (lit ? 0.73 : 0.42) * (story ? (ring ? 0.62 : 0.32) : 1) * (1 - crop),
      );
      if (p.x < -scale * 0.45 || p.x > w + scale * 0.45 || p.y < -scale * 0.45 || p.y > h + scale * 0.45)
        continue;
      line(lo, hi, ink, mix(Math.max(0.9, scale * 0.004), 0.8, flat), power);
      // Three visible sides of a rectangular prism. Its footprint stays proportional
      // to one day of arc, including when the helix is viewed end-on or inverted.
      const barWidth = ring ? 0.0063 : (0.013 - density * 0.003) * priceR(d.p),
        thickness = ring ? 0.005 : 0.008;
      const r0 = priceR(Math.min(d.o, d.p)),
        r1 = Math.max(r0 + 0.006, priceR(Math.max(d.o, d.p)));
      const u = uz > 0 ? r1 : r0,
        t = vz > 0 ? barWidth : -barWidth,
        z = q.normalZ > 0 ? thickness : -thickness;
      let light = lit
        ? paper
          ? lime
          : '#dbff91'
        : focus
          ? paper
            ? '#9fa871'
            : '#bde280'
          : paper
            ? '#7d7d81'
            : '#fff';
      let shade = lit ? (paper ? '#55751b' : '#76a52b') : focus ? '#4d6d31' : paper ? '#353538' : '#777d81';
      if (negative) {
        light = lit ? '#709821' : '#94c62d';
        shade = lit ? '#344411' : '#45571b';
      }
      face([point(r0, -t, z), point(r0, t, z), point(r1, t, z), point(r1, -t, z)], ink, power);
      if (normal > 0.01) {
        face([point(r0, t, z), point(r1, t, z), point(r1, t, -z), point(r0, t, -z)], shade, power * normal);
        face([point(u, t, z), point(u, -t, z), point(u, -t, -z), point(u, t, -z)], light, power * normal);
      }
      if (!up && scale > 110 && r1 - r0 > 0.012) {
        line(
          point(r0 + 0.003, 0, z),
          point(r1 - 0.003, 0, z),
          '#111',
          Math.max(0.8, scale * 0.006),
          normal * power * 0.88,
        );
      }
    }
    // Project annotation anchors, rejecting collisions with UI or other text.
    // The leader and its text use the exact same projected close. Spread
    // nearby labels before clamping the pair, even if both dates coincide.
    const occupied = [];
    function projectLabels() {
      const priceHalf = paper ? clamp(59, 0.11 * w, 72) : clamp(54, 0.1 * w, 68);
      const inset = priceHalf + 8;
      // The percentage lives inside the arc, on a smaller concentric ring.
      const center = ring
        ? strip[Math.round((from + to) / 2)].point(1.25, 0, -0.74)
        : at(head - Math.min(8, (head - from) * 0.5), 0.72);
      const summaryHalf = clamp(94, w * 0.2, 148);
      const safeTop = ring ? 104 + 52 * clamp(0, 1, (zoom - 1) / 0.38) * normal : small ? 105 : 119;
      // On the helix the centre of the entire range can be several turns
      // offscreen. Follow the inner edge near the active candle instead.
      const sx = ring ? center.x : mix(live.x, center.x, 0.65);
      const sy = ring ? center.y : mix(live.y, center.y, 0.32) - clamp(80, h * 0.22, 132);
      const summary = {
        x: clamp(summaryHalf + 8, w - summaryHalf - 8, mix(sx, w / 2, flat)),
        y: clamp(safeTop, labelFloor - 115, mix(sy, h * 0.31, flat)),
      };
      // Leave a corridor around both markers as the selected arc turns
      // vertical. Taper the clearance outside the text bounds to avoid jumps.
      const endpoints = [strip[from], { p: live, point: (r) => at(head, r) }];
      for (const { p } of endpoints) {
        const margin = Math.max(0, Math.abs(p.x - summary.x) - summaryHalf - 10);
        const ceiling = p.y - (small ? 40 : 52) + margin * 1.35;
        const below = clamp(0, 1, (p.y - safeTop + 55) / 90);
        summary.y = mix(summary.y, Math.max(safeTop, Math.min(summary.y, ceiling)), below);
      }
      const projected = endpoints.map(({ p, point }, k) => {
        const edge = point(0.68);
        const side = k ? 1 : -1;
        let x = ring ? mix(p.x, edge.x, 0.62) + side * (small ? 14 : 26) : p.x + side * (inset + 16);
        const y = clamp(summary.y + 72, labelFloor - 30, ring ? Math.max(p.y + 50, edge.y + 28) : p.y + 54);
        // Slide outward only where the label would cover the selected trace.
        for (let i = from; i <= to; i++) {
          const q = strip[i].p;
          const vertical = Math.max(0, Math.abs(q.y - y) - 29);
          const clearance = inset - vertical * 1.6;
          const reach = clamp(0, 1, (inset * 2 - Math.abs(q.x - p.x)) / inset);
          const shift = Math.max(0, clearance + side * (q.x - x));
          x += side * shift * reach;
        }
        return { x: clamp(inset, w - inset, x), y };
      });
      const [start, end] = projected;
      // Keep the ordering stable as the two projected candles pass each other.
      const gap = 2 * inset;
      const mid = clamp(inset + gap / 2, w - inset - gap / 2, (start.x + end.x) / 2);
      if (end.x - start.x < gap) {
        start.x = mid - gap / 2;
        end.x = mid + gap / 2;
      }
      if (fixedLabels) projected.forEach((pos, k) => Object.assign(pos, fixedLabels[k]));
      const labels = [...projected, summary];
      labels.forEach((pos, k) => {
        const pad = k === 2 ? summaryHalf : priceHalf;
        const height = k === 2 ? 30 : 17;
        for (let j = -height; j <= height; j += 12) occupied.push({ x: pos.x, y: pos.y + j, pad });
      });
      projected.forEach((pos, k) => {
        const p = endpoints[k].p;
        if (k && from === to) return;
        // A distant entry can leave the frame at high zoom. Keep the quote
        // inside the crop and run its leader to the edge in that direction.
        const dx = p.x - pos.x,
          dy = p.y - pos.y;
        const t = Math.min(1, (priceHalf - 4) / Math.abs(dx), 23 / Math.abs(dy));
        const tip = { x: pos.x + dx * t, y: pos.y + dy * t };
        const opacity = fade * (k ? reveal : 1);
        line(p, tip, paper || '#0d0d0d', 2.5, 0.78 * opacity);
        line(p, tip, accent, 0.9, 0.8 * opacity);
      });
      return labels;
    }
    // Recap chapters supply their own type, but share the projected price and volume geometry.
    const labels = story ? null : projectLabels();
    function place(p, text, color, alpha) {
      const pad = text.length * 3.65 + 5;
      if (
        p.x < pad ||
        p.x > w - pad ||
        p.y < 65 ||
        (over >= 0 && p.x < 164 && p.y < 125) ||
        p.y > labelFloor - (ring ? 10 : 35) ||
        (flat < 0.5 && strip.some((q) => Math.abs(q.p.x - p.x) < pad && Math.abs(q.p.y - p.y) < 11)) ||
        occupied.some((q) => Math.abs(q.x - p.x) < q.pad + pad && Math.abs(q.y - p.y) < 19)
      )
        return;
      occupied.push({ ...p, pad });
      label(p, text, color, alpha);
    }
    if (flat > 0.5) {
      for (const { i, point, focus } of strip)
        if (months[i]) {
          const p = point(1, 0, 0, labelFloor - 39);
          p.x = Math.max(19, p.x);
          place(p, months[i], focus ? lime : '#aaa', flat);
        }
    } else if (!preview) {
      for (const q of sorted.slice().reverse()) {
        if (!months[q.i] || q.depth < 0.2 || q.growth < 0.98 || (crop && q.focus)) continue;
        if (ring && q.p.z < 0.48) continue;
        const p = q.point(ring ? 0.679 : 1.65);
        place(p, months[q.i], q.focus ? lime : '#ddd', normal * band * (1 - crop) * (0.46 + 0.54 * q.depth));
      }
      if (!story && !ring && density > 0.08)
        for (const q of sorted.slice().reverse()) {
          if (q.depth < 0.55) continue;
          if (q.i % 7 === 0 && !months[q.i])
            place(q.point(1.62), dates[q.i], q.lit ? lime : '#ccc', density * 0.95);
          if (q.i === over)
            for (const v of ticks) {
              place(q.point(priceR(v), 0.048), '$' + v, '#aaa', density * 0.86);
            }
        }
    }
    const markerBase = negative ? lime : story ? window.FTComponents.background : '#0d0d0d';
    function marker(index, color, alpha) {
      const q = strip[index],
        p = q.p;
      c.setLineDash([2, 3]);
      line(q.point(floor), p, color, 1, alpha);
      c.setLineDash([]);
      dot(p, negative ? 9 : paper ? 6.5 : 5.2, markerBase, alpha);
      dot(p, negative ? 7 : paper ? 5 : 4, paper && index !== over ? lime : color, alpha);
      dot(p, negative ? 3 : 2, markerBase, alpha);
    }
    if (!landingArc?.split) marker(from, litInk, band);
    if (!landingArc?.split && to !== from) marker(to, litInk, band * (to === head ? 1 : 0.58));
    if (head < to) {
      line(strip[Math.floor(head)].p, live, litInk, 1.08, 0.4 * normal);
      line(at(head, floor), at(head, 1.51), litInk, 1.3, 0.83);
      dot(live, 8, lime, 0.22);
      dot(live, 4.2, markerBase);
      dot(live, 3, '#fff');
    }
    if (over >= 0) {
      const q = strip[over];
      line(q.point(floor), q.point(1.52), paper ? '#303030' : '#fff', 0.85, 0.79);
      marker(over, paper || 'white', 1);
    }
    c.restore();
    return labels;
  }
  return { view, autoPose, rotate, nearest, draw, framing, lens };
};
