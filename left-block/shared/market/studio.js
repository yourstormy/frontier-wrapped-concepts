// One GPU surface for the recap objects and their shared exposure pass.
window.FTStudio = (() => {
  'use strict';
  const T = window.FTThree.THREE,
    { sin, cos, PI, min, max, abs } = Math,
    tau = PI * 2;
  const sat = (v) => max(0, min(1, v)),
    smooth = (x) => ((x = sat(x)), x * x * (3 - 2 * x));
  const blend = (a, b, k) => a + (b - a) * k;
  const { travel, settle: release } = window.FTMotion;
  const { portrait } = window.FTSculptures;
  const lime = '#bbff3d';
  function random(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  const raw = (hex) => new T.Color(hex).convertLinearToSRGB();
  function add(parent, child, x = 0, y = 0, z = 0) {
    parent.add(child);
    child.position.set(x, y, z);
    return child;
  }
  function group(parent, ...p) {
    return add(parent, new T.Group(), ...p);
  }
  const mesh = (parent, geometry, material, ...p) => add(parent, new T.Mesh(geometry, material), ...p);
  const solid = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide });
  function box(parent, mat, w, h, d, ...p) {
    return mesh(parent, new T.BoxGeometry(w, h, d), mat, ...p);
  }
  // Templates Tool titanium: object-space grain and reflected studio panels.
  // Use analytic softboxes rather than separate HDR/bloom passes for the scrolling scene.
  function metal(color = '#dfdedc', gain = 1, grain = 0.105) {
    return new T.ShaderMaterial({
      uniforms: {
        tint: { value: raw(color) },
        gain: { value: gain },
        grain: { value: grain },
      },
      vertexShader: `
 varying vec3 n,v,p;
 void main(){
 vec4 q=vec4(position,1.);vec3 normalOS=normal;
 #ifdef USE_INSTANCING
 q=instanceMatrix*q;
 normalOS=normalize(mat3(instanceMatrix)*normal);
 #endif
 vec4 eye=modelViewMatrix*q;
 v=-eye.xyz; p=position;
 n=normalize(normalMatrix*normalOS);
 gl_Position=projectionMatrix*eye;}`,
      fragmentShader: `
 varying vec3 n,v,p; uniform vec3 tint;
 uniform float gain,grain;
 float grainHash(vec3 p){
 p=fract(p*0.1031);
 p+=dot(p,p.zyx+31.32);
 return fract((p.x+p.y)*p.z);}
 float panel(vec3 R, vec3 D,float k){return pow(max(0.,dot(R,normalize(D))),k);}
 void main(){
 vec3 N=normalize(n),V=normalize(v),R=reflect(-V,N);
 float f=max(0.,1.-abs(dot(N,V)));
 float noise=grainHash(floor(p*1129.))-.5;
 float l=.09+.18*max(0.,dot(N,normalize(vec3(-.45,.9,.3))));
 l+=.76*panel(R,vec3(-.68,.80,.90),2.4)+.68*panel(R,vec3(.74,.22,.85),8.);
 l+=.42*panel(R,vec3(-.65,-.68,.30),12.)+.58*panel(R,vec3(.73,.44,-.80),10.);
 l+=.41*pow(max(0.,1.-abs(R.y*.85+R.x*.38-.08)),16.)+.49*pow(f,3.);
 l+=.53*panel(R,vec3(-.32,-.44,.74),4.6)+.24*panel(R,vec3(.48,-.52,.85),6.);
 l+=.24*smoothstep(.92,1.,R.y)+noise*grain;

 vec3 c=tint*l*gain;
 gl_FragColor=vec4(c+vec3(smoothstep(.97,1.65,l)*.19),1.);}`,
    });
  }
  function emblem(scene) {
    const root = group(scene),
      emblem = group(root),
      mat = metal('#e5e4e4', 1.19, 0.116),
      layers = [];
    // Machined Solana mark, cut from three mirrored parallelograms.
    for (let i = 0; i < 3; i++) {
      const sign = i === 1 ? -1 : 1,
        shape = new T.Shape();
      // A small tangent cut on both edges preserves the sharp end of each bar.
      const corners = [
        [-1.17, -0.246],
        [0.69, -0.246],
        [1.17, 0.246],
        [-0.69, 0.246],
      ].map(([x, y]) => new T.Vector2(x * sign, y));
      corners.forEach((p, j) => {
        const towards = (target) =>
          p.clone().lerp(target, (j % 2 === 0 ? 0.094 : 0.032) / p.distanceTo(target));
        const a = towards(corners[(j + 3) % 4]),
          b = towards(corners[(j + 1) % 4]);
        if (j === 0) shape.moveTo(a.x, a.y);
        else shape.lineTo(a.x, a.y);
        shape.quadraticCurveTo(p.x, p.y, b.x, b.y);
      });
      shape.closePath();
      const geo = new T.ExtrudeGeometry(shape, {
        depth: 0.275,
        bevelThickness: 0.021,
        bevelSize: 0.014,
        bevelSegments: 4,
      });
      geo.translate(0, 0, -0.1375);
      layers.push(mesh(emblem, geo, mat, 0, (1 - i) * 0.724, 0));
    }

    // Loose pieces stay on independent orbits through the camera move.
    const rnd = random(737472);
    const signal = metal('#e5e4e4', 1.19, 0.116);
    const rods = Array.from({ length: 17 }, (_, i) => {
      const a = i * 2.39996 + 0.23 * rnd(),
        len = 0.75 + rnd() * 1.02;
      return {
        obj: mesh(root, new T.CapsuleGeometry(0.021 + 0.024 * rnd(), len, 6, 14), i % 3 === 1 ? signal : mat),
        len,
        axis: new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
        a,
        phase: tau * rnd(),
        radius: 1.36 + rnd() * 0.76,
      };
    });
    // Framing for print: anchor the rods along the margins, clear of
    // the lockup, the trade count and the URL. Coordinates are normalized.
    const borders = {
      wide: [
        [0.07, 0.09, -0.83], [0.21, 0.32, 0.48], [0.04, 0.55, 0.15],
        [0.21, 0.69, 1.15], [0.09, 0.91, -1.12], [0.843, 0.078, -0.56],
        [0.95, 0.19, 0.65], [0.82, 0.43, -1.06], [0.94, 0.7, -0.3], [0.76, 0.9, 0.6],
      ],
      tall: [
        [0.03, 0.19, -0.43], [0.28, 0.196, 1.21], [0.06, 0.62, 0.31],
        [0.23, 0.8, -1.07], [0.96, 0.13, 0.23], [0.77, 0.243, 0.83],
        [0.96, 0.64, -0.37], [0.74, 0.83, 1.21],
      ],
    };
    return ({ t, w, h, turn, mx, my, hover, hit, age, print, thumb, bridge }) => {
      const s = thumb ? 1.04 : print ? (w < h ? 0.86 : 1.17) : min(1.29, (w / h) * 1.02);
      const q = bridge?.q ?? 1;
      const outgoing = bridge?.reverse;
      const emerge = travel((q - 0.125) / 0.71, 0.26, 0.45);
      const drift = 1 - emerge;
      const spin = outgoing ? -1 : 1;
      const flare = hit * (1 - release(age / 1.17));
      // Dolly up through the hollow centre of the yearly chart. On exit
      // the three plates sail past the lens, leaving the volume orbit behind.
      root.scale.setScalar(s);
      emblem.scale.setScalar(outgoing ? 1 + 0.32 * drift : max(0.001, emerge));
      // Turn around a fixed diagonal axis so the long bevels cross the type
      // even when the broad face is in view. Pointer tilt stays within 8°.
      const pitch = 0.14 * sin(my * PI);
      const yaw = turn - 0.55 + mx * 0.78 - spin * drift * 0.19;
      // The share photograph has its own three-axis pose. It doesn't
      // inherit the user's last drag or change the interactive tilt limits.
      if (print) emblem.rotation.set(-0.26, -0.55, -0.43, 'XYZ');
      else if (thumb) emblem.rotation.set(pitch, turn - 0.17 + 0.06 * sin(t * 0.44) + mx * 0.22, 0, 'XYZ');
      else emblem.rotation.set(pitch, yaw, -0.28, 'ZXY');
      emblem.position.set(
        outgoing ? -drift * drift * 1.6 : 0,
        outgoing ? drift * drift * 4.15 : 0,
        outgoing ? 2.75 * drift : -2.24 * drift,
      );
      layers.forEach((m, i) => {
        const peel = drift * drift * (i - 1);
        m.position.set(
          peel * 0.48 * spin,
          (1 - i) * (0.724 + (thumb ? hover * 0.122 : 0)),
          peel * 0.65 +
            (thumb ? hover * (i - 1) * 0.205 : 0.036 * hover * cos(t + i)) +
            flare * 0.19 * cos(age * 7 - i * 0.8),
        );
        m.rotation.y = thumb ? (1 - i) * hover * 0.15 * sin(t * 2) : 0;
      });
      rods.forEach(({ obj, axis, a, phase, radius, len }, i) => {
        if (print) {
          const pose = (w < h ? borders.tall : borders.wide)[i];
          obj.visible = !!pose;
          if (!pose) return;
          const [x, y, angle] = pose;
          // The print lens sees four world units at the mark's centre.
          obj.position.set((x - 0.5) * (w / h) * 4 / s, (0.5 - y) * 4 / s, 0);
          obj.rotation.set(0.42 * sin(phase), 0, angle);
          obj.scale.set(1, (w < h ? 0.8 : 1.06) / (len * s), 1);
          return;
        }
        const u = travel((q - 0.139 - (i % 5) * 0.022) / 0.64, 0.26, 0.45);
        const theta = a + t * (thumb ? 0.32 : 0.094) + turn * 0.3 + spin * 1.42 * (1 - u);
        const r =
          (thumb ? radius * 0.84 + hover * 0.1 * sin(t * 2 + phase) : radius) +
          flare * 0.65 +
          0.075 * sin(t + phase);
        const aspect = w / h;
        const reach = r * (1 + (1 - u) * (outgoing ? 1.26 : 0.72));
        obj.quaternion.setFromAxisAngle(
          axis,
          phase + t * (thumb ? 0.77 : 0.31) + turn + spin * (1 - u) * 1.6,
        );
        obj.position.set(
          cos(theta) * reach * max(1, aspect * 0.79),
          sin(theta) * reach * max(0.81, min(2.8, 0.87 / aspect)),
          sin(phase + t * 0.49) * 1.28 + drift * 2.4,
        );
        obj.visible = u > 0.001;
        obj.scale.setScalar(0.22 + 0.78 * u);
      });
    };
  }

  let enclosure;
  function readPanels() {
    if (enclosure) return enclosure;
    enclosure = (async () => {
      if (!window.FTEnclosure)
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = '../../assets/chosen/enclosure.js';
          script.onload = resolve;
          script.onerror = reject;
          document.head.append(script);
        });
      const binary = Uint8Array.from(atob(window.FTEnclosure), (c) => c.charCodeAt(0));
      const bytes = await new Response(
        new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer();
      const parts = [];
      let cursor = 0;
      while (cursor < bytes.byteLength) {
        const [axis, material, count, faces] = new Uint16Array(bytes, cursor, 4);
        cursor += 8;
        const v = new Int16Array(bytes, cursor, count * 6);
        cursor += count * 12;
        const pos = new Float32Array(count * 3),
          normal = new Float32Array(pos.length);
        for (let i = 0; i < pos.length; i++) {
          const k = 6 * Math.floor(i / 3) + (i % 3);
          pos[i] = v[k] / 31000;
          normal[i] = v[k + 3] / 32767;
        }
        parts.push({ axis, material, pos, normal, indices: new Uint16Array(bytes, cursor, faces * 3) });
        cursor += faces * 6;
      }
      return parts;
    })();
    return enclosure;
  }

  // A pair of independently hinged rack units. Thin reflection cards sweep
  // across the brushed faces as the camera moves around the stack.
  function brushed(tint) {
    return new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        tint: { value: raw(tint) },
        light: { value: 0 },
        open: { value: 0 },
        contact: { value: 0 },
        level: { value: 1 },
        rare: { value: 0 },
      },
      vertexShader: `varying vec3 norm,eye,pos;
        void main(){ vec4 p=modelViewMatrix*vec4(position,1.);norm=normalMatrix*normal;
          pos=position;eye=-p.xyz;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `
      uniform vec3 tint;uniform float light,open,level,contact,rare;varying vec3 norm,eye,pos;
      float rnd(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
      float lobe(float x,float k){return exp(-x*x*k);}
      void main(){
        vec3 N=normalize(norm)*(gl_FrontFacing?1.:-1.);
        vec3 V=normalize(eye),R=reflect(-V,N);
        float brush=rnd(floor(vec2((pos.x+pos.z)*32.,pos.y*3610.)))-.5;
        float noise=rnd(gl_FragCoord.xy)-.5;
        float px=R.x+.41*pos.x+.12*pos.z+.11*pos.y;
        float wall=dot(N,vec3(-.5,.8,.65));
        float l=.092+.295*max(0.,wall);
        l+=.59*lobe(px+.59-.42*light,4.8)+.74*lobe(px-.79-.28*light,11.);
        l+=.48*lobe(px+.32-.64*light,175.);
        l+=.84*lobe(R.y+.2,32.)*lobe(px-.19,1.7);
        l+=.23*lobe(R.y-.78,32.);
        l+=pow(max(0.,1.-abs(dot(N,V))),3.)*.64;
        l*=.64+.38*pow(abs(N.z),3.);
        l*=1.-.65*(1.-level)*smoothstep(.04,.355,pos.y);
        l+=.062*brush+.043*noise;
        // A grazing strip of light is carried across the same grain as the portraits.
        float rim=pow(max(0.,1.-abs(dot(N,V))),2.2);
        float key=smoothstep(.32,1.35,l);
        l=.056+.58*l*l+.24*key+.48*rim;
        vec3 col=tint*l+vec3(.28)*smoothstep(.98,1.58,l);
        if(rare>0.){
          // Cut facets and veins are locked to the metal as the lids rotate.
          vec2 plane=vec2(pos.x+.56*pos.z, pos.y+.49*pos.z);
          vec2 grid=mat2(1.,.23,-.42,1.)*plane*9.;
          vec2 cell=floor(grid), local=fract(grid);
          float seed=rnd(cell+step(1.,local.x+local.y)*.613);
          float shine=lobe(px+seed*.98-.54-light*.53,87.);
          vec3 sapphire=vec3(.021,.183,.97)*(.31+.79*l)*(.63+.68*seed)
            + vec3(.23,.60,1.)*(shine*.87+rim*.6)+vec3(.72,.91,1.)*smoothstep(.82,1.72,l);
          float wave=plane.y*1.4+plane.x*.43+.048*sin(11.*plane.x+3.*plane.y)+.015*sin(26.*plane.x);
          float vein=lobe(sin(15.*wave),73.)*(.21+.14*cos(35.*wave));
          float stripe=lobe(px-.52*light+.4*wave,120.);
          vec3 obsidian=vec3(.086,.095,.136)*(.4+1.32*l)+vec3(.78,.83,.91)*
            (.53*rim+vein*(.24+.52*l)+.56*stripe+.48*smoothstep(.87,1.5,l));
          col=mix(col,mix(sapphire,obsidian,level),rare);
        }
        col+=vec3(.41)*lobe(pos.y*76.+1.7*pos.x, .65)*.14;
        col+=.23*(noise+.46*brush)*sqrt(max(.02,l));
        col+=vec3(.45,.82,.032)*open*max(0.,-N.y)*smoothstep(.18,.65,pos.z);
        float joint=abs(pos.y-(.351-.702*level));
        col+=vec3(.51,.91,.15)*contact*exp(-joint*21.)*smoothstep(.44,.63,pos.z);
        gl_FragColor=vec4(col,1.);
      }`,
    });
  }
  function vault(scene, panels) {
    const stack = group(scene),
      black = solid('#131512'),
      ink = solid('#080908');
    const hardware = brushed('#928e87'),
      rail = brushed('#37393c'),
      accent = solid(lime);
    const pieces = panels.map(({ axis, material, pos, normal, indices }) => {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new T.BufferAttribute(normal, 3));
      geo.setIndex(new T.BufferAttribute(indices, 1));
      return { axis, material, geo };
    });
    const bolts = new T.CylinderGeometry(0.019, 0.019, 0.012, 24);
    const pins = new T.CylinderGeometry(0.008, 0.008, 0.014, 6);
    const racks = ['#dfe1e0', '#e6c686'].map((tint, i) => {
      const root = group(stack),
        skin = brushed(tint);
      const pivot = group(root, 0, 0.35, 0.674);
      const panel = group(pivot, 0, -0.35, -0.674);
      for (const { axis, material, geo } of pieces)
        mesh(axis === 2 ? panel : root, geo, [skin, rail, ink, accent][material]);
      box(root, black, 1.745, 0.67, 1.02, 0, 0, -0.135);
      for (const s of [-1, 1]) {
        box(root, skin, 0.011, 0.346, 1.332, s * 0.884, -0.174, 0);
        for (let k = 0; k < 12; k++) box(root, ink, 0.012, 0.011, 0.86, s * 0.9, -0.015 - k * 0.022, -0.08);
        // Recessed mounting ears and satin hardware on both sides of the face.
        box(root, skin, 0.103, 0.7, 0.027, s * 0.94, 0, 0.652);
        box(root, rail, 0.013, 0.7, 1.35, s * 0.895, 0, -0.012);
        box(root, black, 0.014, 0.538, 0.29, s * 0.86, 0.071, 0.51);
        for (const y of [-0.29, -0.12, 0.12, 0.29]) {
          mesh(root, bolts, hardware, s * 0.942, y, 0.67).rotation.x = PI / 2;
          mesh(root, pins, ink, s * 0.942, y, 0.674).rotation.x = PI / 2;
        }
      }
      const c = group(root, 0, 0.079, 0.392);
      box(c, rail, 1.69, 0.51, 0.034);
      for (let k = 0; k < 43; k++) box(c, black, 0.017, 0.443, 0.042, (k - 21) * 0.038, 0, 0.008);
      for (const s of [-1, 1]) {
        box(root, rail, 1.742, 0.017, 0.29, 0, 0.078 + s * 0.25, 0.516);
        box(c, accent, 1.66, 0.01, 0.012, 0, 0.223 * s, 0.04);
        box(c, accent, 0.012, 0.444, 0.01, s * 0.828, 0, 0.04);
        box(c, rail, 0.26, 0.048, 0.15, s * 0.639, -0.095, 0.061);
        for (let k = 0; k < 6; k++)
          box(c, accent, 0.012, 0.012, 0.009, s * 0.63 + k * 0.028 - 0.06, -0.095, 0.14);
      }
      box(c, ink, 0.65, 0.332, 0.06, 0, 0, 0.053);
      for (const [x1, y1, x2, y2] of window.FTPage.FT_BARS) {
        box(
          c,
          accent,
          (x2 - x1) / 245,
          (y2 - y1) / 245,
          0.016,
          ((x2 + x1) / 2 - 40) / 245,
          (40 - (y1 + y2) / 2) / 245,
          0.096,
        );
      }
      const gleam = mesh(
        root,
        new T.PlaneGeometry(2.48, 1.03),
        new T.ShaderMaterial({
          uniforms: { strength: { value: 0 } },
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `uniform float strength;varying vec2 st;
        void main(){vec2 p=abs(st*2.-1.);float mask=(1.-smoothstep(.48,.99,p.x))*(.35*exp(-p.y*p.y*3.)+.63*exp(-pow(abs(p.y-.435)*9.,2.)));
          gl_FragColor=vec4(.49,.96,.03,strength*mask);}`,
        }),
        0,
        0.08,
        0.693,
      );
      return { root, panel, pivot, skin, gleam };
    });
    scene.userData.stack = stack;
    scene.userData.racks = racks;
    // Echo the thin orbital instruments of the portrait. The satellite
    // positions move with the selected lid and stay behind the metal faces.
    const dial = group(scene, 0, 0, -0.14);
    const wires = Array.from({ length: 7 }, (_, i) => {
      const mat = solid(i === 0 ? lime : '#e1e3df');
      mat.transparent = true;
      mat.depthWrite = false;
      const item = mesh(dial, new T.TorusGeometry(1, i === 0 ? 0.0031 : 0.00145, 5, 176), mat);
      const bead = mesh(item, new T.SphereGeometry(i === 0 ? 0.013 : 0.006, 10, 8), mat);
      return { item, bead };
    });
    scene.userData.wires = wires;
    const randomValue = random(6311);
    const dust = new Float32Array(2000 * 3);
    for (let i = 0; i < 2000; i++) {
      const a = tau * randomValue(),
        r = 1.17 + 1.39 * randomValue();
      dust[i * 3] = cos(a) * r;
      dust[i * 3 + 1] = (randomValue() - 0.5) * 1.42 + sin(a) * 0.24;
      dust[i * 3 + 2] = sin(a) * r;
    }
    const dustGeo = new T.BufferGeometry();
    dustGeo.setAttribute('position', new T.BufferAttribute(dust, 3));
    const specks = add(
      dial,
      new T.Points(
        dustGeo,
        new T.PointsMaterial({
          size: 0.006,
          opacity: 0.58,
          color: '#dce1da',
          transparent: true,
          depthWrite: false,
        }),
      ),
    );
    return ({ w, h, t, turn, mx, my, cart, print, thumb, settle, unspool }) => {
      const size = thumb
        ? 1.07
        : print
          ? 1.24
          : min(blend(0.69, 0.835, smooth((h - 625) / 205)), (1.21 * w) / h);
      const lift = cart.open[1] - cart.open[0];
      scene.userData.light = [0.066 + 0.017 * sin(0.9 * t), -0.026 - 0.018 * lift, 1.13];
      dial.scale.setScalar(size * (w < h ? 0.8 : 0.99));
      dial.rotation.set(my * 0.19, turn * 0.21 + mx * 0.22, 0.056 * sin(t * 0.45));
      const liftOut = unspool?.lift || 0;
      const wireOpacity = 1 - (unspool?.handoff ?? 0);
      specks.material.opacity = 0.58 * (1 - liftOut);
      specks.rotation.y = 0.083 * t;
      wires.forEach(({ item, bead }, i) => {
        const u = i / (wires.length - 1);
        const theta = t * 0.46 + i * 2.28;
        const r = 1.43 + u * 1.27;
        item.visible = wireOpacity > 0;
        item.position.y = 0.28 * lift + (0.5 - u) * 0.52;
        item.rotation.set(
          1.36 + 0.038 * cos(theta),
          0.04,
          -0.18 + 0.29 * u + 0.09 * sin(0.41 * t) + 0.055 * lift,
          'ZYX',
        );
        item.scale.setScalar(r);
        item.material.opacity = (i === 0 ? 0.68 : 0.285 - 0.088 * u) * wireOpacity;
        bead.position.set(cos(theta), sin(theta), 0);
      });
      stack.scale.setScalar(size * (1 - liftOut * 0.42));
      stack.position.y = print ? -0.04 : -0.048 + 0.017 * sin(t * 0.85);
      stack.rotation.set(
        0.085 + 0.032 * sin(t * 0.48) + my * 0.13,
        -0.33 + 0.168 * sin(t * 0.58) + turn + mx * 0.46,
        -0.048 + 0.036 * sin(t * 0.42),
        'YXZ',
      );
      hardware.uniforms.light.value = sin(t * 0.67);
      racks.forEach(({ root, pivot, skin, gleam }, i) => {
        const v = cart.open[i],
          side = i ? 1 : -1;
        skin.uniforms.rare.value = cart.rare;
        const arrive = smooth((settle - 0.14 * i) / 0.89);
        root.position.set(
          side * 0.153 * (1 - v),
          side * (liftOut * 4.7 + 0.431 + 0.024 * sin(t * 0.6) + 0.036 * v + 0.78 * (1 - arrive)),
          v * 0.27 - 0.22 * cart.open[1 - i],
        );
        root.rotation.y = side * (0.38 + 0.047 * sin(t * 0.67) + 0.6 * (1 - arrive)) * (1 - v) + 0.249 * v;
        // The hinge leads the case, then gently seats against the stop.
        pivot.rotation.x = -1.72 * (1 - (1 - v) ** 2);
        skin.uniforms.light.value = sin(t * 0.67 + i * 0.5);
        skin.uniforms.level.value = i;
        skin.uniforms.open.value = v;
        skin.uniforms.contact.value = 0;
        gleam.material.uniforms.strength.value = smooth(v) * (0.69 + 0.11 * sin(3 * t));
        gleam.visible = v > 0.001;
      });
    };
  }

  // Follow the shoulder through a focus pull, then lock the fingertip to
  // the case in the same three-dimensional space. Every pose is reversible.
  function encounter(scene, portrait, vault) {
    const actor = group(scene),
      cases = group(scene);
    const [face, chest] = portrait.userData.surfaces;
    const head = face.parent,
      body = chest.parent;
    const { stack, racks } = vault.userData;
    const hand = window.FTSculptures.gesture(scene);
    const seam = new T.Vector3();
    const spark = mesh(scene, new T.SphereGeometry(0.035, 16, 12), solid('#efffd8'));
    // A thin engraved line follows the actual join between the two cases.
    const glint = box(racks[0].root, solid(lime), 1, 0.009, 0.008, 0, 0.345, 0.692);
    glint.visible = false;
    glint.material.transparent = true;
    const ease = (a, b, p) => travel((p - a) / (b - a), 0.29, 0.38);
    const rotation = (a) => Math.atan2(sin(a), cos(a));
    // Unwrap the shortest arc across the -π / π boundary during a gesture.
    function continuous() {
      let last;
      return (angle, reset) =>
        (last = reset || last == null ? rotation(angle) : last + rotation(angle - last));
    }
    const faceTurn = continuous(),
      caseTurn = continuous();
    const tip = new T.Vector3();
    function connect(p, span, thin, ratio) {
      const extend = ease(0.237 - thin * 0.026, 0.559, p);
      const withdraw = ease(0.625, 0.955, p);
      const reach = extend * (1 - withdraw);
      const ignite = ease(0.538, 0.574, p) * (1 - ease(0.59, 0.716, p));
      racks[0].root.localToWorld(seam.set(0.021, 0.345, 0.712));
      glint.visible = ignite > 0.001;
      glint.scale.x = 0.003 + 1.88 * ease(0.546, 0.662, p);
      glint.scale.y = 0.86 + 2.1 * ignite;
      glint.material.opacity = ignite;
      for (const rack of racks) rack.skin.uniforms.contact.value = ignite;
      spark.position.copy(seam);
      spark.visible = glint.visible;
      spark.scale.setScalar(ignite * 0.84);
      hand.visible = p > 0.21 && p < 0.94;
      if (!hand.visible) return;
      const uniforms = hand.material.uniforms;
      const flex = 0.8 * (1 - ease(0.344, 0.544, p)) + 0.68 * ease(0.6, 0.825, p);
      uniforms.bend.value = flex;
      uniforms.contact.value = ignite;
      uniforms.develop.value =
        ease(0.253 - 0.027 * thin, 0.45 - 0.018 * thin, p) * (1 - ease(0.778, 0.94, p));
      // Align the distal pad to the projected join, without stretching the
      // fingers. On a portrait screen the forearm comes in from higher up.
      const length = min(2.23, 1.39 * span + 0.31);
      hand.scale.setScalar(length);
      hand.rotation.set(
        -0.21 - 0.44 * flex,
        0.175 + 0.17 * (1 - reach),
        -0.011 - 0.57 * thin + 0.54 * (1 - extend) + 0.25 * withdraw,
        'ZYX',
      );
      tip.set(0.988, 0.087, -0.048).multiplyScalar(length).applyQuaternion(hand.quaternion);
      // Travel independently while the cases are still off screen.
      // Only the last part of the reach follows the moving latch.
      const lock = ease(0.452, 0.552, p);
      const arc = Math.sin(PI * extend);
      const approach = span * 0.848 - (0.34 - 0.21 * thin);
      const x = blend(-ratio * 1.93 - 0.212, approach, extend) + (span * 0.36 + 0.19 * thin) * arc;
      const y = blend(-1.04 + 0.55 * thin, -0.132 - thin * 0.2, extend) + 0.52 * arc;
      hand.position
        .set(x, y, 0.76 + 0.31 * thin)
        .lerp(seam, lock)
        .sub(tip);
      hand.position.x -= (ratio * 1.86 + 0.81) * withdraw;
      hand.position.y -= (0.62 - 0.28 * thin) * withdraw;
      hand.position.z += (1 - reach) * 0.54;
    }
    scene.userData.release = () => {
      glint.visible = false;
      actor.remove(portrait);
      cases.remove(vault);
      actor.visible = true;
    };
    return (p, w, h) => {
      actor.add(portrait);
      cases.add(vault);
      const ratio = w / h,
        span = min(ratio, 1.85);
      const thin = 1 - smooth((ratio - 0.48) / 0.66);
      // Eyes lead the turn. The ribcage follows the head, then the camera
      // tracks past the near shoulder in one continuous move towards the seam.
      const look = ease(0.004, 0.237, p);
      const shoulder = ease(0.075, 0.381, p);
      const track = ease(0.068, 0.345, p);
      const dolly = ease(0.219, 0.509, p);
      const depart = ease(0.264 + 0.022 * thin, 0.575 + 0.015 * thin, p);
      const focus = ease(0.018, 0.333, p);
      const arrive = ease(0.623, 0.99, p);
      // Accelerate into the landing, then absorb the last part of the
      // descent before the fingertip arrives. The same path runs in reverse.
      const fall = travel((p - 0.237) / 0.25, 0.7, 0.18);
      const land = ease(0.462, 0.498, p) * (1 - ease(0.498, 0.55, p));
      const clear = ease(0.598, 0.804, p);
      // Split the shortest rotation at the cervical joint. A portrait turned
      // away from the crates recruits the shoulders earlier to limit neck twist.
      const pivot = body.position;
      // Discard any accumulated revolutions behind the cases, so a return
      // to the resting pose cannot inherit the previous drag's long arc.
      actor.visible = p < 0.6;
      const yaw = faceTurn(1.59 - body.rotation.y - head.rotation.y, look < 0.001 || !actor.visible);
      const catchUp = (look - shoulder) * ease(0.55, 2.95, abs(yaw)) * 0.73;
      const trunk = shoulder + catchUp;
      const split = blend(head.rotation.y, 0.5, trunk);
      const lead = (look - trunk) * yaw;
      body.rotation.y += (yaw + head.rotation.y - 0.5) * trunk + 0.21 * dolly;
      body.rotation.z = blend(body.rotation.z, -0.048 - 0.083 * dolly, shoulder);
      body.rotation.x = blend(body.rotation.x, 0.09 + thin * 0.12 + 0.15 * dolly, shoulder);
      head.rotation.y = split + lead - 0.08 * dolly;
      head.rotation.x =
        blend(head.rotation.x, 0.094 + 0.146 * thin, look) + 0.123 * ease(0.163, 0.38, p) - 0.059 * shoulder;
      head.rotation.z = blend(head.rotation.z, 0.024, look);
      portrait.userData.anchorHead();

      const frameSize = blend(1, (1.069 - 0.386 * thin) / body.scale.x, track);
      const zoom = frameSize * (1 + 0.57 * dolly);
      actor.scale.setScalar(zoom);
      actor.position.copy(pivot).multiplyScalar(-zoom);
      actor.position.x +=
        blend(pivot.x, -span * (0.86 + 0.18 * thin), track) -
        (ratio * 1.13 + 1.21) * depart -
        1.74 * depart * depart;
      actor.position.y += blend(pivot.y, 0.053 + thin * 0.53, track) + dolly * (0.83 - 0.671 * thin);
      actor.position.z += 1.57 * dolly;
      // Move the silver case into the portrait's plane. Gold drops under
      // gravity, settles on the lid, then contact releases both seals.
      const frame = 1 - arrive;
      cases.position.set(
        span * 0.848 * frame + (2 * ratio + 2.2) * (1 - focus),
        -(0.012 + 0.245 * thin + 0.54 * thin * (1 - dolly)) * frame - 0.32 * (1 - focus),
        -1.8 * (1 - focus) + (0.4 * thin - 1.52 * (1 - dolly)) * frame,
      );
      cases.scale.setScalar(blend((1.21 - 0.385 * thin) * (0.73 + 0.27 * dolly), 1, arrive));
      stack.rotation.y -= caseTurn(stack.rotation.y + 0.507, frame < 0.01) * frame;
      stack.rotation.z *= arrive;
      stack.rotation.x = blend(0.203, stack.rotation.x, arrive);
      stack.position.y -= land * 0.036;
      for (const [i, { root }] of racks.entries()) {
        const side = i ? 1 : -1;
        root.position.x *= arrive;
        root.position.z *= arrive;
        root.position.y = blend(side * (0.355 + 0.157 * clear), root.position.y, arrive);
        root.rotation.y = rotation(root.rotation.y) * arrive;
        if (i) {
          root.position.y += (1.08 + thin * 0.18) * (1 - fall) + 0.025 * land;
          root.rotation.y += 0.35 * (1 - fall);
        }
      }
      // Hold the portrait's lighting until the camera follows the opening.
      const metal = ease(0.096, 0.448, p);
      const blur =
        0.18 * ease(0.022, 0.149, p) * (1 - ease(0.149, 0.26, p)) +
        ease(0.277, 0.387, p) * (1 - ease(0.393, 0.531, p)) +
        0.57 * ease(0.623, 0.725, p) * (1 - ease(0.725, 0.912, p));
      scene.userData.diffusion = portrait.userData.diffusion;
      scene.userData.optics = portrait.userData.optics;
      scene.userData.wind = portrait.userData.wind;
      scene.userData.light = portrait.userData.light.map((v, i) => blend(v, vault.userData.light[i], metal));
      scene.userData.light[0] = blend(scene.userData.light[0], 0.186, blur);
      scene.userData.blur = blur;
      connect(p, span, thin, ratio);
      scene.userData.focusPull =
        0.17 * ease(0.038, 0.143, p) * (1 - ease(0.143, 0.241, p)) +
        ease(0.29, 0.406, p) * (1 - 0.47 * ease(0.4, 0.558, p)) * (1 - ease(0.76, 0.882, p)) +
        0.47 * ease(0.606, 0.73, p) * (1 - ease(0.73, 0.892, p));
      scene.userData.direction = 1 - 2 * ease(0.565, 0.626, p);
      return metal;
    };
  }

  function create(report, controls, reduced, invalidate) {
    const buffer = document.createElement('canvas');
    const context = buffer.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    const gl = context
      ? new T.WebGLRenderer({ canvas: buffer, context, antialias: true, alpha: true })
      : null;
    const camera = new T.PerspectiveCamera((2 * Math.atan(0.25) * 180) / PI, 1, 0.1, 35);
    camera.position.z = 8;
    // A longer lens preserves the mark's size but keeps the outer bars
    // nearly parallel when the viewer turns it sideways.
    const tokenCamera = camera.clone();
    tokenCamera.zoom = 2.25;
    tokenCamera.position.z *= tokenCamera.zoom;
    const shutter = gl ? window.FTSculptures.exposure() : null;
    let revision = 0;
    const scenes = new Map(),
      images = {};
    let stopped = false,
      selected = controls.type,
      change = -10000,
      active = 'intro';
    // Freeze the current blend, including in-flight poses, on an interruption.
    const unitPose = (index) => Float32Array.from({ length: 10 }, (_, i) => Number(i === index));
    const matchedPose = unitPose(report.identity.match);
    let origin = unitPose(selected);
    function poseAt(now) {
      const amount = reduced.matches ? 1 : travel((now - change) / 1110, 0.22, 0.51);
      return origin.map((v, i) => blend(v, Number(i === selected), amount));
    }
    const charts = window.FTPlates;
    const book = charts.data(report),
      chartsToPick = { ranking: [] };
    let probePoint = null;
    // Only sample a highlighted datum after input. Ambient chart motion must stay silent.
    let probeUntil = 0;
    function inspectChart(point) {
      if (probeUntil && performance.now() <= probeUntil) {
        if (point >= 0) probeUntil = 0;
        controls.chartPoint(active, point);
      }
    }
    // Integrate the velocity, never the absolute time multiplied by a
    // new tempo. Rapid weekday changes keep the same stroke under the eye.
    const rhythmWeights = book.rhythms.map((_, day) => Number(day === controls.day));
    let rhythmPhase = 0, lastPulse = null;
    let aspect = 1,
      held = null; // Briefly retain a tap after touch release.
    const cart = { open: [1, 0], rare: 0 };
    let action = null;
    // Keep the fallback in sync with the chosen tier and pose. Only fetch
    // stills when the renderer or a model is unavailable.
    const stillCases = ['crates.webp', 'bento/crates.png', 'case-sapphire.webp', 'case-obsidian.webp'];
    function stillImage(kind, thumb) {
      const pose = thumb ? report.identity.match : selected;
      const path =
        kind === 'crates'
          ? stillCases[controls.tier]
          : kind === 'style' && pose
            ? 'style-' + pose + '.webp'
            : kind + '.webp';
      if (!images[path]) {
        const img = (images[path] = new Image());
        img.onload = () => {
          if (stopped) return;
          revision++;
          invalidate();
        };
        img.src = '../../assets/chosen/' + path;
      }
      return images[path];
    }
    function pick({ px, py }, tap = false) {
      if (tap && active === 'token') controls.onInteraction?.('token');
      if (active === 'return' || active === 'volume' || active === 'rhythm')
        probeUntil = performance.now() + 160;
      // The two cases themselves are the replay targets. Keep horizontal
      // drags on the same surface available to the orbit controller.
      if (tap && active === 'crates' && Math.abs(px) * aspect < 0.26 && py > -0.18 && py < 0.25)
        play(controls.tier - (controls.tier % 2) + (py < 0.03 ? 1 : 0));
      if (active === 'venues') {
        const index = api.venueAt?.(px, py);
        controls.inspectPlate(active, index >= 0 ? index : -1);
      }
      const areas = chartsToPick[active];
      if (areas) {
        let best = aspect < 1 ? 0.037 : 0.073;
        probePoint = null;
        for (const p of areas) {
          const d = Math.hypot((p[0] - px) * aspect, p[1] - py);
          if (d < best) {
            best = d;
            probePoint = p;
          }
        }
        controls.inspectPlate(active, probePoint ? probePoint[2] : -1, probePoint?.[3]);
      }
      if (tap && (areas || active === 'rhythm' || active === 'volume' || active === 'return')) {
        held = { px, py, until: performance.now() + 2600 };
        invalidate();
      }
    }
    function build(key, create) {
      const scene = new T.Scene(),
        update = create(scene);
      scenes.set(key, { scene, update });
      revision++;
      gl.compileAsync(scene, camera).catch(() => {});
    }
    let casesReady;
    if (gl) {
      for (const event of ['webglcontextlost', 'webglcontextrestored']) {
        buffer.addEventListener(event, () => {
          if (stopped) return;
          revision++;
          invalidate();
        });
      }
      build('token', emblem);
      build('style', portrait);
      casesReady = readPanels()
        .then((panels) => {
          if (stopped) return;
          build('crates', (scene) => vault(scene, panels));
          build('encounter', (scene) =>
            encounter(scene, scenes.get('style').scene, scenes.get('crates').scene),
          );
          invalidate();
        })
        .catch(() => invalidate());
    }
    function play(i, auto = false) {
      // The hit test and the four tier buttons both replay the opening here.
      if (!auto) controls.onInteraction?.('crates');
      action = { i, auto, elapsed: 0, lastFrame: performance.now(), last: cart.open.slice(), rare: cart.rare };
      controls.select(i);
      invalidate();
    }
    function moveLids(now, settled) {
      if (!action) return;
      // While scrolling, the hand and the projected orbits own the lid
      // position. Resume this exact frame on return, even after a long pause.
      if (!settled) {
        action.lastFrame = null;
        return;
      }
      action.elapsed += min(64, now - (action.lastFrame ?? now));
      action.lastFrame = now;
      const { i, auto, elapsed, last } = action;
      const t = reduced.matches ? 10 : elapsed * 0.001;
      cart.rare = blend(action.rare, Number(i >= 2), travel((t - 0.16) / 0.66));
      for (let j = 0; j < 2; j++) {
        const close = travel(t / 0.61, 0.31, 0.36);
        const open = travel((t - (last[j] > 0.01 ? 0.61 : 0.38)) / 1.19, 0.27, 0.56);
        cart.open[j] = last[j] * (1 - close) + (j === i % 2 ? open : 0);
      }
      if (auto && !reduced.matches && t > 4.3)
        play((i + 1) % report.season.crates.length, true);
    }
    // Preview lids have their own timeline. No tier selection, automatic
    // playback or portrait morph in the full-size reel is modified here.
    function previewLids(input) {
      const tier = controls.tier;
      const upper = tier % 2;
      const top = blend(upper, smooth((0.16 - input.py) / 0.15), input.hover);
      const swing = 1 - input.hover * Math.pow(sin(input.age * 1.65), 6);
      return {
        open: [smooth((0.67 - top) / 0.67) * swing, smooth((top - 0.33) / 0.67) * swing],
        rare: blend(Number(tier >= 2), smooth((input.px - 0.04) / 0.18), input.hover),
      };
    }
    function draw(ctx, w, h, kind, t, focus, print = false, thumb = false) {
      const still = print || reduced.matches;
      const input = focus.input;
      const now = performance.now();
      const settle = 10;
      const time = still ? 1.54 : t;
      if (!print && !thumb) aspect = w / h;
      const retained = held && now < held.until && input.hover < 0.25 && active === kind;
      let probe = retained ? { ...input, px: held.px, py: held.py, hover: 1 } : input;
      if (!print && !thumb && active === kind && probeUntil) {
        if (now > probeUntil) probeUntil = 0;
        else probe = { ...probe, inspectChart };
      }
      const inspect = active === kind && (retained || input.hover > 0.25) && !print ? probePoint : null;
      if (kind === 'rhythm') {
        if (!still) {
          const dt = min(0.064, max(0, t - (lastPulse ?? t)));
          lastPulse = t;
          const k = 1 - Math.exp(-11 * dt);
          let speed = 0;
          for (let day = 0; day < rhythmWeights.length; day++) {
            const weight = blend(rhythmWeights[day], Number(day === controls.day), k);
            rhythmWeights[day] = weight < 0.0001 ? 0 : weight;
            speed += weight * book.rhythms[day].speed;
          }
          // Hold the moving label in reach during inspection.
          const inspect = smooth((0.14 - abs(probe.py - 0.035)) / 0.05) * probe.hover;
          rhythmPhase += dt * speed * (1 - 0.79 * inspect);
        }
        return charts.week(ctx, w, h, book, print ? report.identity.peak : controls.day,
          { ...probe, phase: rhythmPhase, weights: rhythmWeights }, still, print);
      }
      if (kind === 'rank') return charts.standings(ctx, w, h, report.season);
      if (kind === 'ranking')
        return charts.ledger(
          ctx,
          w,
          h,
          book,
          { ...probe, probe: inspect },
          time,
          settle,
          focus.lanes,
          chartsToPick.ranking,
        );
      if (kind === 'return') return charts.inside(ctx, w, h, book, probe, time, settle, still);
      if (kind === 'volume') return charts.volume(ctx, w, h, book, probe, time, settle, still);
      if (!gl || !scenes.has(kind) || gl.getContext().isContextLost()) {
        const img = stillImage(kind, thumb);
        if (img?.naturalWidth) {
          const size = thumb ? w : kind === 'crates' ? min(1.36 * w, h * 0.96) : min(w * 0.98, h * 1.12);
          const height = (size * img.naturalHeight) / img.naturalWidth;
          ctx.drawImage(img, -size / 2, -height / 2 + (kind === 'crates' ? h * 0.017 : 0), size, height);
        }
        return;
      }
      const { scene, update } = scenes.get(kind);
      const { turn, px, py, age, hover, hit } = input;
      if (kind === 'crates' && !print && !thumb) {
        const settled = active === 'crates' && input.encounter == null && !input.unspool;
        if (settled && !action) {
          play(controls.tier, true);
          action.elapsed = 1900;
        }
        moveLids(now, settled);
      }
      const dpr =
        print || thumb ? 1 : min(1.65, devicePixelRatio || 1, 1440 / max(w, h), Math.sqrt(1100000 / (w * h)));
      const W = Math.round(w * dpr),
        H = Math.round(h * dpr);
      if (buffer.width !== W || buffer.height !== H) gl.setSize(W, H, false);
      const lens = kind === 'token' && !print && !thumb ? tokenCamera : camera;
      lens.aspect = w / h;
      lens.updateProjectionMatrix();
      const weights = thumb ? matchedPose : print ? unitPose(selected) : poseAt(now);
      // Energy is continuous even when several choices are made mid-morph.
      const stroke = sat(2 * (1 - weights.reduce((sum, x) => sum + x * x, 0)));
      update({
        w,
        h,
        t: time,
        lanes: focus.lanes,
        still,
        weights,
        ensemble: input.develop ? smooth((input.develop.high - 0.68) / 0.42) : (input.ensemble ?? 1),
        stroke,
        thumb,
        bridge: input.bridge,
        turn,
        velocity: input.velocity,
        hover,
        age,
        mx: px * hover,
        my: py * hover,
        hit,
        settle,
        print,
        unspool: input.unspool,
        cart: thumb
          ? previewLids(input)
          : print
            ? { open: controls.tier % 2 ? [0, 1] : [1, 0], rare: Number(controls.tier >= 2) }
            : input.encounter == null
              ? cart
              : {
                  rare: cart.rare,
                  open: cart.open.map((v, i) =>
                    blend(
                      smooth((input.encounter - 0.591 - i * 0.046) / 0.162),
                      v,
                      smooth((input.encounter - 0.826) / 0.174),
                    ),
                  ),
                },
      });
      if (kind === 'crates' && input.unspool) {
        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld();
        const sample = new T.Vector3();
        const matrices = scene.userData.wires.map(({ item }) =>
          new T.Matrix4()
            .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
            .multiply(item.matrixWorld),
        );
        input.unspool.point = (i, a) => {
          sample.set(cos(a), sin(a), 0).applyMatrix4(matrices[i]);
          return [sample.x * w * 0.5, -sample.y * h * 0.5];
        };
        input.unspool.drawTracks();
        ctx.globalAlpha = 1;
      }
      if (!ctx) {
        scene.updateMatrixWorld(true);
        return;
      }
      if (input.unspool?.lift === 1) return;
      gl.setClearColor(0, 0);
      if (kind === 'style' || kind === 'crates') {
        const crate = kind === 'crates';
        shutter.render(
          gl,
          scene,
          camera,
          W,
          H,
          time,
          crate ? 10 : thumb ? report.identity.match : selected,
          crate ? 0 : stroke,
          input.develop,
        );
      } else gl.render(scene, lens);
      ctx.drawImage(buffer, -w / 2, -h / 2, w, h);
    }
    // Carry the projected tori into the trading ledger. Keep the orbit
    // centres when a user spins the cases or opens the other tier.
    function unspool(ctx, w, h, t, focus, phase, crateInput, rankingInput) {
      const guide = {
        handoff: smooth(phase / 0.115),
        amount: travel((phase - 0.03) / 0.8),
        lift: travel((phase - 0.101) / 0.54),
        sweep: travel((phase - 0.34) / 0.61),
        drawTracks() {
          charts.ledger(ctx, w, h, book, rankingInput, t, 10, focus.lanes, chartsToPick.ranking, false, {
            wires: guide,
          });
        },
      };
      if (!scenes.has('crates') || gl.getContext().isContextLost()) {
        // Still-image fallback when WebGL isn't available.
        guide.handoff = 1;
        guide.point = (i, a) => [
          min(w, h) * (0.28 + i * 0.046) * cos(a),
          h * (0.072 * sin(a) + (i - 3) * 0.019),
        ];
        guide.drawTracks();
        if (guide.lift < 1) {
          ctx.save();
          ctx.globalAlpha = 1 - guide.lift;
          draw(ctx, w, h, 'crates', t, { ...focus, input: crateInput });
          ctx.restore();
        }
      } else if (guide.amount < 1) {
        draw(ctx, w, h, 'crates', t, { ...focus, input: { ...crateInput, unspool: guide } });
      } else guide.drawTracks();
    }
    // Unwind seven price rings into latitude lines of the live portrait.
    // Read the actual cross sections so this works for every pose and yaw.
    function portraitScan(ctx, w, h, t, focus, q, bridge, portraitInput) {
      ctx.globalAlpha = 1;
      if (q < 0.047) return true;
      const high = blend(-0.13, 1.13, travel((q - 0.35) / 0.615));
      draw(high > -0.12 ? ctx : null, w, h, 'style', t, {
        ...focus,
        input: { ...portraitInput, develop: { high } },
      });
      if (q > 0.947) return true;
      const surfaces = scenes.get('style').scene.userData.surfaces;
      camera.updateMatrixWorld();
      const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const matrices = surfaces.map((m) => new T.Matrix4().multiplyMatrices(vp, m.matrixWorld));
      const p = new T.Vector3();
      const rows = [0.034, 0.098, 0.258, 0.418, 0.578, 0.674, 0.885];
      const strength = smooth((q - 0.047) / 0.244) * (1 - smooth((q - 0.76) / 0.187));
      const trace = 1 - smooth((q - 0.21) / 0.47);
      const column = q * 2.5 - 1.05;
      for (let k = 0; k < 56; k++) {
        const lane = Math.floor(k / 8),
          u = k / 55,
          major = k % 8 === 4;
        const part = k < 27 ? 0 : 1;
        const g = surfaces[part].geometry.attributes.position;
        const last = g.count / 129 - 1;
        const row = Math.round(last * (part ? 0.86 - (0.74 * (k - 27)) / 28 : 0.98 - (0.855 * k) / 26));
        const pull = travel((q - 0.098 - 0.173 * (1 - u)) / 0.421);
        const follow = 1 - smooth((q - 0.45 - 0.29 * (1 - u)) / 0.208);
        if (!follow) continue;
        const illuminated = Math.exp(-Math.abs(1 - u - column) * 19);
        const opacity =
          strength * follow * (major ? 0.61 : 0.28 + 0.4 * illuminated) * (major ? 1 : 0.25 + 0.75 * pull);
        ctx.strokeStyle = major || illuminated > 0.55 ? lime : '#e7e8e6';
        ctx.lineWidth = major ? 1.67 : 1.02;
        ctx.globalAlpha = min(1, opacity * 1.48);
        ctx.beginPath();
        for (let j = 0; j <= 128; j += 2) {
          p.fromBufferAttribute(g, row * 129 + j).applyMatrix4(matrices[part]);
          const start = bridge.rim((j * tau) / 128, rows[lane]);
          const x = blend(start[0], p.x * w * 0.5, pull);
          const y = blend(start[1], -p.y * h * 0.5, pull);
          if (j) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
        if (major && trace > 0) {
          const j = Math.round((0.5 + 0.48 * sin(t * 0.55 + k)) * 128);
          p.fromBufferAttribute(g, row * 129 + j).applyMatrix4(matrices[part]);
          const a = bridge.rim((j * tau) / 128, rows[lane]);
          ctx.fillStyle = lime;
          ctx.beginPath();
          ctx.arc(blend(a[0], p.x * w * 0.5, pull), blend(a[1], -p.y * h * 0.5, pull), 2.65 * trace, 0, tau);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      return true;
    }
    // Guide the figure's instruments onto the two-case assembly, maintaining
    // the orientation of both rigs when the visitor rotates either sculpture.
    function passage(ctx, w, h, t, focus, phase, portraitInput, crateInput) {
      if (!scenes.has('encounter') || gl.getContext().isContextLost()) return false;
      draw(null, w, h, 'style', t, {
        ...focus,
        input: { ...portraitInput, ensemble: 1 - smooth(phase / 0.24) },
      });
      draw(null, w, h, 'crates', t, { ...focus, input: { ...crateInput, encounter: phase } });
      const { scene, update } = scenes.get('encounter');
      try {
        const metal = update(phase, w, h);
        gl.setClearColor(0, 0);
        shutter.render(
          gl,
          scene,
          camera,
          buffer.width,
          buffer.height,
          t,
          selected,
          scene.userData.blur * 5.5,
          null,
          metal,
        );
        ctx.drawImage(buffer, -w / 2, -h / 2, w, h);
      } finally {
        scene.userData.release();
      }
      return true;
    }
    // Take one settled frame and reuse it for both privacy settings. The
    // story and share dialog never need separate WebGL contexts.
    async function poster(kind, size) {
      const matched = kind === 'recap';
      if (matched) kind = 'style';
      if (!['style', 'crates', 'token'].includes(kind)) return null;
      if (kind === 'crates' && !scenes.has(kind)) await casesReady;
      if (stopped) return null;
      if (!scenes.has(kind) || gl.getContext().isContextLost()) {
        // A local file from another opaque origin would block PNG export.
        if (kind === 'token' || location.protocol === 'file:') return null;
        const still = stillImage(kind, matched);
        await still.decode();
        return still;
      }
      const image = document.createElement('canvas');
      const [w, h] = size || [1120, kind === 'crates' ? 756 : 864];
      image.width = w;
      image.height = h;
      const ctx = image.getContext('2d');
      ctx.translate(w / 2, h / 2);
      const turn = kind === 'crates' ? -0.19 : kind === 'token' ? -0.14 : 0;
      draw(ctx, w, h, kind, 0, { input: { turn, px: 0, py: 0, hover: 0, hit: 0, age: 0 } }, true, matched);
      return image;
    }
    function dispose() {
      stopped = true;
      for (const { scene } of scenes.values())
        scene.traverse((node) => {
          if (node.isInstancedMesh) node.dispose();
          node.geometry?.dispose();
          node.material?.dispose();
        });
      shutter?.dispose();
      gl?.dispose();
      gl?.forceContextLoss();
    }
    const api = {
      book,
      get previewRevision() {
        return revision;
      },
      get tier() {
        return controls.tier;
      },
      canDrawToken: () => scenes.has('token') && !gl.getContext().isContextLost(),
      passage,
      portraitScan,
      canDrawPortrait: () => scenes.has('style') && !gl.getContext().isContextLost(),
      unspool,
      tradeAreas: chartsToPick.ranking,
      draw,
      pick,
      play,
      poster,
      dispose,
      changeDay: invalidate,
      changeType() {
        const now = performance.now();
        origin = poseAt(now);
        selected = controls.type;
        change = now;
        invalidate();
      },
      enter(kind) {
        active = kind;
        probeUntil = 0;
        held = null;
        probePoint = null;
      },
    };
    return api;
  }
  return { create };
})();
