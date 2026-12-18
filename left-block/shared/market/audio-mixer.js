// Frontier Wrapped • per-story audio session. No UI events drive the loop clock.
window.FTAudio = (() => {
  'use strict';
  const presets = window.FTAudioPresets;
  const review = document.documentElement.hasAttribute('data-audio-mixer');
  const bpm = 130;
  const tracks = [
    ['Main chords', 'FT main chords loop.ogg', 32],
    ['Arp', 'FT arp.ogg', 8],
    ['Reese bass', 'FT reese bass.ogg', 32],
    ['808 bass', 'FT 808 bass.ogg', 32],
    ['Hi-hats', 'FT hats.ogg', 32],
    ['Kick', 'FT Kick.ogg', 32],
    ['Clap', 'FT clap.ogg', 32],
    ['Snare layer', 'FT snare layer.ogg', 32],
    ['Metal percs', 'FT metal percs.ogg', 8],
    ['Pulse', 'Pulse.ogg', 2],
  ];
  const svg = (body) => '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  const equalizer = svg('<path d="M2 9v2M6 5v10M10 2v16M14 6v8M18 8v4"/>');
  const volumeIcon = (muted) => svg('<path d="M2 8h3l5-4v12l-5-4H2Z"/>' +
    (muted ? '<path d="m13 8 5 5m0-5-5 5"/>' : '<path d="M13 7q3 3 0 6M16 4q5 6 0 12"/>'));
  const two = n => String(n).padStart(2, '0');

  // Keep the entire first pass. Add the opening samples over the tail at
  // frame N, then loop back to the first sample following that opening.
  // [0 ... N) [tail + head] -> [head.length ... N) [tail + head] -> ...
  function wrap(buffer, frames) {
    const overlap = buffer.length - frames;
    if (overlap < 0 || overlap >= frames) throw new Error('Unexpected stem length');
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < overlap; i++) data[frames + i] += data[i];
    }
    return overlap / buffer.sampleRate;
  }

  async function bytes(name, signal) {
    if (window.FTEmbeddedAudio) {
      const raw = atob(window.FTEmbeddedAudio[name]);
      const data = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
      return data.buffer;
    }
    const response = await fetch('audio/' + encodeURIComponent(name), {signal});
    if (!response.ok) throw new Error(name + ' HTTP ' + response.status);
    return response.arrayBuffer();
  }

  const effects = [
    ['Loading', 'loading', ['FT start load.ogg'], 0],
    ['Next screen', 'next', ['FT sweep next screen.ogg'], .14],
    ['Previous screen', 'prev', ['FT sweep previus screen.ogg'], .14],
    ['Chart plucks', 'chart', [1, 2, 3, 4].map(n => 'Pluck ' + n + '.ogg'), .105],
    ['Button hover', 'hover', ['FT buttons sound.ogg'], .095],
    ['Crate open', 'crates', ['Crate open close.ogg'], .06],
    ['Token click', 'token', ['You keep coming back click.ogg'], .06, .85],
    ['Trader type', 'style', ['Trader type.ogg'], 0],
    ['Venue left', 'venueLeft', ['Where you traded left.ogg'], .085, 1.15],
    ['Venue middle', 'venueMiddle', ['Where you traded middle.ogg'], .085, 1.15],
    ['Venue right', 'venueRight', ['Where you traded right.ogg'], .085, 1.15],
    ['Peak leverage', 'leverage', ['Peak leverage.ogg'], 0],
  ];
  const preferences = { level: presets.master, muted: false, switches: {} };

  // Each group has a single switch and meter. Several tails can ring out independently.
  function createEffects(ctx, output, signal, home = false) {
    const groups = {};
    let lastPoint = null;
    const jobs = [];
    for (const [name, id, files, interval, level = 1] of effects) {
      if (home && id !== 'chart' && id !== 'hover') continue;
      const gain = ctx.createGain();
      const on = preferences.switches[id] !== false;
      gain.gain.value = on ? level : 0;
      const analyser = review && !home ? ctx.createAnalyser() : null;
      if (analyser) {
        analyser.fftSize = 1024;
        gain.connect(analyser).connect(output);
      } else gain.connect(output);
      const group = groups[id] = {name, id, gain, level, on, analyser, interval,
        samples: analyser && new Float32Array(1024), buffers: [], bag: [], last: -1, previous: -1};
      group.ready = Promise.all(files.map(async file => {
        try {
          const data = await bytes(file, signal);
          if (!signal.aborted) return await ctx.decodeAudioData(data);
        } catch (error) {
          if (!signal.aborted) console.warn('Frontier SFX', file, error);
        }
      })).then(buffers => {
        if (signal.aborted) return;
        group.buffers = buffers.filter(Boolean);
        group.failed = !group.buffers.length;
        group.incomplete = group.buffers.length < files.length;
      });
      jobs.push(group.ready);
    }
    // Replace a running count on replay, without cutting the other SFX.
    function stopCounter() {
      const current = groups.leverage?.current;
      if (!current) return;
      groups.leverage.current = null;
      const now = ctx.currentTime;
      current.envelope.gain.setTargetAtTime(0, now, .003);
      current.source.stop(now + .02);
    }
    // Fade just the scan voice. A later preview still plays the whole file.
    function finishLoading(when) {
      const current = groups.loading?.current;
      if (!current) return;
      const gain = current.envelope.gain;
      gain.setValueAtTime(1, ctx.currentTime);
      gain.linearRampToValueAtTime(0, when);
      current.source.stop(when);
    }
    function fire(id, test = false, offset = 0) {
      const group = groups[id];
      if (!group || !group.on || !group.buffers.length || signal.aborted ||
          preferences.muted || !preferences.level || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (now - group.last < (test ? .06 : group.interval)) return;
      group.last = now;
      // Use all four notes before refilling, with no repeat across bag boundaries.
      if (!group.bag.length) group.bag = group.buffers.map((_, i) => i);
      const choices = group.bag.length > 1 ? group.bag.filter(i => i !== group.previous) : group.bag;
      const index = choices[Math.floor(Math.random() * choices.length)];
      group.bag.splice(group.bag.indexOf(index), 1);
      group.previous = index;
      const source = ctx.createBufferSource();
      source.buffer = group.buffers[index];
      if (id === 'leverage' || (id === 'loading' && !test)) {
        if (id === 'leverage') stopCounter();
        const envelope = ctx.createGain();
        group.current = {source, envelope};
        source.connect(envelope).connect(group.gain);
        source.onended = () => {
          if (group.current?.source === source) group.current = null;
          source.disconnect();
          envelope.disconnect();
        };
      } else {
        source.connect(group.gain);
        source.onended = () => source.disconnect();
      }
      source.start(now + .003, offset);
    }
    function chart(key) {
      if (key === lastPoint) return;
      lastPoint = key;
      if (key != null) fire('chart');
    }
    return {groups, fire, chart, stopCounter, finishLoading, ready: Promise.all(jobs)};
  }

  function buttonEntered(event) {
    if (event.pointerType === 'touch' || event.buttons) return null;
    const button = event.target.closest('button, a[href], [role="button"], .share-toggle');
    if (!button || button.closest('[inert], [hidden], .ft-mix, .story-sound, :disabled, [aria-disabled=true]') ||
        (event.relatedTarget instanceof Node && button.contains(event.relatedTarget))) return null;
    return button;
  }

  // On the wallet page only the short UI clips are needed. Don't queue sounds
  // from hovers before the first user gesture if autoplay is blocked.
  let home = null;
  function enableHome() {
    if (document.body.classList.contains('show-story')) return;
    if (home) {
      if (home.ctx.state === 'suspended') home.ctx.resume().catch(() => {});
      return;
    }
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const abort = new AbortController();
      const master = ctx.createGain();
      master.gain.value = preferences.muted ? 0 : preferences.level;
      master.connect(ctx.destination);
      home = {ctx, master, abort, fx: createEffects(ctx, master, abort.signal, true)};
      ctx.resume().catch(() => {});
    } catch (err) { console.warn('Frontier UI audio', err); }
  }
  function stopHome() {
    if (!home) return;
    const {ctx, master, abort} = home;
    home = null;
    abort.abort();
    master.gain.setTargetAtTime(0, ctx.currentTime, .006);
    setTimeout(() => ctx.close().catch(() => {}), 55);
  }
  for (const kind of ['pointerdown', 'keydown', 'click']) {
    document.addEventListener(kind, enableHome, {capture: true, passive: true});
  }
  document.addEventListener('pointerover', e => {
    if (home && buttonEntered(e)) home.fx.fire('hover');
  });
  document.addEventListener('wrapped-close', enableHome);
  function market(index) {
    home?.fx.chart(index >= 0 ? index : null);
  }

  // Store music only. Stable chapter keys keep mixes independent of the order
  // of the screens, the selected wallet, and changes to on-screen labels.
  const mixPrefix = 'frontier.wrapped.2026.mix.v12.';
  const sessionMixes = new Map();
  function newMix(kind) {
    const {tracks: active, ...overrides} = presets.screens[kind] || {tracks: ['Main chords']};
    const files = tracks.filter(([name]) => active.includes(name)).map(([, file]) => file);
    return {...presets.defaults, ...overrides, enabled: new Set(files), initial: true};
  }
  function readMix(kind) {
    const preset = newMix(kind);
    if (!review) return preset;
    const current = sessionMixes.get(kind);
    if (current?.temporary) return current;
    try {
      const data = JSON.parse(localStorage.getItem(mixPrefix + kind));
      if (!Array.isArray(data?.enabled) || !data.enabled.every(file => tracks.some(t => t[1] === file))) return preset;
      const mix = {...preset, initial: false, enabled: new Set(data.enabled), lowpass: data.lowpass === true};
      for (const key of ['fadeIn', 'fadeOut', 'filterIn', 'filterOut', 'cutoff']) {
        const val = data[key];
        const [min, max] = key === 'cutoff' ? [80, 20000] : [0, 8];
        if (Number.isFinite(val) && val >= min && val <= max) mix[key] = val;
      }
      return mix;
    } catch {
      return current || preset;
    }
  }

  function storeMix(kind, mix) {
    const {initial, temporary, enabled, ...settings} = mix;
    const result = {...settings, enabled: new Set(enabled)};
    try {
      localStorage.setItem(mixPrefix + kind, JSON.stringify({...settings, enabled: [...enabled]}));
    } catch {
      result.temporary = true;
    }
    sessionMixes.set(kind, result);
    return result;
  }

  // Anchor interrupted ramps at the instantaneous value, including browsers
  // without cancelAndHoldAtTime. Only these ramps write to the music params.
  const ramps = new WeakMap();
  function glide(param, target, time, duration, log = false) {
    const prev = ramps.get(param);
    if (prev && prev.target === target) return;
    let from = param.value;
    if (prev) {
      const t = Math.max(0, Math.min(1, (time - prev.time) / prev.duration));
      from = prev.log ? prev.from * Math.pow(prev.target / prev.from, t)
                      : prev.from + (prev.target - prev.from) * t;
    }
    param.cancelScheduledValues(time);
    param.setValueAtTime(from, time);
    // Even "instant" edits have a tiny de-click ramp.
    duration = Math.max(.012, duration);
    if (log) param.exponentialRampToValueAtTime(target, time + duration);
    else param.linearRampToValueAtTime(target, time + duration);
    ramps.set(param, {time, duration, from, target, log});
  }

  function slider(key, title, cutoff = false) {
    return `<label class="mx-slider">
      <span>${title}</span><span class="mx-readout" aria-hidden="true"></span>
      <input type="range" min="0" max="${cutoff ? 1000 : 8}" step="${cutoff ? 1 : .05}" data-control="${key}">
    </label>`;
  }

  function create(stage) {
    stopHome();
    const sound = stage.querySelector('.story-sound');
    const box = review ? document.createElement('aside') : sound;
    sound.hidden = true;
    if (review) {
      box.hidden = true;
      box.className = 'ft-mix';
      box.setAttribute('aria-label', 'Audio mixer');
      box.innerHTML = `
        <div class="mx-head">
          <button class="mx-toggle" type="button" aria-controls="mx-panel" aria-label="Audio mixer">
            ${equalizer}<span>Audio mixer</span>${svg('<path d="m6 12 4-4 4 4"/>')}
          </button>
          <button type="button" class="mx-mute"></button>
        </div>
        <div id="mx-panel">
          <div class="mx-clock"><span>130 BPM</span><span class="mx-count">01 / 32</span></div>
          <div class="mx-line"><i></i></div>
          <div class="mx-screen">
            <div class="mx-screen-meta"><span class="mx-index"></span><span role="status" class="mx-saved"></span></div>
            <div class="mx-name"></div>
          </div>
          <div class="mx-tabs" role="group" aria-label="Mixer view">
            <button type="button" aria-controls="mx-tracks" aria-pressed="true">Tracks</button>
            <button type="button" aria-controls="mx-transitions" aria-pressed="false">Transitions</button>
            <button type="button" aria-controls="mx-sfx" aria-pressed="false">SFX</button>
          </div>
          <div id="mx-tracks" class="mx-view">
            <div class="mx-caption">Layers <button type="button" class="mx-reset" title="Restore preset tracks for this screen">Reset tracks</button></div>
            <div class="mx-layers"></div>
          </div>
          <div id="mx-transitions" class="mx-view" hidden>
            <div class="mx-caption">Track fades <button type="button" class="mx-reset-fx" title="Reset fades and filter for this screen">Reset transitions</button></div>
            ${slider('fadeIn', 'Fade in')}
            ${slider('fadeOut', 'Fade out')}
            <div class="mx-filter">
              <button type="button" class="mx-track mx-lp" aria-pressed="false">
                <span>Low-pass</span><i class="mx-switch" aria-hidden="true"></i>
              </button>
              ${slider('cutoff', 'Cutoff', true)}
              ${slider('filterIn', 'Filter in')}
              ${slider('filterOut', 'Filter out')}
            </div>
            <div class="mx-hint">In applies on arrival, out on departure. The filter affects music only.</div>
          </div>
          <div id="mx-sfx" class="mx-view" hidden>
            <div class="mx-caption mx-fx">Sound effects · All screens</div>
            <div class="mx-effect"></div>
          </div>
          <label class="mx-level">Volume <input type="range" min="0" max="100" value="70" aria-label="Master volume"><span>70%</span></label>
          <button class="mx-wake" type="button" hidden>Enable sound</button>
          <div class="mx-info" role="status">Loading audio…</div>
        </div>`;
    }
    if (review) stage.append(box);
    const q = selector => box.querySelector(selector);
    const toggle = q('.mx-toggle'), mute = review ? q('.mx-mute') : box;
    const volume = review ? q('.mx-level input') : {value: 0};
    const info = q('.mx-info'), wake = q('.mx-wake');
    const bar = q('.mx-count'), progress = q('.mx-line i');
    const abort = new AbortController();
    const voices = new Set();
    let ctx, master, limiter, filter, fx, launched = false, revealed = false, disposed = false;
    volume.value = Math.round(preferences.level * 100);
    let muted = preferences.muted, lastVolume = Number(volume.value) || 70, startTime = 0, cycle = 0;
    let frame, lastPaint = -100, pending = true, previousBar = -1;
    const songs = tracks.map(([name, file, bars], index) => ({name, file, bars, on: index === 0, level: 1}));
    const layers = songs.slice();
    let chapter = null, mix = null;

    function showSaveState() {
      const note = q('.mx-saved');
      note.dataset.state = mix.initial ? 'default' : mix.temporary ? 'temporary' : 'saved';
      note.textContent = mix.initial ? 'Preset' : mix.temporary ? 'Session only' : '✓ Saved';
    }
    const lp = q('.mx-lp');
    const sliders = [...box.querySelectorAll('[data-control]')];
    const tabs = [...box.querySelectorAll('.mx-tabs button')];
    for (const tab of tabs) {
      tab.onclick = () => {
        unlock();
        for (const item of tabs) {
          item.setAttribute('aria-pressed', String(item === tab));
          q('#' + item.getAttribute('aria-controls')).hidden = item !== tab;
        }
      };
    }

    function renderControls() {
      lp.setAttribute('aria-pressed', String(mix.lowpass));
      box.classList.toggle('mx-filtered', mix.lowpass);
      for (const input of sliders) {
        const key = input.dataset.control;
        const val = mix[key];
        const cutoff = key === 'cutoff';
        input.value = cutoff ? Math.round(1000 * Math.log(val / 80) / Math.log(250)) : val;
        const text = cutoff ? val.toLocaleString('en-US') + ' Hz' : (val === 0 ? 'Instant' : val.toFixed(2) + ' s');
        input.setAttribute('aria-valuetext', text);
        input.previousElementSibling.textContent = text;
        input.style.setProperty('--level', (input.value / input.max * 100) + '%');
      }
    }

    function setFilter(when, seconds) {
      if (!filter) return;
      // A low-pass at Nyquist is a pass-through. Keep SFX on a separate bus.
      const ceiling = ctx.sampleRate / 2;
      const hz = mix.lowpass ? Math.min(mix.cutoff, ceiling) : ceiling;
      if (!launched) filter.frequency.value = hz;
      else glide(filter.frequency, hz, when, seconds, true);
    }
    function applyTracks(previous, when = ctx?.currentTime || 0) {
      for (const song of songs) {
        const on = !song.failed && mix.enabled.has(song.file);
        if (song.on === on) continue;
        const duration = previous && launched ? (on ? mix.fadeIn : previous.fadeOut) : .025;
        setLayer(song, on, when, duration);
      }
    }
    function selectScreen(kind, title, index, total) {
      if (disposed || chapter === kind) return;
      if (chapter === 'leverage') {
        counterRequest++;
        fx?.stopCounter();
      }
      const previous = mix;
      chapter = kind;
      mix = readMix(kind);
      const when = ctx?.currentTime || 0;
      applyTracks(previous, when);
      // A brighter target uses the departing screen's release. A darker
      // target uses the arriving screen's attack, with no intermediate reset.
      const closing = mix.lowpass && (!previous?.lowpass || mix.cutoff < previous.cutoff);
      setFilter(when, closing ? mix.filterIn : (previous?.filterOut || 0));
      if (!review) return;
      q('.mx-index').textContent = 'Screen ' + two(index + 1) + ' / ' + two(total);
      q('.mx-name').textContent = title;
      renderControls();
      showSaveState();
    }
    function save(changes) {
      mix = storeMix(chapter, {...mix, ...changes});
      showSaveState();
    }
    if (review) lp.onclick = () => {
      if (!chapter) return;
      unlock();
      save({lowpass: !mix.lowpass});
      renderControls();
      setFilter(ctx.currentTime, mix.lowpass ? mix.filterIn : mix.filterOut);
    };
    for (const input of sliders) {
      input.oninput = () => {
        if (!chapter) return;
        unlock();
        const key = input.dataset.control;
        if (key === 'cutoff') {
          const hz = Math.round(80 * Math.pow(250, Number(input.value) / 1000));
          save({cutoff: hz, lowpass: true});
          setFilter(ctx.currentTime, .035);
        } else {
          save({[key]: Number(input.value)});
        }
        renderControls();
      };
    }
    if (review) q('.mx-reset-fx').onclick = () => {
      if (!chapter) return;
      unlock();
      const {initial, enabled, ...settings} = newMix(chapter);
      save(settings);
      renderControls();
      setFilter(ctx.currentTime, .08);
    };
    function toggleLayer(layer) {
      unlock();
      if (!layer.bars) return setLayer(layer, !layer.on);
      if (!chapter || layer.failed) return;
      const enabled = new Set(mix.enabled);
      if (layer.on) enabled.delete(layer.file);
      else enabled.add(layer.file);
      save({enabled});
      applyTracks();
    }

    function addRow(layer) {
      if (!review) return;
      const row = document.createElement('div');
      row.className = 'mx-row';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'mx-track';
      button.innerHTML = '<span>' + layer.name + '</span><i class="mx-meter" aria-hidden="true"><i></i></i><i class="mx-switch" aria-hidden="true"></i>';
      if (layer.id) {
        row.dataset.effect = layer.id;
        const test = document.createElement('button');
        test.className = 'mx-audition';
        test.type = 'button';
        test.title = 'Preview ' + layer.name.toLowerCase();
        test.setAttribute('aria-label', test.title);
        test.innerHTML = svg('<path fill="currentColor" stroke="none" d="M5 3l12 7-12 7z"/>');
        test.disabled = true;
        test.onclick = async () => {
          if (ctx.state !== 'running') await ctx.resume().catch(() => {});
          fx.fire(layer.id, true);
        };
        layer.preview = test;
        row.append(test);
      }
      row.append(button);
      q(layer.bars ? '.mx-layers' : '.mx-effect').append(row);
      layer.button = button;
      layer.meter = button.querySelector('.mx-meter i');
      button.setAttribute('aria-pressed', String(layer.on));
      button.onclick = () => toggleLayer(layer);
    }
    songs.forEach(addRow);

    function setLayer(layer, on, when = ctx?.currentTime || 0, fade = .009) {
      layer.on = on;
      if (layer.id) {
        if (layer.id === 'leverage' && !on) fx.stopCounter();
        if (!layer.failed) preferences.switches[layer.id] = on;
        if (layer.preview) layer.preview.disabled = !on || layer.failed || pending;
      }
      layer.button?.setAttribute('aria-pressed', String(on));
      if (layer.gain) {
        const gain = layer.gain.gain;
        if (layer.bars) {
          if (!launched) gain.value = on ? layer.level : 0;
          else glide(gain, on ? layer.level : 0, when, fade);
        } else {
          gain.cancelScheduledValues(when);
          gain.setTargetAtTime(on ? layer.level : 0, when, fade);
        }
      }
    }
    function setVolume() {
      preferences.muted = muted;
      preferences.level = Number(volume.value) / 100;
      const silent = muted || !Number(volume.value);
      if (review) {
        mute.innerHTML = volumeIcon(silent);
        mute.setAttribute('aria-label', silent ? 'Unmute audio' : 'Mute audio');
        mute.setAttribute('aria-pressed', String(silent));
        q('.mx-level span').textContent = volume.value + '%';
        volume.style.setProperty('--level', volume.value + '%');
      } else status();
      if (master) master.gain.setTargetAtTime(silent ? 0 : volume.value / 100, ctx.currentTime, .012);
    }
    function display(expand) {
      q('#mx-panel').hidden = !expand;
      toggle.setAttribute('aria-expanded', String(expand));
      box.classList.toggle('mx-mini', !expand);
      cancelAnimationFrame(frame);
      if (expand && revealed && !disposed) frame = requestAnimationFrame(paint);
    }
    function paint(now) {
      if (disposed || box.hidden || q('#mx-panel').hidden) return;
      frame = requestAnimationFrame(paint);
      if (!launched || now - lastPaint < 50) return;
      lastPaint = now;
      const position = (Math.max(0, ctx.currentTime - startTime) % cycle) / cycle;
      const number = Math.floor(position * 32) + 1;
      if (number !== previousBar) {
        bar.textContent = two(number) + ' / 32';
        previousBar = number;
      }
      progress.style.transform = 'scaleX(' + position + ')';
      for (const layer of layers) {
        if (!layer.analyser) continue;
        let peak = 0;
        if (ctx.state === 'running' && (layer.on || layer.gain.gain.value > 0)) {
          layer.analyser.getFloatTimeDomainData(layer.samples);
          for (let i = 0; i < layer.samples.length; i++) peak = Math.max(peak, Math.abs(layer.samples[i]));
        }
        layer.peak = Math.max(peak, (layer.peak || 0) * .68);
        const level = Math.min(1, Math.max(0, 1 + Math.log10(layer.peak + .000001) / 3));
        layer.meter.style.width = Math.round(level * 8) * 12.5 + '%';
      }
    }
    function status() {
      if (!ctx || disposed) return;
      const locked = ctx.state !== 'running';
      if (!review) {
        // A browser without Vorbis decoding can still display the story.
        if (!pending && layers.every(layer => layer.failed)) {
          sound.disabled = sound.hidden = true;
          return;
        }
        const silent = locked || muted || !Number(volume.value);
        sound.setAttribute('aria-pressed', String(!silent));
        sound.title = silent ? 'Turn sound on' : 'Turn sound off';
        return;
      }
      wake.hidden = !locked;
      box.classList.toggle('mx-locked', locked);
      const failed = layers.filter(l => l.failed || l.incomplete);
      info.textContent = pending ? 'Loading audio…' : failed.length
        ? 'Unavailable: ' + failed.map(l => l.name + (l.incomplete && !l.failed ? ' (partial)' : '')).join(', ') : '';
      for (const l of layers) if (l.preview) l.preview.disabled = !l.on || l.failed || pending;
    }
    function unlock() {
      if (!disposed && ctx && ctx.state !== 'running') ctx.resume().catch(status);
    }
    function play(layer, when) {
      const src = ctx.createBufferSource();
      src.buffer = layer.buffer;
      if (layer.bars) {
        src.loop = true;
        src.loopStart = layer.loopStart;
        src.loopEnd = layer.buffer.duration;
      }
      src.connect(layer.gain);
      src.onended = () => { voices.delete(src); src.disconnect(); };
      voices.add(src);
      src.start(when);
    }
    function start() {
      if (disposed || launched || !revealed || pending || !ctx) return;
      launched = true;
      startTime = ctx.currentTime + .075;
      fx.finishLoading(startTime);
      for (const l of songs) if (l.buffer) play(l, startTime);
      status();
    }
    const venueSounds = ['venueLeft', 'venueMiddle', 'venueRight'];
    let lastVenue = -1;
    function venue(index) {
      if (chapter !== 'venues' || index === lastVenue) return;
      lastVenue = index;
      if (venueSounds[index]) interaction('venues', venueSounds[index]);
    }
    function transition(direction) {
      lastVenue = -1;
      if (!launched || disposed || !direction) return;
      fx.chart(null);
      fx.fire(direction > 0 ? 'next' : 'prev');
    }
    function chart(key) {
      if (launched && !disposed) fx.chart(key);
    }
    // The scan starts before the music is decoded. Only wait for its own OGG.
    async function scan(startedAt) {
      if (!fx || disposed) return;
      await fx.groups.loading.ready;
      if (disposed || revealed) return;
      if (ctx.state === 'suspended') await ctx.resume().catch(status);
      const delay = (performance.now() - startedAt) / 1000;
      if (!disposed && !revealed && delay < 2.53)
        fx.fire('loading', false, delay > .08 ? delay : 0);
    }
    let counterRequest = 0;
    async function countLeverage() {
      if (!fx || disposed || chapter !== 'leverage') return;
      const request = ++counterRequest;
      const start = performance.now();
      if (ctx.state === 'suspended') await ctx.resume().catch(status);
      await fx.groups.leverage.ready;
      const delay = (performance.now() - start) / 1000;
      if (!disposed && request === counterRequest && chapter === 'leverage' && delay < 2.08)
        fx.fire('leverage', false, delay > .08 ? delay : 0);
    }
    async function interaction(kind, sound = kind) {
      if (!launched || disposed || chapter !== kind) return;
      if (ctx.state === 'suspended') await ctx.resume().catch(status);
      if (!disposed && chapter === kind) fx.fire(sound);
    }
    function hover(event) {
      if (!launched || disposed) return;
      const button = buttonEntered(event);
      if (!button || button.closest('.venue-list, .leverage-replay')) return;
      const list = button.closest('.trade-list, .week');
      if (list) chart(list.className + ':' + Array.prototype.indexOf.call(list.children, button));
      else fx.fire('hover');
    }
    stage.addEventListener('pointerover', hover);

    function destroy() {
      if (disposed) return;
      disposed = true;
      abort.abort();
      stage.removeEventListener('pointerover', hover);
      cancelAnimationFrame(frame);
      box.remove();
      if (!ctx) return;
      ctx.onstatechange = null;
      master.gain.setTargetAtTime(0, ctx.currentTime, .006);
      for (const src of voices) src.stop(ctx.currentTime + .045);
      for (const layer of layers) layer.buffer = null;
      setTimeout(() => ctx.close().catch(() => {}), 70);
    }
    if (review) toggle.onclick = () => { unlock(); display(q('#mx-panel').hidden); };
    if (review) wake.onclick = unlock;
    mute.onclick = () => {
      if (!review && ctx?.state !== 'running' && !muted && Number(volume.value)) return unlock();
      unlock();
      if (!Number(volume.value)) { volume.value = lastVolume; muted = false; }
      else muted = !muted;
      setVolume();
    };
    if (review) volume.oninput = () => {
      unlock();
      muted = false;
      if (Number(volume.value)) lastVolume = Number(volume.value);
      setVolume();
    };
    if (review) q('.mx-reset').onclick = () => {
      unlock();
      if (!chapter) return;
      save({enabled: newMix(chapter).enabled});
      applyTracks();
    };
    if (review) box.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !q('#mx-panel').hidden) {
        display(false); toggle.focus(); event.stopPropagation();
      } else if (event.target.matches('input[type=range]') && event.key !== 'Escape') event.stopPropagation();
    });
    if (review) display(false);
    setVolume();
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.onstatechange = status;
      unlock();
      // Round the shortest cycle once. Each longer loop uses an exact
      // integer multiple, so the 2-, 8- and 32-bar layers stay phase-locked.
      const twoBars = Math.round(ctx.sampleRate * 2 * 240 / bpm);
      cycle = 16 * twoBars / ctx.sampleRate;
      master = ctx.createGain();
      master.gain.value = muted ? 0 : preferences.level;
      limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 2;
      limiter.ratio.value = 16;
      limiter.attack.value = .002;
      limiter.release.value = .12;
      master.connect(limiter).connect(ctx.destination);
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = -3.0103; // Butterworth response (Web Audio low-pass Q in dB).
      filter.frequency.value = ctx.sampleRate / 2;
      filter.connect(master);
      fx = createEffects(ctx, master, abort.signal);
      for (const group of Object.values(fx.groups)) {
        layers.push(group);
        addRow(group);
      }
      status();
      // Two concurrent decodes bound the temporary memory cost on mobile.
      let cursor = 0;
      async function load() {
        while (!disposed && cursor < songs.length) {
          const layer = songs[cursor++];
          try {
            const data = await bytes(layer.file, abort.signal);
            if (disposed) return;
            const buffer = await ctx.decodeAudioData(data);
            if (disposed) return;
            if (layer.bars) layer.loopStart = wrap(buffer, twoBars * (layer.bars / 2));
            layer.gain = ctx.createGain();
            layer.gain.gain.value = Number(layer.on);
            if (review) {
              layer.analyser = ctx.createAnalyser();
              layer.analyser.fftSize = 1024;
              layer.samples = new Float32Array(1024);
              layer.gain.connect(layer.analyser).connect(filter);
            } else layer.gain.connect(filter);
            layer.buffer = buffer;
          } catch (error) {
            if (disposed) return;
            console.warn('Frontier audio', layer.file, error);
            layer.failed = true;
            if (layer.button) layer.button.disabled = true;
            setLayer(layer, false);
          }
        }
      }
      Promise.all([load(), load(), fx.ready]).then(() => {
        if (disposed) return;
        pending = false;
        for (const group of Object.values(fx.groups)) {
          if (group.failed) { if (group.button) group.button.disabled = true; setLayer(group, false); }
        }
        status();
        start();
      });
    } catch (error) {
      console.warn('Frontier audio', error);
      if (review) info.textContent = 'Audio unavailable in this browser.';
      else box.disabled = true;
      box.querySelectorAll('button:not(.mx-toggle), input').forEach(el => { el.disabled = true; });
    }
    return {
      reveal() {
        revealed = true;
        box.hidden = !review && box.disabled;
        if (review) display(!matchMedia('(max-width: 1000px), (max-height: 570px)').matches);
        start();
      },
      scan, countLeverage, selectScreen, transition, chart, venue, interaction, destroy,
    };
  }
  return {create, market};
})();
