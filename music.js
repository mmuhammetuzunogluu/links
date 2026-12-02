/* ==========================================================================
   Arka plan müziği
   --------------------------------------------------------------------------
   Her sayfa kendi müziğini <body data-music="assets/audio/....mp3"> ile seçer.
   - Sol üstte ses düğmesi ve ses ayarı: ziyaretçi müziği kısabilir ya da kapatabilir.
     Ayar sayfalar arasında (ve sonraki ziyaretlerde) hatırlanır.
   - Varsayılan ses düşüktür; müzik bitince baştan başlar.
   - Site içinde başka sayfaya geçerken müzik yavaşça kısılır, yeni sayfada yavaşça açılır.
   - Tarayıcılar sesli müziğin kendiliğinden başlamasına çoğu zaman izin vermez; o zaman
     müzik ziyaretçinin sayfaya ilk dokunuşunda / tıklamasında başlar.
   - Ziyaretçi başka sekmeye geçince (ör. YouTube linkini açınca) müzik durur, dönünce devam eder.
   ========================================================================== */

(() => {
  'use strict';

  /* DÜZENLE: ayarlar ---------------------------------------------------------- */
  const SETTINGS = {
    defaultVolume: 0.5,    // ses ayarının ilk konumu, 0–1 (gerçek ses bunun karesi: 0.5 → %25)
    fadeInSeconds: 1.8,    // sayfa açılınca müziğin yavaşça yükselme süresi
    fadeOutSeconds: 0.6,   // başka sayfaya geçerken kısılma süresi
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
  let level = 0;            // şu an duyulan ses seviyesi (0–1)
  let context = null;       // Web Audio (varsa)
  let gain = null;
  let rampFrame = 0;
  let resumeWhenVisible = false;

  const audio = new Audio(source);
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;

  const targetLevel = () => (muted ? 0 : volume * volume);
  const isPlaying = () => !audio.paused;


  /* ------------------------------------------------------------ ses seviyesi */

  function setLevel(value) {
    level = value;
    if (gain) gain.gain.value = value;
    else audio.volume = value;
  }

  /** Sesi yavaşça istenen seviyeye götürür. */
  function rampTo(target, seconds) {
    cancelAnimationFrame(rampFrame);
    const from = level;
    const start = performance.now();
    const duration = seconds * 1000;
    return new Promise((resolve) => {
      const step = (now) => {
        const k = duration > 0 ? Math.min(1, (now - start) / duration) : 1;
        setLevel(from + (target - from) * k);
        if (k < 1) rampFrame = requestAnimationFrame(step);
        else resolve();
      };
      rampFrame = requestAnimationFrame(step);
      setTimeout(resolve, duration + 150); // sekme gizlenirse de beklemede kalmasın
    });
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
      gain = ctx.createGain();
      gain.gain.value = level;
      ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);
      audio.volume = 1;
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
        rampTo(targetLevel(), SETTINGS.fadeInSeconds);
      },
      () => {
        setState('waiting');
        waitForGesture();
      },
    );
  }

  function stopSoftly(seconds) {
    return rampTo(0, seconds).then(() => {
      if (muted) audio.pause();
    });
  }

  /** Site içinde, aynı sekmede başka bir sayfaya giden link mi? */
  function internalLink(target) {
    const link = target && target.closest ? target.closest('a[href]') : null;
    if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return null;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return null;
    if (url.pathname === window.location.pathname && url.hash) return null;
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
    if (internalLink(event.target)) return; // zaten başka sayfaya geçiliyor; müziği o sayfa başlatır
    stopWaiting();
    connectWebAudio(true);
    play();
  }


  /* ------------------------------------------------------------ ses ayarı */

  const control = document.createElement('div');
  control.className = 'sound';
  control.setAttribute('role', 'group');
  control.setAttribute('aria-label', 'Müzik');
  control.innerHTML = `
    <button class="sound-toggle" type="button">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5v5h3.6l4.9 4V5.5L7.6 9.5H4z" fill="currentColor"/>
        <path class="sound-waves" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        <path class="sound-off" d="M16.5 9.5l5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      </svg>
    </button>
    <input class="sound-volume" type="range" min="0" max="100" step="1" aria-label="Müzik sesi">`;
  const toggle = control.querySelector('.sound-toggle');
  const slider = control.querySelector('.sound-volume');

  let bar = document.querySelector('.top-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'top-bar';
    document.body.prepend(bar);
  }
  bar.prepend(control);

  function setState(state) {
    control.dataset.state = muted ? 'muted' : state;
    const label = muted ? 'Müziği aç' : state === 'waiting' ? 'Müziği başlat' : 'Müziği kapat';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.setAttribute('aria-pressed', String(muted));
  }

  function showVolume() {
    slider.value = String(Math.round(volume * 100));
    slider.style.setProperty('--fill', `${slider.value}%`);
    slider.setAttribute('aria-valuetext', `%${slider.value}`);
  }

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
      stopSoftly(0.35);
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
      rampTo(targetLevel(), 0.5);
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
      rampTo(targetLevel(), 0.12);
    } else if (!muted && volume > 0) {
      stopWaiting();
      connectWebAudio(true);
      play();
    }
  });


  /* ------------------------------------------------ sayfa geçişleri ve sekmeler */

  // Site içi linke tıklanınca: önce müzik yavaşça kısılır, sonra sayfa değişir.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = internalLink(event.target);
    if (!link || !isPlaying() || level < 0.001) return;
    event.preventDefault();
    rampTo(0, SETTINGS.fadeOutSeconds).then(() => {
      window.location.href = link.href;
    });
  });

  // Başka sekmeye geçilince dur, geri gelince yavaşça devam et.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (isPlaying()) {
        resumeWhenVisible = true;
        cancelAnimationFrame(rampFrame);
        setLevel(0);
        audio.pause();
      }
    } else if (resumeWhenVisible) {
      resumeWhenVisible = false;
      play();
    }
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
