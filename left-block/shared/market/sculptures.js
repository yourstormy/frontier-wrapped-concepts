// Shared solid models for the trader portraits and the reward reveal.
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
  const basic = (color) => new T.MeshBasicMaterial({ color });
  const color = (hex) => new T.Color(hex).convertLinearToSRGB();
  const orbit = (root, r, width, mat) => mesh(root, new T.TorusGeometry(r, width, 6, 180), mat);

  // A single turned edge shader handles engraved side fluting, grooves between
  // medals, the brushed circular face and the little timing marks on the rim.
  function minted(tint, discs = 1) {
    return new T.ShaderMaterial({
      uniforms: {
        alloy: { value: color(tint) },
        discs: { value: discs },
        clock: { value: 0 },
        on: { value: 0 },
        rise: { value: 1 },
      },
      vertexShader: `varying vec3 N,V,P; varying vec2 U;
 void main(){P=position;U=uv;vec4 eye=modelViewMatrix*vec4(P,1.);V=-eye.xyz;
 N=normalMatrix*normal;gl_Position=projectionMatrix*eye;}`,
      fragmentShader: `varying vec3 N,V,P;varying vec2 U;uniform vec3 alloy;uniform float on,discs,clock,rise;
 float spec(float d,float f){return exp(-d*d*f);}
 void main(){
 vec3 n=normalize(N);vec3 r=reflect(-normalize(V),n);
 vec3 base=mix(alloy,vec3(.69,1.,.12),on);
 float ang=atan(P.z,P.x),a=ang+clock*.3;
 float edge=fract(U.y*discs);float rib=sin(ang*158.);
 float key=.25+.25*sin(ang*3.+clock)+.39*pow(abs(sin(ang*4.+clock*.7)),12.);
 float x=r.x-.38*sin(clock);
 float l=.17+key+.53*spec(x+.63,27.)+.62*spec(x-.34,145.)+.62*spec(x-.18,7.);
 float fres=1.-abs(dot(normalize(V),n));
 l+=.81*max(0.,fres);
 l*=.84+.14*rib;
 l*=smoothstep(.005,.09,edge)*smoothstep(.0,.09,1.-edge);
 l+=.52*spec(edge-.79,450.);
 if(abs(n.y)>.999||abs(P.y)>.4999){
   float d=length(P.xz);
   l=.26+.38*pow(abs(cos(a-.34)),4.)+.64*pow(abs(sin(a+.71)),24.)+.12*cos(13.*a)+.065*sin(374.*d);
   l+=.29*on;
   if(d>.76 && d<.9)l*=.4+step(.32,cos(ang*84.))*.54;
   if(d>.91)l=1.+.51*sin(ang*3.);
   if(abs(d-.705)<.015)l=.08;
   if(abs(d-.735)<.012)l=1.23;
 }
 vec3 col=base*l+vec3(.46)*max(l-1.,0.);
 gl_FragColor=vec4(col*rise,1.);}`,
    });
  }
  function seal(parent, tint) {
    const body = group(parent);
    const mat = minted(tint),
      coin = mesh(body, new T.CylinderGeometry(1, 1, 1, 144), mat);
    coin.scale.y = 0.14;
    const mark = group(body, 0, 0.075, 0);
    const stamp = basic('#101110');
    for (const [l, b, r, t] of window.FTPage.FT_BARS)
      mesh(
        mark,
        new T.BoxGeometry((r - l) / 66, 0.02, (t - b) / 66),
        stamp,
        ((l + r) / 2 - 40) / 66,
        0,
        ((b + t) / 2 - 40) / 66,
      );
    return { body, mat };
  }
  // Cross sections for a faceless portrait. Radii and centres follow the skull,
  // cheekbones, jaw, neck and shoulder girdle. The face points towards +Z.
  function skin(rows, face = false) {
    const pts = rows.map(([y, rx, rz, z]) => new T.Vector4(y, rx, rz, z));
    const samples = 128,
      rings = face ? 140 : 58,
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
    g.computeVertexNormals();
    return g;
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
    const post = new T.Scene(),
      eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const shader = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        source: { value: target.texture },
        develop: { value: new T.Vector2(-1, 2) },
        caseMix: { value: 0 },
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
 uniform sampler2D source;uniform float caseMix,pull,drift;uniform vec2 develop;uniform vec2 dir,texel;uniform float time,gain,opening;
 float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){
  vec2 uv=st;
  float seed=hash(floor(gl_FragCoord.xy)+floor(time*12.));
  vec4 sampleColor=texture2D(source,uv);
  vec3 base=sampleColor.rgb;
  vec2 d=texel*(2.5+opening*5.);
  vec3 local=(base*2.+texture2D(source,uv+d).rgb+texture2D(source,uv-d).rgb+texture2D(source,uv+vec2(-d.x,d.y)).rgb+texture2D(source,uv+vec2(d.x,-d.y)).rgb)/6.;
  vec3 trail=vec3(0.);
  vec2 delta=dir*(1.+opening*1.65);
  for(int i=0;i<14;i++){
   float k=(float(i)+seed)/14.;
   vec2 q=uv+(k-.13)*delta;
   vec2 shift=d*(1.+k*4.)*vec2(cos(35.*k),sin(35.*k));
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
  // Rack focus follows the hand. Gather on both sides of its moving
  // silhouette, then converge on the fingertip at the moment of contact.
  float softness=min(1.,pull)*(1.-smoothstep(.46,.78,uv.x));
  if(softness>.001){
    vec3 exposure=vec3(0.);
    vec2 axis=normalize(vec2(1.,.23));
    vec2 stepSize=texel*softness*min(1./texel.y,1152.);
    for(int i=0;i<18;i++){
      float f=(float(i)+seed)/18.;
      vec2 offset=axis*((f-.5)*.093-.023*drift)+vec2(0.,.017*cos(f*44.));
      exposure+=texture2D(source,uv-offset*stepSize).rgb;
    }
    light=mix(light,exposure*(gain/17.),min(.98,1.16*sqrt(softness)));
  }
  float gate=smoothstep(.11,.94,light.g);
  vec3 v=mix(light,vec3(1.),.095*gate);
  // A fine contact-print screen breaks up the illuminated surface.
  float grain=(seed-.5)*(.018+.2*sqrt(clamp(light.r,0.,1.)));
  vec2 cell=gl_FragCoord.xy*mat2(.85,.53,-.53,.85);
  float screen=cos(cell.x*1.55)*cos(cell.y*1.55);
  v*=.94+.14*screen;
  float portrait=.33+.67*smoothstep(.136,.339,abs(uv.y-.51));
  float enclosure=.83+.18*smoothstep(.09,.38,abs(uv.y-.5));
  v*=mix(portrait,enclosure,caseMix);
  grain*=1.+.38*caseMix;
  // Leave the gaps between the two enclosures transparent for the
  // seven projected wires. Keep the illuminated edges premultiplied.
  float coverage=max(sampleColor.a,smoothstep(.001,.09,light.g));
  // Deposit the actual lit surface behind a rolling line of grains.
  float scan=uv.y+.027*(uv.x-.5)+.008*(seed-.5);
  float edge=min(scan-develop.x,develop.y-scan);
  coverage*=smoothstep(-.1,.1,edge);
  v+=vec3(.56,.89,.13)*(.24*exp(-abs(edge)*48.)+.16*exp(-abs(edge)*183.));
  gl_FragColor=vec4((vec3(.032,.035,.032)+(v+grain)*falloff)*coverage,coverage);
 }`,
    });
    const quad = mesh(post, new T.PlaneGeometry(2, 2), shader);
    return {
      render(gl, scene, camera, width, height, time, style, stroke, develop, metal = style === 10 ? 1 : 0) {
        shader.uniforms.caseMix.value = metal;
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
        morph: { value: 0 },
        exposure: { value: 1 },
      },
      side: T.DoubleSide,
      vertexShader: `${shapeField}
      varying vec3 norm,eye,positionOS;
      void main(){
        vec3 p=sculpt(position);
 positionOS=p;
 vec4 v=modelViewMatrix*vec4(p,1.);
 norm=normalize(normalMatrix*normal);eye=-v.xyz;
 gl_Position=projectionMatrix*v;}`,
      fragmentShader: `
 uniform float clock,morph,exposure,weights[10];
 varying vec3 norm,eye,positionOS;
 float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){
 vec3 n=normalize(norm),v=normalize(eye);
 vec3 p=positionOS;
 float rim=pow(max(0.,1.-abs(dot(n,v))),1.28);
 float side=1.-2.*(weights[2]+weights[5]+weights[8]);
 float lamp=dot(n,normalize(vec3(-.86*side,.47,.31+.23*sin(clock))));
 float back=dot(n,normalize(vec3(.87*side,.12,-.05)));
 float grain=hash(floor(gl_FragCoord.xy)+floor(clock*8.));
 float strip=sin(174.*p.y+.57*sin(clock*1.2));
 float cut=abs(fract(p.y*6.8-clock*.54)-.5);
 float a=.015+1.23*pow(max(0.,lamp),2.28)+.49*pow(max(0.,back),4.)+.93*rim;
 float section=fract((p.y+.008)/.143);
 float ray=weights[0]*(1.-smoothstep(0.,.021,abs(p.y+.64+.085*sin(clock))))
   +weights[1]*step(.976,sin(26.*p.y+4.*clock))
   +weights[2]*exp(-abs(p.y-.61-.24*sin(clock))*68.)
   +weights[4]*(1.-smoothstep(.012,.082,abs(p.y-.73*sin(clock*.74))))
   +weights[5]*.52*max(0.,p.y)+weights[6]*(.64+.34*cos(p.y*17.))
   +weights[7]*smoothstep(-.15,.15,p.x+.2*sin(clock))
   +weights[8]*step(.44,cut)+weights[9]*.5*max(n.y,0.);
 a=weights[0]*(a+.21*smoothstep(.86,1.,strip))
   +weights[1]*a*(.54+.86*step(-.1,strip))
   +weights[2]*(.04+.58*a+rim*.8)
   +weights[3]*(1.5*rim+.47*smoothstep(.0,.95,lamp)+.155*step(.0,sin(110.*p.x+clock)))
   +weights[4]*(a*.58+.61*(1.-smoothstep(.15,.37,section))+.15*step(.94,section))*smoothstep(.11,.15,section)
   +weights[5]*(.95*rim+.28*pow(max(0.,lamp),1.7)+.71*step(.98,cos(p.x*61.+p.z*16.+clock)))
   +weights[6]*(1.87*pow(rim,1.91)+.048*pow(max(lamp,0.),3.))
   +weights[7]*(.88*rim+.58*a+.18*step(.94,cos(41.*p.z)))
   +weights[8]*a*(.4+.8*step(.17,cut))
   +weights[9]*a*(.73+.68*grain)*smoothstep(.46,.58,grain-.36*p.x)
   +.055*morph;
 float fade=smoothstep(-1.44,-.65,p.y);
 float rimKey=.08+.92*smoothstep(.72,.92,abs(n.x));
 float highKey=smoothstep(.37,.91,p.y);
 float lit=mix(rimKey,1.,max(highKey,smoothstep(.72,1.08,-p.y)));
 lit*=.55+.45*smoothstep(.05,.61,abs(p.y));
 a=clamp(a*lit*1.06,0.,1.)*fade;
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
    // Reuse the skin buffers and shader. Both partners follow the current
    // pose, even when another archetype interrupts a transition.
    const partners = [0, 1].map(() => {
      const figure = body.clone();
      const surface = mat.clone();
      surface.uniforms = { ...mat.uniforms, exposure: { value: 0 } };
      figure.traverse((node) => {
        if (node.isMesh) node.material = surface;
      });
      figure.visible = false;
      scene.add(figure);
      return { figure, exposure: surface.uniforms.exposure };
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
            p+=normal*pow(u,2.)*.47;
            p.x-=u*u*.81;
            p.z-=u*u*1.23;
            p.y+=u*.14*sin(37.*seed+clock)+.38*u*u;
            vec4 mv=modelViewMatrix*vec4(p,1.);
            gl_Position=projectionMatrix*mv;
            gl_PointSize=(1.3+2.5*seed)*(1.-.63*u);
            alpha=amount*(.73-.66*u);
          }`,
        fragmentShader: `varying float alpha;void main(){
          float d=length(gl_PointCoord-.5);
          gl_FragColor=vec4(.93,.98,.86,alpha*(1.-smoothstep(.1,.5,d)));
        }`,
      });
      const cloud = attach(part, new T.Points(original.geometry, grains));
      cloud.frustumCulled = false;
      fragments.push(cloud);
    }

    // Different arrangements of the same instruments accompany each pose.
    const rig = group(scene);
    const wires = Array.from({ length: 13 }, (_, i) => {
      const ring = orbit(rig, 1, i === 0 ? 0.005 : 0.00185, basic(i === 0 ? '#bcff38' : '#eaeaea'));
      ring.material.transparent = true;
      ring.material.depthWrite = false;
      mesh(ring, new T.SphereGeometry(i === 0 ? 0.023 : 0.012, 14, 12), ring.material, 1);
      return ring;
    });
    scene.userData.wires = wires;
    // Short etched marks form a sight for the Scout and a meridian for the Keeper.
    const ticks = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), basic('#eceeea'), 120);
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
    ticks.material.transparent = true;
    ticks.material.opacity = 0.58;
    rig.add(ticks);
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
      [1.36, -0.04, -0.06, -0.28, 1.28, 9],
      [1.34, 0.05, -0.052, -0.05, 0.96, 10],
      [-0.82, 0.19, 0, 0, 0.89, 7],
      [2.08, -0.44, -0.24, 0.19, 0.76, 11],
      [0.02, -0.06, 0, -0.01, 0.91, 11],
      [-1.27, -0.2, 0.12, -0.1, 1.07, 2],
      [-0.59, 0, 0, 0.038, 0.69, 6],
      [1.33, -0.24, -0.28, -0.12, 1.13, 0],
    ];
    let animation = 1.32,
      lastTick = null;
    const offsets = [0, -0.13, -0.26, 0.07, 0, 0.08, 0, -0.12, 0, 0.18];
    const tempos = window.FTIdentity.types.map((item) => item.pace);
    return ({ w, h, t, turn, mx, my, hit, age, print, weights, stroke, still, ensemble = 1 }) => {
      const weighted = (values) => weights.reduce((n, a, i) => n + a * values[i], 0);
      const blendPose = (rows) => rows[0].map((_, k) => weights.reduce((n, a, i) => n + a * rows[i][k], 0));
      const cfg = blendPose(poses);
      const jolt = hit * Math.exp(-age * 2.4);
      // Integrate the change in pace. Re-scaling absolute time would spin the
      // portrait through many revolutions when browsing after a long session.
      const pace = weighted(tempos);
      if (!still) {
        animation += max(0, min(0.065, t - (lastTick ?? t))) * pace;
        lastTick = t;
      }
      const t1 = still ? t * pace : animation;
      scene.userData.light = blendPose(direction);
      const size = min(print ? 1.19 : 1.29, (w / h) * 2.6) * cfg[4];
      const y = cfg[3] - 0.01 + 0.025 * sin(t1 * 1.1);
      // Sprinter has two receding afterimages, Switch two opposing profiles,
      // Regular three evenly spaced figures moving in time.
      const sprint = weights[1] * ensemble,
        swap = weights[7] * ensemble,
        regular = weights[8] * ensemble;
      const spread = min(1, (w / h) * 1.22);
      body.scale.setScalar(size * (1 - (1 - spread) * (0.32 * swap + 0.21 * sprint + 0.19 * regular)));
      body.position.y = y;
      body.position.x = size * (weighted(offsets) * min(1, w / h) - 0.046 * sin(cfg[0]) + 0.57 * cfg[2]);
      body.position.x -= size * spread * (0.69 * sprint + 0.52 * swap);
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
          (1.28 * paired + sprint * depth * (0.78 + 0.045 * sin(t1 * 2 - depth)) + regular * side * 1.41);
        figure.position.copy(body.position);
        figure.position.x += size * shift;
        figure.position.z -= 0.48 + depth * sprint * 0.72 + regular * 0.36;
        figure.position.y += size * (sprint * depth * 0.046 + regular * 0.034 * sin(t1 + side));
        figure.scale
          .copy(body.scale)
          .multiplyScalar(1 + 0.056 * paired - 0.06 * depth * sprint - 0.085 * regular);
        figure.rotation.copy(body.rotation);
        figure.rotation.y += 1.68 * paired + 0.46 * side * regular;
        figure.rotation.z -= 0.21 * paired + 0.06 * depth * sprint;
        const partnerHead = figure.children[0];
        partnerHead.position.copy(head.position);
        partnerHead.rotation.copy(head.rotation);
        partnerHead.rotation.y += 0.94 * paired + 0.21 * side * regular;
        partnerHead.rotation.x += 0.18 * paired + 0.07 * sin(t1 - depth) * strength;
        exposure.value = 0.98 * paired + (0.77 - 0.26 * i) * sprint + 0.84 * regular;
      });
      for (const layer of fragments) {
        layer.visible = weights[9] > 0.001;
        layer.material.uniforms.clock.value = t1;
        layer.material.uniforms.amount.value = weights[9];
      }
      // One moving graduated scale, carried between the instruments. It
      // becomes a horizontal bearing, a viewfinder or a tilted orbital dial.
      const marks = weights[0] + weights[2] + weights[3] + weights[6];
      ticks.visible = marks > 0.001;
      if (ticks.visible) {
        const anchor = weights[0] / marks,
          aim = weights[2] / marks,
          loyal = weights[3] / marks;
        ticks.material.opacity = 0.86 * marks;
        ticks.material.color.setRGB(1 - aim * 0.33, 1, 1 - aim * 0.85);
        ticks.scale.setScalar(1.176 - 0.784 * aim + 0.124 * anchor + 0.184 * loyal);
        ticks.position.set(0.73 * aim, 0.745 * aim - 0.65 * anchor + 0.12 * loyal, 0);
        ticks.rotation.set(1.21 * anchor + 0.49 * loyal, 0.16 + 0.03 * aim + 0.66 * loyal, 0, 'YXZ');
        ticks.rotateZ(0.094 * t1);
      }
      rig.position.copy(body.position);
      rig.scale.setScalar(size);
      rig.rotation.set(my * 0.13, turn * 0.28 + mx * 0.29, 0.13 * stroke);
      const dustFactor = 0.082 + 0.918 * weights[9] + 0.358 * weights[5] + 0.208 * weights[1] + 0.19 * marks;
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
              r = 1.07 + j * 0.8;
              X = 1.522;
              Z = -0.23;
              y = 1.07 - j * 1.67;
              x = 0.32;
              break;
            case 2:
              // A calibrated lens in front of the eye, traced back to
              // broader cross-sections through the same optical axis.
              r = i < 4 ? 0.216 + i * 0.056 : 0.53 + (i - 4) * 0.135;
              Y = i < 4 ? 0.19 : 1.01 + 0.09 * j;
              Z = i < 4 ? 0 : -0.18;
              x = i < 4 ? 0.73 : 0.62 - (i - 3) * 0.263;
              y = i < 4 ? 0.745 : 0.56 - (i - 3) * 0.101;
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
              r = 0.87 + 0.29 * cos(j * PI);
              y = -0.91 + j * 1.64;
              X = 1.37 + 0.1 * sin(p);
              break;
            case 5:
              r = 1.45 + 0.32 * sin(j * PI);
              Y = j * PI + 0.58 * sin(t * 0.27);
              Z = 0.34;
              break;
            case 6:
              r = 1.25;
              Y = 1.26;
              Z = j * 0.83 - 0.41;
              break;
            case 7:
              r = 1.29;
              Z = (i ? 1 : -1) * (0.72 + 0.13 * cos(t));
              X = 1.41;
              break;
            case 8:
              r = 1.56;
              X = 1.538;
              y = j * 2.13 - 1.1;
              break;
            case 9:
              r = 0.59 + 0.37 * j;
              X = 0.89 + sin(p);
              Z = 0.51;
              Y = t * 0.21 + j;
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
        g.material.opacity = (i ? 0.235 + 0.155 * marks : 0.88) * strength;
        g.position.set(u / strength, v / strength, 0);
        g.scale.setScalar((radius / strength) * (1 + 0.018 * sin(p) + 0.14 * jolt));
        g.rotation.set(pitch / strength, bend / strength, roll / strength, 'ZYX');
        g.children[0].position.set(cos(p), sin(p), 0);
      });
    };
  }

  // A stamped medal comes out along the normal of the selected enclosure.
  // Particles leave the slot at different speeds under a common acceleration.
  function reward(root, index) {
    const color = index ? '#ffcd72' : '#dce6ff';
    const token = seal(root, color);
    const flare = group(root, 0, 0.1, 0.725);
    const shards = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), basic(color), 112);
    const dummy = new T.Object3D();
    shards.frustumCulled = false;
    flare.add(shards);
    const rings = [0, 1, 2].map((i) => {
      const m = basic(i === 0 ? '#bbff3d' : color);
      m.transparent = true;
      m.depthWrite = false;
      return orbit(flare, 1, 0.0022, m);
    });
    return (v, t) => {
      const u = smooth((v - 0.38) / 0.62);
      token.body.visible = flare.visible = u > 0.001;
      if (!token.body.visible) return;
      token.body.position.set(0.064 * sin(t * 1.5) * u, 0.144 + 0.048 * sin(t * 1.88) * u, 0.36 + u * 1.02);
      token.body.rotation.set(
        1.34 + 0.18 * u + 0.092 * cos(t),
        0.16 + u * PI * 2 + 0.19 * sin(t * 0.98),
        -0.067 + 0.13 * sin(t * 1.13),
        'YXZ',
      );
      token.body.scale.setScalar(0.115 + u * 0.214);
      token.mat.uniforms.clock.value = t;
      rings.forEach((ring, j) => {
        const k = (t * 0.34 + j / 3) % 1;
        ring.position.z = 0.49 * u;
        ring.scale.setScalar((0.34 + k * 0.54) * u);
        ring.material.opacity = 0.67 * (1 - k) ** 2 * u;
      });
      for (let i = 0; i < shards.count; i++) {
        const angle = i * 2.39996 + index;
        const phase = (i * 0.21873 + 0.37 * t) % 1;
        const dist = u * (0.52 + phase * (0.64 + 0.59 * abs(sin(i * 4))));
        const size = (0.008 + 0.018 * abs(cos(i))) * u * (1 - phase ** 2);
        dummy.scale.set(size * 1.95, size * 0.44, size * 0.42);
        dummy.position.set(
          cos(angle) * dist * 1.14,
          sin(angle) * dist * 0.49 - 0.19 * phase * phase,
          phase * 0.71 + 0.03,
        );
        dummy.rotation.set(i + t * 2, phase * 2, angle + sin(t * 0.81) * 0.24);
        dummy.updateMatrix();
        shards.setMatrixAt(i, dummy.matrix);
      }
      shards.instanceMatrix.needsUpdate = true;
    };
  }
  return { portrait, reward, exposure, shapeField, gesture };
})();
