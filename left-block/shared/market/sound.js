// Locally synthesized sound for motion only. Controls unlock audio silently.
window.FTSound = (() => {
  'use strict';
  const Audio = window.AudioContext || window.webkitAudioContext;
  const key = 'frontier.wrapped.sound';
  let enabled = true;
  try {
    enabled = localStorage.getItem(key) !== 'off';
  } catch {
    /* The preference is session-only if storage is denied. */
  }

  function instrument(ctx) {
    const bus = ctx.createGain();
    const master = ctx.createGain();
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -11;
    limit.knee.value = 6;
    limit.ratio.value = 10;
    limit.attack.value = 0.0015;
    limit.release.value = 0.085;
    bus.gain.value = 0.54;
    bus.connect(filter('lowpass', 3600, -2)).connect(limit).connect(master).connect(ctx.destination);

    // A short, dark stereo room. Keep the low end centered.
    const random = () => 2 * Math.random() - 1;
    const rate = ctx.sampleRate;
    const noise = ctx.createBuffer(1, 3 * rate, rate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; ++i) samples[i] = random();
    const room = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, Math.ceil(rate * 0.46), rate);
    for (let ear = 0; ear < 2; ear++) {
      const channel = impulse.getChannelData(ear);
      const start = Math.floor(rate * (0.011 + ear * 0.002));
      for (let i = start; i < channel.length; i++)
        channel[i] = ((random() * 1.32) / Math.sqrt(rate)) * Math.exp((-14 * (i - start)) / rate);
    }
    room.normalize = false;
    room.buffer = impulse;
    function filter(type, hz, q = 0.7) {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.frequency.value = hz;
      node.Q.value = q;
      return node;
    }
    bus.connect(filter('highpass', 300)).connect(filter('lowpass', 2600)).connect(room).connect(limit);

    const live = new Set();
    const times = new Map();

    // One unpitched continuous swell under the leverage fill. The cutoff
    // opens with the picture. No notes or discrete steps on the ruler.
    let swell;
    function pressure(progress) {
      const t = ctx.currentTime;
      if (progress <= 0) {
        if (!swell) return;
        swell.gain.setTargetAtTime(0, t, 0.036);
        swell.src.stop(t + 0.25);
        swell = null;
        return;
      }
      if (!swell) {
        const src = ctx.createBufferSource();
        const low = filter('lowpass', 135, 0);
        const level = ctx.createGain();
        level.gain.value = 0;
        src.buffer = noise;
        src.connect(filter('highpass', 42)).connect(low).connect(level).connect(bus);
        swell = { src, gain: level.gain, cutoff: low.frequency };
        live.add(src);
        src.onended = () => {
          live.delete(src);
          if (swell?.src === src) swell = null;
        };
        src.start(t);
      }
      const rise = progress * progress * (3 - 2 * progress);
      swell.cutoff.setTargetAtTime(128 + 345 * rise, t, 0.075);
      swell.gain.setTargetAtTime(0.35 * rise, t, 0.055);
    }

    // One-shots have finite tails, even when a frame or a gesture is interrupted.
    function voice(src, output, at, span, peak, attack, pan) {
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0, at);
      amp.gain.linearRampToValueAtTime(peak, at + attack);
      const decay = attack + 0.34 * (span - attack);
      amp.gain.exponentialRampToValueAtTime(peak * 0.18, at + decay);
      amp.gain.exponentialRampToValueAtTime(0.00001, at + span);
      output.connect(amp);
      if (pan && ctx.createStereoPanner) {
        const space = ctx.createStereoPanner();
        space.pan.value = pan;
        amp.connect(space).connect(bus);
      } else amp.connect(bus);
      live.add(src);
      src.onended = () => live.delete(src);
      if (src.buffer) src.start(at, Math.random() * (src.buffer.duration - span));
      else src.start(at);
      src.stop(at + span + 0.002);
    }

    function play(cue, v = 0) {
      const now = ctx.currentTime;
      const gap = cue === 'tooth' ? 0.084 : cue === 'pulse' ? 0.55 : 0.095;
      if (now - (times.get(cue) ?? -1) < gap || live.size > 42) return;
      times.set(cue, now);
      const t = now + 0.003;
      const drift = 1 + 0.015 * random();
      function body(delay, hz, end, span, peak, attack, pan = 0) {
        const osc = ctx.createOscillator();
        const at = t + delay;
        osc.frequency.setValueAtTime(hz * drift, at);
        osc.frequency.exponentialRampToValueAtTime(end * drift, at + (span - attack) * 0.38 + attack);
        voice(osc, osc, at, span, peak, attack, pan);
      }
      function air(delay, hz, end, span, peak, attack, pan = 0, q = 0.82, cutoff = 0) {
        const src = ctx.createBufferSource();
        src.buffer = noise;
        const band = filter('bandpass', hz, q);
        const at = t + delay;
        band.frequency.setValueAtTime(hz, at);
        band.frequency.exponentialRampToValueAtTime(end, at + attack + (span - attack) * 0.26);
        src.connect(band);
        const output = cutoff ? band.connect(filter('lowpass', cutoff, -1)) : band;
        voice(src, output, at, span, peak, attack, pan);
      }
      // A muffled impact with most of its energy below the room return.
      function weight(delay, gain) {
        body(delay, 78, 58, 0.52, 0.15 * gain, 0.021);
        air(delay, 161, 100, 0.54, 0.94 * gain, 0.016, 0, 1.24);
        air(delay + 0.01, 408, 278, 0.25, 0.27 * gain, 0.015);
      }
      function metal(delay, tune, gain, pan = 0) {
        body(delay, 682 * tune, 679 * tune, 0.41, 0.022 * gain, 0.011, pan);
        body(delay + 0.004, 1173 * tune, 1168 * tune, 0.27, 0.012 * gain, 0.01, -pan);
        air(delay, 1610 * tune, 840, 0.29, 0.18 * gain, 0.012, pan, 1.4);
      }
      // A low rolling beat, then a tighter valve closure. Filter the noise
      // before the envelope to keep hiss out of the gaps between beats.
      function heartbeat(gap) {
        body(0, 64, 48, 0.27, 0.14, 0.028);
        body(0.032, 43, 41, 0.32, 0.078, 0.033);
        air(0, 89, 56, 0.22, 1.86, 0.022, 0, 2.2, 220);
        air(0.028, 156, 105, 0.18, 0.94, 0.018, 0, 1.7, 302);
        air(0.041, 66, 43, 0.66, 0.83, 0.126, 0, 1.1, 162);
        body(gap, 87, 79, 0.18, 0.065, 0.012);
        air(gap, 103, 91, 0.16, 1.38, 0.011, 0, 1.85, 265);
        air(gap + 0.017, 183, 159, 0.16, 0.65, 0.011, 0, 2, 338);
      }
      function fold(direction, gain, tune = 1) {
        const side = direction < 0 ? -0.38 : 0.38;
        air(0, 260 * tune, 640 * tune, 0.62, 0.18 * gain, 0.146, -side, 1.03);
        air(0.06, 920 * tune, 170 * tune, 0.73, 0.157 * gain, 0.109, side, 1.1);
        air(0.087, 2300, 1120, 0.47, 0.031 * gain, 0.096, side);
        body(0.04, 79 * tune, 65 * tune, 0.52, 0.055 * gain, 0.142);
      }
      switch (cue) {
        case 'tooth': {
          // The short spring and the hollow body of the original chart dial.
          const tune = 1.23 + v * 0.08;
          const pan = v * 0.19;
          air(0, 4700 * tune, 1860, 0.034, 0.068, 0.0008, pan);
          body(0.0007, 1690 * tune, 1470 * tune, 0.027, 0.021, 0.0007, pan);
          body(0.002, 470 * tune, 392 * tune, 0.06, 0.03, 0.001, pan);
          air(0.003, 880 * tune, 415 * tune, 0.07, 0.082, 0.001, pan);
          break;
        }
        case 'sample': {
          const side = (v - 0.5) * 0.72;
          // Overlap soft, narrow bands as the reader traverses the wallet.
          air(0, 680, 740, 0.85, 0.12, 0.235, side, 5.8);
          air(0.026, 1490, 1410, 0.72, 0.059, 0.164, -side, 4.6);
          body(0.015, 162, 162, 0.71, 0.013, 0.196, side);
          break;
        }
        case 'reveal':
          fold(1, 1.07, 0.97);
          weight(0.16, 0.84);
          air(0.144, 2280, 760, 0.91, 0.069, 0.067, 0.23);
          break;
        case 'fan':
          fold(v, 0.78, 1.14);
          for (let i = 0; i < 3; i++)
            air(i * 0.066, 2080, 890, 0.37, 0.051, 0.058, v * (i - 1) * 0.37, 1.5);
          break;
        case 'turn':
          air(0, 326, 194, 0.61, 0.216, 0.127, -0.24 * v, 1.37);
          air(0.074, 725, 514, 0.39, 0.063, 0.085, 0.28 * v);
          body(0.025, 86, 73, 0.57, 0.037, 0.117);
          break;
        case 'morph':
          air(0, 485, 710, 0.89, 0.152, 0.226, -0.33 * v, 2.4);
          air(0.068, 950, 610, 0.85, 0.138, 0.241, 0.33 * v, 3.45);
          body(0.017, 100, 96, 0.84, 0.041, 0.245, -0.25);
          body(0.054, 104, 99, 0.81, 0.034, 0.229, 0.25);
          break;
        case 'latch':
          weight(0, 0.66);
          metal(0.019, 0.78, 0.83, -0.14);
          air(0.053, 510, 310, 0.24, 0.23, 0.01, 0.15);
          break;
        case 'lid': {
          const tune = [1.07, 0.92, 1.15, 0.79][v] ?? 1;
          air(0, 1560, 590, 0.78, 0.107, 0.058, -0.2);
          air(0.065, 380, 990, 0.62, 0.126, 0.132, 0.34, 1.4);
          metal(0.032, tune, 0.67, 0.12);
          break;
        }
        case 'foil':
          air(0, 1730, 810, 0.68, 0.125, 0.116, -v * 0.28, 1.9);
          air(0.062, 480, 360, 0.61, 0.202, 0.094, v * 0.33, 1.4);
          body(0.104, 506, 504, 0.65, 0.011, 0.065, v * 0.11);
          break;
        case 'pulse':
          heartbeat(v);
          break;
        case 'land':
          weight(0, 0.62);
          air(0.017, 315, 170, 0.69, 0.18, 0.035);
          break;
        case 'tiles':
          fold(v, 0.68);
          weight(0.214, 0.36);
          break;
      }
    }
    function silence() {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      if (document.hidden) master.gain.setValueAtTime(0, t);
      else master.gain.setTargetAtTime(0, t, 0.003);
      for (const source of live) source.stop(document.hidden ? t : t + 0.022);
      swell = null;
      live.clear();
      times.clear();
    }
    return { play, pressure, silence, wake: () => master.gain.setTargetAtTime(1, ctx.currentTime, 0.003) };
  }

  let ctx, engine, button, pending;
  function sync() {
    if (!button) return;
    button.setAttribute('aria-pressed', String(enabled));
    button.title = enabled ? 'Mute sound effects' : 'Enable sound effects';
  }

  function mount(container) {
    if (!Audio || window.FTPage.isShot) return;
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'ft-sound';
      button.setAttribute('aria-label', 'Sound effects');
      button.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none"
        stroke="currentColor" stroke-width="1.55" aria-hidden="true">
        <path d="M2 7.5H5L9 4v12l-4-3.5H2z"/>
        <path class="sound-live" d="M12 8.5v3M14.75 5v10M17.5 7v6"/>
        <path class="sound-muted" d="m12.5 7.5 5 5m0-5-5 5"/>
      </svg>`;
      button.onclick = () => {
        enabled = !enabled;
        try {
          localStorage.setItem(key, enabled ? 'on' : 'off');
        } catch {
          /* Private browsing. */
        }
        sync();
        if (!enabled) hush();
        else unlock();
      };
      sync();
    }
    container.append(button);
  }

  function unlock() {
    if (!enabled || !Audio || document.hidden || window.FTPage.isShot) return;
    try {
      if (!ctx || ctx.state === 'closed') {
        ctx = new Audio({ latencyHint: 'interactive' });
        engine = instrument(ctx);
        ctx.onstatechange = () => {
          if (ctx.state !== 'running' || !pending) return;
          const last = pending;
          pending = null;
          if (performance.now() - last.at < 160) play(last.cue, last.value);
        };
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      engine.wake();
    } catch {
      // Sandboxed and device-less browsers can expose an unusable context.
      enabled = false;
      sync();
    }
  }
  function hush() {
    pending = null;
    if (!engine) return;
    engine.silence();
    if (document.hidden) ctx.suspend().catch(() => {});
    else
      setTimeout(() => {
        if (!enabled) ctx.suspend().catch(() => {});
      }, 30);
  }
  function play(cue, value) {
    if (!engine || !enabled || document.hidden || ctx.state === 'closed') return;
    // Mobile browsers can defer the first start until the end of a gesture.
    // Retain only its most recent cue, never a queue of missed sounds.
    if (ctx.state !== 'running') {
      pending = { cue, value, at: performance.now() };
      return;
    }
    pending = null;
    engine.play(cue, value);
  }

  // The first deliberate interaction unlocks audio. No page-load sound,
  // autoplay tour, idle-loop effects, or listeners on individual cards.
  function gesture(e) {
    if (!e.isTrusted || !enabled || e.target.closest?.('.ft-sound')) return;
    if (
      e.type === 'keydown' &&
      !/^(Enter| |ArrowUp|ArrowDown|ArrowLeft|ArrowRight|PageUp|PageDown|Home|End)$/.test(e.key)
    )
      return;
    if (!ctx || ctx.state !== 'running') unlock();
  }
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown'])
    document.addEventListener(type, gesture, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hush();
    else if (ctx && enabled) unlock();
  });
  window.addEventListener('pagehide', hush);
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && ctx && enabled) unlock();
  });

  function pressure(value) {
    if (enabled && engine && ctx.state === 'running') engine.pressure(value);
  }

  // Accumulate signed movement, not pointer events. A reversal cancels
  // small jitters. If a frame crosses several teeth, sound only the last.
  function dial(spacing) {
    let distance = 0;
    let last = 0;
    return (delta) => {
      if (!delta) return;
      const now = performance.now();
      if (now - last > 200) distance = 0;
      last = now;
      distance += delta;
      if (Math.abs(distance) < spacing) return;
      play('tooth', Math.sign(distance));
      distance %= spacing;
    };
  }

  // A real reversal has to leave the middle of the transition first.
  // The two crate cues follow the landing and the release of the lids.
  function follow() {
    let rest,
      crossed = false,
      released = false;
    return (from, to, phase) => {
      if (rest == null) rest = phase < 0.5 ? from : to;
      // A direct jump (including reduced motion) can skip the midpoint.
      const back = rest === to;
      let dest = back ? from : to;
      let progress = back ? 1 - phase : phase;
      if (rest !== from && rest !== to) {
        dest = phase < 0.5 ? from : to;
        progress = 1;
      }
      const stacking = rest === 'style' && dest === 'crates';
      if (!crossed && rest !== dest && progress >= (stacking ? 0.48 : 0.36)) {
        crossed = true;
        const cue = {
          ranking: 'fan',
          venues: 'fan',
          style: 'morph',
          crates: 'latch',
          token: 'foil',
          recap: 'tiles',
        };
        // The heartbeat and leverage swell start on their own visual cues.
        if (dest !== 'rhythm' && dest !== 'leverage') play(cue[dest] || 'turn', back ? -1 : 1);
      }
      if (stacking && !released && progress >= 0.605 && progress < 0.95) {
        play('lid');
        released = true;
      }
      if (phase < 0.14 || phase > 0.86) {
        rest = phase < 0.5 ? from : to;
        crossed = released = false;
      }
    };
  }

  return { mount, play, pressure, dial, follow };
})();
