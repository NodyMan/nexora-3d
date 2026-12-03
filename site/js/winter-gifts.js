/* --------------------------------------------------------------------------
   Nexora Studio — hidden New Year gifts (part of the "Frost" holiday design)
   One small gift box is tucked into each main page. Opening it bursts into
   confetti and shows a New Year wish; finding them all gives a final
   greeting. Progress is kept per browser, and the countdown strip shows a
   counter that opens a list of the pages that still hide a gift.
   Loaded by js/winter.js only while html.nx-winter is on.
   -------------------------------------------------------------------------- */
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('nx-winter') || window.nxGifts) return;
  window.nxGifts = true;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = new Date();
  const year = now.getMonth() === 0 ? now.getFullYear() : now.getFullYear() + 1;
  const lang = ['ru', 'uz'].includes((root.lang || 'en').slice(0, 2)) ? root.lang.slice(0, 2) : 'en';

  // Pages that hide a gift, per language: [path, name, where in the page (0–1), side].
  const PAGES = {
    en: [
      ['/', 'Home', 0.55, 'right'], ['/services', 'Services', 0.45, 'left'], ['/work', 'Work', 0.6, 'right'],
      ['/team', 'Team', 0.5, 'left'], ['/journal', 'Journal', 0.5, 'right'], ['/contact', 'Contact', 0.6, 'left'],
      ['/estimate', 'Estimate', 0.7, 'right'],
    ],
    ru: [
      ['/ru/', 'Главная', 0.55, 'right'], ['/ru/sozdanie-saytov/', 'Создание сайтов', 0.5, 'left'],
      ['/ru/razrabotka-mobilnyh-prilozheniy/', 'Мобильные приложения', 0.6, 'right'], ['/ru/ii-dlya-biznesa/', 'ИИ для бизнеса', 0.45, 'left'],
    ],
    uz: [
      ['/uz/', 'Bosh sahifa', 0.55, 'right'], ['/uz/sayt-yaratish/', 'Sayt yaratish', 0.5, 'left'],
      ['/uz/mobil-ilova-yaratish/', 'Mobil ilova yaratish', 0.6, 'right'], ['/uz/suniy-intellekt/', 'Sun’iy intellekt', 0.45, 'left'],
    ],
  }[lang];
  const total = PAGES.length;

  const T = {
    en: {
      gift: 'A hidden gift. Open it',
      found: (n) => 'Gift ' + n + ' of ' + total,
      chip: 'Hidden gifts found',
      title: 'Hidden gifts',
      hint: total + ' gifts are hidden around the site, one on each of these pages. Look closely.',
      allTitle: 'You found every gift!',
      allText: 'Happy New Year ' + year + ' from the Nexora Studio team. Thank you for exploring.',
      close: 'Close',
      wishes: [
        'May your next launch go out on the first try.',
        'Fewer bugs, faster builds and calmer Mondays.',
        'May every idea you have this year find its users.',
        'Here’s to good teams and the tea that keeps them going.',
        'May your inbox be short and your projects long-lived.',
        'Wishing you a year of “it works on every device”.',
        'May ' + year + ' bring you the product you’ve been dreaming about.',
      ],
    },
    ru: {
      gift: 'Спрятанный подарок. Открыть',
      found: (n) => 'Подарок ' + n + ' из ' + total,
      chip: 'Найдено подарков',
      title: 'Спрятанные подарки',
      hint: 'На сайте спрятаны ' + total + ' подарка — по одному на каждой из этих страниц. Присмотритесь.',
      allTitle: 'Вы нашли все подарки!',
      allText: 'С Новым ' + year + ' годом от команды Nexora Studio. Спасибо, что заглянули.',
      close: 'Закрыть',
      wishes: [
        'Пусть следующий запуск пройдёт с первой попытки.',
        'Меньше багов, быстрее сборки, спокойнее понедельники.',
        'Пусть каждая ваша идея в этом году найдёт своих пользователей.',
        'Пусть ' + year + ' год принесёт продукт, о котором вы мечтали.',
      ],
    },
    uz: {
      gift: 'Yashirin sovg‘a. Ochish',
      found: (n) => total + ' ta sovg‘adan ' + n + '-si',
      chip: 'Topilgan sovg‘alar',
      title: 'Yashirin sovg‘alar',
      hint: 'Saytda ' + total + ' ta sovg‘a yashirilgan — har bir sahifada bittadan. Diqqat bilan qarang.',
      allTitle: 'Barcha sovg‘alarni topdingiz!',
      allText: 'Nexora Studio jamoasidan Yangi ' + year + '-yil muborak! Saytimizni ko‘rib chiqqaningiz uchun rahmat.',
      close: 'Yopish',
      wishes: [
        'Keyingi ishga tushirish birinchi urinishdayoq muvaffaqiyatli bo‘lsin.',
        'Kamroq xato, tezroq ish va xotirjam dushanbalar.',
        'Bu yil har bir g‘oyangiz o‘z foydalanuvchisini topsin.',
        year + '-yil siz orzu qilgan mahsulotni olib kelsin.',
      ],
    },
  }[lang];

  // Pixel gift box in the voxel style of the 3D scene; the lid is its own group so it can pop open.
  const px = (x, y, w, h, c) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>';
  const GIFT = '<svg class="nx-giftbox" viewBox="0 0 14 14" aria-hidden="true" shape-rendering="crispEdges">'
    + '<g class="nx-giftbox__lid">'
    + px(3, 0, 2, 1, '#fff') + px(9, 0, 2, 1, '#fff') + px(2, 1, 1, 2, '#fff') + px(5, 1, 1, 2, '#fff')
    + px(8, 1, 1, 2, '#fff') + px(11, 1, 1, 2, '#fff') + px(3, 2, 2, 1, '#dfe6f2') + px(9, 2, 2, 1, '#dfe6f2')
    + px(6, 2, 2, 1, '#fff')
    + px(0, 3, 14, 3, '#ff7d45') + px(0, 5, 14, 1, '#e2551b') + px(6, 3, 2, 3, '#fff')
    + '</g>'
    + px(1, 6, 12, 8, '#ff6a2b') + px(10, 6, 3, 8, '#e2551b') + px(6, 6, 2, 8, '#fff') + px(7, 6, 1, 8, '#dfe6f2')
    + '</svg>';

  const norm = (p) => (p.replace(/index\.html$/, '').replace(/\.html$/, '') || '/');
  const link = (p) => (p.endsWith('/') ? p : p + '.html');
  const here = norm(location.pathname);
  const pageIndex = PAGES.findIndex(([p]) => norm(p) === here);

  const KEY = 'nx-gifts-' + year;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const save = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* private mode */ } };
  let found = load().filter((p) => PAGES.some(([q]) => q === p));

  /* ---- confetti ---------------------------------------------------------- */
  const COLORS = ['#ff6a2b', '#ffffff', '#c9d8f2', '#ffb08a', '#0d1017', '#7fa2d8'];
  function confetti(x, y, count, spread, power) {
    if (reduced) return;
    const layer = document.createElement('div');
    layer.className = 'nx-confetti';
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);
    for (let i = 0; i < count; i++) {
      const bit = document.createElement('i');
      const s = 4 + Math.random() * 6;
      bit.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + s + 'px;height:' + s + 'px;background:' + COLORS[i % COLORS.length];
      layer.append(bit);
      const a = -Math.PI / 2 + (Math.random() - 0.5) * spread;
      const v = power * (0.45 + Math.random() * 0.75);
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v;
      const spin = (Math.random() - 0.5) * 900;
      bit.animate([
        { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) rotate(' + spin / 2 + 'deg)', opacity: 1, offset: 0.4 },
        { transform: 'translate(calc(-50% + ' + dx * 1.35 + 'px), calc(-50% + ' + (dy + 380) + 'px)) rotate(' + spin + 'deg)', opacity: 0 },
      ], { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.15,.6,.35,1)', fill: 'forwards' });
    }
    setTimeout(() => layer.remove(), 2600);
  }

  /* ---- toast with the wish ----------------------------------------------- */
  let toastEl = null, toastTimer = 0;
  function hideToast() {
    if (!toastEl) return;
    toastEl.classList.remove('is-on');
    clearTimeout(toastTimer);
  }
  function toast(title, text, final) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'nx-gtoast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      toastEl.innerHTML = '<span class="nx-gtoast__icon">' + GIFT + '</span>'
        + '<div class="nx-gtoast__body"><p class="nx-gtoast__title"></p><p class="nx-gtoast__text"></p></div>'
        + '<button class="nx-gtoast__close" type="button">×</button>';
      toastEl.querySelector('.nx-gtoast__close').setAttribute('aria-label', T.close);
      toastEl.querySelector('.nx-gtoast__close').addEventListener('click', hideToast);
      document.body.append(toastEl);
    }
    toastEl.querySelector('.nx-gtoast__title').textContent = title;
    toastEl.querySelector('.nx-gtoast__text').textContent = text;
    toastEl.classList.toggle('is-final', Boolean(final));
    toastEl.classList.remove('is-on');
    void toastEl.offsetWidth; // restart the entrance
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, final ? 14000 : 8000);
  }

  /* ---- counter in the countdown strip, with the list of pages ------------ */
  let chip = null, panel = null;
  function renderPanel() {
    if (!chip) return;
    chip.querySelector('.nx-wbar__gifts-n').textContent = found.length + '/' + total;
    chip.setAttribute('aria-label', T.chip + ': ' + found.length + '/' + total);
    chip.classList.toggle('is-done', found.length === total);
    const list = panel.querySelector('ol');
    list.textContent = '';
    PAGES.forEach(([p, name]) => {
      const li = document.createElement('li');
      const got = found.includes(p);
      li.className = got ? 'is-found' : '';
      const a = document.createElement('a');
      a.href = link(p);
      a.textContent = name;
      if (norm(p) === here) a.setAttribute('aria-current', 'page');
      const mark = document.createElement('span');
      mark.className = 'nx-gpanel__mark';
      mark.innerHTML = got ? GIFT : '';
      mark.setAttribute('aria-label', got ? '✓' : '');
      li.append(a, mark);
      list.append(li);
    });
  }
  function setPanel(open) {
    panel.hidden = !open;
    chip.setAttribute('aria-expanded', String(open));
  }
  function buildChip() {
    const bar = document.querySelector('.nx-wbar');
    if (!bar) return;
    chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'nx-wbar__gifts';
    chip.setAttribute('aria-expanded', 'false');
    chip.setAttribute('aria-controls', 'nx-gpanel');
    chip.innerHTML = GIFT + '<span class="nx-wbar__gifts-n"></span>';
    panel = document.createElement('div');
    panel.className = 'nx-gpanel';
    panel.id = 'nx-gpanel';
    panel.hidden = true;
    panel.innerHTML = '<p class="nx-gpanel__title"></p><p class="nx-gpanel__hint"></p><ol class="nx-gpanel__list"></ol>';
    panel.querySelector('.nx-gpanel__title').textContent = T.title;
    panel.querySelector('.nx-gpanel__hint').textContent = T.hint;
    const toggle = bar.querySelector('.nx-wbar__toggle');
    bar.insertBefore(chip, toggle);
    bar.append(panel);
    chip.addEventListener('click', (e) => { e.stopPropagation(); setPanel(panel.hidden); });
    document.addEventListener('click', (e) => { if (!panel.hidden && !panel.contains(e.target)) setPanel(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { setPanel(false); chip.focus(); } });
    renderPanel();
  }

  /* ---- the gift on this page --------------------------------------------- */
  function hide() {
    if (pageIndex < 0 || found.includes(PAGES[pageIndex][0])) return;
    const [, , where, side] = PAGES[pageIndex];
    const main = document.querySelector('main') || document.body;
    let blocks = [...main.children].filter((el) => el.offsetHeight > 240 && !el.matches('script, style, template'));
    if (blocks.length < 2) blocks = [...main.querySelectorAll('section')].filter((el) => el.offsetHeight > 240);
    if (!blocks.length) return;
    const host = blocks[Math.min(blocks.length - 1, Math.max(blocks.length > 1 ? 1 : 0, Math.round((blocks.length - 1) * where)))];
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';

    const gift = document.createElement('button');
    gift.type = 'button';
    gift.className = 'nx-gift nx-gift--' + side;
    gift.setAttribute('aria-label', T.gift);
    gift.innerHTML = GIFT;
    host.append(gift);

    gift.addEventListener('click', () => {
      if (gift.classList.contains('is-open')) return;
      gift.classList.add('is-open');
      found = [...new Set([...load(), PAGES[pageIndex][0]])].filter((p) => PAGES.some(([q]) => q === p));
      save(found);
      renderPanel();
      const r = gift.getBoundingClientRect();
      confetti(r.left + r.width / 2, r.top + r.height / 3, 70, Math.PI * 0.9, 300);
      if (found.length === total) {
        setTimeout(() => {
          confetti(innerWidth * 0.2, innerHeight * 0.35, 90, Math.PI * 1.2, 420);
          confetti(innerWidth * 0.8, innerHeight * 0.35, 90, Math.PI * 1.2, 420);
          if (window.nxFrost && window.nxFrost.flurry) window.nxFrost.flurry();
        }, 350);
        toast(T.allTitle, T.allText, true);
      } else {
        toast(T.found(found.length), T.wishes[pageIndex % T.wishes.length], false);
      }
      setTimeout(() => gift.remove(), reduced ? 200 : 1100);
    });
  }

  function start() { buildChip(); hide(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
