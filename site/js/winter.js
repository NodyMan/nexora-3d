/* --------------------------------------------------------------------------
   Nexora Studio — New Year touches
   From 1 December to 7 January (visitor's local time) this adds a light
   festive layer on top of the WebGL design: the countdown strip and a snow
   switch (the snow itself falls in the WebGL scene, js/gl.js).
   Styles: css/festive.css, added by this script.
   ?winter=1 shows the full "Frost" holiday design instead (described
   below), any day; ?winter=0 hides everything for that visit.

   Frost:

   It adds html.nx-winter (css/winter.css restyles every page from that class),
   loads the wide display font, adds the ice sky, the New Year countdown strip,
   the 3D scene (three.js + js/winter-3d.js), the hidden gifts
   (js/winter-gifts.js) and the festive extras: string lights, fireworks and
   red-and-gold buttons (js/winter-festive.js). Falling snow can be switched
   off from the strip; the choice is kept per browser.
   -------------------------------------------------------------------------- */
(() => {
  const root = document.documentElement;
  const now = new Date();
  const m = now.getMonth(), d = now.getDate();
  const param = new URLSearchParams(location.search).get('winter');
  const inSeason = m === 11 || (m === 0 && d <= 7);
  if (param === '0' || (!inSeason && param !== '1')) return;
  const full = param === '1';

  const here = (document.currentScript && document.currentScript.src) || '/js/winter.js';
  const base = here.replace(/winter\.js(\?.*)?$/, '');
  const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  const css = (href) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l); };

  if (full) {
    root.classList.add('nx-winter');
    css(base.replace(/js\/$/, 'css/') + 'winter.css');
    // Wide display face (Latin + Cyrillic) for the frosted headings.
    css('https://fonts.googleapis.com/css2?family=Unbounded:wght@300;400;500&display=swap');
  } else {
    root.classList.add('nx-festive');
    css(base.replace(/js\/$/, 'css/') + 'festive.css');
  }

  // New Year being counted down to (or just celebrated, 1–7 January).
  const year = m === 0 ? now.getFullYear() : now.getFullYear() + 1;
  const target = new Date(year, 0, 1, 0, 0, 0);

  const lang = (root.lang || 'en').slice(0, 2);
  const T = {
    en: { until: 'New Year ' + year + ' in', short: year + ' in', day: 'd', happy: 'Happy New Year ' + year + ' from Nexora Studio', snowOff: 'Stop snow', snowOn: 'Let it snow', region: 'New Year' },
    ru: { until: 'До Нового ' + year + ' года', short: 'До ' + year, day: 'д', happy: 'С Новым ' + year + ' годом! Nexora Studio', snowOff: 'Убрать снег', snowOn: 'Вернуть снег', region: 'Новый год' },
    uz: { until: year + '-yilgacha', short: year + '-yilgacha', day: 'kun', happy: 'Yangi ' + year + '-yil muborak! Nexora Studio', snowOff: 'Qorni o‘chirish', snowOn: 'Qorni yoqish', region: 'Yangi yil' },
  };
  const t = T[lang] || T.en;

  const store = {
    get() { try { return localStorage.getItem('nx-winter-snow'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem('nx-winter-snow', v); } catch (e) { /* private mode */ } },
  };
  let snowOn = store.get() !== 'off';
  const tellSnow = () => { root.dataset.snow = snowOn ? 'on' : 'off'; document.dispatchEvent(new Event('nx:snow')); };
  if (!full) tellSnow();

  const FLAKE = '<svg class="nx-wbar__flake" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">'
    + '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"/>'
    + '<path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.6 10.2l3.4-.9-.9-3.4M20.4 13.8l-3.4.9.9 3.4M6.1 18.1l.9-3.4-3.4-.9M17.9 5.9l-.9 3.4 3.4.9"/></svg>';

  function loadScript(src) {
    return new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = src; s.async = true; s.onload = ok; s.onerror = fail;
      document.head.append(s);
    });
  }

  function build() {
    const body = document.body;

    // Ice sky and 3D canvas go first in the page so everything else sits above them.
    const sky = document.createElement('div');
    sky.className = 'nx-sky';
    sky.setAttribute('aria-hidden', 'true');
    const scene = document.createElement('canvas');
    scene.className = 'nx-3d';
    scene.setAttribute('aria-hidden', 'true');
    if (full) body.prepend(sky, scene);

    // Countdown strip.
    const bar = document.createElement('div');
    bar.className = 'nx-wbar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', t.region);
    bar.innerHTML = '<p class="nx-wbar__msg">' + FLAKE
      + '<span class="nx-wbar__label"><span class="nx-wbar__label-long">' + t.until + '</span><span class="nx-wbar__label-short"></span></span>'
      + '<span class="nx-wbar__time"></span></p>'
      + '<button class="nx-wbar__toggle" type="button"></button>';
    const skip = body.querySelector('.skip');
    if (skip) skip.after(bar); else body.prepend(bar);

    const label = bar.querySelector('.nx-wbar__label');
    const long = bar.querySelector('.nx-wbar__label-long');
    const shortEl = bar.querySelector('.nx-wbar__label-short');
    const time = bar.querySelector('.nx-wbar__time');
    const toggle = bar.querySelector('.nx-wbar__toggle');
    shortEl.textContent = t.short;
    const syncLabel = () => { if (long.isConnected) shortEl.hidden = getComputedStyle(long).display !== 'none'; };

    const pad = (n) => String(n).padStart(2, '0');
    let celebrating = false;
    const tick = () => {
      const left = target - new Date();
      if (left <= 0) {
        if (!celebrating) {
          celebrating = true; label.textContent = t.happy; time.textContent = '';
          document.dispatchEvent(new CustomEvent('nx:newyear'));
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
    // The strip's stylesheet loads after it is built; keep the height in step.
    if ('ResizeObserver' in window) new ResizeObserver(setHeight).observe(bar);

    // Snow toggle.
    const syncToggle = () => {
      toggle.textContent = snowOn ? t.snowOff : t.snowOn;
      toggle.setAttribute('aria-pressed', String(!snowOn));
    };
    syncToggle();
    toggle.addEventListener('click', () => {
      snowOn = !snowOn;
      store.set(snowOn ? 'on' : 'off');
      syncToggle();
      if (window.nxFrost) window.nxFrost.setSnow(snowOn);
      if (!full) tellSnow();
    });
    document.addEventListener('nxfrost:ready', () => window.nxFrost.setSnow(snowOn));
    if (!full) return;

    // 3D scene, started after the page has loaded so it never holds up the
    // intro animation. If WebGL or the CDN is unavailable, the CSS sky still
    // carries the look.
    // Hidden New Year gifts, one per page, with a counter in the strip.
    loadScript(base + 'winter-gifts.js').catch(() => {});
    // String lights, fireworks and the other New Year touches.
    loadScript(base + 'winter-festive.js').catch(() => {});
    const start3d = () => setTimeout(() => {
      (window.THREE ? Promise.resolve() : loadScript(THREE_URL))
        .then(() => loadScript(base + 'winter-3d.js'))
        .catch(() => scene.remove());
    }, 300);
    if (document.readyState === 'complete') start3d(); else addEventListener('load', start3d, { once: true });
  }

  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
