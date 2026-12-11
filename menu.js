/* ==========================================================================
   Ana menü ekranları
   --------------------------------------------------------------------------
   Ana menü, "İçerik Ürettiğim Hesaplar", "Geliştirdiğim Uygulamalar" ve
   "Geliştirdiğim Oyunlar" aynı sayfadadır (index.html). Hangisinin görüneceğini
   adres çubuğundaki #... seçer (CSS :target), bu yüzden geçişte sayfa yenilenmez:
   arka plan ve müzik kesintisiz devam eder. Tarayıcının geri tuşu da çalışır.
   Bu dosya geçişe yumuşak bir animasyon ekler ve "Geri" düğmesini yönetir. Bir bölüm
   açılınca, oradaki dairelerin götürdüğü sayfaları önceden indirir: tıklanınca
   sayfa beklemeden açılır.
   ========================================================================== */

(() => {
  'use strict';

  const screens = document.querySelectorAll('.screen');
  if (!screens.length) return;

  const home = document.querySelector('.screen--home');
  const back = document.querySelector('[data-screen-back]');
  let baseTitle = document.title; // i18n.js seçilen dile çevirmiş olur
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Adresteki #...'dan okunur (sayfa ilk açılırken tarayıcı :target'ı henüz işaretlememiş olabilir)
  const activeScreen = () => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const screen = id && document.getElementById(id);
    return screen && screen.classList.contains('screen') ? screen : home;
  };

  // Önceden indirme. Dairenin data-prefetch'i: o sayfanın ayrıca ihtiyaç duyduğu dosyalar.
  const fetched = new Set();
  const saveData = navigator.connection && navigator.connection.saveData; // "veri tasarrufu" açıksa indirme
  function prefetch(url) {
    if (!url || saveData || fetched.has(url)) return;
    fetched.add(url);
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = url;
    document.head.append(link);
  }
  function prefetchPages(screen) {
    for (const a of screen.querySelectorAll('a.brand[href]')) {
      const href = a.getAttribute('href');
      if (href.startsWith('#') || /^[a-z]+:/i.test(href)) continue; // aynı sayfa ya da dış bağlantı
      prefetch(href);
      for (const file of (a.dataset.prefetch || '').split(/\s+/)) prefetch(file);
    }
  }

  function update(animate) {
    const screen = activeScreen();
    const isHome = screen === home;
    if (back) back.hidden = isHome;
    if (!isHome) prefetchPages(screen);
    // sekme başlığı: "Bölümün başlığı | Ad | Linkler" (başlık, bölümdeki çevrilmiş yazıdan alınır)
    const sectionTitle = isHome ? null : screen.querySelector('.screen-title');
    const titleText = sectionTitle ? sectionTitle.textContent.replace(/\s+/g, ' ').trim() : '';
    document.title = titleText ? `${titleText} | ${baseTitle}` : baseTitle;

    if (!animate) return;
    if (!reduceMotion.matches && typeof screen.animate === 'function') {
      screen.animate(
        [
          { opacity: 0, transform: 'scale(0.96)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 450, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
    // Ekran okuyucular yeni ekranı duysun
    const heading = screen.querySelector('h1, h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  window.addEventListener('hashchange', () => update(true));
  // dil değişince i18n.js <title>'ı yeni dildeki ana başlığa çevirir; bölüm adı yeniden eklenir
  document.addEventListener('sitelanguagechange', () => {
    baseTitle = document.title;
    update(false);
  });
  update(false);
})();
