/* ==========================================================================
   Link sayfaları: etkileşimler
   --------------------------------------------------------------------------
   Sayfalar JavaScript olmadan da çalışır. Bu dosya yalnızca şunları ekler:
     1. Başka sitelere giden linkler yeni sekmede açılır (ekran okuyuculara da söylenir).
     2. Sayfa açılırken yazılar ve kartlar sırayla belirir.
     3. iPhone ve iPad'de dokununca kart tepki verir.
   Hareketli arka planlar backgrounds.js dosyasındadır.
   ========================================================================== */

(() => {
  'use strict';

  /* DÜZENLE: özellikleri aç / kapat --------------------------------------- */
  const SETTINGS = {
    openExternalLinksInNewTab: true,
    entranceAnimation: true, // "hareketi azalt" açık olan ziyaretçilerde zaten çalışmaz
  };

  const NEW_TAB_HINT = ' (yeni sekmede açılır)';
  // Logolar bilerek yok: sayfa geçişinde ana menüden kayarak gelirler.
  const ANIMATED_ITEMS = '.back-link, .contact-link, .profile-name, .profile-bio, .section-title, .link-list > li, .brand-name, .screen-title, .screen-note';

  /** Başka sitelere giden linkler yeni sekmede açılır; site içi linkler aynı sekmede kalır. */
  function openExternalLinksInNewTab() {
    for (const link of document.querySelectorAll('a[href]')) {
      const isWebLink = link.protocol === 'http:' || link.protocol === 'https:';
      if (!isWebLink || link.host === window.location.host) continue;

      link.target = '_blank';
      link.relList.add('noopener'); // varsa diğer rel değerlerini korur

      const hint = document.createElement('span');
      hint.className = 'visually-hidden';
      hint.dataset.i18n = 'newTab'; // dil değişince i18n.js bunu da çevirir
      hint.textContent = window.siteI18n ? window.siteI18n.t('newTab') : NEW_TAB_HINT;
      link.append(hint);
    }
  }

  /** Yazıları ve kartları sırayla, hafifçe yukarı kayarak gösterir. */
  function playEntranceAnimation() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof Element.prototype.animate !== 'function') return;

    document.querySelectorAll(ANIMATED_ITEMS).forEach((item, index) => {
      item.animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 500,
          delay: Math.min(index, 12) * 40, // uzun sayfalarda fazla beklemesin
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        },
      );
    });
  }

  function init() {
    if (SETTINGS.openExternalLinksInNewTab) openExternalLinksInNewTab();
    if (SETTINGS.entranceAnimation) playEntranceAnimation();

    // iOS Safari, dokunma tepkisini (:active) yalnızca bir dokunma dinleyicisi varsa gösterir.
    document.addEventListener('touchstart', () => {}, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
