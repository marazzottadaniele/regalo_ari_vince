/* Regalo per Arianna e Vincenzo — logica delle scene */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const easeOut = t => 1 - (1 - t) ** 3;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

  const stage = $('#stage');
  const app = $('#app');
  let F = 1; // fattore di riduzione per schermi bassi

  /* ---------- Adattamento allo schermo: palco largo 390 px, scalato ---------- */
  function fit() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const k = Math.min(vw / 390, vh / 700);
    const h = vh / k;
    F = clamp(h / 844, .8, 1);
    stage.style.height = h + 'px';
    stage.style.transform = `translate(-50%,-50%) scale(${k})`;
    stage.style.setProperty('--f', F);
    if (cur && cur.resize) cur.resize();
  }

  /* ---------- Loop di animazione per scena ---------- */
  let raf = 0;
  function loop(fn) {
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    const step = now => { if (fn((now - t0) / 1000) !== false) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }

  /* ---------- Neve (scene 1 e 6) ---------- */
  const snow = (() => {
    const c = $('#snow'), x = c.getContext('2d');
    let flakes = [], on = false, id = 0;
    function size() { c.width = innerWidth * dpr(); c.height = innerHeight * dpr(); }
    function start() {
      if (on || reduced) return;
      on = true; size();
      flakes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, v: .02 + Math.random() * .05, w: Math.random() * 6.28 }));
      let last = performance.now();
      const tick = now => {
        if (!on) return;
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        x.clearRect(0, 0, c.width, c.height);
        x.fillStyle = 'rgba(255,255,255,.75)';
        for (const f of flakes) {
          f.y += f.v * dt * 2; f.w += dt; f.x += Math.sin(f.w) * .0004;
          if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
          x.beginPath(); x.arc(f.x * c.width, f.y * c.height, f.r * dpr(), 0, 6.283); x.fill();
        }
        id = requestAnimationFrame(tick);
      };
      id = requestAnimationFrame(tick);
    }
    function stop() { on = false; cancelAnimationFrame(id); x.clearRect(0, 0, c.width, c.height); }
    addEventListener('resize', () => { if (on) size(); });
    return { start, stop };
  })();

  /* ---------- Scrittura a macchina (scena 2) ---------- */
  function prepType(el) {
    const t = el.textContent;
    el.textContent = '';
    for (const ch of t) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; el.appendChild(s); }
  }
  $$('[data-type]').forEach(prepType);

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
    function size() {
      const css = c.getBoundingClientRect().width / (stage.getBoundingClientRect().width / 390) || 342;
      W = Math.round(css * dpr() * 1.5);
      c.width = c.height = W;
    }
    function draw(rot, prog, pulse, labels) {
      if (!W) size();
      const S = W / 600, cx = W / 2, R = 262 * S;
      const p = d3.geoOrthographic().rotate(rot).scale(R).translate([cx, cx]).clipAngle(90).precision(.4);
      const path = d3.geoPath(p, x);
      x.clearRect(0, 0, W, W);
      let g = x.createRadialGradient(cx, cx, R * .86, cx, cx, R + 16 * S);
      g.addColorStop(0, 'rgba(79,143,224,0)'); g.addColorStop(1, 'rgba(79,143,224,.35)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cx, R + 16 * S, 0, 6.283); x.fill();
      g = x.createRadialGradient(cx - R * .25, cx - R * .3, R * .1, cx, cx, R * 1.1);
      g.addColorStop(0, '#2a5a9e'); g.addColorStop(1, '#0a1830');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cx, R, 0, 6.283); x.fill();
      if (grat) { x.beginPath(); path(grat); x.strokeStyle = 'rgba(255,255,255,.1)'; x.lineWidth = 1 * S; x.stroke(); }
      if (land) { x.beginPath(); path(land); x.fillStyle = '#3e7f55'; x.fill(); x.strokeStyle = 'rgba(143,209,163,.5)'; x.lineWidth = .8 * S; x.stroke(); }
      x.lineCap = 'round';
      if (prog > 0) {
        x.beginPath(); path({ type: 'LineString', coordinates: [NP, DEST] });
        x.setLineDash([2 * S, 9 * S]); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 2.5 * S; x.stroke(); x.setLineDash([]);
        const pts = []; for (let i = 0; i <= 40; i++) pts.push(interp(prog * i / 40));
        x.beginPath(); path({ type: 'LineString', coordinates: pts });
        x.strokeStyle = 'rgba(255,59,78,.28)'; x.lineWidth = 12 * S; x.stroke();
        x.strokeStyle = '#ff3b4e'; x.lineWidth = 4.5 * S; x.stroke();
        const h = p(interp(prog));
        if (h) { x.fillStyle = '#fff'; x.beginPath(); x.arc(h[0], h[1], 8 * S, 0, 6.283); x.fill(); x.fillStyle = '#ff3b4e'; x.beginPath(); x.arc(h[0], h[1], 4 * S, 0, 6.283); x.fill(); }
      }
      const n = p(NP), d = p(DEST);
      x.globalAlpha = labels;
      if (n) { x.fillStyle = '#fff'; x.beginPath(); x.arc(n[0], n[1], 8 * S, 0, 6.283); x.fill(); x.fillStyle = '#ff3b4e'; x.beginPath(); x.arc(n[0], n[1], 3.5 * S, 0, 6.283); x.fill(); }
      if (d) {
        x.fillStyle = `rgba(255,59,78,${.3 * (1 - pulse)})`; x.beginPath(); x.arc(d[0], d[1], (12 + 22 * pulse) * S, 0, 6.283); x.fill();
        x.fillStyle = '#ff3b4e'; x.strokeStyle = '#fff'; x.lineWidth = 4 * S; x.beginPath(); x.arc(d[0], d[1], 10 * S, 0, 6.283); x.fill(); x.stroke();
      }
      x.font = `600 ${26 * S}px Fredoka, sans-serif`; x.fillStyle = '#fff';
      if (n) x.fillText('Polo Nord', n[0] + 16 * S, n[1] + 7 * S);
      if (d) x.fillText('Prato', d[0] + 18 * S, d[1] + 28 * S);
      x.globalAlpha = 1;
    }
    const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    return {
      size,
      frame(t) { // t in secondi dall'ingresso
        const r = ease(clamp((t - .3) / 1.8, 0, 1));
        const pr = ease(clamp((t - 2.1) / 1.7, 0, 1)) * .92;
        draw(lerp(R0, R1, r), pr, (t % 1.6) / 1.6, clamp((t - 1.8) / .5, 0, 1));
        return pr;
      }
    };
  })();

  /* ---------- Mattoncini (scena 3a) ---------- */
  const pile = $('#pile');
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
        html += `<div class="brick" style="left:${x0 + i * 36}px;top:${216 - r * 22}px;--c:${c};--e:${edge(c)};animation-delay:${(.5 + k * .06).toFixed(2)}s"><i></i><i></i><b></b></div>`;
        k++;
      }
    }
    pile.innerHTML = html;
  })();
  const countEl = $('#count');
  const fmt = n => n >= 1000 ? Math.floor(n / 1000) + '.' + String(n % 1000).padStart(3, '0') : String(n);

  /* ---------- Mosaico (scena 4) ---------- */
  const mosaic = (() => {
    const c = $('#mosaic'), x = c.getContext('2d'), img = $('#reveal-img'), box = $('.reveal-box');
    const off = document.createElement('canvas'), ox = off.getContext('2d', { willReadFrequently: true });
    const steps = [36, 24, 16, 11, 7, 4];
    function drawStep(cell) {
      const bw = 330, bh = box.offsetHeight || 350, s = dpr();
      c.width = bw * s; c.height = bh * s;
      x.setTransform(s, 0, 0, s, 0, 0);
      const ir = img.naturalWidth / img.naturalHeight || 1;
      let w = bw, h = bw / ir; if (h > bh) { h = bh; w = bh * ir; }
      const ox0 = (bw - w) / 2, oy0 = (bh - h) / 2;
      const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
      off.width = gw; off.height = gh;
      ox.clearRect(0, 0, gw, gh); ox.drawImage(img, 0, 0, gw, gh);
      const d = ox.getImageData(0, 0, gw, gh).data;
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const o = (j * gw + i) * 4; if (d[o + 3] < 70) continue;
        const r = d[o], g = d[o + 1], b = d[o + 2];
        const px = ox0 + i * cell, py = oy0 + j * cell, sz = cell - (cell > 6 ? 1.2 : .4);
        x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(px, py, sz, sz);
        if (cell >= 10) {
          x.fillStyle = `rgba(255,255,255,.22)`; x.beginPath(); x.arc(px + sz / 2, py + sz / 2, sz * .3, 0, 6.283); x.fill();
          x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1; x.stroke();
        }
      }
    }
    return {
      frame(t) { // 1.4 s di attesa per "Pronti?", poi 6 passaggi
        const i = Math.floor((t - 1.4) / .26);
        if (t < 1.4) { c.width = 0; return; }
        if (i < steps.length) { if (i !== this.last) { this.last = i; if (img.complete) drawStep(steps[i]); } }
        else box.classList.add('done');
      },
      reset() { this.last = -1; box.classList.remove('done'); c.width = 0; },
      finish() { box.classList.add('done'); }
    };
  })();

  /* ---------- Coriandoli (scena 4) ---------- */
  const confetti = (() => {
    const c = $('#confetti'), x = c.getContext('2d');
    let parts = [];
    const cols = ['#b3122e', '#f2c14e', '#1f6b3a', '#1e5aa8', '#ff3b4e'];
    function burst() {
      if (reduced) return;
      const s = dpr(); c.width = 390 * s; c.height = stage.offsetHeight * s; x.setTransform(s, 0, 0, s, 0, 0);
      parts = Array.from({ length: 150 }, () => ({
        x: 195 + (Math.random() - .5) * 60, y: stage.offsetHeight * .38,
        vx: (Math.random() - .5) * 520, vy: -250 - Math.random() * 520,
        r: Math.random() * 6.28, vr: (Math.random() - .5) * 12, w: 6 + Math.random() * 6, h: 9 + Math.random() * 8,
        c: cols[Math.floor(Math.random() * cols.length)]
      }));
    }
    function step(dt) {
      if (!parts.length) return;
      x.clearRect(0, 0, 390, stage.offsetHeight);
      const H = stage.offsetHeight;
      parts = parts.filter(p => p.y < H + 40);
      for (const p of parts) {
        p.vy += 900 * dt; p.vx *= .99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r))); x.restore();
      }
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
    let shown = -1, intro = 0;
    // Barra 0 = primo fotogramma, barra 100 = ultimo fotogramma
    const frameOf = v => Math.round(clamp(v, 0, 100) / 100 * (N - 1));
    function set(v, fromUser) {
      v = clamp(v, 0, 100);
      if (fromUser) cancelAnimationFrame(intro);
      range.value = v;
      const f = frameOf(v);
      if (f !== shown) { if (shown >= 0) imgs[shown].classList.remove('cur'); imgs[f].classList.add('cur'); shown = f; }
    }
    range.addEventListener('input', () => set(+range.value, true));
    const stepTo = d => set((frameOf(+range.value) + d) / (N - 1) * 100, true);
    $('#spin-prev').addEventListener('click', () => stepTo(-1));
    $('#spin-next').addEventListener('click', () => stepTo(1));
    let drag = null;
    st.addEventListener('pointerdown', e => { drag = { x: e.clientX, v: +range.value }; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', e => {
      if (!drag) return;
      const w = st.getBoundingClientRect().width || 342;
      set(drag.v + (e.clientX - drag.x) / w * 110, true);
    });
    const end = () => { drag = null; };
    st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
    set(0);
    const target = 12 / (N - 1) * 100; // fronte del set
    return {
      enter() {
        set(0);
        if (reduced) { set(target); return; }
        const t0 = performance.now() + 300;
        const tick = now => {
          const t = clamp((now - t0) / 1500, 0, 1);
          set(target * easeOut(t));
          if (t < 1) intro = requestAnimationFrame(tick);
        };
        intro = requestAnimationFrame(tick);
      },
      finish() { cancelAnimationFrame(intro); if (+range.value < 1) set(target); },
      leave() { cancelAnimationFrame(intro); }
    };
  })();

  /* ---------- Definizione delle scene ---------- */
  const scenes = [
    { id: 'hook', ready: 2.6, enter() { snow.start(); }, leave() { snow.stop(); } },
    {
      id: 'track', ready: 6.2,
      enter() {
        globe.size();
        const chars = $$('#track .ch');
        $$('#track .ch').forEach(c => c.classList.remove('v'));
        const bar = $('#trk-bar');
        const start = 2.4, per = .026;
        loop(t => {
          const pr = globe.frame(t);
          bar.style.width = (pr * 100).toFixed(1) + '%';
          const n = Math.floor((t - start) / per);
          for (let i = 0; i < chars.length && i < n; i++) chars[i].classList.add('v');
          return true; // continua per il battito del segnaposto
        });
      },
      finish() {
        $$('#track .ch').forEach(c => c.classList.add('v'));
        loop(t => { const pr = globe.frame(t + 4); $('#trk-bar').style.width = (pr * 100) + '%'; return true; });
      },
      resize() { globe.size(); }
    },
    {
      id: 'pezzi', ready: 4,
      enter() {
        countEl.textContent = '0';
        loop(t => { const p = easeOut(clamp((t - .5) / 3.3, 0, 1)); countEl.textContent = fmt(Math.round(1044 * p)); return p < 1; });
      },
      finish() { stopLoop(); countEl.textContent = '1.044'; }
    },
    { id: 'excl', ready: 4.4 },
    { id: 'classic', ready: 3.9 },
    {
      id: 'reveal', ready: 4,
      enter() {
        mosaic.reset(); confetti.clear();
        let fired = false, last = 0;
        loop(t => {
          mosaic.frame(t);
          if (!fired && t > 3) { fired = true; confetti.burst(); }
          confetti.step(clamp(t - last, 0, .05)); last = t;
          return t < 8;
        });
      },
      finish() { mosaic.finish(); }
    },
    { id: 'spin', ready: 1.2, enter() { spin.enter(); }, finish() { spin.finish(); }, leave() { spin.leave(); } },
    { id: 'auguri', ready: 99, enter() { snow.start(); }, leave() { snow.stop(); } }
  ];

  /* ---------- Navigazione ---------- */
  let idx = -1, cur = null, isReady = false, readyTimer = 0;
  function el(s) { return document.getElementById(s.id); }
  function setReady() { isReady = true; el(cur).classList.add('is-ready'); }
  function go(i) {
    if (cur) {
      stopLoop(); clearTimeout(readyTimer);
      if (cur.leave) cur.leave();
      el(cur).classList.remove('on', 'is-ready', 'skip');
    }
    idx = i; cur = scenes[i]; isReady = false;
    document.body.dataset.s = cur.id;
    const node = el(cur);
    node.classList.add('on');
    if (cur.enter) cur.enter();
    if (reduced) finish();
    else readyTimer = setTimeout(setReady, cur.ready * 1000);
  }
  function finish() {
    el(cur).classList.add('skip');
    if (cur.finish) cur.finish();
    clearTimeout(readyTimer);
    if (cur.id !== 'auguri') setReady();
  }
  function advance() {
    if (!isReady) { finish(); return; }
    if (idx < scenes.length - 1) go(idx + 1);
  }

  app.addEventListener('click', e => {
    if (e.target.closest('button, input, .ctl')) return;
    advance();
  });
  $('#spin-go').addEventListener('click', advance);
  $('#restart').addEventListener('click', () => go(0));
  addEventListener('keydown', e => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'BUTTON') return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); advance(); }
  });

  addEventListener('resize', fit);
  fit();
  document.body.classList.add('intro');
  go(0);
})();
