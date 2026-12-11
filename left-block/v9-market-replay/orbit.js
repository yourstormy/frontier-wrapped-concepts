// A perspective, depth-sorted renderer. Geometry lives in world space;
// labels and the fine reticle stay in screen space at every magnification.
window.createMarketOrbit = function createMarketOrbit(data, dates, months, mono) {
  'use strict';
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
    daysPerTurn = 136;
  const maxV = Math.max(...data.map((d) => d[4]));
  const lime = '#bbff3d';
  const ref = data.map(([open, high, low, close, vol], i) => {
    const angle = (i * TAU) / daysPerTurn;
    return {
      i,
      s: Math.sin(angle),
      c: Math.cos(angle),
      level: (i - last / 2) / daysPerTurn,
      o: open / 100,
      h: high / 100,
      l: low / 100,
      p: close / 100,
      volume: Math.sqrt(vol / maxV),
      up: close >= open,
    };
  });
  function autoPose(day, time) {
    return tmp.setFromEuler(
      euler.set(
        0.51 + 0.135 * Math.sin(time * 0.00021),
        (-day * TAU) / daysPerTurn,
        -1.045 + 0.09 * Math.cos(time * 0.00018),
        'ZXY',
      ),
    );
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
  function draw(c, w, h, { zoom, panX, panY, flat, from, to, head, over }) {
    const small = w < 475,
      normal = 1 - flat;
    const avail = h - (small ? 82 : 91);
    const r = Math.min(w * (w < 335 ? 0.206 : 0.231), avail * 0.268),
      midY = h * 0.5 + (small ? 13 : 15);
    const magnify = 1 + (zoom - 1) * normal;
    const density = clamp(0, 1, (magnify - 1) / 2.4);
    const pitch = 1.18;
    const dist = 6.9;
    camera.position.z = dist;
    camera.aspect = w / h;
    camera.fov = (2 * Math.atan(h / (2 * r * dist * magnify)) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    model.makeRotationFromQuaternion(view);
    const m = model.elements;
    const focal = camera.projectionMatrix.elements[5] * h * 0.5;
    const originX = w * (0.5 + panX * normal),
      originY = midY + h * panY * normal;
    const flatWidth = w - (small ? 47 : 66),
      flatLeft = small ? 14 : 24;
    const chartTop = small ? 78 : 82,
      chartH = h - chartTop - 72;
    const priceY = (p) => chartTop + (chartH * (155 - p)) / 108;
    const priceR = (p) => 0.72 + (p - 45) * 0.0069;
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
        const depth = uz * rad + vz * tan + m[6] * (y + z),
          scale = focal / (dist - depth);
        return {
          x: mix(
            originX + (ux * rad + vx * tan + m[4] * (y + z)) * scale,
            fx + ((tan * flatWidth) / last) * 25,
            flat,
          ),
          y: mix(originY - (uy * rad + vy * tan + m[5] * (y + z)) * scale, fy, flat),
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
        uz,
        vz,
        focus: i >= from && i <= to,
        lit: i >= from && i <= head,
      };
    });
    const sorted = strip.slice().sort((a, b) => a.p.z - b.p.z);
    targets = sorted;
    c.clearRect(0, 0, w, h);
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h - 24);
    c.clip();
    function line(a, b, color, width, alpha = 1) {
      if (alpha <= 0.002) return;
      c.globalAlpha = alpha;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    }
    function dot(p, radius, color, alpha = 1) {
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.beginPath();
      c.arc(p.x, p.y, radius, 0, TAU);
      c.fill();
    }
    function face(points, color, alpha) {
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(points[0].x, points[0].y);
      for (let j = 1; j < points.length; j++) c.lineTo(points[j].x, points[j].y);
      c.closePath();
      c.fill();
    }
    function label(p, text, color, alpha = 1, align = 'center') {
      c.globalAlpha = alpha;
      c.font = (small ? '10.5' : '11.5') + 'px ' + mono;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.lineWidth = 3;
      c.strokeStyle = '#0d0d0d';
      c.lineJoin = 'round';
      c.strokeText(text, p.x, p.y);
      c.fillStyle = color;
      c.fillText(text, p.x, p.y);
    }
    // A constant-dollar ruler travels through the same transform as the OHLC geometry.
    if (flat > 0) {
      for (const v of [60, 90, 120, 150]) {
        const y = priceY(v);
        line({ x: flatLeft, y }, { x: flatLeft + flatWidth, y }, '#444', 0.8, flat);
        label({ x: flatLeft + flatWidth + 6, y }, String(v), '#aaa', flat, 'left');
      }
    }
    for (const { i, point, depth, focus, lit } of strip) {
      const intensity = 0.2 + 0.8 * depth;
      if (i < last && normal > 0.001) {
        const next = strip[i + 1].point;
        for (const radius of [0.545, 0.7, 1.49]) {
          line(
            point(radius),
            next(radius),
            '#ccc',
            0.75,
            normal * intensity * (radius === 0.545 ? 0.32 : 0.17),
          );
        }
        if (magnify > 1.18)
          for (const price of [60, 90, 120, 150]) {
            const radius = priceR(price);
            line(point(radius), next(radius), '#aaa', 0.7, density * intensity * 0.34 * normal);
          }
      }
      const month = !!months[i],
        major = month || i % 7 === 0;
      const color = lit ? lime : focus ? '#94b550' : '#ddd';
      const power = (month ? 0.38 : major ? 0.21 : 0.095) * (focus ? 1.5 : 1) * intensity;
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
    for (let i = from; i < Math.floor(head); i++) line(strip[i].p, strip[i + 1].p, lime, 1.08, 0.4 * normal);
    for (const q of sorted) {
      const { d, i, point, p, depth, hi, lo, uz, vz, lit, focus } = q;
      const inspect = i === over,
        up = d.up;
      const ink = inspect ? '#fff' : lit ? lime : focus ? '#9ac959' : up ? '#fafafa' : '#b4b6b7';
      const power = inspect ? 1 : focus ? 0.88 + depth * 0.12 : 0.24 + 0.76 * Math.sqrt(depth);
      const scale = p.scale,
        volBase = priceY(47) + 8;
      line(
        point(0.545, 0, 0, volBase),
        point(0.545 + d.volume * 0.12, 0, 0, volBase + 22 * d.volume),
        ink,
        mix(Math.max(0.8, 0.0105 * scale), Math.max(0.7, (flatWidth / last) * 0.68), flat),
        power * (lit ? 0.73 : 0.42),
      );
      if (p.x < -scale * 0.45 || p.x > w + scale * 0.45 || p.y < -scale * 0.45 || p.y > h + scale * 0.45)
        continue;
      line(lo, hi, ink, mix(Math.max(0.9, scale * 0.004), 0.8, flat), power);
      // Three visible sides of a rectangular prism. Its footprint stays proportional
      // to one day of arc, including when the helix is viewed end-on or inverted.
      const barWidth = (0.013 - density * 0.003) * priceR(d.p),
        thickness = 0.008;
      const r0 = priceR(Math.min(d.o, d.p)),
        r1 = Math.max(r0 + 0.006, priceR(Math.max(d.o, d.p)));
      const u = uz > 0 ? r1 : r0,
        t = vz > 0 ? barWidth : -barWidth,
        z = m[6] > 0 ? thickness : -thickness;
      const light = lit ? '#dbff91' : focus ? '#bde280' : '#fff';
      const shade = lit ? '#76a52b' : focus ? '#4d6d31' : '#777d81';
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
    const occupied = [];
    function place(p, text, color, alpha) {
      const pad = text.length * 3.65 + 5;
      if (
        p.x < pad ||
        p.x > w - pad ||
        p.y < 65 ||
        (over >= 0 && p.x < 164 && p.y < 125) ||
        p.y > h - 35 ||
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
          const p = point(1, 0, 0, h - 39);
          p.x = Math.max(19, p.x);
          place(p, months[i], focus ? lime : '#aaa', flat);
        }
    } else {
      for (const q of sorted.slice().reverse()) {
        if (!months[q.i] || q.depth < 0.2) continue;
        const p = q.point(1.65);
        place(p, months[q.i], q.focus ? lime : '#ddd', normal * (0.46 + 0.54 * q.depth));
      }
      if (density > 0.08)
        for (const q of sorted.slice().reverse()) {
          if (q.depth < 0.55) continue;
          if (q.i % 7 === 0 && !months[q.i])
            place(q.point(1.62), dates[q.i], q.lit ? lime : '#ccc', density * 0.95);
          if (q.i === over)
            for (const v of [60, 90, 120, 150]) {
              place(q.point(priceR(v), 0.048), '$' + v, '#aaa', density * 0.86);
            }
        }
    }
    function marker(index, color, alpha) {
      const q = strip[index],
        p = q.p;
      c.setLineDash([2, 3]);
      line(q.point(0.54), p, color, 1, alpha);
      c.setLineDash([]);
      dot(p, 5.2, '#0d0d0d', alpha);
      dot(p, 4, color, alpha);
      dot(p, 2, '#0d0d0d', alpha);
    }
    marker(from, lime, 1);
    if (to !== from) marker(to, lime, to === head ? 1 : 0.58);
    if (head < to) {
      const i = Math.floor(head),
        f = head - i,
        j = i + 1;
      const between = (a, b) => ({ x: mix(a.x, b.x, f), y: mix(a.y, b.y, f) });
      const p = between(strip[i].p, strip[j].p);
      line(
        between(strip[i].point(0.545), strip[j].point(0.545)),
        between(strip[i].point(1.51), strip[j].point(1.51)),
        lime,
        1.3,
        0.83,
      );
      dot(p, 8, lime, 0.22);
      dot(p, 4.2, '#0d0d0d');
      dot(p, 3, '#fff');
    }
    if (over >= 0) {
      const q = strip[over];
      line(q.point(0.54), q.point(1.52), '#fff', 0.85, 0.79);
      marker(over, 'white', 1);
    }
    c.restore();
  }
  return { view, autoPose, rotate, nearest, draw };
};
