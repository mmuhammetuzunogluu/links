/* ==========================================================================
   Personal Link Hub: interactions
   --------------------------------------------------------------------------
   The page is plain HTML and works without JavaScript. This file only adds:
     1. Links to other websites open in a new tab (and say so to screen readers).
     2. A short staggered fade-in when the page loads.
     3. Tap feedback on iPhone and iPad.
   ========================================================================== */

(() => {
  'use strict';

  /* EDIT: switch features on or off ---------------------------------------- */
  const SETTINGS = {
    openExternalLinksInNewTab: true,
    entranceAnimation: true, // always skipped when the visitor prefers reduced motion
  };

  const NEW_TAB_HINT = ' (opens in a new tab)';
  const ANIMATED_ITEMS = '.profile, .section-title, .link-list > li, .social-links';

  /** Open links to other websites in a new tab; mailto: and same-site links are left alone. */
  function openExternalLinksInNewTab() {
    for (const link of document.querySelectorAll('a[href]')) {
      const isWebLink = link.protocol === 'http:' || link.protocol === 'https:';
      if (!isWebLink || link.host === window.location.host) continue;

      link.target = '_blank';
      link.relList.add('noopener'); // keeps any existing rel values, e.g. rel="me"

      const hint = document.createElement('span');
      hint.className = 'visually-hidden';
      hint.textContent = NEW_TAB_HINT;
      link.append(hint);
    }
  }

  /** Fade the profile, titles, cards and social row in, one after another. */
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
          delay: Math.min(index, 12) * 40, // capped so long pages don't wait
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        },
      );
    });
  }

  function init() {
    if (SETTINGS.openExternalLinksInNewTab) openExternalLinksInNewTab();
    if (SETTINGS.entranceAnimation) playEntranceAnimation();

    // iOS Safari only applies :active styles (the tap feedback) when a touch listener exists.
    document.addEventListener('touchstart', () => {}, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
