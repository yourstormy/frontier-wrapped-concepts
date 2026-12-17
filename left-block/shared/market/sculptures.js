// Shared geometry and lighting for the trader portraits and crate interaction.
window.FTSculptures = (() => {
  'use strict';
  const T = window.FTThree.THREE;
  const { sin, cos, PI, max, min, abs, pow } = Math,
    tau = PI * 2;
  const sat = (x) => min(1, max(0, x)),
    smooth = (x) => ((x = sat(x)), x * x * (3 - 2 * x)),
    mix = (a, b, u) => a + u * (b - a);
  function attach(root, obj, x = 0, y = 0, z = 0) {
    root.add(obj);
    obj.position.set(x, y, z);
    return obj;
  }
  const group = (r, ...p) => attach(r, new T.Group(), ...p);
  const mesh = (r, g, m, ...p) => attach(r, new T.Mesh(g, m), ...p);

  // Cross sections for a faceless portrait. Radii and centres follow the skull,
  // cheekbones, jaw, neck and shoulder girdle. The face points towards +Z.
  const samples = 128;
  function skin(rows, face = false) {
    const pts = rows.map(([y, rx, rz, z]) => new T.Vector4(y, rx, rz, z));
    const rings = face ? 140 : 96,
      p = [],
      indices = [],
      uv = [];
    const bump = (x, y, offset, w, h) => Math.exp(-(((y - offset) / h) ** 2 + (x / w) ** 2));
    for (let i = 0; i <= rings; i++) {
      const s = (i / rings) * (pts.length - 1),
        a = Math.floor(s),
        f = s - a;
      const sample = (key) => {
        const at = (j) => pts[max(0, min(pts.length - 1, a + j))][key];
        const A = at(-1),
          B = at(0),
          C = at(1),
          D = at(2);
        return B + 0.5 * f * (C - A + f * (2 * A - 5 * B + 4 * C - D + f * (3 * (B - C) + D - A)));
      };
      const y = sample('x'),
        rx = sample('y'),
        rz = sample('z'),
        cz = sample('w');
      for (let j = 0; j <= samples; j++) {
        const u = j / samples,
          b = u * tau,
          x = rx * sin(b);
        let z = cz + rz * cos(b);
        if (face && cos(b) > 0) {
          const X = abs(x);
          z +=
            0.061 * bump(x, y, 0.485, 0.096, 0.072) +
            0.037 * bump(x, y, 0.568, 0.069, 0.149) -
            0.031 * bump(X - 0.176, y, 0.63, 0.119, 0.078) +
            0.023 * bump(X - 0.17, y, 0.726, 0.16, 0.055) +
            0.036 * bump(X - 0.25, y, 0.472, 0.124, 0.09) +
            0.044 * bump(x, y, 0.34, 0.145, 0.056) +
            0.024 * bump(x, y, 0.285, 0.13, 0.033) -
            0.011 * bump(x, y, 0.314, 0.16, 0.012);
        }
        p.push(x, y, z);
        uv.push(u, i / rings);
        const l = i * (samples + 1) + j;
        if (j < samples && i < rings)
          indices.push(l, l + 1, l + samples + 1, l + 1, l + samples + 2, l + samples + 1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    // A second pose for the same vertices. Resample the silhouette by
    // height so the Builder's plates have real caps and bevels, including
    // over the brow and the curve of the shoulders. The seams close on
    // the axis and unfold smoothly into the ordinary skin during a morph.
    const rowsPerPlate = face ? 14 : 8;
    const base = rows[0][0],
      step = ((rows.at(-1)[0] - base) * rowsPerPlate) / rings;
    const layers = new Float32Array((rings + 1) * (samples + 1) * 4);
    const stride = (samples + 1) * 3;
    let lo = 0;
    for (let i = 0; i <= rings; i++) {
      const plate = Math.min(Math.floor(i / rowsPerPlate), rings / rowsPerPlate - 1);
      const k = i - plate * rowsPerPlate;
      const edge = min(k, rowsPerPlate - k);
      const profile = edge <= 1 ? 0 : edge === 2 ? 0.958 : 1;
      let u = k / rowsPerPlate;
      if (edge > 0 && edge <= 2) u = k < rowsPerPlate / 2 ? 0.135 : 0.865;
      else if (edge > 2) u = 0.205 + (0.59 * (k - 3)) / (rowsPerPlate - 6);
      const y = base + step * (plate + u);
      while (lo < rings - 1 && p[(lo + 1) * stride + 1] < y) lo++;
      const t = sat((y - p[lo * stride + 1]) / (p[(lo + 1) * stride + 1] - p[lo * stride + 1]));
      for (let j = 0; j <= samples; j++) {
        const a = lo * stride + j * 3,
          b = 4 * (i * (samples + 1) + j);
        layers[b] = profile * mix(p[a], p[a + stride], t);
        layers[b + 1] = y;
        layers[b + 2] = profile * mix(p[a + 2], p[a + stride + 2], t);
        layers[b + 3] = base + step * (plate + 0.5);
      }
    }
    g.setAttribute('slab', new T.BufferAttribute(layers, 4));
    return g;
  }
  // Meet the jaw on a sloped loop, low under the chin and high at the
  // nape. Preserve the plate buffers and ring counts used by the scan.
  function joinNeck(skull, torso) {
    const face = skull.attributes.position,
      chest = torso.attributes.position;
    const stride = samples + 1,
      top = chest.count / stride - 1,
      base = 61,
      brow = 78;
    const weights = new Float32Array(chest.count);
    const at = (data, i, j) => new T.Vector3().fromBufferAttribute(data, i * stride + j);
    // Reparameterize just the lower face. Each column advances from its
    // cut towards the original brow, so no triangles fold under the chin.
    const original = face.clone();
    const p = new T.Vector3(),
      q = new T.Vector3(),
      next = new T.Vector3();
    function sampleRow(v, row, col, t) {
      const index = row * stride + col;
      return v.fromBufferAttribute(original, index).lerp(next.fromBufferAttribute(original, index + 1), t);
    }
    for (let j = 0; j <= samples; j++) {
      const angle = tau * j / samples;
      const cut = 8 + 21 * (1 - cos(angle));
      const shift = (0.4 * sin(angle) * samples) / tau;
      for (let i = 0; i < brow; i++) {
        const f = 1 - i / brow;
        const row = i + cut * f,
          col = j + shift * f;
        const a = Math.floor(row),
          b = min(samples - 1, Math.floor(col));
        sampleRow(p, a, b, col - b);
        sampleRow(q, a + 1, b, col - b);
        p.lerp(q, row - a);
        face.setXYZ(i * stride + j, p.x, p.y, p.z);
      }
      // A tangent-matched cubic continues the neck up to that same loop.
      const lower = at(chest, base, j),
        upper = at(face, 0, j);
      const c1 = lower.clone().sub(at(chest, base - 1, j)).setLength(0.22 - 0.09 * cos(angle)).add(lower);
      const c2 = upper.clone().sub(at(face, 1, j)).setLength(0.12 - 0.032 * cos(angle)).add(upper);
      const curve = new T.CubicBezierCurve3(lower, c1, c2, upper);
      for (let i = base + 1; i <= top; i++) {
        const u = (i - base) / (top - base),
          k = i * stride + j;
        curve.getPoint(u, p);
        chest.setXYZ(k, p.x, p.y, p.z);
      }
      // Spread the bend by height, even under a deeply tucked chin.
      for (let k = j; k < chest.count; k += stride) {
        weights[k] = smooth((chest.getY(k) + 0.26) / (upper.y + 0.23));
      }
    }
    torso.setAttribute('neckMix', new T.BufferAttribute(weights, 1));
    skull.setAttribute('neckMix', new T.BufferAttribute(new Float32Array(face.count), 1));
    for (const geometry of [skull, torso]) {
      geometry.computeVertexNormals();
      // The coincident first and last columns run down the chin.
      const normal = geometry.attributes.normal;
      for (let k = 0; k < normal.count; k += stride) {
        p.fromBufferAttribute(normal, k).add(q.fromBufferAttribute(normal, k + samples)).normalize();
        normal.setXYZ(k, p.x, p.y, p.z);
        normal.setXYZ(k + samples, p.x, p.y, p.z);
      }
    }
    for (let j = 0; j <= samples; j++) {
      const n = at(skull.attributes.normal, 0, j).add(at(torso.attributes.normal, top, j)).normalize();
      skull.attributes.normal.setXYZ(j, n.x, n.y, n.z);
      torso.attributes.normal.setXYZ(top * stride + j, n.x, n.y, n.z);
    }
  }

  // A single continuous surface from the forearm to the fingertips. Tapered
  // fields give the palm its webbing without overlapping knuckle meshes.
  // Units are hand lengths, +X points to the latch, +Z faces the lens.
  let handSurface;
  function sculptHand() {
    if (handSurface) return handSurface;
    const steps = 76,
      dx = 1 / steps;
    const nx = 184,
      ny = 84,
      nz = 60,
      plane = nx * ny;
    const field = new Float32Array(plane * nz).fill(1);
    const X = -1.32,
      Y = -0.49,
      Z = -0.34;
    // Rounded, elliptic cross-sections along a centreline. Narrow bands
    // keep the sampling cost local to each bone.
    function loft(points, softness = 0.017, depth = 1) {
      for (let i = 1; i < points.length; i++) {
        const [ax, ay, az, ra] = points[i - 1],
          [bx, by, bz, rb] = points[i];
        const pad = max(ra, rb) + softness + 2 * dx;
        const lo = (a, b, o) => max(0, Math.floor((min(a, b) - o - pad) * steps));
        const hi = (a, b, o, n) => min(n - 1, Math.ceil((max(a, b) - o + pad) * steps));
        const l = lo(ax, bx, X),
          r = hi(ax, bx, X, nx),
          d = lo(ay, by, Y),
          u = hi(ay, by, Y, ny);
        const vx = bx - ax,
          vy = by - ay,
          vz = (bz - az) / depth;
        const inv = 1 / (vx * vx + vy * vy + vz * vz);
        const last = hi(az, bz, Z, nz);
        for (let k = lo(az, bz, Z); k <= last; k++) {
          const z = (Z + dx * k - az) / depth;
          for (let j = d; j <= u; j++) {
            const y = Y + dx * j - ay;
            let idx = k * plane + j * nx + l;
            for (let s = l; s <= r; s++, idx++) {
              const x = X + dx * s - ax;
              const t = sat((x * vx + y * vy + z * vz) * inv);
              const a = x - t * vx,
                b = y - t * vy,
                c = z - t * vz;
              const dist = (Math.sqrt(a * a + b * b + c * c) - mix(ra, rb, t)) * depth;
              const f = field[idx],
                overlap = max(0, softness - abs(dist - f));
              field[idx] = min(f, dist) - (overlap * overlap) / (4 * softness);
            }
          }
        }
      }
    }
    loft(
      [
        [-1.17, 0.26, 0.143, 0.255],
        [-0.62, 0.113, 0.078, 0.19],
        [-0.21, 0.026, 0.012, 0.145],
        [0.04, 0.002, 0, 0.132],
      ],
      0.045,
      0.77,
    );
    loft(
      [
        [-0.008, 0.006, 0, 0.128],
        [0.166, 0.003, 0, 0.16],
        [0.335, 0.005, 0.005, 0.193],
      ],
      0.032,
      0.46,
    );
    // Thumb sweeps behind the metacarpals. Its base forms the thenar pad.
    loft(
      [
        [0.044, 0.065, -0.03, 0.078],
        [0.207, 0.095, -0.09, 0.079],
        [0.347, 0.118, -0.135, 0.06],
        [0.484, 0.083, -0.208, 0.057],
        [0.55, 0.007, -0.19, 0.047],
      ],
      0.031,
    );
    const fingers = [
      [
        [0.237, 0.103, 0.005, 0.081],
        [0.458, 0.142, -0.008, 0.064],
        [0.565, 0.154, -0.016, 0.049],
        [0.685, 0.156, -0.02, 0.05],
        [0.805, 0.127, -0.031, 0.043],
        [0.85, 0.116, -0.035, 0.043],
        [0.949, 0.087, -0.048, 0.039],
      ],
      [
        [0.246, 0.036, 0.018, 0.074],
        [0.47, 0.042, 0.011, 0.061],
        [0.597, 0.016, 0.009, 0.048],
        [0.725, -0.016, -0.012, 0.049],
        [0.83, -0.095, -0.063, 0.042],
        [0.874, -0.162, -0.115, 0.036],
      ],
      [
        [0.219, -0.046, 0.014, 0.072],
        [0.442, -0.059, 0.033, 0.058],
        [0.539, -0.087, 0.031, 0.045],
        [0.63, -0.119, 0.018, 0.046],
        [0.706, -0.215, -0.025, 0.039],
        [0.717, -0.295, -0.088, 0.032],
      ],
      [
        [0.185, -0.102, 0.008, 0.066],
        [0.381, -0.145, 0.042, 0.052],
        [0.461, -0.186, 0.055, 0.039],
        [0.526, -0.211, 0.046, 0.039],
        [0.568, -0.282, -0.004, 0.033],
        [0.585, -0.343, -0.054, 0.029],
      ],
    ];
    for (const f of fingers) {
      loft(f.slice(0, 2), 0.025, 0.84);
      loft(f.slice(1), 0.011);
    }
    // Surface nets. Intersect the signed field once, then share vertices
    // between adjacent cells. The vertex shader poses this mesh in real time.
    const ids = new Uint32Array(field.length);
    const strides = [1, nx, plane],
      offsets = [0, 1, nx, nx + 1, plane, plane + 1, plane + nx, plane + nx + 1];
    const positions = [],
      normals = [],
      indices = [];
    for (let k = 1; k < nz - 2; k++)
      for (let j = 1; j < ny - 2; j++)
        for (let i = 1; i < nx - 2; i++) {
          const idx = i + nx * j + plane * k;
          const v = field[idx];
          if (abs(v) > dx * 2.2) continue;
          let x = 0,
            y = 0,
            z = 0,
            count = 0,
            gx = 0,
            gy = 0,
            gz = 0;
          for (let a = 0; a < 8; a++) {
            const cell = idx + offsets[a],
              value = field[cell];
            gx += (a & 1 ? 1 : -1) * value;
            gy += (a & 2 ? 1 : -1) * value;
            gz += (a & 4 ? 1 : -1) * value;
            for (let axis = 0; axis < 3; axis++) {
              if (a & (1 << axis)) continue;
              const w = field[cell + strides[axis]];
              if (value < 0 === w < 0) continue;
              const t = value / (value - w);
              x += axis === 0 ? t : a & 1;
              y += axis === 1 ? t : (a >> 1) & 1;
              z += axis === 2 ? t : a >> 2;
              count++;
            }
          }
          if (!count) continue;
          const id = positions.length / 3;
          ids[idx] = id;
          positions.push(X + (i + x / count) * dx, Y + (j + y / count) * dx, Z + (k + z / count) * dx);
          const length = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
          normals.push(gx / length, gy / length, gz / length);
          for (let axis = 0; axis < 3; axis++) {
            if (v < 0 === field[idx + strides[axis]] < 0) continue;
            const s = strides[(axis + 1) % 3],
              t = strides[(axis + 2) % 3];
            const b = ids[idx - s],
              c = ids[idx - s - t],
              d = ids[idx - t];
            if (v < 0) indices.push(id, b, c, id, c, d);
            else indices.push(id, d, c, id, c, b);
          }
        }
    handSurface = {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      indices: new Uint16Array(indices),
    };
    return handSurface;
  }

  function gesture(root) {
    const model = sculptHand(),
      geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(model.positions, 3));
    geometry.setAttribute('normal', new T.BufferAttribute(model.normals, 3));
    geometry.setIndex(new T.BufferAttribute(model.indices, 1));
    const mat = new T.ShaderMaterial({
      uniforms: { bend: { value: 0 }, contact: { value: 0 }, develop: { value: 0 } },
      vertexShader: `
      varying vec3 n,v,p;
      uniform float bend,develop;
      mat2 turn(float a) {float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      void main(){
        p=position;
        vec3 q=position, N=normal;
        float finger=smoothstep(.073,.103,p.y+.13*max(0.,p.x-.58))*smoothstep(-.15,-.09,p.z);
        float wrist=.26*bend*smoothstep(-.165,.19,p.x);
        // Articulate from tip to wrist. Each hinge has a short blend
        // region in bind space so the silhouette stays watertight.
        float tip=-.34*bend*finger*smoothstep(.777,.871,p.x);
        float mid=-.64*bend*finger*smoothstep(.63,.752,p.x);
        float knuckle=-bend*(.24+.22*finger)*smoothstep(.397,.52,p.x);
        q.xy=turn(tip)*(q.xy-vec2(.835,.12))+vec2(.835,.12);
        q.xy=turn(mid)*(q.xy-vec2(.69,.164))+vec2(.69,.164);
        q.xy=turn(knuckle)*(q.xy-vec2(.46,.126))+vec2(.46,.126);
        float curl=-.39*bend*(1.-finger)*smoothstep(.44,.625,p.x);
        q.xz=turn(curl)*(q.xz-vec2(.46,0.))+vec2(.46,0.);
        q.xy=turn(wrist)*q.xy;
        N.xy=turn(tip+mid+knuckle+wrist)*N.xy;
        N.xz=turn(curl)*N.xz;
        // The soft strip of reflected light takes on the contours of the
        // knuckles in sequence. It is fully formed before the finger lands.
        float shape=smoothstep(-.2,.56,develop*1.58-.9*p.x);
        q.yz*=mix(.18,1.,shape);
        q.y+=.068*(1.-finger)*smoothstep(.32,.68,p.x)*smoothstep(.015,.29,-p.y);
        q.z-=.14*(1.-finger)*smoothstep(.38,.81,p.x);
        q.x-=4.*pow(max(0.,-q.x-.52),2.);
        vec4 eye=modelViewMatrix*vec4(q,1.);
        n=normalMatrix*N;v=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      varying vec3 n,v,p;
      uniform float contact,develop;
      void main(){
        vec3 N=normalize(n),V=normalize(v);
        // Match the portrait's backlit, grainy edge. Keep the inner fingers
        // in a single shadow, with the last highlight on the reaching pad.
        float rim=pow(max(0.,1.-abs(dot(N,V))),1.24);
        float lamp=max(0.,dot(N,normalize(vec3(-.16,.85,.14))));
        float crown=smoothstep(-.029,.145,p.y-.038*p.x);
        float palm=1.-smoothstep(.16,.5,p.x);
        float edge=max(crown,.61*palm);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))))-.5;
        float key=.009+(.07+.93*edge)*(1.33*pow(lamp,2.27)+.87*rim);
        key+=.17*rim*smoothstep(.22,.45,-p.y)*palm;
        float reach=length(p-vec3(.98,.087,-.048));
        float hit=contact*exp(-reach*11.);
        vec3 light=vec3(key)*vec3(.99,1.,.98)+hit*vec3(.71,1.,.17);
        light+=.73*grain*sqrt(light);
        float line=smoothstep(-.24,.26,develop*1.65-.18-p.x*.79);
        light+=vec3(.61,.622,.606)*rim*(1.-line);
        gl_FragColor=vec4(mix(vec3(.022),light,.34+.66*line),1.);
      }`,
    });
    const hand = mesh(root, geometry, mat);
    hand.frustumCulled = false;
    return hand;
  }

  // A long exposure of the animated scene. Screen samples follow the direction
  // of travel. A short core exposure retains the structure of the original mesh.
  function exposure() {
    const target = new T.WebGLRenderTarget(2, 2, { depthBuffer: true, stencilBuffer: false });
    // Expose the skin separately. Its depth still hides the far halves of the
    // instruments when they are drawn into the antialiased canvas afterwards.
    target.depthTexture = new T.DepthTexture(2, 2);
    const post = new T.Scene(),
      eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const shader = new T.ShaderMaterial({
      depthFunc: T.AlwaysDepth,
      uniforms: {
        source: { value: target.texture },
        depthMap: { value: target.depthTexture },
        wind: { value: new T.Vector2() },
        develop: { value: new T.Vector2(-1, 2) },
        caseMix: { value: 0 },
        diffusion: { value: new T.Vector4() },
        pull: { value: 0 },
        drift: { value: 1 },
        dir: { value: new T.Vector2() },
        texel: { value: new T.Vector2() },
        time: { value: 0 },
        gain: { value: 1 },
        opening: { value: 0 },
      },
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
 varying vec2 st;
 uniform sampler2D source,depthMap; uniform vec4 diffusion;uniform vec2 wind;uniform float caseMix,pull,drift;uniform vec2 develop;uniform vec2 dir,texel;uniform float time,gain,opening;
 float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){
  vec2 uv=st;
  float seed=hash(floor(gl_FragCoord.xy)+floor(time*12.));
  gl_FragDepth=texture2D(depthMap,uv).r;
  vec4 sampleColor=texture2D(source,uv);
  vec3 base=sampleColor.rgb;
  vec2 d=texel*(2.5+opening*5.);
  vec3 local=(base*2.+texture2D(source,uv+d).rgb+texture2D(source,uv-d).rgb+texture2D(source,uv+vec2(-d.x,d.y)).rgb+texture2D(source,uv+vec2(d.x,-d.y)).rgb)/6.;
  // Widen the shutter from the crown downwards. On the Drifter the
  // longest exposure follows the trailing edge as the profile turns.
  float torso=1.-smoothstep(.10,.64,uv.y);
  float seam=diffusion.z*(1.-smoothstep(.09,.48,uv.y));
  float sprint=diffusion.y;
  float behind=(.5-uv.x)*texel.y/texel.x*wind.x;
  float wake=diffusion.w*smoothstep(-.046,.092,behind)*(1.-smoothstep(.17,.39,behind));
  float softness=diffusion.x;
  float velocity=opening*1.8+abs(wind.y);
  float tall=1.-smoothstep(.45,1.,texel.y/texel.x);
  vec2 size=texel*min(1./texel.y,1260.);
  vec2 spread=size*vec2(.007+.022*torso+.023*seam+.01*sprint+.009*wake,
                         .006+.013*torso+.012*seam+.004*sprint)*softness;
  vec3 mist=vec3(0.),trail=vec3(0.);
  vec2 delta=dir*(1.+opening*1.65);
  vec2 smear=dir*(.13+torso*.87+.24*sprint+velocity);
  smear=mix(smear,size*vec2(.165*wind.x,-.045),wake);
  smear.x+=size.x*(.086*seam+.056*wind.y);
  smear.x*=1.-.34*tall;
  for(int i=0;i<14;i++){
   float k=(float(i)+seed)/14.;
   vec2 spiral=vec2(cos(35.*k),sin(35.*k));
   vec2 shift=d*(1.+k*4.)*spiral;
   if(caseMix<1.) {
     vec2 offset=spread*sqrt(k)*spiral+(k*k-.12)*smear;
     mist+=texture2D(source,uv+offset).rgb;
   }
   vec2 q=uv+(k-.13)*delta;
   vec3 a=texture2D(source,q+shift).rgb;
   trail+=(a*a)*(.143-.13*k);
  }
  float falloff=smoothstep(0.,.037,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
  vec3 light=(base*.32+local*.5+trail*.36)*gain;
  // Directional scattering is shared by cast metal and the figure studies.
  if(caseMix>0.) {
    vec3 sourceLight=(base*.62+local*.22+trail*.35)*gain;
    float silver=dot(sourceLight,vec3(.26,.59,.15));
    light=mix(light,mix(vec3(silver),sourceLight,.76),caseMix);
  }
  float scatter=(1.-caseMix)*min(.985,.55*softness+.42*torso+.22*sprint+.61*seam+.62*wake+.26*velocity);
  vec3 veil=mist*(gain/14.)*(1.06+.5*torso+.42*wake);
  light=mix(light,veil+.12*trail*gain,scatter)*(1.-.31*seam*(1.-caseMix));
  // Rack focus follows the hand. Gather on both sides of its moving
  // silhouette, then converge on the fingertip at the moment of contact.
  float defocus=min(1.,pull)*(1.-smoothstep(.46,.78,uv.x));
  if(defocus>.001){
    vec3 exposure=vec3(0.);
    vec2 axis=normalize(vec2(1.,.23));
    vec2 stepSize=texel*defocus*min(1./texel.y,1152.);
    for(int i=0;i<18;i++){
      float f=(float(i)+seed)/18.;
      vec2 offset=axis*((f-.5)*.093-.023*drift)+vec2(0.,.017*cos(f*44.));
      exposure+=texture2D(source,uv-offset*stepSize).rgb;
    }
    light=mix(light,exposure*(gain/17.),min(.98,1.16*sqrt(defocus)));
  }
  float gate=smoothstep(.11,.94,light.g);
  vec3 v=mix(light,vec3(1.),.095*gate);
  // A fine contact-print screen breaks up the illuminated surface.
  float grain=(seed-.5)*(.018+.2*sqrt(clamp(light.r,0.,1.)));
  vec2 cell=gl_FragCoord.xy*mat2(.85,.53,-.53,.85);
  float screen=cos(cell.x*1.55)*cos(cell.y*1.55);
  v*=.94+.14*screen;
  // Keep the drifting grains below the contrast of the centre copy.
  float clearZone=smoothstep(.162,.337,abs(uv.y-.51));
  float portrait=mix(.24-.09*diffusion.w,1.,clearZone);
  float enclosure=.83+.18*smoothstep(.09,.38,abs(uv.y-.5));
  // Leave a quiet margin behind the lockup, including on narrow screens.
  portrait*=1.-.93*smoothstep(.874,.961,uv.y);
  v*=mix(portrait,enclosure,caseMix);
  grain*=mix(.41+.56*clearZone,1.38,caseMix);
  // Leave the gaps between the two enclosures transparent for the
  // seven projected wires. Keep the illuminated edges premultiplied.
  float coverage=max(sampleColor.a,smoothstep(.001,.09,light.g));
  // Deposit the actual lit surface behind a rolling line of grains.
  float scan=uv.y+.027*(uv.x-.5)+.008*(seed-.5);
  float edge=min(scan-develop.x,develop.y-scan);
  coverage*=smoothstep(-.1,.1,edge);
  // Feather the base of each exposure where the shoulder mesh ends.
  coverage*=mix(smoothstep(.035,.285,uv.y),1.,caseMix);
  v+=vec3(.56,.89,.13)*(.24*exp(-abs(edge)*48.)+.16*exp(-abs(edge)*183.));
  gl_FragColor=vec4((vec3(.032,.035,.032)*caseMix+(v+grain)*falloff)*coverage,coverage);
 }`,
    });
    const quad = mesh(post, new T.PlaneGeometry(2, 2), shader);
    return {
      render(gl, scene, camera, width, height, time, style, stroke, develop, metal = style === 10 ? 1 : 0) {
        shader.uniforms.caseMix.value = metal;
        const optics = scene.userData.optics;
        shader.uniforms.diffusion.value.set(...(scene.userData.diffusion || [0, 0, 0, 0]));
        shader.uniforms.wind.value.set(...(scene.userData.wind || [0, 0]));
        shader.uniforms.pull.value = scene.userData.focusPull || 0;
        shader.uniforms.drift.value = scene.userData.direction ?? 1;
        shader.uniforms.develop.value.set(develop?.low ?? -1, develop?.high ?? 2);
        target.setSize(width, height);
        gl.setRenderTarget(target);
        gl.render(scene, camera);
        gl.setRenderTarget(null);
        const [dx, dy, gain] = scene.userData.light || [0.063, -0.032, 1.22];
        shader.uniforms.dir.value.set((dx * height) / width, dy);
        shader.uniforms.gain.value = gain;
        shader.uniforms.time.value = time;
        shader.uniforms.opening.value = stroke * 0.23;
        shader.uniforms.texel.value.set(1 / width, 1 / height);
        gl.render(post, eye);
        if (optics && metal < 1) {
          optics.screen.value.set(1 / width, 1 / height, 1 - metal);
          optics.scan.value.copy(shader.uniforms.develop.value);
          const mask = camera.layers.mask;
          const clear = gl.autoClear;
          camera.layers.set(1);
          gl.autoClear = false;
          try {
            gl.render(scene, camera);
          } finally {
            gl.autoClear = clear;
            camera.layers.mask = mask;
          }
        }
      },
      dispose() {
        target.dispose();
        quad.geometry.dispose();
        shader.dispose();
      },
    };
  }

  // Shared proportions for the portrait and its secondary impressions.
  const shapeField = `
    uniform float weights[10];
    vec3 sculpt(vec3 p) {
      float skull = smoothstep(.08,.55,p.y);
      float chest = 1.-smoothstep(-.95,-.12,p.y);
      float slim = weights[1]+weights[5]+.6*weights[9];
      float broad = weights[0]+.85*weights[6]+weights[4];
      p.x *= 1.+(.1*broad-.09*slim)*chest + (.048*weights[3]-.042*weights[2])*skull;
      p.z *= 1.+.075*chest*weights[1]+.07*weights[7]*skull;
      float twist = chest*(.38*weights[1]-.27*weights[3]+.26*weights[7])-.065*weights[5]*skull;
      p.xz=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*p.xz;
      p.y += weights[4]*.055*p.y+.054*slim*skull;
      return p;
    }`;
  // The same head and shoulders drive both the primary and the ensemble.
  function portrait(scene) {
    const direction = [
      [0.083, -0.049, 1.38],
      [0.167, -0.025, 1.48],
      [0.089, -0.066, 1.42],
      [0.046, 0.098, 1.47],
      [-0.07, 0.012, 1.11],
      [-0.108, -0.058, 1.61],
      [0.009, 0.075, 1.22],
      [-0.095, -0.012, 1.43],
      [0.067, -0.084, 1.51],
      [-0.178, 0.076, 1.56],
    ];
    const body = group(scene);
    const head = group(body);
    // Both the portrait loop and the turn towards the crates rotate at the
    // upper neck. Keep this point fixed in the chest's coordinate system.
    const neck = new T.Vector3(0, 0.312, -0.04);
    scene.userData.anchorHead = () => {
      head.position.copy(neck).applyQuaternion(head.quaternion).negate().add(neck);
    };
    const mat = new T.ShaderMaterial({
      uniforms: {
        clock: { value: 0 },
        weights: { value: new Float32Array(10) },
        headPose: { value: head.matrix },
        morph: { value: 0 },
        exposure: { value: 1 },
        pulse: { value: 0 },
        pointer: { value: new T.Vector3() },
      },
      side: T.DoubleSide,
      vertexShader: `${shapeField}
      varying vec3 norm,eye,positionOS;
      varying float layer;
      attribute vec4 slab;
      attribute float neckMix;
      uniform mat4 headPose;
      uniform float clock;
      uniform vec3 pointer;
      void main(){
        float stack=smoothstep(.26,1.,weights[4]);
        vec3 p=sculpt(mix(position,slab.xyz,stack));
        layer=slab.w;
        // A band travels up the body. Each plate glides into its socket
        // just behind the light, preserving the original head pivot.
        float lift=exp(-4.6*abs(layer-.24+.97*cos(clock*1.18)));
        float offset=sin(9.8*layer+clock*.65)*(.042+.144*lift);
        p.xz+=stack*vec2(offset+pointer.x*.17*layer,.054*lift);
        p.y+=stack*(.061*layer+.038*lift);
        positionOS=p;
        // Skin the collar between the chest and the live head pivot.
        float joint=neckMix*(1.-stack);
        p=mix(p,(headPose*vec4(p,1.)).xyz,joint);
        vec3 n=mix(normal,mat3(headPose)*normal,joint);
        vec4 v=modelViewMatrix*vec4(p,1.);
        norm=normalize(normalMatrix*n);eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
      fragmentShader: `
 uniform float clock,morph,exposure,pulse,weights[10];
 varying float layer;
 uniform vec3 pointer;
 varying vec3 norm,eye,positionOS;
 float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){
 vec3 n=normalize(norm),v=normalize(eye);
 vec3 p=positionOS;
 float rim=pow(max(0.,1.-abs(dot(n,v))),1.28);
 float side=1.-2.*(weights[2]+weights[5]+weights[8]);
 float lamp=dot(n,normalize(vec3(-.86*side+pointer.x,.47-pointer.y,.31+.23*sin(clock))));
 // A grazing light tracks the cursor along the contours of the sculpture.
 float height=.42+.37*sin(clock*1.74)-pointer.y*1.5;
 float glint=pointer.z*exp(-5.*abs(p.y-height-.27*p.x))*(.28+.72*rim);
 float build=abs(layer-.24+.97*cos(clock*1.18));
 vec3 surface=normalize(cross(dFdx(eye),dFdy(eye))+vec3(0.,0.,1.e-8));
 float bevel=smoothstep(.21,.75,abs(surface.y));
 float ledge=.22*bevel+.56*pow(max(0.,dot(surface,normalize(vec3(-.56,.76,.28)))),3.);
 float back=dot(n,normalize(vec3(.87*side,.12,-.05)));
 float grain=hash(floor(gl_FragCoord.xy)+floor(clock*8.));
 float strip=sin(174.*p.y+.57*sin(clock*1.2));
 float echo=pow(.5+.5*cos(43.*p.y-3.1*clock),8.);
 float a=.015+1.23*pow(max(0.,lamp),2.28)+.49*pow(max(0.,back),4.)+.93*rim;

 float ray=weights[0]*(1.-smoothstep(0.,.021,abs(p.y+.64+.085*sin(clock))))
   +weights[1]*step(.976,sin(26.*p.y+4.*clock))
   +weights[2]*exp(-abs(p.y-.61-.24*sin(clock))*68.)
   +weights[3]*exp(-abs(p.x+.15*sin(clock)) * 17.)
   +weights[4]*1.3*exp(-build*8.)
   +weights[5]*.47*rim+weights[6]*(.58+.39*cos(p.y*17.-clock))
   +weights[7]*smoothstep(-.15,.15,p.x+.2*sin(clock))
   +weights[8]*(pulse*(.54+.7*rim)+.23*echo)+weights[9]*.5*max(n.y,0.);
 a=weights[0]*(a+.21*smoothstep(.86,1.,strip))
   +weights[1]*a*(.54+.86*step(-.1,strip))
   +weights[2]*(.04+.58*a+rim*.8)
   +weights[3]*(1.69*rim+.55*smoothstep(.0,.95,lamp)+.155*step(.0,sin(110.*p.x+clock)))
   +weights[4]*(a*.7+ledge+(.36+.58*bevel)*exp(-build*9.))
   +weights[5]*(1.18*rim+.51*pow(max(0.,lamp),1.7)+.71*step(.98,cos(p.x*61.+p.z*16.+clock)))
   +weights[6]*(1.85*pow(rim,1.58)+.15*pow(max(lamp,0.),3.))
   +weights[7]*(.88*rim+.58*a+.18*step(.94,cos(41.*p.z)))
   +weights[8]*(a*(.58+.41*pulse)+.93*rim+echo*(.09+.36*pulse))
   +weights[9]*(a+.57*rim)*smoothstep(.03,.62,grain+.53*p.z)
   +.055*morph;
 float fade=smoothstep(-1.44,-.65,p.y);
 float rimKey=.08+.92*smoothstep(.72,.92,abs(n.x));
 float highKey=smoothstep(.37,.91,p.y);
 float lit=mix(rimKey,1.,max(highKey,smoothstep(.72,1.08,-p.y)));
 lit*=.55+.45*smoothstep(.05,.61,abs(p.y));
 a=clamp(a*lit*1.06+glint,0.,1.)*fade;
 ray+=glint*1.24;
 vec3 rgb=mix(vec3(.97,.975,.96),vec3(.79,1.,.38),clamp(ray,0.,1.));
 gl_FragColor=vec4(vec3(.022)+exposure*rgb*(a+.60*(grain-.5)*sqrt(a)),1.);}`,
    });
    mesh(
      head,
      skin(
        [
          [0.085, 0.02, 0.02, 0.235],
          [0.13, 0.174, 0.199, 0.198],
          [0.24, 0.27, 0.32, 0.093],
          [0.39, 0.327, 0.406, 0.011],
          [0.56, 0.358, 0.46, 0],
          [0.72, 0.378, 0.465, -0.023],
          [0.92, 0.367, 0.437, -0.03],
          [1.074, 0.3, 0.35, -0.043],
          [1.18, 0.18, 0.214, -0.034],
          [1.225, 0.004, 0.004, -0.034],
        ],
        true,
      ),
      mat,
    );

    mesh(
      body,
      skin([
        [-1.76, 0.81, 0.45, -0.09],
        [-1.14, 1.096, 0.58, -0.069],
        [-0.773, 1.064, 0.575, -0.076],
        [-0.574, 0.962, 0.493, -0.057],
        [-0.46, 0.77, 0.453, -0.061],
        [-0.337, 0.453, 0.352, -0.069],
        [-0.17, 0.252, 0.27, -0.065],
        [0.085, 0.223, 0.254, -0.078],
        [0.207, 0.212, 0.238, -0.071],
        [0.323, 0.204, 0.226, -0.046],
        [0.46, 0.178, 0.14, 0],
      ]),
      mat,
    );

    scene.userData.surfaces = [head.children[0], body.children[1]];
    joinNeck(head.children[0].geometry, body.children[1].geometry);
    // Reuse the skin buffers and shader. Both partners follow the current
    // pose, even when another archetype interrupts a transition.
    const partners = [0, 1].map(() => {
      const figure = body.clone();
      const surface = mat.clone();
      surface.uniforms = {
        ...mat.uniforms,
        headPose: { value: figure.children[0].matrix },
        exposure: { value: 0 },
        pulse: { value: 0 },
      };
      figure.traverse((node) => {
        if (node.isMesh) node.material = surface;
      });
      figure.visible = false;
      scene.add(figure);
      return { figure, exposure: surface.uniforms.exposure, pulse: surface.uniforms.pulse };
    });
    // Sample the skull and shoulder geometry itself for the Drifter.
    const fragments = [];
    for (const part of [head, body]) {
      const original = part.children.find((c) => c.isMesh);
      const grains = new T.ShaderMaterial({
        uniforms: { clock: { value: 0 }, amount: { value: 0 } },
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
        vertexShader: `uniform float clock,amount;varying float alpha;
          float hash(vec3 p){ p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z); }
          void main(){
            float seed=hash(position*109.83);
            float u=fract(seed+clock*.103);
            vec3 p=position;
            // Threads leave the back of the profile, split by latitude,
            // then drift apart. Keep the front of the face intact.
            float pull=smoothstep(0.,1.,u);
            float band=floor((p.y+1.8)*5.);
            float wind=sin(band*1.67+clock*.67);
            p+=normal*.085*pull;
            p.z-=pull*(1.37+.55*wind);
            p.y+=pull*(.36+.21*sin(band*.83+clock*.8+u*3.));
            p.x+=pull*(.53*wind-.27);
            p.y+=.055*pull*sin(11.*p.x+clock);
            vec4 mv=modelViewMatrix*vec4(p,1.);
            gl_Position=projectionMatrix*mv;
            gl_PointSize=(1.45+2.35*seed)*(1.-.39*u);
            alpha=amount*.81*(1.-smoothstep(.39,1.,u))*smoothstep(.025,.24,u);
          }`,
        fragmentShader: `varying float alpha;void main(){
          float d=length(gl_PointCoord-.5);
          gl_FragColor=vec4(mix(vec3(.56,1.,.12),vec3(.96,1.,.92),smoothstep(.09,.43,alpha)),alpha*(1.-smoothstep(.1,.5,d)));
        }`,
      });
      const cloud = attach(part, new T.Points(original.geometry, grains));
      cloud.frustumCulled = false;
      fragments.push(cloud);
    }

    // The focal plane cuts across the rig. Each arc drifts in and out
    // according to its own eye-space depth, including during a drag.
    const optics = (scene.userData.optics = {
      screen: { value: new T.Vector3() },
      scan: { value: new T.Vector2() },
      focalPlane: { value: 0 },
    });
    const lens = `
      uniform vec3 screen;
      uniform vec2 scan;
      uniform float focalPlane;
      varying float distanceZ;
      float defocus(){
        float depth=distanceZ-focalPlane;
        return smoothstep(.26,1.7,abs(depth));
      }
      float visibleInk(){
        vec2 uv=gl_FragCoord.xy*screen.xy;
        float y=uv.y+.027*(uv.x-.5);
        float coverage=smoothstep(-.09,.09,min(y-scan.x,scan.y-y));
        float shade=.26+.74*smoothstep(.128,.287,abs(uv.y-.5));
        float margin=smoothstep(.04,.15,uv.y)*(1.-smoothstep(.86,.965,uv.y));
        return screen.z*coverage*shade*margin;
      }`;
    const rig = group(scene);
    const band = new T.RingGeometry(0.89, 1.11, 192);
    const wires = Array.from({ length: 11 }, (_, i) => {
      const material = new T.ShaderMaterial({
        uniforms: {
          ...optics,
          ink: { value: new T.Color(0xeaeaea) },
          strength: { value: 0 },
          marker: { value: new T.Vector2() },
          weight: { value: i ? 0.42 : 0.81 },
        },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
          varying vec2 point;
          varying float distanceZ;
          void main(){
            point=position.xy;
            vec4 p=modelViewMatrix*vec4(position,1.);
            distanceZ=p.z+8.;
            gl_Position=projectionMatrix*p;
          }`,
        fragmentShader: `${lens}
          varying vec2 point;
          uniform vec3 ink;
          uniform float strength, weight;
          uniform vec2 marker;
          void main(){
            float radius=length(point);
            float blur=defocus();
            float px=clamp(length(vec2(dFdx(radius),dFdy(radius))),.0005,.055);
            float edge=(radius-1.)/px;
            float width=weight+.97*blur;
            float stroke=exp(-.5*edge*edge/(width*width))*weight/width;
            // A pin and a short highlight ride along each bearing.
            vec2 pin=vec2(cos(marker.x),sin(marker.x));
            float d=length(point-pin);
            float bead=1.-smoothstep(marker.y,marker.y+px*(1.+blur*2.),d);
            float light=stroke*(.88+.48*exp(-d*7.))+bead*(1.-.58*blur);
            gl_FragColor=vec4(ink,min(1.,light*strength)*visibleInk());
          }`,
      });
      return mesh(rig, band, material);
    });
    // The moving instrument belongs to the lead orbit. Its graduations,
    // sight and markers stay in perspective throughout a change of pose.
    const instrument = mesh(
      wires[0],
      new T.PlaneGeometry(2.6, 2.6),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { ...mat.uniforms, ...optics },
        vertexShader: `varying vec2 point;
        varying float distanceZ;
        void main(){
          point=position.xy;
          vec4 p=modelViewMatrix*vec4(position,1.);
          distanceZ=p.z+8.;
          gl_Position=projectionMatrix*p;
        }`,
        fragmentShader: `${lens}
        varying vec2 point;
        uniform float weights[10], clock;
        uniform vec3 pointer;
        float line(float d,float width,float aa){
          return 1.-smoothstep(width,width+aa,abs(d));
        }
        void main(){
          float r=length(point);
          float blur=defocus();
          float aa=clamp(fwidth(r)*(.78+1.3*blur),.002,.032);
          float a=atan(point.y,point.x+.000001)/6.2831853;
          float phase=fract(clock*.051+pointer.x*.32-a);
          float edge=r-1.;
          float bright=0.,ink=0.;
          if(weights[2]>.001){
            // Short-range sweep and a reticle in the Scout's lens.
            float sweep=fract(clock*.24-a+pointer.y*.44);
            vec2 crosshair=abs(point);
            float crossline=line(min(crosshair.x,crosshair.y),.008,aa);
            ink+=weights[2]*(crossline*(smoothstep(.41,.81,r)+1.-smoothstep(.13,.25,r))
              +.55*line(r-.6,.007,aa))*(1.-smoothstep(1.18,1.24,r));
            bright+=weights[2]*(.56*exp(-sweep*10.)+.86*exp(-sweep*180.))*(1.-smoothstep(.96,1.,r));
            bright+=weights[2]*line(edge,.022,aa);
          }
          // A travelling packet, three waypoints and a slow calendar arc
          // each use the same bearing as the orbit's moving light.
          float packet=exp(-phase*14.);
          float trail=weights[0]*packet+weights[1]*exp(-phase*6.)
                     +weights[3]*exp(-phase*4.)+weights[5]*(.31+.69*exp(-phase*7.))
                     +weights[6]*(1.-smoothstep(.17,.19,phase))+.43*weights[7]*packet;
          bright+=trail*line(edge,.014,aa);
          float places=abs(fract(3.*a+.17)-.5);
          float stops=weights[5]*line(places,.005,.008);
          bright+=stops*line(edge,.047,aa);
          float scale=weights[0]+weights[4]+weights[6]+.34*weights[3];
          // A second set of marks on the slipstream and paired route segments.
          float chequer=1.-smoothstep(.28,.35,abs(fract(24.*a)-.5));
          ink+=chequer*line(edge+.062,.003,aa)*(.72*weights[1]+.65*weights[5]);
          bright+=weights[7]*line(edge+.044,.004,aa)*exp(-phase*6.);
          float period=abs(fract(72.*a+.5)-.5);
          float major=1.-smoothstep(.04,.08,abs(fract(12.*a+.5)-.5));
          float mark=line(period,.083,.082);
          ink+=scale*mark*line(edge-.034,.024+major*.055,aa)*(.44+.55*major);
          float alpha=clamp(bright+ink,0.,1.);
          gl_FragColor=vec4(mix(vec3(.94,.96,.91),vec3(.59,1.,.067),min(1.,bright/(alpha+.001))),alpha*visibleInk()*(1.-.54*blur));
        }`,
      }),
    );

    // Instanced graduations widen and soften with the orbit beneath them.
    function graduations(colored) {
      return new T.ShaderMaterial({
        uniforms: { ...optics, tint: { value: new T.Color() }, strength: { value: 1 } },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `
          uniform float focalPlane;
          varying float distanceZ;
          varying vec3 colorInk;
          varying float across;
          void main(){
            mat4 matrix=modelViewMatrix*instanceMatrix;
            distanceZ=matrix[3].z+8.;
            float blur=smoothstep(.26,1.7,abs(distanceZ-focalPlane));
            across=position.x*2.;
            vec3 pos=position;
            pos.x*=1.+blur*2.;
            colorInk=${colored ? 'instanceColor' : 'vec3(1.)'};
            gl_Position=projectionMatrix*matrix*vec4(pos,1.);
          }`,
        fragmentShader: `${lens}
          uniform float strength;
          uniform vec3 tint;
          varying vec3 colorInk;
          varying float across;
          void main(){
            float blur=defocus();
            float alpha=mix(1.,.58*exp(-across*across*2.),blur);
            gl_FragColor=vec4(colorInk*tint,alpha*visibleInk()*strength);
          }`,
      });
    }
    // Short etched marks form a sight for the Scout and a meridian for the Keeper.
    const ticks = new T.InstancedMesh(new T.PlaneGeometry(), graduations(false), 120);
    const tick = new T.Object3D();
    for (let i = 0; i < ticks.count; i++) {
      const a = (tau * i) / ticks.count;
      const length = i % 30 === 0 ? 0.19 : i % 5 === 0 ? 0.082 : 0.03;
      tick.position.set(sin(a) * (1 + length * 0.5), cos(a) * (1 + length * 0.5), 0);
      tick.scale.set(i % 5 === 0 ? 0.008 : 0.004, length, 0.007);
      tick.rotation.z = -a;
      tick.updateMatrix();
      ticks.setMatrixAt(i, tick.matrix);
    }

    rig.add(ticks);
    // One row of equally spaced beats per figure. The moving crest
    // reaches each crown exactly when that silhouette catches the light.
    const beats = 25;
    const cadence = new T.InstancedMesh(new T.PlaneGeometry(), graduations(true), 3 * beats);
    cadence.frustumCulled = false;
    scene.add(cadence);
    rig.traverse((part) => part.layers.set(1));
    cadence.layers.set(1);
    const ink = new T.Color();
    const trio = [body, partners[0].figure, partners[1].figure];
    function drawCadence(amount, phase, span) {
      cadence.visible = amount > 0.002;
      if (!cadence.visible) return;
      cadence.material.uniforms.strength.value = amount * 0.85;
      for (let j = 0; j < 3; j++) {
        const side = j === 0 ? 0 : j === 1 ? 1 : -1,
          actor = trio[j],
          scale = actor.scale.x;
        const center = actor.position;
        for (let k = 0; k < beats; k++) {
          const f = k / (beats - 1) - 0.5;
          const wave = pow(0.5 + 0.5 * cos(phase - ((side + f) * tau) / 3), 11);
          const major = k % 6 === 0;
          const len = scale * (0.042 + (major ? 0.068 : 0) + 0.154 * wave);
          const x = span * f;
          tick.position.set(
            center.x + x,
            center.y + scale * (1.18 + 0.19 * cos(tau * f)) + len / 2,
            center.z - 0.22,
          );
          tick.scale.set((major ? 0.016 : 0.01) * scale, len, 0.017 * scale);
          tick.rotation.z = 0;
          tick.updateMatrix();
          const index = beats * j + k;
          cadence.setMatrixAt(index, tick.matrix);
          ink.setRGB(0.56 + 0.1 * wave, 0.56 + 0.44 * wave, 0.56 - 0.52 * wave);
          cadence.setColorAt(index, ink);
        }
      }
      cadence.instanceMatrix.needsUpdate = true;
      cadence.instanceColor.needsUpdate = true;
    }
    const particles = new Float32Array(6400 * 3),
      rands = new Float32Array(6400 * 3);
    let seed = 32093;
    const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < rands.length; i++) rands[i] = rng();
    const dustG = new T.BufferGeometry();
    const points = new T.BufferAttribute(particles, 3);
    dustG.setAttribute('position', points);
    const dust = attach(
      scene,
      new T.Points(
        dustG,
        new T.PointsMaterial({
          color: 0xffffff,
          transparent: true,
          size: 0.005,
          opacity: 0.6,
          depthWrite: false,
        }),
      ),
    );
    dust.frustumCulled = false;
    // Angle, head pitch, body lean, pose height, size, number of instruments.
    const poses = [
      [0.81, -0.09, 0, 0, 0.96, 10],
      [-1.35, 0.22, 0.32, 0.1, 0.84, 6],
      [1.33, -0.055, -0.055, -0.21, 1.18, 9],
      [1.34, 0.05, -0.052, -0.05, 0.96, 10],
      [-0.69, 0.085, 0, -0.04, 0.94, 10],
      [1.32, -0.39, -0.23, 0.044, 0.89, 11],
      [0.02, -0.06, 0, -0.01, 0.91, 11],
      [-1.27, -0.2, 0.12, -0.1, 1.07, 4],
      [-0.34, -0.12, 0, 0, 0.755, 2],
      [1.33, -0.24, -0.28, -0.12, 1.13, 3],
    ];
    let animation = 1.32,
      lastTick = null,
      turnSpeed = 0;
    const offsets = [0, -0.13, -0.25, 0.07, 0, 0.08, 0, -0.12, 0, 0.18];
    const softness = [0.89, 1.23, 1, 0.98, 0.73, 1.23, 1.16, 1.12, 0.86, 1.12];
    const tempos = window.FTIdentity.types.map((item) => item.pace);
    return ({
      w,
      h,
      t,
      turn,
      velocity = 0,
      mx,
      my,
      hover = 0,
      hit,
      age,
      print,
      thumb,
      weights,
      stroke,
      still,
      ensemble = 1,
    }) => {
      const weighted = (values) => weights.reduce((n, a, i) => n + a * values[i], 0);
      const blendPose = (rows) => rows[0].map((_, k) => weights.reduce((n, a, i) => n + a * rows[i][k], 0));
      const cfg = blendPose(poses);
      const jolt = hit * Math.exp(-age * 2.4);
      // Integrate the change in pace. Re-scaling absolute time would spin the
      // portrait through many revolutions when browsing after a long session.
      const pace = weighted(tempos);
      if (!still && !thumb) {
        const dt = max(0, min(0.065, t - (lastTick ?? t)));
        animation += dt * pace;
        turnSpeed = mix(turnSpeed, velocity, 1 - Math.exp(-12 * dt));
        lastTick = t;
      }
      const t1 = still || thumb ? t * pace : animation;
      scene.userData.light = blendPose(direction);
      const size = min(thumb ? 1.27 : print ? 1.19 : 1.29, (w / h) * 2.6) * cfg[4];
      const y = cfg[3] - 0.01 + 0.025 * sin(t1 * 1.1);
      // Sprinter has two receding afterimages, Switch two opposing profiles,
      // Regular three evenly spaced figures moving in time.
      const sprint = weights[1] * ensemble,
        swap = weights[7] * ensemble,
        regular = weights[8] * ensemble;
      const drift = weights[9];
      const yaw = cfg[0] + turn + mx * 0.49;
      const flow = sin(yaw);
      scene.userData.diffusion = [weighted(softness), sprint, swap, drift];
      scene.userData.wind = [flow, still || thumb ? 0 : min(1, max(-1, turnSpeed * 0.16))];
      optics.focalPlane.value = 0.36 + 0.56 * sin(yaw * 1.23 + t1 * 0.59) + my * 0.57;
      const spread = min(1, (w / h) * 1.22);
      const rhythm = t1 * 3.1 + mx * 2;
      body.scale.setScalar(size * (1 - (1 - spread) * (0.32 * swap + 0.21 * sprint + 0.19 * regular)));
      body.position.y = y;
      body.position.x = size * (weighted(offsets) * min(1, w / h) - 0.046 * sin(cfg[0]) + 0.57 * cfg[2]);
      body.position.x -= size * spread * (0.69 * sprint + 0.62 * swap);
      // Keep the Scout's eyepiece and both profiles of the Switch in frame.
      body.position.x -= size * (1 - spread) * (0.285 * weights[2] + 0.15 * swap - 0.12 * sprint);
      body.rotation.set(
        my * 0.19,
        cfg[0] * 0.65 + 0.089 * sin(t1 * 0.66) + turn + mx * 0.49,
        cfg[2] * 0.72,
        'YXZ',
      );
      head.rotation.set(
        cfg[1] + 0.055 * sin(t1 * 0.72),
        cfg[0] * 0.35 + 0.11 * sin(t1 * 0.41),
        cfg[2] * 0.25,
        'YXZ',
      );
      scene.userData.anchorHead();
      mat.uniforms.clock.value = t1;
      mat.uniforms.pointer.value.set(mx, my, hover * (thumb ? 1 : 0.53));
      mat.uniforms.weights.value = weights;
      mat.uniforms.morph.value = stroke + 0.68 * jolt;
      partners.forEach(({ figure, exposure }, i) => {
        const paired = i === 0 ? swap : 0;
        const strength = paired + sprint + regular;
        figure.visible = strength > 0.002;
        if (!figure.visible) return;
        const side = i === 0 ? 1 : -1,
          depth = i + 1;
        const shift =
          spread *
          (1.43 * paired + sprint * depth * (0.78 + 0.045 * sin(t1 * 2 - depth)) + regular * side * 1.41);
        figure.position.copy(body.position);
        figure.position.x += size * shift;
        figure.position.z -= 0.48 + depth * sprint * 0.72 + regular * 0.36;
        figure.position.y +=
          size * (sprint * depth * 0.046 + regular * (0.075 + 0.038 * cos(rhythm - (side * tau) / 3)));
        figure.scale
          .copy(body.scale)
          .multiplyScalar(1 + 0.056 * paired - 0.06 * depth * sprint - 0.027 * regular);
        figure.rotation.copy(body.rotation);
        figure.rotation.y += 1.68 * paired + 0.27 * side * regular;
        figure.rotation.z -= 0.21 * paired + 0.06 * depth * sprint;
        const partnerHead = figure.children[0];
        partnerHead.rotation.copy(head.rotation);
        partnerHead.rotation.y += 0.94 * paired + 0.21 * side * regular;
        partnerHead.rotation.x += 0.18 * paired + 0.07 * sin(t1 - depth) * strength;
        partnerHead.rotation.y += regular * 0.16 * sin(rhythm - (side * tau) / 3);
        partnerHead.position
          .copy(neck)
          .applyQuaternion(partnerHead.quaternion)
          .negate()
          .add(neck)
          .lerp(head.position, 1 - regular);
        exposure.value = 0.98 * paired + (0.77 - 0.26 * i) * sprint + 0.93 * regular;
      });
      const beat = (offset) => regular * pow(0.5 + 0.5 * cos(rhythm - offset), 4);
      mat.uniforms.pulse.value = beat(0);
      partners[0].pulse.value = beat(tau / 3);
      partners[1].pulse.value = beat(-tau / 3);
      drawCadence(regular, rhythm, size * spread * 1.38);
      for (const layer of fragments) {
        layer.visible = weights[9] > 0.001;
        layer.material.uniforms.clock.value = t1;
        layer.material.uniforms.amount.value = weights[9];
      }
      // One moving graduated scale, carried between the instruments. It
      // becomes a horizontal bearing, a viewfinder or a tilted orbital dial.
      instrument.visible = weights[9] + weights[8] < 0.999;
      const marks = weights[0] + weights[2] + weights[3] + weights[6];
      ticks.visible = marks > 0.001;
      if (ticks.visible) {
        const anchor = weights[0] / marks,
          aim = weights[2] / marks,
          loyal = weights[3] / marks;
        ticks.material.uniforms.strength.value = 0.91 * marks;
        ticks.material.uniforms.tint.value.setRGB(1 - aim * 0.33, 1, 1 - aim * 0.85);
        ticks.scale.setScalar(1.176 - 0.75 * aim + 0.124 * anchor + 0.184 * loyal);
        ticks.position.set(0.665 * aim, 0.78 * aim - 0.65 * anchor + 0.12 * loyal, 0);
        ticks.rotation.set(1.21 * anchor + 0.49 * loyal, 0.16 + 0.03 * aim + 0.66 * loyal, 0, 'YXZ');
        ticks.rotateZ(0.094 * t1);
      }
      rig.position.copy(body.position);
      rig.scale.setScalar(size);
      rig.rotation.set(my * 0.13, turn * 0.38 + mx * 0.37, 0.13 * stroke);
      const dustFactor = 0.082 + 0.47 * weights[9] + 0.358 * weights[5] + 0.208 * weights[1] + 0.19 * marks;
      const N = Math.floor(min(1, dustFactor + 0.15 * stroke + 0.8 * jolt) * 6400);
      for (let i = 0; i < N; i++) {
        const b = i * 3,
          r = rands[b],
          theta = tau * rands[b + 1] + t * 0.12;
        const v = rands[b + 2],
          mobile = w < h;
        const rad = (0.49 + 0.72 * r * r) * (1 + 0.22 * stroke + 0.4 * jolt);
        particles[b] = sin(theta) * rad * (mobile ? 1 : 1.38) + r * 1.32 * weights[1];
        particles[b + 1] = v * 2.42 - 1.15 + 0.052 * sin(theta * 3 + t);
        particles[b + 2] = cos(theta) * rad;
      }

      dust.scale.setScalar(size);
      dust.rotation.y = turn * 0.5;
      points.needsUpdate = true;
      dustG.setDrawRange(0, N);
      wires.forEach((g, i) => {
        const p = t1 * 0.32 + i * 2.4;
        let strength = 0,
          u = 0,
          v = 0,
          radius = 0,
          pitch = 0,
          bend = 0,
          roll = 0;
        for (let now = 0; now < poses.length; now++) {
          const weight = weights[now],
            count = poses[now][5];
          if (!weight || i >= count) continue;
          const j = i / (count - 1);
          let r = 1,
            x = 0,
            y = 0,
            z = 0,
            X = 0,
            Y = 0,
            Z = 0;
          switch (now) {
            case 0:
              // Waterline and keel, with two meridians pinned to the head.
              if (i === 0 || i > 7) {
                r = 1.31 + (i === 8 ? 0.098 : i === 9 ? -0.085 : 0);
                Y = 1.19 + (i - 1) * 0.056;
                Z = 0.14;
              } else {
                r = 0.67 + 1.14 * j;
                X = 1.21 + 0.025 * sin(p * 0.6);
                y = -0.32 - 0.64 * j;
              }
              break;
            case 1:
              // Slipstream follows the line of the three receding heads.
              r = (1.16 + j * 0.62) * (0.46 + 0.54 * spread);
              X = 1.501;
              Z = -0.21;
              y = 1.1 - j * 1.67 + 0.039 * sin(2.8 * t1 - i);

              x = 0.32;
              break;
            case 2:
              // A calibrated lens in front of the eye, traced back to
              // broader cross-sections through the same optical axis.
              r = i < 4 ? 0.272 + i * 0.051 : 0.53 + (i - 4) * 0.135;
              Y = i < 4 ? 0.19 : 1.01 + 0.09 * j;
              Z = i < 4 ? 0 : -0.18;
              x = i < 4 ? 0.665 : 0.62 - (i - 3) * 0.263;
              y = i < 4 ? 0.78 : 0.56 - (i - 3) * 0.101;
              break;
            case 3:
              // Two families of nested paths with a shared focal point.
              r = 1.02 + j * 0.38;
              X = (i % 2 ? 0.52 : -0.52) + 0.18 * j;
              Y = 0.54 + 0.4 * j;
              Z = 0.47 + 0.12 * sin(t1 * 0.41);
              y = 0.12;
              break;
            case 4:
              y = i ? (j - 0.5) * 2.7 : 0.24 - 0.97 * cos(t1 * 1.18);
              r = 0.84 + 0.5 * (1 - smooth((y + 0.62) / 0.55));
              X = 1.34;
              break;
            case 5:
              // A fixed route crosses a rotating family of meridians.
              r = i ? 1.28 : 1.42;
              X = i ? 0.23 : 0.96;
              Y = i ? j * PI + t1 * 0.14 : 0.09;
              Z = -0.59;
              break;
            case 6:
              // The outer calendar surrounds a narrow fan of inner arcs.
              r = i ? 1.15 : 1.18;
              Y = i ? 1.26 : 0.16;
              Z = i ? j * 0.88 - 0.45 : 0;
              break;
            case 7:
              // Crossed paths, one pair per profile.
              r = 0.43 + 1.39 * spread + (i > 1 ? 0.095 : 0);
              x = 0.68 * spread;
              Z = (i % 2 ? 1 : -1) * (0.47 + 0.09 * cos(t) + 0.53 * (1 - spread));
              X = 1.34 + (i > 1 ? 0.058 : 0);
              break;
            case 8:
              r = 2.26 * spread;
              X = 1.45;
              y = -0.95 + j * 0.13;
              break;
            case 9:
              // Wind contours follow the stream behind the head.
              x = -0.52 * flow;
              y = 0.49 + j * 0.25;
              r = 0.96 + j * 0.34;
              X = 1.37 + 0.11 * sin(p);
              Z = -flow * (0.24 + j * 0.09);
              Y = 0.08 * sin(t1 + j);
              break;
          }
          strength += weight;
          u += x * weight;
          v += y * weight;
          radius += r * weight;
          pitch += X * weight;
          bend += Y * weight;
          roll += Z * weight;
        }
        g.visible = strength > 0.001;
        if (!g.visible) return;
        const level = weights[4] * (1 - Math.min(1, Math.abs(v / strength - 0.24 + 0.97 * cos(t1 * 1.18))));
        const { strength: alpha, marker, ink } = g.material.uniforms;
        const lead = 0.91 - 0.42 * drift - 0.23 * regular;
        alpha.value = (i ? 0.29 + 0.12 * marks + 0.51 * level + 0.14 * sprint : lead) * strength;
        // The illuminated path passes from one profile to the other.
        const swapPhase = 0.5 + 0.5 * sin(t1 * 1.17);
        if (i < 2) {
          const pulse = swap * (i ? swapPhase : 1 - swapPhase);
          const lime = (i ? 0 : 1 - swap) + pulse;
          ink.value.setRGB(0.88 - 0.16 * lime, 0.9 + 0.1 * lime, 0.88 - 0.68 * lime);
          alpha.value = mix(alpha.value, 0.42 + 0.54 * (i ? swapPhase : 1 - swapPhase), swap);
        }
        g.position.set(u / strength, v / strength, 0);
        g.scale.setScalar((radius / strength) * (1 + 0.018 * sin(p) + 0.14 * jolt));
        g.rotation.set(pitch / strength, bend / strength, roll / strength, 'ZYX');
        marker.value.set(
          p,
          (i === 0 ? 0.019 : 0.011) * (1 + weights[2] * 1.8 + weights[3] * 0.92 + weights[4] * 0.93 - regular * 0.48),
        );
      });
    };
  }

  return { portrait, exposure, shapeField, gesture };
})();
