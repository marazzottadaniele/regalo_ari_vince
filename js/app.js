/* Regalo per Arianna e Vincenzo — logica delle scene */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const easeOut = t => 1 - (1 - t) ** 3;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

  const stage = $('#stage');
  const app = $('#app');

  /* ---------- Adattamento allo schermo: palco largo 390 px, scalato ---------- */
  function fit() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const k = Math.min(vw / 390, vh / 700);
    const h = vh / k;
    stage.style.height = h + 'px';
    stage.style.transform = `translate(-50%,-50%) scale(${k})`;
    stage.style.setProperty('--f', clamp(h / 844, .8, 1));
    if (cur && cur.resize) cur.resize();
  }

  /* ---------- Loop di animazione della scena attiva ---------- */
  let raf = 0;
  function loop(fn) {
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    const step = now => { if (fn((now - t0) / 1000) !== false) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }

  /* ---------- Audio: tutto sintetizzato al momento, nessun file ---------- */
  const sfx = (() => {
    let ctx = null, out = null, verb = null, noiseBuf = null, bus = null, M = 1;
    let enabled = true;
    try { enabled = localStorage.getItem('regalo-audio') !== '0'; } catch (e) {}
    function impulse(sec, decay) {
      const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** decay; }
      return b;
    }
    function init() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { ctx = new AC(); } catch (e) { return; }
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = .003; comp.release.value = .2;
      out = ctx.createGain(); out.gain.value = enabled ? .85 : 0;
      out.connect(comp); comp.connect(ctx.destination);
      verb = ctx.createConvolver(); verb.buffer = impulse(1.8, 2.8);
      const vg = ctx.createGain(); vg.gain.value = .5; verb.connect(vg); vg.connect(out);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const live = () => ctx && enabled && ctx.state !== 'closed';
    function envelope(g, T, a, peak, d) {
      g.gain.setValueAtTime(.0001, T);
      g.gain.exponentialRampToValueAtTime(peak, T + a);
      g.gain.exponentialRampToValueAtTime(.0001, T + a + d);
    }
    function route(node, wet, dest) {
      node.connect(dest || out);
      if (wet) { const w = ctx.createGain(); w.gain.value = wet; node.connect(w); w.connect(verb); }
    }
    function tone({ f, t = 0, a = .004, d = .3, type = 'sine', g = .2, f2 = 0, wet = 0, dest = null }) {
      if (!live()) return;
      const T = ctx.currentTime + t, o = ctx.createOscillator(), gn = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, T);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, T + a + d);
      envelope(gn, T, a, Math.min(.9, g * M), d); o.connect(gn); route(gn, wet, dest);
      o.start(T); o.stop(T + a + d + .05);
    }
    function noise({ t = 0, a = .002, d = .1, g = .2, type = 'bandpass', f = 2000, f2 = 0, q = 1, wet = 0 }) {
      if (!live()) return;
      const T = ctx.currentTime + t, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), gn = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true;
      fl.type = type; fl.frequency.setValueAtTime(f, T); fl.Q.value = q;
      if (f2) fl.frequency.exponentialRampToValueAtTime(f2, T + a + d);
      envelope(gn, T, a, Math.min(.9, g * M), d); s.connect(fl); fl.connect(gn); route(gn, wet);
      s.start(T, Math.random() * .8); s.stop(T + a + d + .05);
    }
    const r = (a, b) => a + Math.random() * (b - a);
    return {
      init,
      get on() { return enabled; },
      set(v) {
        enabled = v;
        try { localStorage.setItem('regalo-audio', v ? '1' : '0'); } catch (e) {}
        if (ctx) out.gain.setTargetAtTime(v ? .85 : 0, ctx.currentTime, .03);
      },
      // Sonagli della slitta, con il fruscio della carta del coperchio
      bells() {
        M = 2.6;
        for (let i = 0; i < 11; i++) {
          const t = r(0, .55) * (i / 11 + .3);
          noise({ t, d: r(.05, .1), g: r(.05, .09), f: r(6500, 9500), q: 7, wet: .25 });
          tone({ f: r(2300, 2700), t, d: r(.15, .3), g: .025, wet: .3 });
          tone({ f: r(3600, 4200), t: t + .003, d: r(.1, .2), g: .018, wet: .3 });
        }
        noise({ t: .02, a: .01, d: .16, g: .07, f: 1800, q: .6 });
      },
      // Mattoncino che si incastra: clic secco e piccolo assestamento
      clack(p = 1) {
        M = 7;
        noise({ d: .022, g: .22, f: 3300 * p, q: 2.2 });
        tone({ f: 1750 * p, d: .03, g: .04, type: 'triangle' });
        noise({ t: .016, d: .018, g: .11, f: 1500 * p, q: 1.5 });
      },
      // Otturatore: tendina e specchio
      shutter() {
        M = 2.4;
        noise({ d: .016, g: .3, type: 'highpass', f: 3000, q: .7 });
        noise({ t: .055, d: .03, g: .22, f: 1800, q: 1.2 });
        tone({ f: 130, t: .055, d: .05, g: .09 });
      },
      // Motorino della polaroid che espelle la foto
      whirr() {
        M = 2.2;
        if (!live()) return;
        const T = ctx.currentTime, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(92, T); o.frequency.linearRampToValueAtTime(112, T + .5);
        fl.type = 'lowpass'; fl.frequency.value = 650;
        envelope(g, T, .04, .07 * M, .55); o.connect(fl); fl.connect(g); g.connect(out);
        o.start(T); o.stop(T + .65);
        noise({ a: .04, d: .55, g: .035, f: 900, q: 3 });
      },
      // Timbro sul cartoncino
      thud() {
        M = 1.7;
        tone({ f: 150, f2: 55, d: .2, g: .45 });
        noise({ d: .07, g: .22, type: 'lowpass', f: 700 });
        noise({ d: .025, g: .14, f: 2600, q: 1 });
      },
      // Fiammifero sfregato e fiamma che prende
      strike() {
        M = 2.4;
        noise({ a: .01, d: .22, g: .2, f: 2600, f2: 1300, q: 1.1 });
        noise({ t: .2, a: .05, d: .5, g: .1, type: 'lowpass', f: 800 });
      },
      clink() {
        M = 2.8;
        tone({ f: 2630, d: .55, g: .045, wet: .45 });
        tone({ f: 3910, d: .3, g: .025, wet: .45 });
      },
      whoosh(dur = 1.6) { M = 2.6; noise({ a: dur * .45, d: dur * .55, g: .06, f: 380, f2: 1100, q: .8 }); },
      // Segnale di arrivo, come un localizzatore
      ping() {
        M = 1.6;
        tone({ f: 1320, d: .6, g: .1, wet: .45 });
        tone({ f: 1760, t: .13, d: .75, g: .07, wet: .45 });
      },
      // Matita sulla carta mentre la riga si scrive
      scribble(dur = 1) {
        M = 3.2;
        for (let i = 0; i < 12; i++) noise({ t: i * dur / 12 + r(0, .02), a: .015, d: r(.04, .07), g: r(.02, .035), f: r(3000, 4500), q: 4 });
      },
      // Rullo di tamburi che accelera
      roll(dur = 2.4) {
        M = 1.7;
        let t = 0, i = 0;
        while (t < dur) {
          const p = t / dur;
          noise({ t, d: .05, g: .05 + .13 * p, f: 1900, q: .7 });
          if (i % 2 === 0) tone({ f: 190, t, d: .05, g: .02 + .03 * p, type: 'triangle' });
          t += .075 - .04 * p; i++;
        }
      },
      // Arpeggio di campane al momento della rivelazione
      chime() {
        M = 1.35;
        [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
          tone({ f, t: i * .07, d: 1.4, g: .09, wet: .6 });
          tone({ f: f * 2.76, t: i * .07, d: .4, g: .02, wet: .6 });
        });
        tone({ f: 523.25, d: 1.6, g: .05, wet: .5, type: 'triangle' });
      },
      // Scatto morbido a ogni fotogramma della rotazione
      tick(i = 0, soft = false) {
        M = 14;
        noise({ d: .012, g: soft ? .035 : .06, f: 4300 + i * 40, q: 3 });
        tone({ f: 2100 + i * 35, d: .015, g: soft ? .01 : .018 });
      },
      // Carillon: Jingle Bells (1857, pubblico dominio)
      musicBox() {
        M = 1.6;
        if (!live()) return;
        if (bus) bus.disconnect();
        bus = ctx.createGain(); bus.gain.value = 1; bus.connect(out);
        const N = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 };
        const seq = 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2'.split(' ');
        let t = .05; const beat = .3;
        for (const s of seq) {
          const f = N[s[0]], len = parseFloat(s.slice(1));
          tone({ f, t, d: 1.3, g: .11, wet: .55, dest: bus });
          tone({ f: f * 4, t, d: .18, g: .025, wet: .3, dest: bus });
          t += len * beat;
        }
      },
      stopMusic() { if (bus && ctx) { bus.gain.setTargetAtTime(0, ctx.currentTime, .08); bus = null; } }
    };
  })();

  /* ---------- Neve su due piani (scene 1 e 6) ---------- */
  const snow = (() => {
    const c = $('#snow'), x = c.getContext('2d');
    let flakes = [], on = false, id = 0;
    function size() { c.width = innerWidth * dpr(); c.height = innerHeight * dpr(); }
    function start() {
      if (on || reduced) return;
      on = true; size();
      flakes = Array.from({ length: 46 }, (_, i) => {
        const near = i % 3 === 0;
        return { x: Math.random(), y: Math.random(), r: near ? 2 + Math.random() * 1.6 : .8 + Math.random() * 1.1, v: near ? .05 + Math.random() * .03 : .018 + Math.random() * .015, a: near ? .8 : .4, w: Math.random() * 6.28 };
      });
      let last = performance.now();
      const tick = now => {
        if (!on) return;
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        x.clearRect(0, 0, c.width, c.height);
        x.fillStyle = '#fff';
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.y += f.v * dt * 2; f.w += dt * .8; f.x += Math.sin(f.w) * .00035;
          if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
          x.globalAlpha = f.a;
          x.beginPath(); x.arc(f.x * c.width, f.y * c.height, f.r * dpr(), 0, 6.283); x.fill();
        }
        x.globalAlpha = 1;
        id = requestAnimationFrame(tick);
      };
      id = requestAnimationFrame(tick);
    }
    function stop() { on = false; cancelAnimationFrame(id); x.clearRect(0, 0, c.width, c.height); }
    addEventListener('resize', () => { if (on) size(); });
    return { start, stop };
  })();

  /* ---------- Globo (scena 2) ---------- */
  const globe = (() => {
    const c = $('#globe'), x = c.getContext('2d');
    let land = null, grat = null;
    const NP = [0, 90], DEST = [11.1, 43.88];
    const R0 = [0, -90, 0], R1 = [-8, -58, 0];
    const interp = d3.geoInterpolate(NP, DEST);
    fetch('data/land-110m.json').then(r => r.json()).then(t => {
      land = topojson.feature(t, t.objects.land);
      grat = d3.geoGraticule10();
    }).catch(() => {});
    let W = 0;
    const pts = new Array(41);
    function size() {
      const k = stage.getBoundingClientRect().width / 390 || 1;
      const css = c.getBoundingClientRect().width / k || 342;
      W = Math.round(css * dpr() * 1.5);
      c.width = c.height = W;
    }
    function draw(rot, prog, pulse, labels) {
      if (!W) size();
      const S = W / 600, cx = W / 2, R = 272 * S;
      const p = d3.geoOrthographic().rotate(rot).scale(R).translate([cx, cx]).clipAngle(90).precision(.4);
      const path = d3.geoPath(p, x);
      x.clearRect(0, 0, W, W);
      const g = x.createRadialGradient(cx - R * .35, cx - R * .4, R * .05, cx, cx, R);
      g.addColorStop(0, '#2c5c9f'); g.addColorStop(1, '#0a1730');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cx, R, 0, 6.283); x.fill();
      if (grat) { x.beginPath(); path(grat); x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = S; x.stroke(); }
      if (land) { x.beginPath(); path(land); x.fillStyle = '#3e7f55'; x.fill(); x.strokeStyle = 'rgba(143,209,163,.45)'; x.lineWidth = .8 * S; x.stroke(); }
      // Bordo d'atmosfera sottile, non un alone
      x.beginPath(); x.arc(cx, cx, R - .75 * S, 0, 6.283); x.strokeStyle = 'rgba(160,200,255,.35)'; x.lineWidth = 1.5 * S; x.stroke();
      x.lineCap = 'round';
      if (prog > 0) {
        x.beginPath(); path({ type: 'LineString', coordinates: [NP, DEST] });
        x.setLineDash([2 * S, 9 * S]); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 2.5 * S; x.stroke(); x.setLineDash([]);
        for (let i = 0; i <= 40; i++) pts[i] = interp(prog * i / 40);
        x.beginPath(); path({ type: 'LineString', coordinates: pts });
        x.strokeStyle = '#ff3b4e'; x.lineWidth = 4.5 * S; x.stroke();
        const h = p(interp(prog));
        if (h) { x.fillStyle = '#fff'; x.beginPath(); x.arc(h[0], h[1], 7 * S, 0, 6.283); x.fill(); x.fillStyle = '#ff3b4e'; x.beginPath(); x.arc(h[0], h[1], 3.5 * S, 0, 6.283); x.fill(); }
      }
      const n = p(NP), d = p(DEST);
      x.globalAlpha = labels;
      if (n) { x.fillStyle = '#fff'; x.beginPath(); x.arc(n[0], n[1], 7 * S, 0, 6.283); x.fill(); x.fillStyle = '#ff3b4e'; x.beginPath(); x.arc(n[0], n[1], 3 * S, 0, 6.283); x.fill(); }
      if (d) {
        if (pulse >= 0) { x.strokeStyle = `rgba(255,59,78,${.6 * (1 - pulse)})`; x.lineWidth = 2 * S; x.beginPath(); x.arc(d[0], d[1], (11 + 20 * pulse) * S, 0, 6.283); x.stroke(); }
        x.fillStyle = '#ff3b4e'; x.strokeStyle = '#fff'; x.lineWidth = 4 * S; x.beginPath(); x.arc(d[0], d[1], 9 * S, 0, 6.283); x.fill(); x.stroke();
      }
      x.font = `600 ${26 * S}px Fredoka, sans-serif`; x.fillStyle = '#fff';
      if (n) x.fillText('Polo Nord', n[0] + 15 * S, n[1] + 8 * S);
      if (d) x.fillText('Prato', d[0] + 17 * S, d[1] + 29 * S);
      x.globalAlpha = 1;
    }
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0];
    return {
      size,
      // L'onda su Prato parte all'arrivo e si ripete ogni 2,4 s, non pulsa di continuo
      frame(t) {
        const r = ease(clamp((t - .75) / 1.8, 0, 1));
        const pr = ease(clamp((t - 2.55) / 1.7, 0, 1)) * .92;
        const since = t - 4.25;
        const pulse = since < 0 ? -1 : (since % 2.4) < 1.2 ? (since % 2.4) / 1.2 : -1;
        draw(lerp(R0, R1, r), pr, pulse, clamp((t - 2.25) / .5, 0, 1));
        return pr;
      }
    };
  })();

  /* ---------- Mattoncini (scena 3a) ---------- */
  const pile = $('#pile');
  const BRICKS = 45, B0 = .5, BSTEP = .06, BHIT = .52 * .8;
  (() => {
    const cols = ['#c91a1a', '#f2c12e', '#1e5aa8', '#ffffff', '#7a4a2a', '#a0a5a9', '#e6cf98', '#237841', '#f57d20'];
    const edge = h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .6).toString(16).padStart(2, '0')).join('');
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rows = 9; let k = 0, html = '';
    for (let r = 0; r < rows; r++) {
      const n = rows - r, x0 = 171 - n * 18;
      const idx = [...Array(n).keys()].sort(() => rnd() - .5);
      for (const i of idx) {
        const c = cols[Math.floor(rnd() * cols.length)];
        html += `<div class="brick" style="left:${x0 + i * 36}px;top:${216 - r * 22}px;--c:${c};--e:${edge(c)};animation-delay:${(B0 + k * BSTEP).toFixed(2)}s"><i></i><i></i><b></b></div>`;
        k++;
      }
    }
    pile.innerHTML = html;
  })();
  const countEl = $('#count');
  const fmt = n => n >= 1000 ? Math.floor(n / 1000) + '.' + String(n % 1000).padStart(3, '0') : String(n);

  /* ---------- Mosaico costruito a strati, poi rifinito (scena 4) ---------- */
  const mosaic = (() => {
    const c = $('#mosaic'), x = c.getContext('2d'), img = $('#reveal-img'), box = $('.reveal-box');
    const off = document.createElement('canvas'), ox = off.getContext('2d', { willReadFrequently: true });
    let cells = [], drawn = 0, step = -1, geo = null;
    function setup() {
      const bw = 330, bh = box.offsetHeight || 350, s = dpr();
      c.width = bw * s; c.height = bh * s; x.setTransform(s, 0, 0, s, 0, 0);
      const ir = img.naturalWidth / img.naturalHeight || 1;
      let w = bw, h = bw / ir; if (h > bh) { h = bh; w = bh * ir; }
      geo = { w, h, x0: (bw - w) / 2, y0: (bh - h) / 2, bw, bh };
    }
    function sample(cell) {
      const gw = Math.ceil(geo.w / cell), gh = Math.ceil(geo.h / cell);
      off.width = gw; off.height = gh;
      ox.clearRect(0, 0, gw, gh); ox.drawImage(img, 0, 0, gw, gh);
      const d = ox.getImageData(0, 0, gw, gh).data, list = [];
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const o = (j * gw + i) * 4; if (d[o + 3] < 70) continue;
        list.push({ i, j, c: `rgb(${d[o]},${d[o + 1]},${d[o + 2]})`, k: (gh - j) * 1000 + Math.random() * 900 });
      }
      return list;
    }
    function plate(p, cell) {
      const px = geo.x0 + p.i * cell, py = geo.y0 + p.j * cell, sz = cell - (cell > 6 ? 1.2 : .4);
      x.fillStyle = p.c; x.fillRect(px, py, sz, sz);
      if (cell >= 10) {
        x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(px + sz / 2, py + sz / 2, sz * .3, 0, 6.283); x.fill();
        x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1; x.stroke();
      }
    }
    const REFINE = [14, 9, 6, 4];
    return {
      reset() { box.classList.remove('done'); c.width = 0; cells = []; drawn = 0; step = -1; geo = null; },
      // t: secondi dall'ingresso. Strati dal basso 1,3–2,5 s, rifinitura 2,55–3,2 s
      frame(t, onPlace) {
        if (!img.complete || t < 1.3) return;
        if (!geo) { setup(); cells = sample(22).sort((a, b) => a.k - b.k); }
        if (t < 2.5) {
          const target = Math.floor(cells.length * easeOut((t - 1.3) / 1.2));
          const before = drawn;
          for (; drawn < target; drawn++) plate(cells[drawn], 22);
          if (drawn > before) onPlace(drawn);
          return;
        }
        for (; drawn < cells.length; drawn++) plate(cells[drawn], 22);
        const s = Math.floor((t - 2.55) / .165);
        if (s >= 0 && s < REFINE.length && s !== step) {
          step = s; x.clearRect(0, 0, geo.bw, geo.bh);
          const list = sample(REFINE[s]);
          for (let i = 0; i < list.length; i++) plate(list[i], REFINE[s]);
        }
        if (t >= 3.22) box.classList.add('done');
      },
      finish() { box.classList.add('done'); }
    };
  })();

  /* ---------- Coriandoli di carta (scena 4) ---------- */
  const confetti = (() => {
    const c = $('#confetti'), x = c.getContext('2d');
    let parts = [];
    const cols = ['#b3122e', '#f2c14e', '#1f6b3a', '#1e5aa8', '#ff3b4e'];
    function burst() {
      if (reduced) return;
      const s = dpr(), H = stage.offsetHeight; c.width = 390 * s; c.height = H * s; x.setTransform(s, 0, 0, s, 0, 0);
      // Due cannoni dagli angoli in basso: la carta attraversa lo schermo senza coprire il set a lungo
      parts = Array.from({ length: 90 }, (_, i) => {
        const L = i % 2 === 0;
        return {
        x: L ? -10 : 400, y: H * .82,
        vx: (L ? 1 : -1) * (120 + Math.random() * 260), vy: -620 - Math.random() * 380,
        r: Math.random() * 6.28, vr: (Math.random() - .5) * 10, w: 6 + Math.random() * 5, h: 8 + Math.random() * 7, fl: Math.random() * 6.28,
        c: cols[Math.floor(Math.random() * cols.length)]
        };
      });
    }
    function step(dt) {
      if (!parts.length) return;
      const H = stage.offsetHeight;
      x.clearRect(0, 0, 390, H);
      let alive = 0;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.y > H + 40) continue;
        alive++;
        // Carta: resistenza dell'aria e oscillazione, non una caduta da sasso
        p.vy += 900 * dt; p.vx *= .985; p.vy *= .985; p.fl += dt * 9;
        p.x += (p.vx + Math.sin(p.fl) * 40) * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c;
        x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.fl))); x.restore();
      }
      if (!alive) { parts = []; x.clearRect(0, 0, 390, H); }
    }
    function clear() { parts = []; x.clearRect(0, 0, c.width, c.height); }
    return { burst, step, clear };
  })();

  /* ---------- Rotazione legata alla barra (scena 5) ---------- */
  const spin = (() => {
    const N = 18, st = $('#spin-stage'), range = $('#spin-range');
    const imgs = Array.from({ length: N }, (_, i) => {
      const im = new Image(); im.src = `img/giro/giro_${String(i).padStart(2, '0')}.webp`; im.alt = ''; im.draggable = false;
      st.appendChild(im); return im;
    });
    let shown = -1, intro = 0, sound = false;
    // Barra 0 = primo fotogramma, barra 100 = ultimo fotogramma
    const frameOf = v => Math.round(clamp(v, 0, 100) / 100 * (N - 1));
    function set(v, user) {
      v = clamp(v, 0, 100);
      if (user) cancelAnimationFrame(intro);
      range.value = v;
      range.style.setProperty('--p', v + '%');
      const f = frameOf(v);
      if (f !== shown) {
        if (shown >= 0) {
          imgs[shown].classList.remove('cur');
          if (sound) sfx.tick(f, !user);
          if (user && navigator.vibrate) { try { navigator.vibrate(4); } catch (e) {} }
        }
        imgs[f].classList.add('cur'); shown = f;
      }
    }
    range.addEventListener('input', () => set(+range.value, true));
    const stepTo = d => set((frameOf(+range.value) + d) / (N - 1) * 100, true);
    $('#spin-prev').addEventListener('click', () => stepTo(-1));
    $('#spin-next').addEventListener('click', () => stepTo(1));
    let drag = null;
    st.addEventListener('pointerdown', e => { drag = { x: e.clientX, v: +range.value, w: st.getBoundingClientRect().width || 342 }; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', e => { if (drag) set(drag.v + (e.clientX - drag.x) / drag.w * 110, true); });
    const end = () => { drag = null; };
    st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
    set(0);
    const target = 12 / (N - 1) * 100; // fronte del set
    return {
      enter() {
        sound = true;
        if (reduced) { set(target); return; }
        set(0);
        const t0 = performance.now() + 450;
        const tick = now => {
          const t = clamp((now - t0) / 1300, 0, 1);
          set(target * easeOut(t));
          if (t < 1) intro = requestAnimationFrame(tick);
        };
        intro = requestAnimationFrame(tick);
      },
      finish() { cancelAnimationFrame(intro); if (+range.value < target - 1) set(target); },
      leave() { cancelAnimationFrame(intro); sound = false; }
    };
  })();

  /* ---------- Scene: tempi, suoni e stato finale ---------- */
  let cues = [];
  function cue(sec, fn) { cues.push(setTimeout(fn, sec * 1000)); }
  function clearCues() { cues.forEach(clearTimeout); cues = []; }

  const scenes = [
    {
      id: 'hook', ready: 2.2,
      enter() { snow.start(); cue(5.5, nudge); cue(13, nudge); },
      leave() { snow.stop(); $('#hook').classList.remove('opening', 'nudge'); }
    },
    {
      id: 'track', ready: 4.95,
      enter() {
        globe.size();
        const bar = $('#trk-bar');
        cue(.75, () => sfx.whoosh(1.8));
        cue(3.95, () => sfx.scribble(1));
        cue(4.25, () => sfx.ping());
        loop(t => { bar.style.transform = `scaleX(${globe.frame(t).toFixed(4)})`; return true; });
      },
      finish() { const bar = $('#trk-bar'); loop(t => { bar.style.transform = `scaleX(${globe.frame(t + 5).toFixed(4)})`; return true; }); },
      resize() { globe.size(); }
    },
    {
      id: 'pezzi', ready: 3.9,
      enter() {
        countEl.textContent = '0';
        let landed = 0;
        // Il contatore sale solo quando un mattoncino tocca la pila, con il suo clic
        loop(t => {
          const n = clamp(Math.floor((t - B0 - BHIT) / BSTEP) + 1, 0, BRICKS);
          if (n > landed) {
            landed = n;
            sfx.clack(.85 + Math.random() * .35);
            countEl.textContent = fmt(n === BRICKS ? 1044 : Math.round(1044 * n / BRICKS));
          }
          return n < BRICKS;
        });
      },
      finish() { stopLoop(); countEl.textContent = '1.044'; }
    },
    {
      id: 'excl', ready: 4.45,
      enter() {
        [.45, .83, 1.27].forEach(t => cue(t, () => sfx.shutter()));
        cue(1.4, () => sfx.whirr());
        cue(3.67, () => {
          sfx.thud();
          const s = $('#excl'); s.classList.add('shake');
          setTimeout(() => s.classList.remove('shake'), 200);
        });
      }
    },
    {
      id: 'classic', ready: 3.7,
      enter() { cue(1.2, () => sfx.clink()); cue(2.42, () => sfx.strike()); }
    },
    {
      id: 'reveal', ready: 4.1,
      enter() {
        mosaic.reset(); confetti.clear();
        cue(.3, () => sfx.roll(2.85));
        let fired = false, last = 0, lastClick = 0;
        loop(t => {
          mosaic.frame(t, () => { if (t - lastClick > .05) { lastClick = t; sfx.clack(1.1 + Math.random() * .4); } });
          if (!fired && t > 3.22) { fired = true; confetti.burst(); sfx.chime(); }
          confetti.step(clamp(t - last, 0, .05)); last = t;
          return t < 8;
        });
      },
      finish() { mosaic.finish(); loop(t => { confetti.step(1 / 60); return t < 5; }); }
    },
    { id: 'spin', ready: 1.2, enter() { spin.enter(); }, finish() { spin.finish(); }, leave() { spin.leave(); } },
    {
      id: 'auguri', ready: 99,
      enter() { snow.start(); cue(.9, () => sfx.musicBox()); cue(1.1, () => sfx.scribble(1)); },
      leave() { snow.stop(); sfx.stopMusic(); }
    }
  ];

  function nudge() {
    const h = $('#hook');
    if (!h.classList.contains('on')) return;
    h.classList.remove('nudge'); void h.offsetWidth; h.classList.add('nudge');
  }

  /* ---------- Navigazione ---------- */
  let idx = -1, cur = null, isReady = false, readyTimer = 0, busy = false;
  const el = s => document.getElementById(s.id);
  function setReady() { isReady = true; el(cur).classList.add('is-ready'); }
  function enter(i) {
    idx = i; cur = scenes[i]; isReady = false;
    document.body.dataset.s = cur.id;
    el(cur).classList.add('on');
    if (cur.enter) cur.enter();
    if (reduced) finish();
    else readyTimer = setTimeout(setReady, cur.ready * 1000);
  }
  // Uscita breve (200 ms) della scena corrente, poi entrata della successiva
  function go(i) {
    if (busy) return;
    const prev = cur;
    if (!prev) { enter(i); return; }
    stopLoop(); clearCues(); clearTimeout(readyTimer);
    if (prev.leave) prev.leave();
    const pn = el(prev);
    pn.classList.remove('on', 'is-ready', 'skip');
    pn.classList.add('leaving');
    busy = true;
    setTimeout(() => { pn.classList.remove('leaving'); busy = false; enter(i); }, reduced ? 0 : 200);
  }
  function finish() {
    clearCues();
    el(cur).classList.add('skip');
    if (cur.finish) cur.finish();
    clearTimeout(readyTimer);
    if (cur.id !== 'auguri') setReady();
  }
  function advance() {
    if (busy) return;
    if (!isReady) { finish(); return; }
    if (idx >= scenes.length - 1) return;
    if (cur.id === 'hook') {
      // Il coperchio salta via con i sonagli, poi si parte
      sfx.bells();
      $('#hook').classList.add('opening');
      busy = true;
      setTimeout(() => { busy = false; go(idx + 1); }, reduced ? 0 : 380);
      return;
    }
    go(idx + 1);
  }

  app.addEventListener('pointerdown', () => sfx.init(), { passive: true });
  app.addEventListener('click', e => {
    sfx.init();
    if (e.target.closest('button, input, .ctl')) return;
    advance();
  });
  $('#spin-go').addEventListener('click', advance);
  $('#restart').addEventListener('click', () => go(0));
  const soundBtn = $('#sound');
  const paintSound = () => {
    soundBtn.setAttribute('aria-pressed', String(sfx.on));
    soundBtn.setAttribute('aria-label', sfx.on ? 'Audio attivo' : 'Audio disattivato');
  };
  soundBtn.addEventListener('click', () => { sfx.init(); sfx.set(!sfx.on); paintSound(); });
  paintSound();
  addEventListener('keydown', e => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'BUTTON') return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); sfx.init(); advance(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) sfx.stopMusic(); });

  addEventListener('resize', fit);
  fit();
  document.body.classList.add('intro');
  go(0);
})();
