/* ==========================================================================
   Superstarn Notes sayfası: etkileşimler
   --------------------------------------------------------------------------
   1. Temalar: bir tema seçilince yalnızca alttaki ekran görüntüsü o temaya
      geçer; sayfanın kendi renkleri ve arka planı değişmez.
   2. Ekran görüntüsündeki numaralar: üzerine gelince (klavyeyle seçilince,
      telefonda dokununca) numara ve açıklaması küçük bir kartta açılır.
   3. Bir ekran görüntüsüne tıklanınca büyük hâli açılır.
   4. Ekran ekran kaydırma: geniş ekranda fare tekerleği her seferinde bir
      sonraki ya da önceki ekrana kaydırır; ekranların altındaki ve üstündeki
      oklar da aynı işi görür.
   5. Gizli sürpriz (uygulamadaki gibi): "Superstarn Notes" yazısına hızlı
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

  // Açıklamalar, resimle aynı data-hs-group'u taşıyan gizli listede (.sn-tips; çevirileri
  // i18n.js yapar). Kart numaranın üstünde açılır; yer yoksa altında. Resmin dışına taşmaz.
  for (const frame of document.querySelectorAll('.sn-frame[data-hs-group]')) {
    const group = frame.dataset.hsGroup;
    const list = document.querySelector(`.sn-tips[data-hs-group="${group}"]`);
    if (!list) continue;
    const tip = document.createElement('div');
    tip.className = 'sn-tip';
    tip.setAttribute('aria-hidden', 'true'); // ekran okuyucu aynı açıklamayı aria-describedby ile okur
    const tipNumber = document.createElement('span');
    tipNumber.className = 'sn-tip-num';
    const tipText = document.createElement('span');
    tipText.className = 'sn-tip-text';
    tip.append(tipNumber, tipText);
    frame.append(tip);
    let current = null;

    const hide = () => {
      if (current) current.classList.remove('is-active');
      current = null;
      tip.classList.remove('is-shown');
    };
    const show = (marker) => {
      const item = list.querySelector(`li[data-hs="${marker.dataset.hs}"]`);
      if (!item) return;
      if (current && current !== marker) current.classList.remove('is-active');
      current = marker;
      marker.classList.add('is-active');
      tipNumber.textContent = marker.dataset.hs;
      tipText.textContent = item.textContent.trim();
      // yer, numaranın büyüme animasyonundan bağımsız ölçülür (offset değerleri büyümeyi saymaz):
      // böylece üzerine gelince ya da tıklayınca kart hep aynı yerde durur
      const half = (marker.offsetHeight / 2) * 1.3; // seçili numaranın büyümüş hâlinin yarısı
      const mx = marker.offsetLeft + marker.offsetWidth / 2;
      const my = marker.offsetTop + marker.offsetHeight / 2;
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const left = Math.min(Math.max(mx - w / 2, 8), frame.clientWidth - w - 8);
      const above = my - half - h - 10;
      const below = above < 6;
      tip.style.left = `${left}px`;
      tip.style.top = `${below ? my + half + 10 : above}px`;
      tip.style.setProperty('--arrow', `${mx - left}px`);
      tip.classList.toggle('is-below', below);
      tip.classList.add('is-shown');
    };

    for (const marker of frame.querySelectorAll('.sn-hs')) {
      const item = list.querySelector(`li[data-hs="${marker.dataset.hs}"]`);
      if (item) {
        item.id = `sn-${group}-${marker.dataset.hs}`;
        marker.setAttribute('aria-describedby', item.id);
      }
      marker.addEventListener('pointerenter', () => show(marker));
      marker.addEventListener('pointerleave', (event) => {
        if (event.pointerType === 'mouse' && document.activeElement !== marker) hide();
      });
      marker.addEventListener('focus', () => show(marker));
      marker.addEventListener('blur', hide);
      marker.addEventListener('click', () => show(marker));
    }
    document.addEventListener('pointerdown', (event) => {
      if (current && !event.target.closest('.sn-hs')) hide();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') hide();
    });
    document.addEventListener('sitelanguagechange', hide);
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


  /* ------------------------------------------------------- 4. ekran ekran kaydırma */

  // Geniş ekranda fareyle: her tekerlek hareketi bir sonraki ya da önceki ekrana kaydırır (bir
  // hareket = bir ekran). Ok tuşları, Page Up/Down, boşluk, Home/End de aynı işi görür. Bir ekran
  // pencereye sığmıyorsa (kısa pencere) o ekranın içinde de adım adım iner. Telefonda ve dokunmatik
  // ekranda sayfa normal kayar.
  const screens = [...document.querySelectorAll('.sn-screen')];
  const paging = window.matchMedia('(min-width: 900px) and (min-height: 560px) and (hover: hover) and (pointer: fine)');
  const PAGE_MS = 800; // DÜZENLE: bir ekrandan ötekine geçiş süresi (ms)
  const WHEEL_PAUSE = 160; // ms: tekerlek bu kadar durursa yeni bir hareket sayılır
  let stops = [];
  let animating = false;
  let lastWheel = 0;

  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
  const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
  const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;
  const blocked = () => Boolean(document.querySelector('dialog[open]'));

  /** Durulacak yerler: her ekranın başı; pencereden uzun ekranlarda ara duraklar da. */
  function measure() {
    const vh = window.innerHeight;
    const limit = maxScroll();
    const list = [];
    for (const screen of screens) {
      const top = topOf(screen);
      const bottom = top + screen.offsetHeight;
      list.push(top);
      if (bottom - top <= vh + 40) continue; // birkaç piksel taşma için ara durak gerekmez
      for (let y = top + vh * 0.8; y < bottom - vh; y += vh * 0.8) list.push(y);
      list.push(bottom - vh);
    }
    stops = [...new Set(list.map((y) => Math.round(Math.min(Math.max(y, 0), limit))))].sort((a, b) => a - b);
  }

  function scrollToY(target) {
    const from = window.scrollY;
    const distance = target - from;
    if (Math.abs(distance) < 2) return;
    if (reduceMotion.matches) {
      window.scrollTo({ top: target, behavior: 'instant' });
      return;
    }
    animating = true;
    const start = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - start) / PAGE_MS);
      window.scrollTo({ top: from + distance * ease(k), behavior: 'instant' });
      if (k < 1) requestAnimationFrame(step);
      else animating = false;
    };
    requestAnimationFrame(step);
  }

  function go(direction) {
    measure();
    const y = window.scrollY;
    const target = direction > 0 ? stops.find((s) => s > y + 2) : [...stops].reverse().find((s) => s < y - 2);
    if (target !== undefined) scrollToY(target);
  }

  window.addEventListener('wheel', (event) => {
    if (!paging.matches || event.ctrlKey || blocked()) return;
    if (Math.abs(event.deltaY) < Math.abs(event.deltaX)) return; // yana kaydırma tarayıcıda kalsın
    if (event.target.closest && event.target.closest('.lang')) return; // dil listesi kendi içinde kayar
    event.preventDefault();
    const now = performance.now();
    const fresh = now - lastWheel > WHEEL_PAUSE; // dokunmatik yüzeyin süzülmesi tek hareket sayılır
    lastWheel = now;
    if (animating || !fresh || Math.abs(event.deltaY) < 1) return;
    go(Math.sign(event.deltaY));
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (!paging.matches || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || blocked()) return;
    if (event.target.closest('input, textarea, select, [contenteditable], .lang')) return;
    let direction = 0;
    if (event.key === 'ArrowDown' || event.key === 'PageDown') direction = 1;
    else if (event.key === 'ArrowUp' || event.key === 'PageUp') direction = -1;
    else if (event.key === ' ' && !event.target.closest('button, a')) direction = event.shiftKey ? -1 : 1;
    else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      if (!animating) scrollToY(event.key === 'Home' ? 0 : maxScroll());
      return;
    }
    if (!direction) return;
    event.preventDefault();
    if (!animating) go(direction);
  });

  // Girişteki daireler (#planlayici...) ilgili ekrana; her ekranın altındaki ok bir sonrakine,
  // üstündeki ok bir öncekine aynı yumuşaklıkta kaydırır
  document.addEventListener('click', (event) => {
    const arrow = event.target.closest('[data-sn-next], [data-sn-prev]');
    const link = event.target.closest('a[href^="#"]');
    if (!arrow && !(link && paging.matches)) return;
    const step = arrow && arrow.hasAttribute('data-sn-prev') ? -1 : 1;
    const target = arrow
      ? screens[screens.indexOf(arrow.closest('.sn-screen')) + step]
      : document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));
    if (!target) return;
    event.preventDefault();
    if (paging.matches) scrollToY(Math.min(topOf(target), maxScroll()));
    else target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });

  // Pencere boyutu değişince en yakın durağa oturur
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!paging.matches || animating) return;
      measure();
      const y = window.scrollY;
      const best = stops.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a), 0);
      window.scrollTo({ top: best, behavior: 'instant' });
    }, 200);
  });


  /* ------------------------------------------------------------ 5. gizli sürpriz */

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
