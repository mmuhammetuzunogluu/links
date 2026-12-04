/* ==========================================================================
   Arka plan müziği
   --------------------------------------------------------------------------
   Her sayfa kendi müziğini <body data-music="assets/audio/....mp3"> ile seçer.
   - Sol üstte ses düğmesi ve ses ayarı: ziyaretçi müziği kısabilir ya da kapatabilir.
     Ayar sayfalar arasında (ve sonraki ziyaretlerde) hatırlanır.
   - Varsayılan ses düşüktür; müzik bitince baştan başlar.
   - Site içinde başka sayfaya geçerken müzik yavaşça kısılır, yeni sayfada yavaşça açılır.
   - Ziyaretçi başka sekmeye geçince müzik durmaz, yumuşakça kısılır; dönünce eski
     seviyesine yumuşakça çıkar.
   - Tarayıcılar sesli müziğin kendiliğinden başlamasına çoğu zaman izin vermez; o zaman
     müzik ziyaretçinin sayfaya ilk dokunuşunda / tıklamasında başlar.
   ========================================================================== */

(() => {
  'use strict';

  /* DÜZENLE: ayarlar ---------------------------------------------------------- */
  const SETTINGS = {
    defaultVolume: 0.5,      // ses ayarının ilk konumu, 0–1 (gerçek ses bunun karesi: 0.5 → %25)
    backgroundVolume: 0.4,   // başka sekmedeyken ses bu orana iner (0.4 = %40'ı)
    fadeInSeconds: 1.2,      // müziğin açılırken yükselme süresi
    fadeOutSeconds: 0.6,     // başka sayfaya geçerken kısılma süresi
    tabFadeSeconds: 1.2,     // sekme değişince kısılma / geri açılma süresi
  };

  const source = document.body.dataset.music;
  if (!source) return;

  const KEY_VOLUME = 'music-volume';
  const KEY_MUTED = 'music-muted';
  const GESTURES = ['pointerdown', 'touchend', 'click', 'keydown'];
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  // iPhone'da audio.volume değiştirilemez, bu yüzden ses Web Audio ile ayarlanır. Sayfa
  // dosyadan (file://) açıldığında tarayıcılar buna izin vermez; orada audio.volume kullanılır.
  const canUseWebAudio = Boolean(AudioCtx) && /^https?:$/.test(window.location.protocol);

  const store = {
    get(key) {
      try { return window.localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, value); } catch { /* gizli sekme vb. */ }
    },
  };

  const savedVolume = parseFloat(store.get(KEY_VOLUME));
  let volume = Number.isFinite(savedVolume) ? Math.min(1, Math.max(0, savedVolume)) : SETTINGS.defaultVolume;
  let muted = store.get(KEY_MUTED) === '1';
  let context = null;       // Web Audio (varsa)
  let gain = null;
  let fadeTimer = 0;

  const audio = new Audio(source);
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;

  const isPlaying = () => !audio.paused;
  /** Duyulması gereken seviye: kapalıysa 0, başka sekmedeyse kısık. */
  const targetLevel = () => (muted ? 0 : volume * volume * (document.hidden ? SETTINGS.backgroundVolume : 1));
  const currentLevel = () => (gain ? gain.gain.value : audio.volume);


  /* ------------------------------------------------------------ ses seviyesi */

  function setLevel(value) {
    clearInterval(fadeTimer);
    if (gain) {
      gain.gain.cancelScheduledValues(gain.context.currentTime);
      gain.gain.value = value;
    } else {
      audio.volume = value;
    }
  }

  /** Sesi yumuşakça hedefe götürür: başta hızlı, sonda yavaş (arka plandaki sekmede de çalışır). */
  function fade(target, seconds) {
    clearInterval(fadeTimer);
    const tau = Math.max(0.02, seconds / 4);
    if (gain) {
      const now = gain.context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.setTargetAtTime(target, now, tau);
    } else {
      let last = performance.now();
      fadeTimer = setInterval(() => {
        const now = performance.now();
        const next = audio.volume + (target - audio.volume) * (1 - Math.exp(-(now - last) / 1000 / tau));
        last = now;
        audio.volume = Math.abs(next - target) < 0.002 ? target : next;
        if (audio.volume === target) clearInterval(fadeTimer);
      }, 40);
    }
    return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  }

  /** Web Audio'yu yalnızca tarayıcı izin verdiğinde kurar (dokunuş anında ya da müzik başladıktan sonra). */
  function connectWebAudio(duringGesture) {
    if (gain || !canUseWebAudio) return;
    try {
      const ctx = new AudioCtx();
      if (ctx.state !== 'running') {
        if (!duringGesture) {
          ctx.close();
          return;
        }
        ctx.resume().catch(() => {});
      }
      const node = ctx.createGain();
      node.gain.value = audio.volume;
      ctx.createMediaElementSource(audio).connect(node).connect(ctx.destination);
      audio.volume = 1;
      clearInterval(fadeTimer);
      gain = node;
      context = ctx;
    } catch {
      gain = null;
    }
  }


  /* ---------------------------------------------------------------- çalma */

  function play() {
    if (muted) return;
    if (context && context.state !== 'running') context.resume().catch(() => {});
    let attempt;
    try {
      attempt = audio.play();
    } catch (error) {
      attempt = Promise.reject(error);
    }
    Promise.resolve(attempt).then(
      () => {
        connectWebAudio(false);
        setState('playing');
        fade(targetLevel(), SETTINGS.fadeInSeconds);
      },
      () => {
        setState('waiting');
        waitForGesture();
      },
    );
  }

  /** Site içinde, aynı sekmede başka bir sayfaya giden link mi? (Aynı sayfadaki #bölüm linkleri sayılmaz.) */
  function internalLink(target) {
    const link = target && target.closest ? target.closest('a[href]') : null;
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return null;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return null;
    if (url.pathname === window.location.pathname) return null;
    return link;
  }

  function waitForGesture() {
    for (const type of GESTURES) document.addEventListener(type, onGesture, { capture: true, passive: true });
  }

  function stopWaiting() {
    for (const type of GESTURES) document.removeEventListener(type, onGesture, { capture: true });
  }

  /** Ziyaretçinin ilk dokunuşu / tıklaması: müziği başlat. */
  function onGesture(event) {
    if (muted || isPlaying()) {
      stopWaiting();
      return;
    }
    if (event.target.closest && event.target.closest('.sound')) return; // ses düğmesi kendi işini yapar
    if (internalLink(event.target)) return; // başka sayfaya geçiliyor; müziği o sayfa başlatır
    stopWaiting();
    connectWebAudio(true);
    play();
  }


  /* ------------------------------------------------------------ ses ayarı */

  // Yazılar seçilen dilde (i18n.js); o dosya yoksa Türkçe kalır.
  const text = (key, fallback, params) => (window.siteI18n ? window.siteI18n.t(key, params) : fallback);

  const control = document.createElement('div');
  control.className = 'sound';
  control.setAttribute('role', 'group');
  control.setAttribute('aria-label', text('music', 'Müzik'));
  control.innerHTML = `
    <button class="sound-toggle" type="button">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5v5h3.6l4.9 4V5.5L7.6 9.5H4z" fill="currentColor"/>
        <path class="sound-waves" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        <path class="sound-off" d="M16.5 9.5l5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      </svg>
    </button>
    <input class="sound-volume" type="range" min="0" max="100" step="1">`;
  const toggle = control.querySelector('.sound-toggle');
  const slider = control.querySelector('.sound-volume');
  slider.setAttribute('aria-label', text('musicVolume', 'Müzik sesi'));

  let bar = document.querySelector('.top-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'top-bar';
    document.body.prepend(bar);
  }
  bar.prepend(control);

  function setState(state) {
    control.dataset.state = muted ? 'muted' : state;
    const label = muted
      ? text('musicOn', 'Müziği aç')
      : state === 'waiting' ? text('musicStart', 'Müziği başlat') : text('musicOff', 'Müziği kapat');
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.setAttribute('aria-pressed', String(muted));
  }

  function showVolume() {
    slider.value = String(Math.round(volume * 100));
    slider.style.setProperty('--fill', `${slider.value}%`);
    slider.setAttribute('aria-valuetext', text('percent', `%${slider.value}`, { n: slider.value }));
  }

  // Dil değişince düğmenin ve ses çubuğunun yazıları da değişsin
  document.addEventListener('sitelanguagechange', () => {
    control.setAttribute('aria-label', text('music', 'Müzik'));
    slider.setAttribute('aria-label', text('musicVolume', 'Müzik sesi'));
    setState(control.dataset.state);
    showVolume();
  });

  toggle.addEventListener('click', () => {
    // Müzik henüz başlamadıysa düğme onu başlatır (kapatmaz).
    if (!muted && !isPlaying()) {
      stopWaiting();
      connectWebAudio(true);
      play();
      return;
    }
    muted = !muted;
    store.set(KEY_MUTED, muted ? '1' : '0');
    if (muted) {
      setState('muted');
      fade(0, 0.35).then(() => {
        if (muted) audio.pause();
      });
      return;
    }
    if (volume === 0) {
      volume = SETTINGS.defaultVolume;
      store.set(KEY_VOLUME, String(volume));
      showVolume();
    }
    stopWaiting();
    connectWebAudio(true);
    if (isPlaying()) {
      setState('playing');
      fade(targetLevel(), 0.5);
    } else {
      play();
    }
  });

  slider.addEventListener('input', () => {
    volume = Number(slider.value) / 100;
    store.set(KEY_VOLUME, String(volume));
    showVolume();
    if (muted && volume > 0) {
      muted = false;
      store.set(KEY_MUTED, '0');
    }
    if (isPlaying()) {
      setState('playing');
      fade(targetLevel(), 0.12);
    } else if (!muted && volume > 0) {
      stopWaiting();
      connectWebAudio(true);
      play();
    }
  });


  /* ------------------------------------------------ sayfa geçişleri ve sekmeler */

  // Site içinde başka sayfaya giden linke tıklanınca: önce müzik kısılır, sonra sayfa değişir.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = internalLink(event.target);
    if (!link || !isPlaying() || currentLevel() < 0.001) return;
    event.preventDefault();
    fade(0, SETTINGS.fadeOutSeconds).then(() => {
      window.location.href = link.href;
    });
  });

  // Başka sekmeye geçilince müzik yumuşakça kısılır (durmaz); geri gelince eski seviyesine döner.
  document.addEventListener('visibilitychange', () => {
    if (isPlaying() && !muted) fade(targetLevel(), SETTINGS.tabFadeSeconds);
  });

  // "Geri" tuşuyla bu sayfaya dönülünce müziği yeniden başlat.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && !muted && !isPlaying()) {
      setLevel(0);
      play();
    }
  });

  // Müzik dosyası bulunamazsa ses ayarını gösterme.
  audio.addEventListener('error', () => {
    control.hidden = true;
  });


  /* ---------------------------------------------------------------- başla */

  showVolume();
  setState(muted ? 'muted' : 'waiting');
  play();
})();
