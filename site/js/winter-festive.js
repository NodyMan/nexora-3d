/* --------------------------------------------------------------------------
   Nexora Studio — "Frost" New Year extras, loaded by winter.js
   - a string of twinkling lights hanging under the countdown strip
   - fireworks: click the gold year on the home page, a short show on the
     first home-page visit of the session, and a big one at midnight
   - if the 3D scene can't run, the home page still shows the year in gold
   Reduced motion: the lights stay lit without twinkling and there are no
   fireworks.
   -------------------------------------------------------------------------- */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('nx-winter')) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;
  const isHome = body.dataset.page === 'Home' || /^\/(ru|uz)\/(index\.html)?$/.test(location.pathname);
  const today = new Date();
  const YEAR = String(today.getMonth() === 0 ? today.getFullYear() : today.getFullYear() + 1);

  // the home pages leave room for the 3D year (see css/winter.css)
  if (isHome) root.classList.add('nx-home');

  /* ---------- string lights ---------- */
  const bar = document.querySelector('.nx-wbar');
  if (bar) {
    const NS = 'http://www.w3.org/2000/svg';
    const wrap = document.createElement('div');
    wrap.className = 'nx-lights';
    wrap.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(NS, 'svg');
    const wire = document.createElementNS(NS, 'path');
    wire.setAttribute('class', 'nx-lights__wire');
    svg.append(wire);
    wrap.append(svg);
    bar.append(wrap);

    const COLORS = ['#ff3b3b', '#ffc53d', '#2fbf71', '#4aa3ff', '#ff8a2b'];
    let lastW = 0;
    const draw = () => {
      const w = wrap.clientWidth;
      if (!w || w === lastW) return;
      lastW = w;
      const small = w < 560;
      const n = Math.max(4, Math.round(w / (small ? 64 : 96)));
      const seg = w / n, sag = small ? 8 : 11, y0 = 1;
      const per = small ? [0.3, 0.7] : [0.2, 0.5, 0.8];
      wrap.querySelectorAll('.nx-bulb').forEach((b) => b.remove());
      let d = 'M0 ' + y0, k = 0;
      for (let i = 0; i < n; i++) {
        const x0 = seg * i, x1 = seg * (i + 1), cx = (x0 + x1) / 2, cy = y0 + sag * 2;
        d += ' Q' + cx.toFixed(1) + ' ' + cy + ' ' + x1.toFixed(1) + ' ' + y0;
        per.forEach((t) => {
          const u = 1 - t;
          const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
          const y = u * u * y0 + 2 * u * t * cy + t * t * y0;
          const ang = Math.atan2(4 * sag * (1 - 2 * t), seg) * 90 / Math.PI;   // half the wire's slope: bulbs hang
          const b = document.createElement('i');
          b.className = 'nx-bulb';
          b.style.cssText = 'left:' + x.toFixed(1) + 'px;top:' + y.toFixed(1) + 'px;--c:' + COLORS[k % COLORS.length]
            + ';--r:' + ang.toFixed(1) + 'deg;animation-delay:' + (-((k * 7) % 5) * 0.42).toFixed(2) + 's';
          wrap.append(b);
          k++;
        });
      }
      const h = sag * 2 + 4;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.setAttribute('width', w);
      svg.setAttribute('height', h);
      wire.setAttribute('d', d);
    };
    draw();
    addEventListener('resize', draw);
  }

  /* ---------- the year without WebGL ---------- */
  if (isHome) {
    const fallback = () => setTimeout(() => {
      if (window.nxFrost) return;
      const hero = document.querySelector('.hero');
      if (!hero || hero.querySelector('.nx-year')) return;
      const y = document.createElement('div');
      y.className = 'nx-year';
      y.setAttribute('aria-hidden', 'true');
      y.textContent = YEAR;
      hero.prepend(y);
    }, 4000);
    if (document.readyState === 'complete') fallback(); else addEventListener('load', fallback, { once: true });
  }

  if (reduced) return;

  /* ---------- fireworks ---------- */
  const PAL = [
    ['#ffd166', '#f3b23c', '#ff8a2b'],
    ['#ff4d4d', '#e5322b', '#ffd166'],
    ['#ff8a2b', '#ffd166', '#ff4d4d'],
    ['#f3b23c', '#e5322b', '#4aa3ff'],
  ];
  let cv = null, ctx = null, dpr = 1, rockets = [], sparks = [], running = false, last = 0;
  const size = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
  };
  const ensure = () => {
    if (cv) return;
    cv = document.createElement('canvas');
    cv.className = 'nx-fireworks';
    cv.setAttribute('aria-hidden', 'true');
    body.append(cv);
    ctx = cv.getContext('2d');
    size();
    addEventListener('resize', size);
  };

  function burst(x, y, pal) {
    const n = 84 + (Math.random() * 30 | 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
      const sp = 2.6 + Math.random() * 4;
      sparks.push({ x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0,
        max: 58 + Math.random() * 42, c: pal[i % pal.length], w: 1.4 + Math.random() * 1.6 });
    }
  }

  function step(now) {
    const dt = Math.min(3, (now - last) / 16.7 || 1);
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.lineCap = 'round';

    rockets = rockets.filter((r) => {
      r.t += dt * 16.7;
      if (r.t < 0) return true;
      const k = Math.min(1, r.t / r.dur), e = 1 - Math.pow(1 - k, 3);
      const x = r.x + (r.tx - r.x) * e, y = r.y + (r.ty - r.y) * e;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = r.pal[0];
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y + 16 * (1 - k * 0.6)); ctx.lineTo(x, y); ctx.stroke();
      if (k >= 1) { burst(r.tx, r.ty, r.pal); return false; }
      return true;
    });

    sparks = sparks.filter((s) => {
      s.life += dt;
      if (s.life >= s.max) return false;
      s.px = s.x; s.py = s.y;
      s.vx *= Math.pow(0.968, dt);
      s.vy = s.vy * Math.pow(0.968, dt) + 0.05 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      const fade = 1 - s.life / s.max;
      ctx.globalAlpha = fade > 0.3 ? fade : fade * (0.5 + Math.random() * 0.5);
      ctx.strokeStyle = s.c;
      ctx.lineWidth = s.w;
      ctx.beginPath(); ctx.moveTo(s.px, s.py); ctx.lineTo(s.x, s.y); ctx.stroke();
      return true;
    });
    ctx.globalAlpha = 1;

    if (rockets.length || sparks.length) requestAnimationFrame(step);
    else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  function launch(x, y, delay) {
    ensure();
    rockets.push({ x: x + (Math.random() - 0.5) * 60, y: innerHeight + 10, tx: x, ty: y, t: -delay,
      dur: 620 + Math.random() * 260, pal: PAL[Math.random() * PAL.length | 0] });
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); }
  }

  // a few rockets over an area of the screen
  function show(area, count, gap) {
    const w = Math.max(80, area.right - area.left);
    for (let i = 0; i < count; i++) {
      const x = area.left + w * (0.12 + Math.random() * 0.76);
      const y = Math.max(70, area.top - 10 - Math.random() * Math.max(60, (area.bottom - area.top) * 0.8));
      launch(x, y, i * gap);
    }
  }
  const screenTop = () => ({ left: innerWidth * 0.1, right: innerWidth * 0.9, top: innerHeight * 0.45, bottom: innerHeight * 0.75 });
  const yearRect = () => {
    const r = window.nxFrost && window.nxFrost.yearRect ? window.nxFrost.yearRect() : null;
    return r && r.bottom > 0 && r.top < innerHeight ? r : null;
  };

  // midnight: a big show on whatever page is open
  document.addEventListener('nx:newyear', () => show(yearRect() || screenTop(), 12, 280));

  if (!isHome) return;

  // click the year
  const INTERACTIVE = 'a,button,input,textarea,select,label,summary,[role="button"],.chat';
  const overYear = (e) => {
    const r = yearRect();
    return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
      && !(e.target.closest && e.target.closest(INTERACTIVE));
  };
  addEventListener('pointermove', (e) => root.classList.toggle('nx-over-year', overYear(e)), { passive: true });
  addEventListener('click', (e) => {
    if (!overYear(e)) return;
    const r = yearRect();
    launch(e.clientX, Math.max(70, r.top - 30), 0);
    launch(e.clientX - 90, Math.max(70, r.top - 70), 180);
    launch(e.clientX + 90, Math.max(70, r.top - 50), 340);
  });

  // a short show once per visit, after the intro
  const once = () => {
    try { if (sessionStorage.getItem('nx-fw')) return; sessionStorage.setItem('nx-fw', '1'); } catch (e) { /* private mode */ }
    setTimeout(() => { const r = yearRect(); if (r) show(r, 4, 420); }, 1800);
  };
  if (window.nxFrost) once(); else document.addEventListener('nxfrost:ready', once, { once: true });
})();
