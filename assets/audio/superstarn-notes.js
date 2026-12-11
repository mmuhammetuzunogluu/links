/* ==========================================================================
   Superstarn Notes sayfası: etkileşimler
   --------------------------------------------------------------------------
   1. Temalar: bir tema seçilince yalnızca alttaki ekran görüntüsü o temaya
      geçer; sayfanın kendi renkleri ve arka planı değişmez.
   2. Ekran görüntüsündeki numaralar: üzerine gelince listedeki maddeyle
      birlikte parlar; tıklanınca sayfa o maddeye kayar ve madde yanıp söner.
      Listedeki bir maddeye tıklanınca da sayfa ekran görüntüsüne kayar ve
      o numara bir kez ışıldar.
   3. Bir ekran görüntüsüne tıklanınca büyük hâli açılır.
   4. Gizli sürpriz (uygulamadaki gibi): "Superstarn Notes" yazısına hızlı
      hızlı 7 kez tıklanınca harfler parçalanıp ekrana saçılır; parçalara
      hızlı hızlı 7 kez tıklanınca yerlerine döner.
   ========================================================================== */

(() => {
  'use strict';

  const SHOTS = 'assets/apps/superstarn-notes/';
  const CLICKS = 7; // DÜZENLE: patlatmak ve toplamak için kaç tıklama gerekir
  const CLICK_GAP = 400; // DÜZENLE: ms; iki tıklama arası bundan uzunsa sayım baştan başlar (uygulamada 350)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const t = (key, fallback) => (window.siteI18n ? window.siteI18n.t(key) : fallback);


  /* ------------------------------------------------------------ 1. temalar */

  const themeButtons = [...document.querySelectorAll('.sn-theme')];
  const viewButtons = [...document.querySelectorAll('.sn-view')];
  const themeShot = document.querySelector('[data-theme-shot]');
  const THEME_NAMES = {
    siyah: 'snThemeSiyah', gri: 'snThemeGri', beyaz: 'snThemeBeyaz', mor: 'snThemeMor', pembe: 'snThemePembe',
    'toz-pembe': 'snThemeTozPembe', mavi: 'snThemeMavi', yesil: 'snThemeYesil', vip: 'snThemeVip', yok: 'snThemeYok',
  };
  const VIEW_NAMES = { menu: 'mainMenu', planner: 'snPlanner', notes: 'snNotes', simple: 'snTabSimple' };
  const pressed = themeButtons.find((b) => b.getAttribute('aria-pressed') === 'true');
  let theme = pressed ? pressed.dataset.theme : 'mavi';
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

  function setTheme(id) {
    theme = id; // yalnızca ekran görüntüsü değişir, sayfanın teması aynı kalır
    for (const b of themeButtons) b.setAttribute('aria-pressed', String(b.dataset.theme === id));
    showThemeShot();
  }

  function setView(id) {
    view = id;
    for (const b of viewButtons) b.setAttribute('aria-pressed', String(b.dataset.view === id));
    showThemeShot();
  }

  for (const b of themeButtons) b.addEventListener('click', () => setTheme(b.dataset.theme));
  for (const b of viewButtons) b.addEventListener('click', () => setView(b.dataset.view));
  if (themeShot) themeShot.addEventListener('load', () => themeShot.classList.remove('is-loading'));
  document.addEventListener('sitelanguagechange', showThemeShot);
  setTheme(theme);


  /* ------------------------------------------- 2. ekran görüntüsündeki numaralar */

  // Aynı data-hs-group değerini taşıyan resim (numaralar) ve liste birbirine bağlıdır.
  for (const list of document.querySelectorAll('.sn-legend[data-hs-group]')) {
    const group = list.dataset.hsGroup;
    const frame = document.querySelector(`.sn-frame[data-hs-group="${group}"]`);
    if (!frame) continue;
    const markers = [...frame.querySelectorAll('.sn-hs')];
    const items = [...list.querySelectorAll('li[data-hs]')];
    const itemFor = (n) => items.find((li) => li.dataset.hs === n);
    const light = (n, on) => {
      for (const el of [...markers, ...items]) if (el.dataset.hs === n) el.classList.toggle('is-active', on);
    };
    for (const item of items) item.id = `sn-${group}-${item.dataset.hs}`;
    for (const el of [...markers, ...items]) {
      el.addEventListener('pointerenter', () => light(el.dataset.hs, true));
      el.addEventListener('pointerleave', () => light(el.dataset.hs, false));
    }
    for (const marker of markers) {
      const item = itemFor(marker.dataset.hs);
      if (!item) continue;
      marker.setAttribute('aria-describedby', item.id); // ekran okuyucu numarayla birlikte açıklamayı da okur
      marker.addEventListener('focus', () => light(marker.dataset.hs, true));
      marker.addEventListener('blur', () => light(marker.dataset.hs, false));
      marker.addEventListener('click', () => { // açıklamaya kay ve yanıp sönsün
        item.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
        item.classList.remove('is-flash');
        void item.offsetWidth; // animasyon baştan başlasın
        item.classList.add('is-flash');
      });
    }
    for (const item of items) {
      const marker = markers.find((m) => m.dataset.hs === item.dataset.hs);
      if (!marker) continue;
      // madde bir düğmenin içine alınır: klavyeyle de seçilebilsin (numara dairesi dışarıda kalır)
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sn-legend-btn';
      button.append(...item.childNodes);
      item.append(button);
      item.addEventListener('click', () => showMarker(frame, marker));
      item.addEventListener('animationend', () => item.classList.remove('is-flash'));
      marker.addEventListener('animationend', () => marker.classList.remove('is-flash'));
    }
  }

  /** Sayfayı ekran görüntüsüne kaydırır (sığıyorsa ortalar), sonra numarayı bir kez ışıldatır. */
  function showMarker(frame, marker) {
    const vh = window.innerHeight;
    const box = frame.getBoundingClientRect();
    const target = box.height + 140 <= vh
      ? window.scrollY + box.top - Math.max(90, (vh - box.height) / 2) // resim ekranın ortasında
      : window.scrollY + marker.getBoundingClientRect().top - vh / 2; // resim uzunsa numara ortada
    const glow = () => {
      marker.classList.remove('is-flash');
      void marker.offsetWidth; // animasyon baştan başlasın
      marker.classList.add('is-flash');
    };
    const top = Math.max(0, Math.round(target));
    if (Math.abs(top - window.scrollY) < 4) {
      glow();
      return;
    }
    let done = false;
    const once = () => {
      if (done) return;
      done = true;
      window.removeEventListener('scrollend', once);
      glow();
    };
    window.addEventListener('scrollend', once);
    window.setTimeout(once, reduceMotion.matches ? 0 : 1100); // scrollend olmayan tarayıcılar için
    window.scrollTo({ top, behavior: reduceMotion.matches ? 'instant' : 'smooth' });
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

  // Uygulamadaki gibi: tıklanan harf zıplar; 7 tıklamada her harf 2-3 parçaya ayrılıp ekrana
  // savrulur ve orada süzülür; parçalara 7 tıklamada yerlerine döner, harfler sırayla zıplar.
  const logo = document.querySelector('[data-sn-logo]');
  const art = logo && logo.querySelector('.sn-logo-art');
  if (!art) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const defs = logo.querySelector('defs');
  const glyphs = [...art.querySelectorAll('.sn-glyph')];
  let state = 'intact'; // intact: bütün, broken: dağınık, returning: yerine dönüyor
  let clicks = 0;
  let lastClick = 0;

  /** Tıklamayı sayar (yalnızca hızlı tıklamalar); 7'ye ulaşınca true. */
  function count() {
    const now = performance.now();
    clicks = now - lastClick <= CLICK_GAP ? clicks + 1 : 1;
    lastClick = now;
    if (clicks < CLICKS) return false;
    clicks = 0;
    return true;
  }
  let pieces = [];

  const svgEl = (name, attrs) => {
    const el = document.createElementNS(SVG_NS, name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    return el;
  };

  function bounce(el, cls) {
    el.classList.remove(cls);
    void el.getBoundingClientRect(); // animasyon baştan başlasın
    el.classList.add(cls);
  }

  function hop(glyph, delay = 0) {
    const body = glyph.querySelector('.sn-g-body');
    body.style.setProperty('--hop-delay', `${delay}s`);
    bounce(body, 'is-hop');
  }

  /** Harfin kutusunu ortasına yakın bir noktadan çıkan 2 ya da 3 kırık çizgiyle parçalara böler. */
  function split(box) {
    const count = Math.random() < 0.55 ? 3 : 2;
    const cx = box.x + box.width * (0.4 + Math.random() * 0.2);
    const cy = box.y + box.height * (0.4 + Math.random() * 0.2);
    const start = Math.random() * Math.PI * 2;
    const angles = Array.from({ length: count }, (_, i) => start + (i * Math.PI * 2) / count + (Math.random() - 0.5) * 0.6);
    const edge = (a) => { // açının kutunun kenarına değdiği nokta
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const tx = dx > 0 ? (box.x + box.width - cx) / dx : dx < 0 ? (box.x - cx) / dx : Infinity;
      const ty = dy > 0 ? (box.y + box.height - cy) / dy : dy < 0 ? (box.y - cy) / dy : Infinity;
      const t = Math.min(tx, ty);
      return [cx + dx * t, cy + dy * t];
    };
    const kink = (p) => { // çatlak düz olmasın: ortasında küçük bir kırık
      const mx = (cx + p[0]) / 2;
      const my = (cy + p[1]) / 2;
      const len = Math.hypot(p[0] - cx, p[1] - cy);
      const off = (Math.random() - 0.5) * 0.3 * len;
      return [mx - ((p[1] - cy) / len) * off, my + ((p[0] - cx) / len) * off];
    };
    const corners = [[box.x, box.y], [box.x + box.width, box.y], [box.x + box.width, box.y + box.height], [box.x, box.y + box.height]]
      .map((p) => ({ p, a: Math.atan2(p[1] - cy, p[0] - cx) }));
    const norm = (a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const rays = angles.map((a) => { const p = edge(a); return { a: norm(a), p, k: kink(p) }; }).sort((u, v) => u.a - v.a);
    return rays.map((ray, i) => {
      const next = rays[(i + 1) % rays.length];
      const span = norm(next.a - ray.a) || Math.PI * 2;
      const between = corners
        .map((c) => ({ p: c.p, d: norm(c.a - ray.a) }))
        .filter((c) => c.d > 0 && c.d < span)
        .sort((u, v) => u.d - v.d)
        .map((c) => c.p);
      return [[cx, cy], ray.k, ray.p, ...between, next.p, next.k];
    });
  }

  /** Küçük yıldızlar yazının ortasından dışarı saçılır. */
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
    state = 'broken';
    clicks = 0;
    logo.classList.add('is-exploded');
    sparks();
    const ctm = art.getScreenCTM();
    if (!ctm) return;
    const inv = ctm.inverse();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    let n = 0;
    for (const glyph of glyphs) {
      const b = glyph.querySelector('.sn-g-body').getBBox();
      const box = { x: b.x - 4, y: b.y - 4, width: b.width + 8, height: b.height + 8 };
      for (const poly of split(box)) {
        const id = `sn-cut-${n++}`;
        const clip = svgEl('clipPath', { id, clipPathUnits: 'userSpaceOnUse' });
        clip.append(svgEl('polygon', { points: poly.map((p) => p.join(',')).join(' ') }));
        defs.append(clip);
        const piece = svgEl('g', { class: 'sn-piece', 'clip-path': `url(#${id})` });
        const float = svgEl('g', { class: 'sn-piece-float' });
        float.style.setProperty('--float-delay', `${-Math.random() * 3.4}s`);
        for (const child of glyph.children) float.append(child.cloneNode(true));
        piece.append(float);
        art.append(piece);
        // parçanın ortası ekranın görünen kısmında rastgele bir yere savrulur (tıklanabilsin)
        const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
        const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
        const at = new DOMPoint(cx, cy).matrixTransform(ctm);
        const dx = vw * (0.06 + Math.random() * 0.88) - at.x;
        const dy = vh * (0.14 + Math.random() * 0.72) - at.y;
        const turn = (Math.random() - 0.5) * 300;
        pieces.push({ piece, float, x: inv.a * dx + inv.c * dy, y: inv.b * dx + inv.d * dy, turn });
      }
      glyph.style.visibility = 'hidden';
    }
    requestAnimationFrame(() => requestAnimationFrame(() => { // önce yerlerinde çizilsinler, sonra savrulsunlar
      for (const p of pieces) p.piece.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.turn}deg)`;
    }));
  }

  function assemble() {
    state = 'returning';
    clicks = 0;
    for (const p of pieces) {
      p.piece.classList.add('is-returning');
      p.piece.style.transform = '';
    }
    window.setTimeout(() => {
      for (const p of pieces) p.piece.remove();
      pieces = [];
      defs.replaceChildren();
      logo.classList.remove('is-exploded');
      glyphs.forEach((glyph, i) => {
        glyph.style.visibility = '';
        hop(glyph, 0.05 * i); // birleşince harfler sırayla bir kez zıplar
      });
      state = 'intact';
    }, reduceMotion.matches ? 0 : 950);
  }

  logo.addEventListener('click', (event) => {
    if (state === 'intact') {
      const glyph = event.target.closest('.sn-glyph');
      if (!glyph) return; // yalnızca harflerin üstüne tıklamak sayılır
      if (count()) explode();
      else hop(glyph);
    } else if (state === 'broken') {
      const piece = event.target.closest('.sn-piece');
      if (!piece) return;
      bounce(piece.querySelector('.sn-piece-float'), 'is-hit');
      if (count()) assemble();
    }
  });
})();
