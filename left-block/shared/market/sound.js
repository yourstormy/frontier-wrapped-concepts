// The entire sound set is synthesized locally. No streams, sample files or audio
// clock tied to animation frames. The picture cues individual one-shots.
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
    bus.gain.value = 0.84;
    bus.connect(limit).connect(master).connect(ctx.destination);

    // A very short stereo room puts the switch, the latch and the chart in
    // the same space. Keep the first arrival dry, and the low end centered.
    const random = () => 2 * Math.random() - 1;
    const rate = ctx.sampleRate;
    const noise = ctx.createBuffer(1, rate, rate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; ++i) samples[i] = random();
    const room = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, Math.ceil(rate * 0.46), rate);
    for (let ear = 0; ear < 2; ear++) {
      const channel = impulse.getChannelData(ear);
      const start = Math.floor(rate * (0.011 + ear * 0.002));
      for (let i = start; i < channel.length; i++)
        channel[i] = ((random() * 1.82) / Math.sqrt(rate)) * Math.exp((-14 * (i - start)) / rate);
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
    bus.connect(filter('highpass', 300)).connect(filter('lowpass', 4900)).connect(room).connect(limit);

    const live = new Set();
    const times = new Map();
    // Sources stop at silence. A fast scrub must never accumulate voices,
    // nor play a backlog of ticks on the next frame.
    function voice(src, output, at, span, peak, attack, pan) {
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0, at);
      amp.gain.linearRampToValueAtTime(peak, at + attack);
      if (span >= 0.13) {
        const decay = attack + 0.34 * (span - attack);
        amp.gain.exponentialRampToValueAtTime(peak * 0.18, at + decay);
      }
      amp.gain.exponentialRampToValueAtTime(0.00001, at + span);
      output.connect(amp);
      if (pan && ctx.createStereoPanner) {
        const space = ctx.createStereoPanner();
        space.pan.value = pan;
        amp.connect(space).connect(bus);
      } else amp.connect(bus);
      live.add(src);
      src.onended = () => live.delete(src);
      if (src.buffer) src.start(at, Math.random() * (1 - span));
      else src.start(at);
      src.stop(at + span + 0.002);
    }

    function play(cue, v = 0) {
      const now = ctx.currentTime;
      const busName = cue === 'tooth' || cue === 'row' ? 'dial' : cue;
      const gap = busName === 'dial' ? 0.062 : cue === 'pulse' ? 0.18 : 0.042;
      if (now - (times.get(busName) ?? -1) < gap || live.size > 42) return;
      times.set(busName, now);
      const t = now + 0.003;
      // A small pitch drift keeps adjacent detents from sounding sampled.
      const drift = 1 + 0.026 * random();
      function body(delay, hz, end, span, peak, attack = 0.0015, pan = 0) {
        const osc = ctx.createOscillator();
        const at = t + delay;
        osc.frequency.setValueAtTime(hz * drift, at);
        osc.frequency.exponentialRampToValueAtTime(end * drift, at + (span - attack) * 0.38 + attack);
        voice(osc, osc, at, span, peak, attack, pan);
      }
      function air(delay, hz, end, span, peak, attack, pan = 0, q = 0.82) {
        const src = ctx.createBufferSource();
        src.buffer = noise;
        const band = filter('bandpass', hz, q);
        const at = t + delay;
        band.frequency.setValueAtTime(hz, at);
        band.frequency.exponentialRampToValueAtTime(end, at + attack + (span - attack) * 0.26);
        src.connect(band);
        voice(src, band, at, span, peak, attack, pan);
      }
      // A sprung metal key over a damped, hollow case.
      function keyTap(delay, tune, gain, pan = 0) {
        air(delay, 4700 * tune, 1860, 0.034, 0.212 * gain, 0.00065, pan);
        body(delay + 0.0007, 1690 * tune, 1470 * tune, 0.027, 0.064 * gain, 0.0006, pan);
        body(delay + 0.002, 470 * tune, 392 * tune, 0.06, 0.09 * gain, 0.001, pan);
        air(delay + 0.003, 880 * tune, 415 * tune, 0.07, 0.25 * gain, 0.001, pan);
      }
      function weight(delay, gain, tune = 1) {
        body(delay, 128 * tune, 49 * tune, 0.43, 0.246 * gain, 0.006);
        body(delay, 215 * tune, 107 * tune, 0.16, 0.108 * gain, 0.004);
        air(delay, 530, 183, 0.34, 0.338 * gain, 0.009);
      }
      function metal(delay, tune, gain, pan = 0) {
        body(delay, 1318 * tune, 1303 * tune, 0.54, 0.041 * gain, 0.004, pan);
        body(delay + 0.002, 2173 * tune, 2150 * tune, 0.35, 0.021 * gain, 0.003, -pan);
        body(delay + 0.004, 3291 * tune, 3257 * tune, 0.18, 0.012 * gain, 0.002, pan);
      }
      function fold(direction, gain, tune = 1) {
        const side = direction < 0 ? -0.38 : 0.38;
        air(0, 390 * tune, 1260 * tune, 0.48, 0.137 * gain, 0.115, -side, 1.5);
        air(0.058, 1420 * tune, 180 * tune, 0.58, 0.165 * gain, 0.082, side, 1.24);
        air(0.092, 4820, 1620, 0.44, 0.035 * gain, 0.074, side);
        body(0.042, 109 * tune, 61 * tune, 0.4, 0.089 * gain, 0.11);
      }
      // Unevenly spaced grains follow the fan of bars as the ring opens.
      function fan(direction, gain) {
        [0, 0.042, 0.071, 0.095, 0.115, 0.133, 0.149, 0.163].forEach((dt, i) => {
          const step = direction < 0 ? 7 - i : i;
          air(
            0.015 + dt,
            1640 + 420 * step,
            940 + step * 180,
            0.054,
            gain * (0.045 + i * 0.012),
            0.0013,
            (step - 3.5) * 0.12,
            1.5,
          );
        });
      }
      switch (cue) {
        case 'tooth':
          keyTap(0, 1.23 + v * 0.08, 0.33, v * 0.19);
          break;
        case 'row':
          keyTap(0, 1.07 - v * 0.046, 0.57);
          break;
        case 'press':
          keyTap(0, v < 0 ? 0.76 : 1.02, 0.91);
          keyTap(0.025, v < 0 ? 0.64 : 1.34, 0.28);
          break;
        case 'ready':
          keyTap(0, 0.89, 0.86);
          metal(0.027, 1.08, 0.84, 0.13);
          break;
        case 'scan':
          weight(0, 0.52);
          fold(1, 0.9, 0.81);
          break;
        case 'sample': {
          const side = (v - 0.5) * 0.84;
          const major = Math.round(v * 16) % 4 === 0;
          air(0, 3150 + v * 1560, 1430, 0.039, 0.128, 0.0008, side);
          body(0, 1104 + v * 770, 1000 + v * 730, 0.038, 0.028, 0.001, side);
          air(0.002, 590 + 920 * v, 1290 + 1550 * v, 0.335, 0.05, 0.042, -side, 3);
          if (major) keyTap(0.006, 1.06 + v * 0.41, 0.41, side);
          break;
        }
        case 'reveal':
          fan(1, 0.93);
          fold(1, 1.07, 0.95);
          weight(0.154, 0.73);
          metal(0.154, 0.77, 1.1, -0.22);
          air(0.15, 5200, 950, 0.86, 0.051, 0.038, 0.23);
          break;
        case 'fan':
          fan(v, 0.82);
          fold(v, 0.59, 1.16);
          break;
        case 'turn':
          fold(v, 0.64, 0.98 + 0.12 * v);
          break;
        case 'morph':
          air(0, 530, 1920, 0.74, 0.123, 0.205, -0.33 * v, 3.6);
          air(0.064, 1380, 270, 0.78, 0.116, 0.146, 0.33 * v, 2.1);
          air(0.034, 2900, 4100, 0.62, 0.057, 0.17, 0.21 * v, 2.64);
          body(0.08, 133, 74, 0.51, 0.075, 0.145);
          break;
        case 'latch':
          keyTap(0, 0.71, 0.96, -0.18);
          keyTap(0.046, 0.87, 0.63, 0.19);
          weight(0.009, 0.59, 0.93);
          metal(0.018, 0.64, 0.63);
          break;
        case 'lid': {
          const tune = [1.18, 0.96, 1.34, 0.74][v] ?? 1;
          keyTap(0, tune, 0.73);
          air(0.002, 2810, 600, 0.74, 0.09, 0.052, -0.2);
          air(0.065, 380, 1930, 0.54, 0.095, 0.12, 0.34, 2);
          metal(0.078, tune, 0.8, 0.12);
          break;
        }
        case 'foil':
          fold(v, 0.64, 1.35);
          for (let i = 0; i < 3; i++)
            metal(0.087 + i * 0.033, 0.86 + i * 0.22, 0.62 - i * 0.15, v * (i - 1) * 0.32);
          break;
        case 'pulse':
          weight(0, 0.62, 1.09);
          weight(0.152, 0.36, 1.34);
          break;
        case 'mark':
          keyTap(0, 0.83 + 0.55 * v, 0.52 + v * 0.18, (v - 0.5) * 0.94);
          air(0.006, 610 + v * 850, 980 + v * 2180, 0.47, 0.096, 0.084, (v - 0.5) * 0.69, 2.7);
          air(0.009, 300, 500 + v * 340, 0.34, 0.083, 0.024, 0.12, 2);
          break;
        case 'lock':
          keyTap(0, 0.84, 0.78);
          weight(0.004, 0.68);
          metal(0.016, 0.68, 0.92);
          break;
        case 'tiles':
          fold(v, 0.69);
          [0.103, 0.157, 0.195, 0.222].forEach((dt, i) =>
            keyTap(dt, 0.91 + 0.13 * i, 0.59 - i * 0.084, (i - 1.5) * 0.25),
          );
          break;
        case 'card':
          air(0, 1040, 2840, 0.18, 0.094, 0.024, -0.16);
          keyTap(0.032, 0.91, 0.73);
          keyTap(0.09, 1.22, 0.44, 0.13);
          break;
        case 'save':
          keyTap(0, 1.16, 0.75, -0.11);
          air(0.007, 3800, 760, 0.2, 0.15, 0.018);
          keyTap(0.084, 0.75, 0.87);
          metal(0.086, 1.15, 0.65, 0.12);
          break;
      }
    }
    function silence() {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      if (document.hidden) master.gain.setValueAtTime(0, t);
      else master.gain.setTargetAtTime(0, t, 0.003);
      for (const source of live) source.stop(document.hidden ? t : t + 0.022);
      live.clear();
      times.clear();
    }
    return { play, silence, wake: () => master.gain.setTargetAtTime(1, ctx.currentTime, 0.003) };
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
        else {
          unlock();
          play('ready');
        }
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

  document.addEventListener('click', (event) => {
    const el = event.target.closest('button, summary, a');
    if (!el || el.matches(':disabled, [aria-disabled=true]')) return;
    if (el.matches('.ft-pair, .ft-symbol, .ft-top, .story-share')) play('card');
    else if (el.matches('.ft-close, .story-back, [data-minus]')) play('press', -1);
    else if (el.matches('.demo-wallet')) play('ready');
    else if (el.matches('.ft-unroll')) play('fan', el.getAttribute('aria-pressed') === 'true' ? 1 : -1);
    else if (el.matches('[data-moment]')) play('turn', 1);
    else if (el.matches('.share-buttons button')) play('save');
    else if (el.matches('[data-block]')) play('press', el.getAttribute('aria-pressed') === 'true' ? 1 : -1);
    else if (
      el.matches(
        '[data-preset], .ft-choices [data-view], summary, .share-zoom, [data-plus], .highlight, .share-buttons a',
      )
    )
      play('press');
  });
  document.addEventListener('change', (event) => {
    if (event.target.matches('.share-toggle input')) play('press', event.target.checked ? 1 : -1);
  });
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
          rhythm: 'pulse',
          rank: 'lock',
          recap: 'tiles',
        };
        play(cue[dest] || 'turn', back ? -1 : 1);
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

  return { mount, play, follow };
})();
