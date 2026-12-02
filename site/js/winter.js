/* --------------------------------------------------------------------------
   Nexora Studio — winter theme
   Snow on every page, a frosty tint over the background and a New Year
   countdown strip above the header. Active from 1 December to 7 January
   (visitor's local time); outside that window this script does nothing, so
   the site goes back to normal on its own.
   ?winter=1 previews it any day, ?winter=0 turns it off for that visit.
   Snow can be switched off from the strip; the choice is kept per browser.
   -------------------------------------------------------------------------- */
(() => {
  const root = document.documentElement;
  const now = new Date();
  const m = now.getMonth(), d = now.getDate();
  const param = new URLSearchParams(location.search).get('winter');
  const inSeason = m === 11 || (m === 0 && d <= 7);
  if (param === '0' || (!inSeason && param !== '1')) return;

  root.classList.add('nx-winter');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // New Year being counted down to (or just celebrated, 1–7 January).
  const year = m === 0 ? now.getFullYear() : now.getFullYear() + 1;
  const target = new Date(year, 0, 1, 0, 0, 0);

  const lang = (root.lang || 'en').slice(0, 2);
  const T = {
    en: { until: 'New Year ' + year + ' in', short: year + ' in', day: 'd', happy: 'Happy New Year ' + year + ' from Nexora Studio', snowOff: 'Stop snow', snowOn: 'Let it snow' },
    ru: { until: 'До Нового ' + year + ' года', short: 'До ' + year, day: 'д', happy: 'С Новым ' + year + ' годом! Nexora Studio', snowOff: 'Убрать снег', snowOn: 'Вернуть снег' },
    uz: { until: year + '-yilgacha', short: year + '-yilgacha', day: 'kun', happy: 'Yangi ' + year + '-yil muborak! Nexora Studio', snowOff: 'Qorni o‘chirish', snowOn: 'Qorni yoqish' },
  }[lang] || null;
  const t = T || {
    until: 'New Year ' + year + ' in', short: year + ' in', day: 'd', happy: 'Happy New Year ' + year + ' from Nexora Studio', snowOff: 'Stop snow', snowOn: 'Let it snow',
  };

  const store = {
    get() { try { return localStorage.getItem('nx-winter-snow'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem('nx-winter-snow', v); } catch (e) { /* private mode */ } },
  };
  let snowOn = !reduced && store.get() !== 'off';

  const FLAKE = '<svg class="nx-wbar__flake" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">'
    + '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/>'
    + '<path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.6 10.2l3.4-.9-.9-3.4M20.4 13.8l-3.4.9.9 3.4M6.1 18.1l.9-3.4-3.4-.9M17.9 5.9l-.9 3.4 3.4.9"/></svg>';

  function build() {
    const body = document.body;

    // Frost tint sits right after the pixel field so it stays behind content.
    const frost = document.createElement('div');
    frost.className = 'nx-frost';
    frost.setAttribute('aria-hidden', 'true');
    const glow = document.querySelector('.bg-glow');
    if (glow) glow.after(frost); else body.prepend(frost);

    // Countdown strip.
    const bar = document.createElement('div');
    bar.className = 'nx-wbar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', lang === 'ru' ? 'Новый год' : lang === 'uz' ? 'Yangi yil' : 'New Year');
    bar.innerHTML = '<p class="nx-wbar__msg">' + FLAKE
      + '<span class="nx-wbar__label"><span class="nx-wbar__label-long">' + t.until + '</span></span>'
      + '<span class="nx-wbar__time"></span></p>'
      + '<button class="nx-wbar__toggle" type="button"></button>';
    const skip = body.querySelector('.skip');
    if (skip) skip.after(bar); else body.prepend(bar);

    const label = bar.querySelector('.nx-wbar__label');
    const long = bar.querySelector('.nx-wbar__label-long');
    const time = bar.querySelector('.nx-wbar__time');
    const toggle = bar.querySelector('.nx-wbar__toggle');
    // Short label for narrow screens, shown when the long one is hidden by CSS.
    const shortEl = document.createElement('span');
    shortEl.className = 'nx-wbar__label-short';
    shortEl.textContent = t.short;
    label.append(shortEl);
    const syncLabel = () => { shortEl.hidden = getComputedStyle(long).display !== 'none'; };

    const pad = (n) => String(n).padStart(2, '0');
    let celebrating = false;
    const tick = () => {
      const left = target - new Date();
      if (left <= 0) {
        if (!celebrating) {
          celebrating = true;
          label.textContent = t.happy;
          time.textContent = '';
        }
        return;
      }
      const s = Math.floor(left / 1000);
      time.innerHTML = '<b>' + Math.floor(s / 86400) + '</b>' + t.day + ' '
        + pad(Math.floor((s % 86400) / 3600)) + ':' + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60);
    };
    tick();
    setInterval(tick, 1000);

    const setHeight = () => { root.style.setProperty('--nx-wbar-h', bar.offsetHeight + 'px'); syncLabel(); };
    setHeight();
    addEventListener('resize', setHeight);

    // Snow toggle (hidden when the visitor prefers reduced motion).
    toggle.hidden = reduced;
    const syncToggle = () => {
      toggle.textContent = snowOn ? t.snowOff : t.snowOn;
      toggle.setAttribute('aria-pressed', String(!snowOn));
    };
    syncToggle();
    toggle.addEventListener('click', () => {
      snowOn = !snowOn;
      store.set(snowOn ? 'on' : 'off');
      syncToggle();
      snowOn ? startSnow() : stopSnow();
    });

    if (snowOn) startSnow();
  }

  /* ---------- snow ---------- */
  let canvas, ctx, raf = 0, flakes = [], W = 0, H = 0, last = 0;
  const flake = (top) => {
    const r = Math.random() * 2.1 + 0.8;
    return { x: Math.random() * W, y: top ? -4 : Math.random() * H, r, vy: r * 0.3 + 0.22, ph: Math.random() * 6.28, sw: Math.random() * 0.5 + 0.15, a: Math.random() * 0.45 + 0.4 };
  };
  const size = () => {
    W = innerWidth; H = innerHeight;
    canvas.width = W; canvas.height = H;
    const n = Math.min(150, Math.round((W * H) / 11000));
    while (flakes.length < n) flakes.push(flake(false));
    flakes.length = n;
  };
  const frame = (ts) => {
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = ts; return; }
    const dt = Math.min(3, (ts - last) / 16.7 || 1); last = ts;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#eef6fb';
    for (const f of flakes) {
      f.ph += 0.018 * dt;
      f.y += f.vy * dt;
      f.x += (Math.sin(f.ph) * f.sw + 0.18) * dt * 0.6;
      if (f.y > H + 4) Object.assign(f, flake(true));
      if (f.x > W + 4) f.x = -4;
      ctx.globalAlpha = f.a;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
  };
  function startSnow() {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'nx-snow';
      canvas.setAttribute('aria-hidden', 'true');
      ctx = canvas.getContext('2d');
      addEventListener('resize', () => canvas.isConnected && size());
    }
    document.body.append(canvas);
    size();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }
  function stopSnow() {
    cancelAnimationFrame(raf);
    if (canvas) canvas.remove();
  }

  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
