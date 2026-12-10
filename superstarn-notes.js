/* ==========================================================================
   Superstarn Notes sayfası: etkileşimler
   --------------------------------------------------------------------------
   1. Temalar: bir tema seçilince sayfanın arka planı ve renkleri o temaya
      döner, altta o temanın ekran görüntüsü gösterilir. Seçim hatırlanır.
   2. Ekran görüntüsündeki numaralar: listedeki maddeyle birlikte parlar.
   3. Bir ekran görüntüsüne tıklanınca büyük hâli açılır.
   4. Gizli sürpriz: "Superstarn Notes" yazısına 7 kez tıklanınca harfler
      patlayıp ekrana saçılır; parçalara 7 kez tıklanınca hızla geri toplanır.
   ========================================================================== */

(() => {
  'use strict';

  const SHOTS = 'assets/apps/superstarn-notes/';
  const THEME_KEY = 'superstarn-theme';
  const CLICKS = 7; // DÜZENLE: patlatmak ve toplamak için kaç tıklama gerekir
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const t = (key, fallback) => (window.siteI18n ? window.siteI18n.t(key) : fallback);
  const store = {
    get(key) {
      try { return window.localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, value); } catch { /* gizli sekme vb. */ }
    },
  };


  /* ------------------------------------------------------------ 1. temalar */

  const themeButtons = [...document.querySelectorAll('.sn-theme')];
  const viewButtons = [...document.querySelectorAll('.sn-view')];
  const themeShot = document.querySelector('[data-theme-shot]');
  const THEME_NAMES = {
    siyah: 'snThemeSiyah', gri: 'snThemeGri', beyaz: 'snThemeBeyaz', mor: 'snThemeMor', pembe: 'snThemePembe',
    'toz-pembe': 'snThemeTozPembe', mavi: 'snThemeMavi', yesil: 'snThemeYesil', vip: 'snThemeVip', yok: 'snThemeYok',
  };
  const VIEW_NAMES = { menu: 'mainMenu', planner: 'snPlanner', notes: 'snNotes', simple: 'snTabSimple' };
  let theme = THEME_NAMES[store.get(THEME_KEY)] ? store.get(THEME_KEY) : document.body.dataset.notesTheme || 'mavi';
  let view = 'menu';

  function showThemeShot() {
    if (!themeShot) return;
    const src = `${SHOTS}theme-${theme}-${view}.webp`;
    if (!themeShot.src.endsWith(src)) {
      themeShot.classList.add('is-loading');
      themeShot.src = src;
    }
    themeShot.alt = `${t(THEME_NAMES[theme], theme)} · ${t(VIEW_NAMES[view], view)}`;
  }

  function setTheme(id, remember) {
    theme = id;
    document.body.dataset.notesTheme = id; // CSS renkleri ve arka plan (backgrounds.js) bunu izler
    for (const b of themeButtons) b.setAttribute('aria-pressed', String(b.dataset.theme === id));
    if (remember) store.set(THEME_KEY, id);
    showThemeShot();
  }

  function setView(id) {
    view = id;
    for (const b of viewButtons) b.setAttribute('aria-pressed', String(b.dataset.view === id));
    showThemeShot();
  }

  for (const b of themeButtons) b.addEventListener('click', () => setTheme(b.dataset.theme, true));
  for (const b of viewButtons) b.addEventListener('click', () => setView(b.dataset.view));
  if (themeShot) themeShot.addEventListener('load', () => themeShot.classList.remove('is-loading'));
  document.addEventListener('sitelanguagechange', showThemeShot);
  setTheme(theme, false);


  /* ------------------------------------------- 2. ekran görüntüsündeki numaralar */

  for (const section of document.querySelectorAll('.sn-section')) {
    const markers = section.querySelectorAll('.sn-hs');
    const items = section.querySelectorAll('.sn-legend li');
    if (!markers.length) continue;
    const light = (n, on) => {
      for (const el of [...markers, ...items]) if (el.dataset.hs === n) el.classList.toggle('is-active', on);
    };
    for (const el of [...markers, ...items]) {
      el.addEventListener('pointerenter', () => light(el.dataset.hs, true));
      el.addEventListener('pointerleave', () => light(el.dataset.hs, false));
    }
    for (const item of items) { // klavyeyle de gezilebilsin
      item.tabIndex = 0;
      item.addEventListener('focus', () => light(item.dataset.hs, true));
      item.addEventListener('blur', () => light(item.dataset.hs, false));
    }
    for (const marker of markers) marker.setAttribute('aria-hidden', 'true'); // aynı bilgi listede var
  }


  /* ------------------------------------------------------------ 3. büyütme */

  const lightbox = document.querySelector('[data-sn-lightbox]');
  if (lightbox && typeof lightbox.showModal === 'function') {
    const big = lightbox.querySelector('img');
    const caption = lightbox.querySelector('.sn-lightbox-caption');
    document.addEventListener('click', (event) => {
      const img = event.target.closest('.sn-frame img, .sn-thumb img, .sn-card img');
      if (!img) return;
      const figure = img.closest('figure');
      const text = figure && figure.querySelector('figcaption') ? figure.querySelector('figcaption').textContent : img.alt;
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      caption.textContent = text;
      caption.hidden = !text;
      lightbox.showModal();
    });
    lightbox.addEventListener('click', (event) => { // resmin dışına ya da çarpıya tıklayınca kapanır
      if (event.target === lightbox || event.target.closest('.sn-lightbox-close')) lightbox.close();
    });
  }


  /* ------------------------------------------------------------ 4. gizli sürpriz */

  const logo = document.querySelector('[data-sn-logo]');
  if (!logo) return;

  // her harf ayrı bir parça: dıştaki kayar ve döner, içteki süzülür ve zıplar
  const letters = [];
  for (const part of logo.querySelectorAll('.sn-logo-word, .sn-logo-notes')) {
    const text = part.textContent.trim();
    part.textContent = '';
    for (const ch of text) {
      const outer = document.createElement('span');
      outer.className = 'sn-letter';
      const inner = document.createElement('span');
      inner.textContent = ch;
      inner.style.setProperty('--float-delay', `${-Math.random() * 3}s`);
      outer.append(inner);
      part.append(outer);
      letters.push(outer);
    }
  }

  let clicks = 0;
  let exploded = false;

  function bounce(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth; // animasyon baştan başlasın
    el.classList.add(cls);
  }

  /** Yazının ortasından dışarı saçılan küçük yıldızlar. */
  function sparks() {
    if (reduceMotion.matches) return;
    for (let i = 0; i < 18; i++) {
      const s = document.createElement('span');
      s.className = 'sn-spark';
      const a = Math.random() * Math.PI * 2;
      const d = 90 + Math.random() * 220;
      s.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      s.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      s.style.setProperty('--size', `${6 + Math.random() * 10}px`);
      logo.append(s);
      s.addEventListener('animationend', () => s.remove());
    }
  }

  function explode() {
    exploded = true;
    clicks = 0;
    logo.classList.add('is-exploded');
    sparks();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    for (const el of letters) {
      const r = el.getBoundingClientRect();
      // her parça ekranın görünen kısmında bir yere düşsün (tıklanabilsin)
      const x = vw * (0.06 + Math.random() * 0.88);
      const y = vh * (0.14 + Math.random() * 0.72);
      const dx = x - (r.left + r.width / 2);
      const dy = y - (r.top + r.height / 2);
      const turn = (Math.random() - 0.5) * 420;
      el.style.transform = `translate(${dx}px, ${dy}px) rotate(${turn}deg)`;
    }
  }

  function assemble() {
    exploded = false;
    clicks = 0;
    logo.classList.remove('is-exploded');
    logo.classList.add('is-assembling');
    for (const el of letters) el.style.transform = '';
    window.setTimeout(() => logo.classList.remove('is-assembling'), 450);
  }

  logo.addEventListener('click', (event) => {
    if (!exploded) {
      clicks += 1;
      logo.style.setProperty('--shake', String(clicks)); // her tıklamada biraz daha sallanır
      bounce(logo, 'is-shaking');
      if (clicks >= CLICKS) explode();
      return;
    }
    const piece = event.target.closest('.sn-letter');
    if (!piece) return; // patladıktan sonra yalnızca parçalara tıklamak sayılır
    clicks += 1;
    bounce(piece.firstElementChild, 'is-hit');
    if (clicks >= CLICKS) assemble();
  });
})();
