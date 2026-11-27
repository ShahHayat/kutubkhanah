/*
 * Kutub Khanah — interactive effects (no framework needed).
 * Ideas borrowed from canvasui.dev and ui.wensity.com, rebuilt in plain JS so they fit a Thymeleaf + Alpine page.
 *
 *  Hooks (put them in the HTML):
 *   data-theme-toggle          button that switches night / day
 *   .kk-aurora                 canvas that gets drifting colour blobs (Aurora Background)
 *   data-lit                   section whose .kk-girih--lit layer follows the pointer (lit grid)
 *   data-spot                  box with a pointer-following glow border (Glowing Border)
 *   data-tilt                  element that tilts in 3D under the pointer (Tilt card)
 *   data-magnetic              button that is pulled a little toward the pointer (Magnetic button)
 *   data-cursor-label="text"   label that trails the pointer while hovering (Follow Cursor Label)
 *   data-reveal / data-reveal-children   fade-blur in when scrolled into view
 *   data-split                 heading whose words animate in one by one (Text Blur Reveal)
 *   data-typewriter='["a","b"]'  input whose placeholder types and deletes those words
 *   data-marquee               strip whose content is duplicated for a seamless loop
 *   x-count / x-count.money    Alpine directive that tweens a number when it changes (Count Up)
 *
 *  API:
 *   KKFX.confetti({ x, y })            gold confetti burst (Confetti Cannon)
 *   KKFX.particleText(canvas, text)    text drawn as particles that scatter from the pointer (Particle Text)
 *   KKFX.theme() / KKFX.setTheme(t)
 */
window.KKFX = (function () {
  'use strict';

  var THEME_KEY = 'KK_THEME';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var root = document.documentElement;

  function cssVar(name, el) { return getComputedStyle(el || root).getPropertyValue(name).trim(); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  /* ------------------------------------------------------------------ theme */
  function theme() { return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function setTheme(t) {
    root.setAttribute('data-theme', t);
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* private mode */ }
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', t === 'light' ? 'true' : 'false');
      b.setAttribute('aria-label', t === 'light' ? 'Switch to night theme' : 'Switch to day theme');
    });
    document.dispatchEvent(new CustomEvent('kk:theme', { detail: { theme: t } }));
  }
  function initTheme() {
    setTheme(theme());
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-theme-toggle]');
      if (!b) return;
      setTheme(theme() === 'light' ? 'dark' : 'light');
    });
  }

  /* ----------------------------------------------------- header + progress */
  function initHeader() {
    var header = document.querySelector('.kk-header');
    var bar = document.createElement('div');
    bar.className = 'kk-progress';
    document.body.appendChild(bar);
    var ticking = false;
    function update() {
      ticking = false;
      var y = window.scrollY || 0;
      if (header) header.classList.toggle('is-scrolled', y > 24);
      var h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (h > 0 ? clamp(y / h, 0, 1) * 100 : 0) + '%';
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ----------------------------------------------------------------- aurora */
  function aurora(canvas) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var host = canvas.parentElement;
    var W = 0, H = 0, SCALE = 0.18, blobs = [], colors = [], alpha = 0.5, blend = 'lighter';
    var running = false, raf = 0, last = 0, t0 = performance.now();

    function readTheme() {
      colors = [cssVar('--aurora-1'), cssVar('--aurora-2'), cssVar('--aurora-3'), cssVar('--aurora-4')].map(function (c) { return hexToRgb(c || '#E4C47F'); });
      alpha = parseFloat(cssVar('--aurora-alpha')) || 0.5;
      blend = cssVar('--aurora-blend') || 'lighter';
    }
    function resize() {
      var r = host.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width * SCALE)); H = Math.max(1, Math.round(r.height * SCALE));
      canvas.width = W; canvas.height = H;
    }
    function seed() {
      blobs = [];
      for (var i = 0; i < 5; i++) {
        blobs.push({ c: i % 4, r: 0.32 + (i % 3) * 0.1, ax: 0.26 + 0.11 * i, ay: 0.18 + 0.07 * i, sx: 0.00011 + i * 0.00003, sy: 0.00009 + i * 0.000025, ox: i * 1.7, oy: i * 2.3 });
      }
    }
    function draw(now) {
      var t = now - t0;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = blend;
      blobs.forEach(function (b) {
        var x = (0.5 + Math.sin(t * b.sx + b.ox) * b.ax) * W;
        var y = (0.5 + Math.cos(t * b.sy + b.oy) * b.ay) * H;
        var r = b.r * Math.max(W, H);
        var c = colors[b.c];
        var g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')');
        g.addColorStop(0.5, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (alpha * 0.35) + ')');
        g.addColorStop(1, 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      });
    }
    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return; // ~30fps is plenty for something this soft
      last = now;
      draw(now);
    }
    function start() { if (running || reduce) return; running = true; raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    readTheme(); resize(); seed(); draw(performance.now());
    canvas.classList.add('is-on');
    if (!reduce) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { e.isIntersecting ? start() : stop(); }); }, { threshold: 0.02 }).observe(host);
    }
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { resize(); draw(performance.now()); }, 150); });
    document.addEventListener('kk:theme', function () { readTheme(); draw(performance.now()); });
  }
  function initAurora() { document.querySelectorAll('canvas.kk-aurora').forEach(aurora); }

  /* ---------------------------------------- pointer-driven effects (delegated) */
  var tiltEl = null, magEl = null, litEl = null;
  var label = null, labelX = 0, labelY = 0, labelTX = 0, labelTY = 0, labelOn = false, labelRaf = 0;

  function ensureLabel() {
    if (label) return label;
    label = document.createElement('div');
    label.className = 'kk-cursor-label';
    label.setAttribute('aria-hidden', 'true');
    document.body.appendChild(label);
    return label;
  }
  function labelLoop() {
    labelX = lerp(labelX, labelTX, 0.22); labelY = lerp(labelY, labelTY, 0.22);
    label.style.transform = 'translate(' + labelX + 'px,' + labelY + 'px) translate(-50%, 18px) scale(' + (labelOn ? 1 : 0.9) + ')';
    if (labelOn || Math.abs(labelX - labelTX) > 0.5) labelRaf = requestAnimationFrame(labelLoop); else labelRaf = 0;
  }

  function resetTilt() {
    if (!tiltEl) return;
    tiltEl.classList.remove('is-tilting');
    tiltEl.style.transform = '';
    tiltEl = null;
  }
  function resetMag() {
    if (!magEl) return;
    magEl.style.transform = '';
    magEl = null;
  }

  function onMove(e) {
    var t = e.target;
    if (!(t instanceof Element)) return;

    // Spotlight border
    var spot = t.closest('[data-spot]');
    if (spot) {
      var r = spot.getBoundingClientRect();
      spot.style.setProperty('--x', (e.clientX - r.left) + 'px');
      spot.style.setProperty('--y', (e.clientY - r.top) + 'px');
    }

    // Lit girih lattice
    var lit = t.closest('[data-lit]');
    if (lit !== litEl) { if (litEl) litEl.classList.remove('is-lit'); litEl = lit; if (litEl) litEl.classList.add('is-lit'); }
    if (lit) {
      var lr = lit.getBoundingClientRect();
      lit.style.setProperty('--mx', (e.clientX - lr.left) + 'px');
      lit.style.setProperty('--my', (e.clientY - lr.top) + 'px');
    }

    if (!fine || reduce) return;

    // Tilt
    var tilt = t.closest('[data-tilt]');
    if (tilt !== tiltEl) { resetTilt(); tiltEl = tilt; if (tiltEl) tiltEl.classList.add('is-tilting'); }
    if (tilt) {
      var tr = tilt.getBoundingClientRect();
      var px = clamp((e.clientX - tr.left) / tr.width, 0, 1), py = clamp((e.clientY - tr.top) / tr.height, 0, 1);
      var max = parseFloat(tilt.getAttribute('data-tilt')) || 12;
      tilt.style.transform = 'perspective(900px) rotateX(' + ((0.5 - py) * max) + 'deg) rotateY(' + ((px - 0.5) * max) + 'deg) translateY(-6px) scale(1.02)';
      tilt.style.setProperty('--gx', (px * 100) + '%');
      tilt.style.setProperty('--gy', (py * 100) + '%');
    }

    // Magnetic
    var mag = t.closest('[data-magnetic]');
    if (mag !== magEl) { resetMag(); magEl = mag; }
    if (mag) {
      var mr = mag.getBoundingClientRect();
      var dx = (e.clientX - (mr.left + mr.width / 2)) / mr.width, dy = (e.clientY - (mr.top + mr.height / 2)) / mr.height;
      mag.style.transform = 'translate(' + (dx * 10) + 'px,' + (dy * 10) + 'px)';
    }

    // Follow-cursor label
    var lab = t.closest('[data-cursor-label]');
    var text = lab ? lab.getAttribute('data-cursor-label') : '';
    if (text) {
      ensureLabel();
      if (!labelOn) { labelX = e.clientX; labelY = e.clientY; }
      labelTX = e.clientX; labelTY = e.clientY;
      if (label.textContent !== text) label.textContent = text;
      if (!labelOn) { labelOn = true; label.classList.add('is-on'); }
      if (!labelRaf) labelRaf = requestAnimationFrame(labelLoop);
    } else if (labelOn) {
      labelOn = false; label.classList.remove('is-on');
    }
  }
  function onLeaveDoc() {
    resetTilt(); resetMag();
    if (litEl) { litEl.classList.remove('is-lit'); litEl = null; }
    if (labelOn && label) { labelOn = false; label.classList.remove('is-on'); }
  }
  function initPointer() {
    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeaveDoc);
    document.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') onLeaveDoc(); }, { passive: true });
    window.addEventListener('blur', onLeaveDoc);
  }

  /* ------------------------------------------------------------------ ripple */
  var RIPPLE = '.kk-btn, .kk-ghost, .kk-pill-btn, .kk-chip, .kk-icon-btn, .kk-pager__num';
  function initRipple() {
    document.addEventListener('click', function (e) {
      if (reduce) return;
      var b = e.target.closest(RIPPLE);
      if (!b) return;
      var r = b.getBoundingClientRect();
      var s = document.createElement('span');
      s.className = 'kk-ripple';
      s.style.left = (e.clientX - r.left) + 'px';
      s.style.top = (e.clientY - r.top) + 'px';
      b.appendChild(s);
      setTimeout(function () { s.remove(); }, 650);
    });
  }

  /* ------------------------------------------------------------ scroll reveal */
  var io = null;
  function watch(el) {
    if (el.__kkReveal) return;
    el.__kkReveal = true;
    if (el.hasAttribute('data-reveal-children')) {
      Array.prototype.forEach.call(el.children, function (c, i) { c.style.setProperty('--i', i); });
    }
    if (reduce || !io) { el.classList.add('is-in'); return; }
    io.observe(el);
  }
  function initReveal() {
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
      }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    }
    function scan(scope) {
      scope.querySelectorAll('[data-reveal], [data-reveal-children]').forEach(watch);
      if (scope !== document && scope.matches && scope.matches('[data-reveal], [data-reveal-children]')) watch(scope);
    }
    scan(document);
    // Alpine renders lists after load; pick those up too.
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------------------------------------------------------- split headings */
  function splitWords(el) {
    if (el.__kkSplit) return;
    el.__kkSplit = true;
    var i = 0;
    function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.textContent.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var s = document.createElement('span');
            s.className = 'w'; s.textContent = p; s.style.setProperty('--i', i++);
            frag.appendChild(s);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1) walk(n);
      });
    }
    walk(el);
    el.classList.add('kk-split');
  }
  function initSplit() { document.querySelectorAll('[data-split]').forEach(splitWords); }

  /* -------------------------------------------------------------- typewriter */
  function typewriter(input) {
    var words;
    try { words = JSON.parse(input.getAttribute('data-typewriter')); } catch (e) { return; }
    if (!Array.isArray(words) || !words.length || reduce) return;
    var w = 0, i = 0, del = false, timer;
    function tick() {
      if (input.value) { timer = setTimeout(tick, 1200); return; }
      var word = words[w];
      if (!del) {
        i++; input.setAttribute('placeholder', word.slice(0, i));
        if (i >= word.length) { del = true; timer = setTimeout(tick, 1600); return; }
        timer = setTimeout(tick, 55 + Math.random() * 50);
      } else {
        i--; input.setAttribute('placeholder', word.slice(0, i));
        if (i <= 0) { del = false; w = (w + 1) % words.length; timer = setTimeout(tick, 400); return; }
        timer = setTimeout(tick, 28);
      }
    }
    timer = setTimeout(tick, 900);
  }
  function initTypewriter() { document.querySelectorAll('input[data-typewriter]').forEach(typewriter); }

  /* ----------------------------------------------------------------- marquee */
  function initMarquee() {
    document.querySelectorAll('[data-marquee]').forEach(function (m) {
      var track = m.querySelector('.kk-marquee__track');
      if (!track || track.children.length !== 1) return;
      var clone = track.children[0].cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);
    });
  }

  /* ---------------------------------------------------------------- confetti */
  function confetti(opts) {
    if (reduce) return;
    opts = opts || {};
    var c = document.createElement('canvas');
    c.className = 'kk-confetti';
    document.body.appendChild(c);
    var ctx = c.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr; ctx.scale(dpr, dpr);
    var ox = opts.x != null ? opts.x : window.innerWidth / 2, oy = opts.y != null ? opts.y : window.innerHeight * 0.3;
    var cols = ['#E4C47F', '#F1D79C', '#C9A86A', '#F6EBD3', '#8A2E2A', '#1F6B66'];
    var ps = [];
    for (var i = 0; i < (opts.count || 160); i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, sp = 9 + Math.random() * 11;
      ps.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, w: 5 + Math.random() * 6, h: 3 + Math.random() * 5, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, c: cols[i % cols.length], petal: Math.random() < 0.3, life: 1 });
    }
    var start = performance.now();
    function frame(now) {
      var dt = Math.min(0.033, (now - (frame.last || now)) / 1000) * 60; frame.last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      var alive = 0;
      ps.forEach(function (p) {
        p.vy += 0.26 * dt; p.vx *= Math.pow(0.985, dt); p.vy *= Math.pow(0.99, dt);
        p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        if (now - start > 1800) p.life -= 0.02 * dt;
        if (p.life <= 0 || p.y > window.innerHeight + 20) return;
        alive++;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c;
        if (p.petal) { ctx.beginPath(); ctx.ellipse(0, 0, p.w * 0.6, p.h * 0.9, 0, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
        ctx.restore();
      });
      if (alive && now - start < 5000) requestAnimationFrame(frame); else c.remove();
    }
    requestAnimationFrame(frame);
  }

  /* ----------------------------------------------------------- particle text */
  function particleText(canvas, text, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    if (!ctx) { canvas.classList.add('is-fallback'); return null; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, pts = [], ptr = { x: -9999, y: -9999 }, raf = 0, running = false, color = [228, 196, 127];
    var font = opts.font || '"Gulzar", "Noto Nastaliq Urdu", serif';

    function readColor() { var c = cssVar('--gold'); if (c && c[0] === '#') color = hexToRgb(c); }

    function sample() {
      var r = canvas.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var off = document.createElement('canvas'); off.width = W; off.height = H;
      var g = off.getContext('2d');
      // Nastaliq glyphs reach far above and below the em box, so fit the real ink box, not the font size.
      var size = 100;
      g.font = '500 ' + size + 'px ' + font; g.textBaseline = 'alphabetic'; g.textAlign = 'center'; g.direction = 'rtl';
      var m = g.measureText(text);
      var asc = m.actualBoundingBoxAscent || size * 0.8, desc = m.actualBoundingBoxDescent || size * 0.3;
      var fit = Math.min((W * 0.9) / Math.max(1, m.width), (H * 0.84) / Math.max(1, asc + desc));
      size = Math.max(10, Math.floor(size * fit));
      g.font = '500 ' + size + 'px ' + font;
      m = g.measureText(text);
      asc = m.actualBoundingBoxAscent || size * 0.8; desc = m.actualBoundingBoxDescent || size * 0.3;
      g.fillStyle = '#fff'; g.fillText(text, W / 2, H / 2 + (asc - desc) / 2);
      var data = g.getImageData(0, 0, W, H).data;
      var step = W > 900 ? 3 : 2;
      var targets = [];
      for (var y = 0; y < H; y += step) for (var x = 0; x < W; x += step) {
        if (data[((Math.floor(y) * W) + Math.floor(x)) * 4 + 3] > 120) targets.push({ x: x, y: y });
      }
      // Keep existing particles where we can so re-sampling on resize doesn't flash.
      var next = [];
      for (var i = 0; i < targets.length; i++) {
        var p = pts[i] || { x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, s: step * (0.5 + Math.random() * 0.45), a: 0.6 + Math.random() * 0.4 };
        p.tx = targets[i].x; p.ty = targets[i].y;
        next.push(p);
      }
      pts = next;
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgb(' + color[0] + ',' + color[1] + ',' + color[2] + ')';
      var R = 70;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R * R) { var d = Math.sqrt(d2) || 1, f = (R - d) / R * 2.4; p.vx += dx / d * f; p.vy += dy / d * f; }
        p.vx += (p.tx - p.x) * 0.06; p.vy += (p.ty - p.y) * 0.06;
        p.vx *= 0.82; p.vy *= 0.82;
        p.x += p.vx; p.y += p.vy;
        ctx.globalAlpha = p.a;
        ctx.fillRect(p.x, p.y, p.s, p.s);
      }
      ctx.globalAlpha = 1;
    }
    function frame() { if (!running) return; draw(); raf = requestAnimationFrame(frame); }
    function start() { if (running) return; running = true; raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); }
    function settle() { for (var k = 0; k < 60; k++) pts.forEach(function (p) { p.x += (p.tx - p.x) * 0.3; p.y += (p.ty - p.y) * 0.3; }); draw(); }

    function boot() {
      readColor(); sample();
      if (reduce) { settle(); return; }
      new IntersectionObserver(function (es) { es.forEach(function (e) { e.isIntersecting ? start() : stop(); }); }, { threshold: 0.05 }).observe(canvas);
      canvas.addEventListener('pointermove', function (e) { var r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; }, { passive: true });
      canvas.addEventListener('pointerleave', function () { ptr.x = -9999; ptr.y = -9999; });
      var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(sample, 200); });
      document.addEventListener('kk:theme', readColor);
    }

    var ready = (document.fonts && document.fonts.load) ? document.fonts.load('500 40px ' + font, text).then(function () { return document.fonts.ready; }) : Promise.resolve();
    ready.then(boot, boot);
    return { dispose: stop };
  }
  function initParticleText() {
    document.querySelectorAll('canvas[data-particle-text]').forEach(function (c) { particleText(c, c.getAttribute('data-particle-text')); });
  }

  /* ---------------------------------------------------------- Alpine x-count */
  document.addEventListener('alpine:init', function () {
    if (!window.Alpine) return;
    Alpine.directive('count', function (el, dir, api) {
      var get = api.evaluateLater(dir.expression);
      var money = dir.modifiers.indexOf('money') !== -1;
      var fmt = money ? function (n) { return window.KK ? KK.fmt(n) : n.toFixed(2); } : function (n) { return Math.round(n).toLocaleString(); };
      var cur = null, raf = 0;
      api.effect(function () {
        get(function (v) {
          var to = Number(v) || 0;
          if (cur === null || reduce || Math.abs(to - cur) < 0.005) { cur = to; el.textContent = fmt(to); return; }
          var from = cur, t0 = performance.now(), dur = 650;
          cancelAnimationFrame(raf);
          (function step(now) {
            var t = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - t, 3);
            cur = from + (to - from) * e;
            el.textContent = fmt(cur);
            if (t < 1) raf = requestAnimationFrame(step); else cur = to;
          })(t0);
        });
      });
    });
  });

  /* -------------------------------------------------------------------- boot */
  function init() {
    root.classList.add('js');
    initTheme();
    initHeader();
    initPointer();
    initRipple();
    initReveal();
    initSplit();
    initTypewriter();
    initMarquee();
    initAurora();
    initParticleText();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  return { theme: theme, setTheme: setTheme, confetti: confetti, particleText: particleText, aurora: aurora };
})();
