/* ==========================================================================
   Hareketli arka planlar
   --------------------------------------------------------------------------
   <canvas class="scene" data-scene="..."> üzerine çizer:
     space  -> ana menü: çizgi film tarzı uzay (yıldızlar, gezegenler, kayan yıldız, UFO)
     merge  -> Satisfying Merge: oyundaki gibi düşen, yığılan ve birleşen meyveler
     nature -> Canlıların Evreninden: gece ormanı, ateş böcekleri, düşen yapraklar
     history -> Saltanat Defteri: gün batımında eski bir şehir, deniz, kalyon, martılar
     day    -> Çizerek Anlatıyorum: güneşli bir günde kasaba, yürüyen insanlar, iki uçurtma
               (defter yaprakları; üstlerindeki resimler sayfa açılınca kalemle çizilir)
     mystery -> The Framed Mysteries: loş bir odada delil panosu, kırmızı ipler, sallanan lamba;
               katilin etrafına durmadan çizilen halka, gelip panoyu inceleyen dedektiflerin gölgeleri
     notes  -> Superstarn Notes: uygulamanın uzay arka planı; renkleri sayfada seçilen temayı izler
   - Bu dosya olmasa da sayfalar çalışır (CSS düz bir renk geçişi gösterir).
   - Sekme arka plandayken durur; "hareketi azalt" açıksa sabit bir resim çizer.
   ========================================================================== */

(() => {
  'use strict';

  const canvas = document.querySelector('canvas.scene');
  const ctx = canvas && canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;

  /* DÜZENLE: genel ayarlar */
  const FPS = 30;              // yumuşak hareket için yeterli, pili yormaz
  const MAX_PIXEL_RATIO = 2;   // daha keskini fark edilmez ama işlemciyi yorar

  const TAU = Math.PI * 2;
  const OUTLINE = '#170f2e';   // çizgi film kontur rengi
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');


  /* ------------------------------------------------------------ yardımcılar */

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (list, random = Math.random) => list[Math.floor(random() * list.length)];
  const span = (random, min, max) => min + random() * (max - min);
  const easeOutBack = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
  const smooth = (x) => x * x * (3 - 2 * x); // 0..1 arası yumuşak geçiş

  /** Her ziyarette ve boyut değişiminde aynı "rastgele" yerleşim. */
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** İki #rrggbb rengini karıştırır (t = 0..1). */
  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const channel = (shift) => {
      const from = (pa >> shift) & 255;
      const to = (pb >> shift) & 255;
      return Math.round(from + (to - from) * t);
    };
    return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
  }

  /** Hiç değişmeyen parçaları bir kez, ekran dışı bir tuvale çizer. */
  function prerender(width, height, ratio, paint) {
    const image = document.createElement('canvas');
    image.width = Math.max(1, Math.ceil(width * ratio));
    image.height = Math.max(1, Math.ceil(height * ratio));
    const c = image.getContext('2d');
    c.scale(ratio, ratio);
    paint(c, width, height);
    return { image, width, height };
  }

  /** Yumuşak, yuvarlak ışık lekesi. rgb = "r, g, b" */
  function softGlow(c, x, y, radius, rgb, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  const glowSprite = (rgb) => prerender(64, 64, 1, (c) => softGlow(c, 32, 32, 32, rgb, 1));

  /** Çizgi film parıltısı: dört köşeli, içe kavisli yıldız. */
  function sparklePath(c, x, y, r) {
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y);
    c.quadraticCurveTo(x, y, x, y - r);
    c.closePath();
  }

  function drawSprite(c, sprite, x, y, width = sprite.width, height = sprite.height) {
    c.drawImage(sprite.image, x - width / 2, y - height / 2, width, height);
  }


  /* =================================================================== UZAY */

  function createSpace() {
    const STAR_COLORS = ['#ffffff', '#fff3c4', '#d6e6ff'];
    const TEAL = { base: '#3fd0c9', shade: 'rgba(10, 40, 60, 0.28)', highlight: 'rgba(255, 255, 255, 0.45)', crater: '#2fb0aa' };
    const LAVENDER = { base: '#c4b5ff', shade: 'rgba(40, 20, 80, 0.28)', highlight: 'rgba(255, 255, 255, 0.5)', crater: '#a796ef' };
    const UFO_LIGHTS = ['#ff5fa2', '#ffd23f', '#5fe3ff'];
    const glow = glowSprite('255, 255, 255');

    let w = 0;
    let h = 0;
    let backdrop = null;
    let stars = [];
    let sparkles = [];
    let planets = [];
    let ufo = null;
    let shots = [];
    let nextShot = 2.5;

    function resize(width, height, ratio) {
      w = width;
      h = height;
      const r = seeded(7);
      const big = Math.max(w, h);

      backdrop = prerender(w, h, ratio, (c) => {
        c.fillStyle = '#04050b';
        c.fillRect(0, 0, w, h);
        softGlow(c, w * 0.2, h * 0.25, big * 0.5, '105, 60, 190', 0.16);
        softGlow(c, w * 0.85, h * 0.8, big * 0.55, '30, 120, 200', 0.12);
        softGlow(c, w * 0.6, h * 0.05, big * 0.3, '200, 60, 160', 0.08);
      });

      stars = Array.from({ length: clamp(Math.round((w * h) / 2600), 90, 460) }, () => ({
        x: r() * w,
        y: r() * h,
        size: r() < 0.85 ? span(r, 0.6, 1.3) : span(r, 1.4, 2.2),
        color: pick(STAR_COLORS, r),
        base: span(r, 0.35, 0.95),
        speed: span(r, 0.6, 2.2),
        phase: r() * TAU,
      })).sort((a, b) => a.color.localeCompare(b.color));

      sparkles = Array.from({ length: clamp(Math.round((w * h) / 80000), 5, 14) }, () => ({
        x: r() * w,
        y: r() * h,
        size: span(r, 5, 11),
        speed: span(r, 0.8, 1.8),
        phase: r() * TAU,
        color: pick(['#fff6c9', '#ffe27a', '#d9f0ff'], r),
      }));

      const unit = clamp(Math.min(w, h) * 0.085, 30, 82);
      planets = [
        { sprite: ringedPlanet(unit, ratio), x: w * 0.84, y: h * 0.17, bob: 7, speed: 0.45, phase: 0, sway: 0.04 },
        { sprite: crateredPlanet(unit * 0.55, ratio, TEAL), x: w * 0.12, y: h * 0.83, bob: 5, speed: 0.6, phase: 2, sway: 0.06 },
        { sprite: crateredPlanet(unit * 0.3, ratio, LAVENDER), x: w * 0.2, y: h * 0.2, bob: 4, speed: 0.8, phase: 4, sway: 0.05 },
      ];
      const size = unit * 0.42;
      ufo = { sprite: ufoSprite(size, ratio), size, active: false, wait: 6, x: 0, y: 0, vx: 0 };
      shots = [];
    }

    function newShot() {
      const fromLeft = Math.random() < 0.5;
      const angle = rand(0.2, 0.45);
      const speed = rand(650, 950);
      return {
        x: fromLeft ? rand(-0.1, 0.55) * w : rand(0.45, 1.1) * w,
        y: rand(-0.05, 0.35) * h,
        vx: (fromLeft ? 1 : -1) * Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        speed,
        length: rand(90, 170),
        life: 0,
        maxLife: rand(0.7, 1.2),
      };
    }

    function update(dt) {
      nextShot -= dt;
      if (nextShot <= 0) {
        shots.push(newShot());
        nextShot = rand(3, 8);
      }
      for (const s of shots) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life += dt;
      }
      shots = shots.filter((s) => s.life < s.maxLife);

      if (!ufo.active) {
        ufo.wait -= dt;
        if (ufo.wait <= 0) {
          const fromLeft = Math.random() < 0.5;
          ufo.active = true;
          ufo.x = fromLeft ? -ufo.size * 2 : w + ufo.size * 2;
          ufo.vx = (fromLeft ? 1 : -1) * Math.max(w / 14, 40);
          // ortadaki logolardan uzak: üstten ya da alttan geçer
          ufo.y = Math.random() < 0.5 ? rand(0.07, 0.25) * h : rand(0.72, 0.9) * h;
        }
      } else {
        ufo.x += ufo.vx * dt;
        if (ufo.x < -ufo.size * 3 || ufo.x > w + ufo.size * 3) {
          ufo.active = false;
          ufo.wait = rand(14, 26);
        }
      }
    }

    function draw(c, t) {
      c.drawImage(backdrop.image, 0, 0, w, h);

      let color = '';
      for (const s of stars) {
        if (s.color !== color) {
          color = s.color;
          c.fillStyle = color;
        }
        c.globalAlpha = s.base * (0.6 + 0.4 * Math.sin(t * s.speed + s.phase));
        if (s.size < 1.4) {
          c.fillRect(s.x, s.y, s.size, s.size);
        } else {
          c.beginPath();
          c.arc(s.x, s.y, s.size / 2, 0, TAU);
          c.fill();
        }
      }

      for (const s of sparkles) {
        const k = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        const size = s.size * (0.55 + 0.45 * k);
        c.globalAlpha = 0.35 + 0.65 * k;
        drawSprite(c, glow, s.x, s.y, size * 3.6, size * 3.6);
        c.fillStyle = s.color;
        sparklePath(c, s.x, s.y, size);
        c.fill();
      }
      c.globalAlpha = 1;

      for (const p of planets) {
        c.save();
        c.translate(p.x, p.y + Math.sin(t * p.speed + p.phase) * p.bob);
        c.rotate(Math.sin(t * p.speed * 0.7 + p.phase) * p.sway);
        drawSprite(c, p.sprite, 0, 0);
        c.restore();
      }

      if (ufo.active) {
        c.save();
        c.translate(ufo.x, ufo.y + Math.sin(t * 1.6) * 8);
        c.rotate(Math.sin(t * 1.6) * 0.08 + (ufo.vx > 0 ? 0.04 : -0.04));
        c.drawImage(ufo.sprite.image, -ufo.sprite.width / 2, -ufo.sprite.height * 0.62, ufo.sprite.width, ufo.sprite.height);
        const step = Math.floor(t * 4);
        for (let i = 0; i < 3; i++) {
          c.fillStyle = UFO_LIGHTS[(i + step) % 3];
          c.beginPath();
          c.arc((i - 1) * ufo.size * 0.55, ufo.size * 0.06, Math.max(1.6, ufo.size * 0.08), 0, TAU);
          c.fill();
        }
        c.restore();
      }

      for (const s of shots) {
        const fade = Math.sin(Math.PI * Math.min(1, s.life / s.maxLife));
        const tailX = s.x - (s.vx / s.speed) * s.length;
        const tailY = s.y - (s.vy / s.speed) * s.length;
        const g = c.createLinearGradient(s.x, s.y, tailX, tailY);
        g.addColorStop(0, `rgba(255, 255, 255, ${0.9 * fade})`);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        c.strokeStyle = g;
        c.lineWidth = 2;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(s.x, s.y);
        c.lineTo(tailX, tailY);
        c.stroke();
        c.globalAlpha = fade;
        drawSprite(c, glow, s.x, s.y, 14, 14);
        c.globalAlpha = 1;
      }
    }

    return { resize, update, draw };
  }

  /** Gezegen gövdesi: düz renk, desen, gölge hilali, parlama ve kontur. */
  function planetBody(c, cx, cy, R, colors, decorate) {
    c.save();
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    c.clip();
    c.fillStyle = colors.base;
    c.fillRect(cx - R, cy - R, R * 2, R * 2);
    if (decorate) decorate(c);
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    c.moveTo(cx - R * 0.3 + R * 1.05, cy - R * 0.3);
    c.arc(cx - R * 0.3, cy - R * 0.3, R * 1.05, 0, TAU);
    c.fillStyle = colors.shade;
    c.fill('evenodd');
    c.beginPath();
    c.ellipse(cx - R * 0.4, cy - R * 0.42, R * 0.26, R * 0.14, -0.6, 0, TAU);
    c.fillStyle = colors.highlight;
    c.fill();
    c.restore();
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    c.lineWidth = Math.max(2, R * 0.07);
    c.strokeStyle = OUTLINE;
    c.stroke();
  }

  function ringedPlanet(R, ratio) {
    const tilt = -0.32;
    const rx = R * 1.85;
    const ry = R * 0.46;
    return prerender(R * 4 + 10, R * 2.4 + 10, ratio, (c, W, H) => {
      const cx = W / 2;
      const cy = H / 2;
      // Halka tek parça, ayrı bir resim olarak çizilir. Önce bütünü gezegenin
      // arkasına, gezegenden sonra aynı resmin yalnızca önde kalan alt yarısı
      // basılır. Aynı resim üst üste geldiği için ek yeri hiç görünmez.
      const ringImage = prerender(W, H, ratio, (rc) => {
        rc.translate(cx, cy);
        rc.rotate(tilt);
        rc.beginPath();
        rc.ellipse(0, 0, rx, ry, 0, 0, TAU);
        rc.strokeStyle = OUTLINE;
        rc.lineWidth = R * 0.2 + 5;
        rc.stroke();
        rc.strokeStyle = '#ffd36e';
        rc.lineWidth = R * 0.2;
        rc.stroke();
      }).image;
      const ring = (frontOnly) => {
        c.save();
        if (frontOnly) {
          c.translate(cx, cy);
          c.rotate(tilt);
          c.beginPath();
          c.rect(-rx * 2, 0, rx * 4, ry * 4);
          c.rotate(-tilt);
          c.translate(-cx, -cy);
          c.clip();
        }
        c.drawImage(ringImage, 0, 0, W, H);
        c.restore();
      };
      ring(false); // bütün halka, gezegenin arkasında
      planetBody(c, cx, cy, R, { base: '#ff9a68', shade: 'rgba(60, 10, 40, 0.26)', highlight: 'rgba(255, 255, 255, 0.45)' }, () => {
        c.save();
        c.translate(cx, cy);
        c.rotate(tilt);
        c.fillStyle = '#f37b4c';
        c.fillRect(-R * 1.2, -R * 0.42, R * 2.4, R * 0.16);
        c.fillRect(-R * 1.2, R * 0.12, R * 2.4, R * 0.22);
        c.fillStyle = '#ffbb92';
        c.fillRect(-R * 1.2, -R * 0.1, R * 2.4, R * 0.08);
        c.restore();
      });
      ring(true); // gezegenin önünden geçen kısım
    });
  }

  function crateredPlanet(R, ratio, colors) {
    const CRATERS = [[-0.35, 0.12, 0.22], [0.28, -0.3, 0.16], [0.32, 0.4, 0.12], [-0.02, 0.58, 0.09], [-0.45, -0.38, 0.08]];
    return prerender(R * 2 + 8, R * 2 + 8, ratio, (c, W, H) => {
      const cx = W / 2;
      const cy = H / 2;
      planetBody(c, cx, cy, R, colors, () => {
        c.fillStyle = colors.crater;
        for (const [dx, dy, size] of CRATERS) {
          c.beginPath();
          c.arc(cx + dx * R, cy + dy * R, size * R, 0, TAU);
          c.fill();
        }
      });
    });
  }

  function ufoSprite(S, ratio) {
    return prerender(S * 2 + 8, S * 1.3 + 8, ratio, (c, W, H) => {
      const cx = W / 2;
      const cy = H * 0.62;
      c.lineWidth = Math.max(2, S * 0.08);
      c.strokeStyle = OUTLINE;
      c.beginPath();
      c.ellipse(cx, cy - S * 0.1, S * 0.48, S * 0.52, 0, Math.PI, TAU);
      c.closePath();
      c.fillStyle = 'rgba(140, 225, 255, 0.9)';
      c.fill();
      c.stroke();
      c.beginPath();
      c.ellipse(cx - S * 0.18, cy - S * 0.4, S * 0.12, S * 0.07, -0.5, 0, TAU);
      c.fillStyle = 'rgba(255, 255, 255, 0.85)';
      c.fill();
      c.beginPath();
      c.ellipse(cx, cy, S, S * 0.3, 0, 0, TAU);
      c.fillStyle = '#aab3d9';
      c.fill();
      c.stroke();
      c.beginPath();
      c.ellipse(cx, cy - S * 0.06, S * 0.8, S * 0.13, 0, 0, Math.PI);
      c.strokeStyle = '#7f88b6';
      c.lineWidth = Math.max(1.5, S * 0.05);
      c.stroke();
    });
  }


  /* ======================================================= SATISFYING MERGE */
  // Oyundaki gibi: meyveler yukarıdan düşer, yığılır; aynı seviyedeki iki meyve
  // değince birleşip bir üst meyveye dönüşür. Yığın yükselince zemin açılır,
  // meyveler aşağı akar ve her şey baştan başlar. Arka plan oyunun "yumuşak uzayı".

  function createMerge() {
    // Oyunun 1. haritasındaki 8 seviye: şeftali, armut, muz, portakal, çilek, üzüm, karpuz, ananas
    const COLORS = ['#e1812f', '#17b912', '#fdd607', '#fd7f00', '#f8415c', '#b33af1', '#f739ad', '#faa701'];
    const SIZES = [0.8, 1, 1.22, 1.45, 1.7, 2, 2.3, 2.6];   // seviyeye göre büyüklük
    const LEVELS = COLORS.length;
    const GRAVITY = 600;          // piksel / saniye²
    const SUBSTEPS = 6;           // istif sağlam dursun diye her karede 6 küçük adım
    const OBJECT_ALPHA = 0.78;    // meyveler biraz soluk: göz yormasın
    const POP_TIME = 0.45;        // yeni meyvenin "pıt" diye büyümesi
    const BURST_TIME = 0.78;      // birleşme efekti (oyundakiyle aynı süre)
    const LIGHT = COLORS.map((c) => mix(c, '#ffffff', 0.28));
    const LIGHTER = COLORS.map((c) => mix(c, '#ffffff', 0.55));
    const sprites = COLORS.map((_, i) => {
      const image = new Image();
      image.src = `assets/merge/level-${i + 1}.webp`;
      return image;
    });
    const fallback = COLORS.map(jellySprite); // resimler yüklenene kadar renkli toplar

    let w = 0;
    let h = 0;
    let unit = 0;
    let backdrop = null;
    let stars = [];
    let bodies = [];
    let bursts = [];
    // Oyundaki gibi dar "arena"lar: geniş ekranda kartların iki yanında, telefonda kartların altında
    let arenas = [];
    let pileCheckIn = 0;

    function resize(width, height, ratio) {
      w = width;
      h = height;
      const content = 760; // kart sütunu (680px) ve kenar boşlukları
      arenas = w >= 1100
        ? [{ left: 0, right: (w - content) / 2 }, { left: (w + content) / 2, right: w }]
        : [{ left: 0, right: w }];
      const narrowest = Math.min(...arenas.map((a) => a.right - a.left));
      unit = clamp(Math.min(w, h) * 0.046, 15, Math.min(30, narrowest / 6));
      const r = seeded(31);
      const big = Math.max(w, h);

      backdrop = prerender(w, h, ratio, (c) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#03050d');
        g.addColorStop(0.6, '#0a1130');
        g.addColorStop(1, '#151040');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        softGlow(c, w * 0.15, h * 0.2, big * 0.45, '255, 70, 180', 0.1);
        softGlow(c, w * 0.88, h * 0.35, big * 0.45, '60, 200, 255', 0.09);
        softGlow(c, w * 0.5, h, big * 0.6, '120, 80, 255', 0.16);
        // oyundaki arena gibi: zeminde ince camgöbeği ışık
        const floor = c.createLinearGradient(0, h - 28, 0, h);
        floor.addColorStop(0, 'rgba(69, 224, 255, 0)');
        floor.addColorStop(1, 'rgba(69, 224, 255, 0.22)');
        c.fillStyle = floor;
        c.fillRect(0, h - 28, w, 28);
      });

      stars = Array.from({ length: clamp(Math.round((w * h) / 7000), 40, 150) }, () => ({
        x: r() * w,
        y: r() * h,
        size: span(r, 0.5, 1.4),
        alpha: span(r, 0.28, 0.68),
      }));

      bodies = [];
      bursts = [];
      for (const arena of arenas) {
        arena.spawnIn = rand(0.2, 1.2);
        arena.drainFor = 0; // > 0 iken bu arenanın zemini açık: meyveler aşağı akıp gider
      }
      pileCheckIn = 1;
      for (let i = 0; i < 900; i++) update(1 / 60); // 15 saniye ileri sar: sayfa boş açılmasın
      bursts = [];
    }

    function makeBody(level, x, y, arena) {
      return {
        level, x, y, arena,
        vx: rand(-15, 15),
        vy: 0,
        r: unit * SIZES[level],
        angle: rand(-0.4, 0.4),
        pop: 0,
        dead: false,
      };
    }

    /** Yeni meyve büyürken çarpışma boyu da yavaşça büyür (komşularını fırlatmasın). */
    const radiusOf = (b) => b.r * (b.pop < 1 ? 0.6 + 0.4 * b.pop : 1);

    function merge(a, b) {
      a.dead = true;
      b.dead = true;
      const level = a.level + 1;
      const ma = a.r * a.r;
      const mb = b.r * b.r;
      const body = makeBody(level, (a.x * ma + b.x * mb) / (ma + mb), (a.y * ma + b.y * mb) / (ma + mb), a.arena);
      body.vx = (a.vx + b.vx) * 0.3;
      body.vy = Math.min(0, (a.vy + b.vy) * 0.3);
      bodies.push(body);
      bursts.push({ x: body.x, y: body.y, radius: body.r * 1.25, level, t: 0 });
    }

    function physics(dt) {
      for (const b of bodies) {
        if (b.dead) continue;
        b.vy += GRAVITY * dt;
        b.vx *= 1 - 0.8 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const r = radiusOf(b);
        if (b.x < b.arena.left + r) {
          b.x = b.arena.left + r;
          b.vx = Math.abs(b.vx) * 0.3;
        } else if (b.x > b.arena.right - r) {
          b.x = b.arena.right - r;
          b.vx = -Math.abs(b.vx) * 0.3;
        }
        if (b.arena.drainFor <= 0 && b.y > h - r) {
          b.y = h - r;
          if (b.vy > 0) b.vy *= -0.2;
          b.vx *= 1 - 4 * dt;
        }
      }

      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        if (a.dead) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j];
          if (b.dead) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const reach = radiusOf(a) + radiusOf(b);
          const d2 = dx * dx + dy * dy;
          if (d2 >= reach * reach) continue;
          if (a.level === b.level && a.level < LEVELS - 1) {
            merge(a, b);
            break;
          }
          const d = Math.sqrt(d2) || 0.01;
          const nx = dx / d;
          const ny = dy / d;
          const ma = a.r * a.r;
          const mb = b.r * b.r;
          const push = (reach - d) / (ma + mb);
          a.x -= nx * push * mb;
          a.y -= ny * push * mb;
          b.x += nx * push * ma;
          b.y += ny * push * ma;
          const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vn < 0) {
            const impulse = (-1.2 * vn) / (1 / ma + 1 / mb);
            a.vx -= (impulse * nx) / ma;
            a.vy -= (impulse * ny) / ma;
            b.vx += (impulse * nx) / mb;
            b.vy += (impulse * ny) / mb;
          }
        }
      }

      for (const b of bodies) b.angle += (b.vx / b.r) * dt * 0.6; // yuvarlanma
    }

    function update(dt) {
      // oyundaki tüp gibi: her arenada meyveler ortaya yakın bir noktadan düşer
      for (const arena of arenas) {
        arena.spawnIn -= dt;
        if (arena.drainFor > 0) arena.drainFor -= dt;
        if (arena.spawnIn <= 0 && arena.drainFor <= 0) {
          const level = Math.random() < 0.72 ? 0 : 1;
          const r = unit * SIZES[level];
          const width = arena.right - arena.left;
          const x = clamp((arena.left + arena.right) / 2 + rand(-0.25, 0.25) * width, arena.left + r, arena.right - r);
          bodies.push(makeBody(level, x, -r * 2, arena));
          arena.spawnIn = rand(0.9, 1.6);
        }
      }

      const step = dt / SUBSTEPS;
      for (let s = 0; s < SUBSTEPS; s++) physics(step);
      bodies = bodies.filter((b) => !b.dead && b.y - b.r < h + 60);

      for (const b of bodies) if (b.pop < 1) b.pop = Math.min(1, b.pop + dt / POP_TIME);
      for (const burst of bursts) burst.t += dt;
      bursts = bursts.filter((burst) => burst.t < BURST_TIME);

      // bir arenadaki yığın fazla yükselince o arenanın zemini açılır
      pileCheckIn -= dt;
      if (pileCheckIn <= 0) {
        pileCheckIn = 0.5;
        for (const arena of arenas) {
          if (arena.drainFor > 0) continue;
          let top = h;
          let count = 0;
          for (const b of bodies) {
            if (b.arena !== arena) continue;
            count += 1;
            if (Math.abs(b.vy) < 40 && b.y > h * 0.3) top = Math.min(top, b.y - b.r);
          }
          const limit = arenas.length > 1 ? 0.45 : 0.66; // yanlardaki arenalar kartlara değmez, daha yükselebilir
          if (top < h * limit || count > 40) arena.drainFor = 2.8;
        }
      }
    }

    function draw(c, t) {
      c.drawImage(backdrop.image, 0, 0, w, h);

      // oyundaki "yumuşak uzay": yıldızlar yavaşça aşağı kayar ve çok hafif döner
      const rot = t * 0.012;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      for (const s of stars) {
        const y0 = (s.y + t * 7) % h;
        const rx = w / 2 + (s.x - w / 2) * cos - (y0 - h / 2) * sin;
        const ry = h / 2 + (s.x - w / 2) * sin + (y0 - h / 2) * cos;
        const x = ((rx % w) + w) % w;
        const y = ((ry % h) + h) % h;
        const a = s.alpha * (0.78 + Math.sin(t * 0.8 + s.x * 0.017) * 0.22);
        c.globalAlpha = a * 0.18;
        c.fillStyle = '#7aaeff';
        c.beginPath();
        c.arc(x, y, s.size * 3.2, 0, TAU);
        c.fill();
        c.globalAlpha = a;
        c.fillStyle = '#c7deff';
        c.beginPath();
        c.arc(x, y, s.size, 0, TAU);
        c.fill();
      }

      for (const b of bodies) {
        const sprite = sprites[b.level];
        const scale = b.pop < 1 ? 0.6 + 0.4 * easeOutBack(b.pop) : 1;
        const box = b.r * 2.2 * scale;
        c.save();
        c.globalAlpha = OBJECT_ALPHA;
        c.translate(b.x, b.y);
        c.rotate(b.angle);
        if (sprite.complete && sprite.naturalWidth > 0) {
          const k = box / Math.max(sprite.naturalWidth, sprite.naturalHeight);
          const iw = sprite.naturalWidth * k;
          const ih = sprite.naturalHeight * k;
          c.drawImage(sprite, -iw / 2, -ih / 2, iw, ih);
        } else {
          drawSprite(c, fallback[b.level], 0, 0, box * 0.9, box * 0.9);
        }
        c.restore();
      }

      // birleşme efekti, oyundakinin aynısı: parlama, üç halka ve 12 parçacık
      for (const burst of bursts) {
        const p = 1 - (1 - burst.t / BURST_TIME) ** 2;
        const fade = Math.min(1, (1 - p) / 0.34) ** 1.25;
        const R = burst.radius * (0.82 + 0.18 * Math.sin((burst.t / BURST_TIME) * (Math.PI / 2)));
        const ring = R * (0.35 + p);
        const width = clamp(R * 0.06, 1.5, 3.5);
        c.globalAlpha = (1 - p) ** 4 * 0.48;
        c.fillStyle = COLORS[burst.level];
        c.beginPath();
        c.arc(burst.x, burst.y, R * (0.62 + 0.38 * p), 0, TAU);
        c.fill();
        for (const [k, color, alpha, lw] of [[1, COLORS, 1, width], [0.76, LIGHT, 0.82, Math.max(1.2, width * 0.52)], [1.16, LIGHTER, 0.58, Math.max(1, width * 0.3)]]) {
          c.globalAlpha = fade * alpha;
          c.strokeStyle = color[burst.level];
          c.lineWidth = lw;
          c.beginPath();
          c.arc(burst.x, burst.y, ring * k, 0, TAU);
          c.stroke();
        }
        c.globalAlpha = fade;
        c.fillStyle = COLORS[burst.level];
        for (let i = 0; i < 12; i++) {
          const angle = (TAU * i) / 12 + 0.22;
          const distance = R * (0.3 + 1.25 * p);
          c.beginPath();
          c.arc(burst.x + Math.cos(angle) * distance, burst.y + Math.sin(angle) * distance, (R / 40) * (7 - 6 * p), 0, TAU);
          c.fill();
        }
      }
      c.globalAlpha = 1;
    }

    return { resize, update, draw };
  }

  /** Parlak jöle top (meyve resimleri yüklenene kadar yerine çizilir). */
  function jellySprite(color) {
    return prerender(64, 64, 2, (c) => {
      const r = 30;
      const g = c.createRadialGradient(32 - r * 0.35, 32 - r * 0.4, r * 0.1, 32, 32, r);
      g.addColorStop(0, mix(color, '#ffffff', 0.5));
      g.addColorStop(0.55, color);
      g.addColorStop(1, mix(color, '#000000', 0.25));
      c.fillStyle = g;
      c.beginPath();
      c.arc(32, 32, r, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.75)';
      c.beginPath();
      c.ellipse(32 - r * 0.32, 32 - r * 0.45, r * 0.32, r * 0.16, -0.55, 0, TAU);
      c.fill();
    });
  }


  /* =================================================================== DOĞA */

  function createNature() {
    const LEAF_COLORS = ['#3f9a4a', '#5bb35a', '#7cc35e', '#a8c95a', '#2f7d3f'];
    const firefly = glowSprite('200, 255, 110');

    let w = 0;
    let h = 0;
    let backdrop = null;
    let flies = [];
    let leaves = [];

    function resize(width, height, ratio) {
      w = width;
      h = height;
      const r = seeded(23);
      const scale = clamp(Math.min(w, h) / 700, 0.6, 1.3);

      backdrop = prerender(w, h, ratio, (c) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#04110b');
        g.addColorStop(0.5, '#0a2517');
        g.addColorStop(0.7, '#17482f');
        g.addColorStop(1, '#0f2d1d');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        softGlow(c, w * 0.5, h * 0.7, Math.max(w, h) * 0.5, '120, 200, 120', 0.06);

        c.fillStyle = '#e8ffe0';
        for (let i = clamp(Math.round((w * h) / 9000), 20, 120); i > 0; i--) {
          c.globalAlpha = span(r, 0.12, 0.4);
          const size = span(r, 0.6, 1.4);
          c.fillRect(r() * w, r() * h * 0.5, size, size);
        }
        c.globalAlpha = 1;

        moon(c, w * 0.82, h * 0.13, clamp(Math.min(w, h) * 0.045, 16, 34));
        hills(c, r, { base: h * 0.68, amp: h * 0.045, color: '#0e3020', tree: roundTree, size: 46 * scale, spacing: 70 * scale });
        hills(c, r, { base: h * 0.79, amp: h * 0.035, color: '#0a2619', tree: pineTree, size: 58 * scale, spacing: 52 * scale });
        hills(c, r, { base: h * 0.91, amp: h * 0.025, color: '#061a10', tree: bush, size: 40 * scale, spacing: 90 * scale });
      });

      flies = Array.from({ length: clamp(Math.round((w * h) / 24000), 12, 44) }, () => ({
        x: Math.random() * w,
        y: rand(0.25, 0.97) * h,
        heading: Math.random() * TAU,
        speed: rand(6, 16),
        turn: rand(-0.6, 0.6),
        phase: Math.random() * TAU,
        blink: rand(0.6, 1.4),
        size: rand(1.4, 2.4),
      }));
      leaves = Array.from({ length: clamp(Math.round((w * h) / 120000), 4, 10) }, () => newLeaf(Math.random() * h));
    }

    /** Arka arkaya dizilen yeşil tepeler ve üstlerindeki ağaç siluetleri. */
    function hills(c, r, o) {
      const p1 = r() * TAU;
      const p2 = r() * TAU;
      const f1 = span(r, 1, 2);
      const f2 = span(r, 2.5, 4.5);
      const ridge = (x) => o.base - o.amp * (0.6 * Math.sin((x / w) * Math.PI * f1 + p1) + 0.4 * Math.sin((x / w) * Math.PI * f2 + p2));
      c.fillStyle = o.color;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, ridge(x));
      c.lineTo(w, h);
      c.closePath();
      c.fill();
      for (let x = span(r, 0, o.spacing); x < w + o.size; x += o.spacing * span(r, 0.6, 1.5)) {
        o.tree(c, x, ridge(x) + 2, o.size * span(r, 0.7, 1.25));
      }
    }

    function newLeaf(y = -20) {
      return {
        x: Math.random() * w,
        y,
        size: rand(6, 10),
        color: pick(LEAF_COLORS),
        vy: rand(12, 24),
        sway: rand(18, 40),
        swaySpeed: rand(0.5, 1.1),
        phase: Math.random() * TAU,
        rot: Math.random() * TAU,
        spin: rand(-0.8, 0.8),
        alpha: rand(0.45, 0.75),
      };
    }

    function update(dt, t) {
      for (const f of flies) {
        f.heading += (f.turn + Math.sin(t * 0.7 + f.phase) * 0.8) * dt;
        f.x += Math.cos(f.heading) * f.speed * dt;
        f.y += Math.sin(f.heading) * f.speed * dt * 0.7;
        if (f.x < -20) f.x = w + 20;
        else if (f.x > w + 20) f.x = -20;
        if (f.y < h * 0.2) {
          f.y = h * 0.2;
          f.heading = rand(0.2, Math.PI - 0.2); // aşağı dön
        } else if (f.y > h + 10) {
          f.y = h + 10;
          f.heading = -rand(0.2, Math.PI - 0.2); // yukarı dön
        }
      }
      for (const leaf of leaves) {
        leaf.y += leaf.vy * dt;
        leaf.rot += leaf.spin * dt;
        if (leaf.y > h + 30) Object.assign(leaf, newLeaf());
      }
    }

    function draw(c, t) {
      c.drawImage(backdrop.image, 0, 0, w, h);

      for (const leaf of leaves) {
        const swing = Math.sin(t * leaf.swaySpeed + leaf.phase);
        c.save();
        c.translate(leaf.x + swing * leaf.sway, leaf.y);
        c.rotate(leaf.rot + swing * 0.6);
        c.globalAlpha = leaf.alpha;
        c.beginPath();
        c.moveTo(0, -leaf.size * 1.6);
        c.quadraticCurveTo(leaf.size * 0.75, -leaf.size * 0.3, 0, leaf.size * 1.6);
        c.quadraticCurveTo(-leaf.size * 0.75, -leaf.size * 0.3, 0, -leaf.size * 1.6);
        c.fillStyle = leaf.color;
        c.fill();
        c.beginPath();
        c.moveTo(0, -leaf.size * 1.4);
        c.lineTo(0, leaf.size * 1.4);
        c.strokeStyle = 'rgba(0, 40, 10, 0.45)';
        c.lineWidth = 1;
        c.stroke();
        c.restore();
      }

      c.fillStyle = '#f4ffb0';
      for (const f of flies) {
        const k = Math.max(0, Math.sin(t * f.blink + f.phase));
        const glowSize = f.size * 9;
        c.globalAlpha = (0.15 + 0.85 * k * k) * 0.8;
        drawSprite(c, firefly, f.x, f.y, glowSize, glowSize);
        c.globalAlpha = 0.3 + 0.7 * k;
        c.beginPath();
        c.arc(f.x, f.y, f.size * 0.6, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }

    return { resize, update, draw };
  }

  function moon(c, x, y, radius) {
    softGlow(c, x, y, radius * 6, '210, 255, 190', 0.1);
    c.fillStyle = '#eef8d6';
    c.beginPath();
    c.arc(x, y, radius, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(150, 185, 130, 0.35)';
    for (const [dx, dy, size] of [[-0.3, -0.2, 0.22], [0.28, 0.12, 0.17], [-0.05, 0.45, 0.12]]) {
      c.beginPath();
      c.arc(x + dx * radius, y + dy * radius, size * radius, 0, TAU);
      c.fill();
    }
  }

  // Ağaçlar tepeyle aynı renkte çizilir, böylece tek bir siluet olurlar.
  function pineTree(c, x, y, s) {
    c.fillRect(x - s * 0.05, y - s * 0.16, s * 0.1, s * 0.2);
    for (const [base, half, height] of [[0.1, 0.4, 0.5], [0.36, 0.32, 0.42], [0.6, 0.24, 0.38]]) {
      c.beginPath();
      c.moveTo(x - s * half, y - s * base);
      c.lineTo(x, y - s * (base + height));
      c.lineTo(x + s * half, y - s * base);
      c.closePath();
      c.fill();
    }
  }

  function roundTree(c, x, y, s) {
    c.fillRect(x - s * 0.05, y - s * 0.35, s * 0.1, s * 0.4);
    for (const [dx, dy, r] of [[0, -0.62, 0.3], [-0.22, -0.46, 0.22], [0.22, -0.48, 0.24]]) {
      c.beginPath();
      c.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
      c.fill();
    }
  }

  function bush(c, x, y, s) {
    for (const [dx, dy, r] of [[-0.26, 0, 0.22], [0, -0.1, 0.28], [0.26, 0, 0.2]]) {
      c.beginPath();
      c.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
      c.fill();
    }
  }


  /* ================================================================== TARİH */
  // Saltanat Defteri: güneş yeni batmış, ufuk hâlâ kızıl. Denizin iki yakasında eski
  // bir şehrin silueti: kubbeler, minareler, kule, hisar, servi ağaçları ve yanan
  // pencereler. Gökte hilal, ilk yıldızlar ve ağır ağır kayan bulutlar. Denizde ufkun
  // ışığı pırıldar, bir kalyon süzülür, ara sıra martılar geçer, havada altın tozu uçuşur.

  function createHistory() {
    const CITY = '#200908';   // yakın kıyıdaki şehir silueti
    const FAR = '#561a14';    // karşı kıyı: sisli, daha açık
    const dust = glowSprite('255, 196, 120');

    let w = 0;
    let h = 0;
    let horizon = 0;
    let unit = 0;
    let backdrop = null;
    let stars = [];
    let clouds = [];
    let glints = [];
    let motes = [];
    let flags = [];
    let boat = null;
    let flock = null;
    let nextFlock = 5;

    function resize(width, height, ratio) {
      w = width;
      h = height;
      horizon = Math.round(h * 0.76);
      unit = clamp(Math.min(w / 11, h * 0.1), 24, 84); // şehirdeki yapıların ölçüsü
      const r = seeded(53);
      const big = Math.max(w, h);
      const glowX = w * 0.5;
      const moonX = w * 0.82;
      const moonY = h * 0.15;
      const moonR = clamp(Math.min(w, h) * 0.035, 12, 28);

      flags = [];
      const city = prerender(w, horizon + 1, ratio, (c) => paintCity(c, r));

      backdrop = prerender(w, h, ratio, (c) => {
        // gök: tepede gece, ufukta kızıl
        const sky = c.createLinearGradient(0, 0, 0, horizon);
        sky.addColorStop(0, '#0c0406');
        sky.addColorStop(0.38, '#240a0c');
        sky.addColorStop(0.72, '#5a1612');
        sky.addColorStop(0.92, '#a3361c');
        sky.addColorStop(1, '#d2602a');
        c.fillStyle = sky;
        c.fillRect(0, 0, w, horizon + 1);
        softGlow(c, glowX, horizon, big * 0.5, '255, 110, 50', 0.3);
        softGlow(c, glowX, horizon, big * 0.2, '255, 190, 110', 0.35);
        softGlow(c, w * 0.12, h * 0.3, big * 0.45, '190, 30, 40', 0.08);
        crescentMoon(c, moonX, moonY, moonR);

        c.drawImage(city.image, 0, 0, w, horizon + 1);

        // deniz
        const sea = c.createLinearGradient(0, horizon, 0, h);
        sea.addColorStop(0, '#6e2416');
        sea.addColorStop(0.3, '#33100c');
        sea.addColorStop(1, '#0e0405');
        c.fillStyle = sea;
        c.fillRect(0, horizon, w, h - horizon);

        // ufkun ışığı suya düşer: dikine uzun bir parıltı
        c.save();
        c.translate(glowX, horizon);
        c.scale(0.3, 1);
        softGlow(c, 0, 0, (h - horizon) * 1.3, '255, 150, 80', 0.3);
        c.restore();

        // şehrin sudaki silik yansıması
        c.save();
        c.globalAlpha = 0.25;
        c.translate(0, horizon * 1.55);
        c.scale(1, -0.55);
        c.drawImage(city.image, 0, 0, city.image.width, Math.round(horizon * ratio), 0, 0, w, horizon);
        c.restore();

        // ince dalga çizgileri
        c.fillStyle = 'rgb(255, 150, 100)';
        for (let i = clamp(Math.round((w * (h - horizon)) / 2500), 20, 200); i > 0; i--) {
          const d = r() ** 1.3;
          c.globalAlpha = span(r, 0.04, 0.1);
          c.fillRect(r() * w, horizon + 2 + d * (h - horizon - 4), (8 + 46 * d) * span(r, 0.5, 1.4), 1);
        }
        c.globalAlpha = 1;

        // kenarlar hafifçe kararır, eski bir fotoğraf gibi
        const vignette = c.createRadialGradient(w / 2, h * 0.45, big * 0.25, w / 2, h * 0.45, big * 0.8);
        vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vignette.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
        c.fillStyle = vignette;
        c.fillRect(0, 0, w, h);
      });

      stars = [];
      for (let i = clamp(Math.round((w * h) / 9000), 25, 110); i > 0; i--) {
        const x = r() * w;
        const y = r() ** 1.6 * h * 0.46;
        if (Math.hypot(x - moonX, y - moonY) < moonR * 2.2) continue; // hilalin üstüne düşmesin
        stars.push({
          x, y,
          size: span(r, 0.6, 1.5),
          base: span(r, 0.3, 0.85) * (1 - y / (h * 0.55)), // ufka yaklaştıkça silinir
          speed: span(r, 0.5, 1.6),
          phase: r() * TAU,
        });
      }

      clouds = Array.from({ length: clamp(Math.round(w / 260), 3, 7) }, () => {
        const sprite = cloudSprite(Math.max(90, span(r, 0.18, 0.34) * w), ratio, r);
        return { sprite, x: r() * w, y: span(r, 0.08, 0.4) * h, vx: span(r, 2.5, 6), alpha: span(r, 0.3, 0.5) };
      });

      // suda pırıldayan ışıklar: ufukta sık ve küçük, aşağıda seyrek ve uzun
      glints = Array.from({ length: clamp(Math.round(w / 10), 36, 120) }, () => {
        const d = r() ** 1.5;
        const spread = (0.025 + 0.14 * d) * w;
        return {
          x: glowX + (r() + r() - 1) * spread,
          y: horizon + 3 + d * (h - horizon - 6),
          len: (5 + 26 * d) * span(r, 0.5, 1.3),
          thick: 1 + d * 0.8,
          alpha: 0.6 - 0.35 * d,
          speed: span(r, 0.7, 1.8),
          phase: r() * TAU,
        };
      });

      motes = Array.from({ length: clamp(Math.round((w * h) / 45000), 10, 30) }, () => newMote(Math.random() * h));

      const speed = Math.max(w / 70, 9);
      boat = {
        sprite: galleon(clamp(unit * 0.95, 26, 70), ratio),
        x: w * 0.3,
        y: horizon + (h - horizon) * 0.5,
        vx: speed,
        speed,
        active: true,
        wait: 0,
      };
      flock = null;
      nextFlock = rand(4, 8);
    }

    /** İki yakadaki şehir ve karşı kıyı; sudaki yansıması için ayrı bir resme çizilir. */
    function paintCity(c, r) {
      const s = unit;
      const windows = [];

      // karşı kıyı: alçak, sisli tepeler; tam ortada, ışığın önünde uzak bir cami
      c.fillStyle = FAR;
      const f1 = r() * TAU;
      const f2 = r() * TAU;
      const far = (x) => horizon - s * (0.2 + 0.09 * Math.sin((x / w) * 6 + f1) + 0.05 * Math.sin((x / w) * 17 + f2));
      c.beginPath();
      c.moveTo(0, horizon + 1);
      for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, far(x));
      c.lineTo(w, horizon + 1);
      c.closePath();
      c.fill();
      mosque(c, w * 0.5, far(w * 0.5) + 1, s * 0.3, 2);

      // iki yaka: tepelerin üstünde şehir, ortada açık deniz
      c.fillStyle = CITY;
      const leftEnd = w * 0.44;
      const rightStart = w * 0.56;
      const p = r() * TAU;
      const bump = (k) => Math.sin(Math.PI * (0.22 + 0.78 * k)) * (0.85 + 0.15 * Math.sin(k * 9 + p));
      const hill = (x) => {
        if (x <= leftEnd) return s * 0.4 * bump(x / leftEnd);
        if (x >= rightStart) return s * 0.36 * bump((w - x) / (w - rightStart));
        return 0;
      };
      const ground = (x) => horizon - hill(x) + 1;
      c.beginPath();
      c.moveTo(0, horizon + 1);
      for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, horizon - hill(x));
      c.lineTo(w, horizon + 1);
      c.closePath();
      c.fill();

      const houses = (from, to) => {
        for (let x = from + r() * s * 0.3; x < to; x += s * span(r, 0.22, 0.42)) {
          const k = clamp(hill(x) / (s * 0.22), 0.25, 1); // kıyıya doğru evler alçalır
          const bw = s * span(r, 0.22, 0.46) * (0.6 + 0.4 * k);
          const bh = s * span(r, 0.14, 0.38) * k;
          house(c, x, ground(x), bw, bh, r() < 0.5 ? 1 : r() < 0.3 ? 2 : 0);
          if (r() < 0.22) {
            windows.push({ x: x + span(r, -0.25, 0.25) * bw, y: ground(x) - bh * span(r, 0.4, 0.75), w: Math.max(1.4, s * 0.05), h: Math.max(1.8, s * 0.07) });
          }
        }
      };
      houses(0, leftEnd - s * 0.35);
      houses(rightStart + s * 0.35, w);

      roundTower(c, w * 0.07, ground(w * 0.07), s * 0.95, windows);
      mosque(c, w * 0.25, ground(w * 0.25), s, 4);
      mosque(c, w * 0.71, ground(w * 0.71), s * 0.78, 2);
      fortress(c, w * 0.9, ground(w * 0.9), s * 0.8, flags, r);
      for (const [at, count] of [[0.14, 3], [0.37, 2], [0.62, 2], [0.81, 3]]) {
        for (let i = 0; i < count; i++) {
          const x = w * at + (i - (count - 1) / 2) * s * 0.2 + span(r, -0.05, 0.05) * s;
          cypress(c, x, ground(x), s * span(r, 0.5, 0.9));
        }
      }

      // akşam olmuş: bazı pencerelerde ışık yanar
      for (const win of windows) {
        softGlow(c, win.x, win.y, win.h * 2.2, '255, 170, 80', 0.2);
        c.fillStyle = 'rgba(255, 176, 92, 0.85)';
        c.fillRect(win.x - win.w / 2, win.y - win.h / 2, win.w, win.h);
      }
    }

    function newMote(y = h + 12) {
      return {
        x: Math.random() * w,
        y,
        vy: rand(4, 10),
        sway: rand(6, 16),
        swaySpeed: rand(0.2, 0.5),
        phase: Math.random() * TAU,
        blink: rand(0.4, 1),
        size: rand(0.8, 1.7),
      };
    }

    function newFlock() {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const size = clamp(unit * 0.11, 4.5, 9); // yarım kanat açıklığı
      const reach = size * 18;
      return {
        x: dir > 0 ? -reach : w + reach,
        y: rand(0.47, 0.6) * h,
        vx: dir * Math.max(w / 18, 22),
        size,
        reach,
        birds: Array.from({ length: Math.round(rand(3, 6)) }, (_, i) => ({
          dx: i === 0 ? 0 : -dir * rand(size * 2.5, size * 14), // öndekinin arkasında, dağınık
          dy: i === 0 ? 0 : rand(-size * 4, size * 4),
          flap: rand(5.5, 7.5),
          drift: rand(0.6, 1.2),
          phase: Math.random() * TAU,
        })),
      };
    }

    function update(dt) {
      if (boat.active) {
        boat.x += boat.vx * dt;
        const margin = boat.sprite.width;
        if (boat.x < -margin || boat.x > w + margin) {
          boat.active = false;
          boat.wait = rand(4, 10);
        }
      } else {
        boat.wait -= dt;
        if (boat.wait <= 0) {
          const fromLeft = Math.random() < 0.5;
          boat.active = true;
          boat.x = fromLeft ? -boat.sprite.width : w + boat.sprite.width;
          boat.vx = (fromLeft ? 1 : -1) * boat.speed;
        }
      }

      if (flock) {
        flock.x += flock.vx * dt;
        if (flock.x < -flock.reach || flock.x > w + flock.reach) {
          flock = null;
          nextFlock = rand(14, 28);
        }
      } else {
        nextFlock -= dt;
        if (nextFlock <= 0) flock = newFlock();
      }

      for (const cloud of clouds) {
        cloud.x += cloud.vx * dt;
        if (cloud.x - cloud.sprite.width / 2 > w) cloud.x = -cloud.sprite.width / 2;
      }
      for (const m of motes) {
        m.y -= m.vy * dt;
        if (m.y < -12) Object.assign(m, newMote());
      }
    }

    function draw(c, t) {
      c.drawImage(backdrop.image, 0, 0, w, h);

      c.fillStyle = '#ffe9cf';
      for (const s of stars) {
        c.globalAlpha = s.base * (0.55 + 0.45 * Math.sin(t * s.speed + s.phase));
        c.fillRect(s.x, s.y, s.size, s.size);
      }
      for (const cloud of clouds) {
        c.globalAlpha = cloud.alpha;
        drawSprite(c, cloud.sprite, cloud.x, cloud.y);
      }
      c.globalAlpha = 1;

      // hisarın kulelerindeki bayraklar rüzgârda dalgalanır
      c.fillStyle = CITY;
      for (const f of flags) {
        const wave = Math.sin(t * 2.4 + f.phase);
        const L = f.size;
        c.beginPath();
        c.moveTo(f.x, f.y);
        c.quadraticCurveTo(f.x + L * 0.5, f.y + wave * L * 0.14, f.x + L, f.y + L * 0.2 + wave * L * 0.1);
        c.quadraticCurveTo(f.x + L * 0.5, f.y + L * 0.42 + wave * L * 0.14, f.x, f.y + L * 0.48);
        c.closePath();
        c.fill();
      }

      c.fillStyle = '#ffc48a';
      for (const g of glints) {
        const k = Math.sin(t * g.speed + g.phase);
        if (k <= 0) continue;
        c.globalAlpha = g.alpha * k * k;
        c.fillRect(g.x - g.len / 2 + Math.sin(t * 0.4 + g.phase) * 3, g.y, g.len, g.thick);
      }
      c.globalAlpha = 1;

      if (boat.active) {
        const { image, width: sw, height: sh } = boat.sprite;
        c.save();
        c.translate(boat.x, boat.y + Math.sin(t * 1.2) * sh * 0.02);
        c.rotate(Math.sin(t * 0.9) * 0.025);
        if (boat.vx < 0) c.scale(-1, 1);
        c.drawImage(image, -sw / 2, -sh * 0.94, sw, sh);
        c.scale(1, -0.45); // sudaki yansıması
        c.globalAlpha = 0.18;
        c.drawImage(image, -sw / 2, -sh * 0.94, sw, sh);
        c.restore();
      }

      if (flock) {
        const s = flock.size;
        c.strokeStyle = '#1a0707';
        c.lineWidth = Math.max(1.2, s * 0.22);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (const b of flock.birds) {
          const x = flock.x + b.dx;
          const y = flock.y + b.dy + Math.sin(t * b.drift + b.phase) * s * 0.6;
          const flap = Math.sin(t * b.flap + b.phase);
          const tip = y - flap * s * 0.55;
          const mid = y - s * 0.3 - flap * s * 0.12;
          c.beginPath();
          c.moveTo(x - s, tip);
          c.quadraticCurveTo(x - s * 0.45, mid, x, y);
          c.quadraticCurveTo(x + s * 0.45, mid, x + s, tip);
          c.stroke();
        }
      }

      c.fillStyle = '#ffe2b0';
      for (const m of motes) {
        const k = 0.5 + 0.5 * Math.sin(t * m.blink + m.phase);
        const x = m.x + Math.sin(t * m.swaySpeed + m.phase) * m.sway;
        c.globalAlpha = 0.15 + 0.35 * k;
        drawSprite(c, dust, x, m.y, m.size * 9, m.size * 9);
        c.globalAlpha = 0.35 + 0.5 * k;
        c.beginPath();
        c.arc(x, m.y, m.size * 0.55, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }

    return { resize, update, draw };
  }

  function crescentMoon(c, x, y, R) {
    softGlow(c, x, y, R * 5, '255, 215, 160', 0.14);
    c.save();
    c.beginPath();
    c.arc(x, y, R, 0, TAU);
    c.clip();
    c.beginPath();
    c.rect(x - R - 1, y - R - 1, R * 2 + 2, R * 2 + 2);
    c.arc(x + R * 0.42, y - R * 0.22, R * 0.86, 0, TAU);
    c.fillStyle = '#ffe3b8';
    c.fill('evenodd');
    c.restore();
  }

  /** Alttan, batan güneşle aydınlanan uzun bulut. */
  function cloudSprite(width, ratio, r) {
    const height = width * 0.16;
    return prerender(width, height, ratio, (c) => {
      const g = c.createLinearGradient(0, 0, 0, height);
      g.addColorStop(0, 'rgba(80, 22, 24, 0)');
      g.addColorStop(0.5, 'rgba(120, 34, 28, 0.6)');
      g.addColorStop(1, 'rgba(215, 100, 56, 0.8)');
      c.fillStyle = g;
      c.beginPath();
      const count = 5 + Math.floor(r() * 3);
      for (let i = 0; i < count; i++) {
        const rx = width * span(r, 0.1, 0.17);
        const ry = height * span(r, 0.18, 0.32);
        const cx = clamp(width * ((i + 0.5) / count + span(r, -0.05, 0.05)), rx, width - rx);
        const cy = height - ry - height * span(r, 0.02, 0.25);
        c.moveTo(cx + rx, cy);
        c.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      }
      c.fill();
    });
  }

  // Şehrin yapıları: hepsi o anki siluet rengiyle (fillStyle) çizilir ve tek bir siluet olur.

  function dome(c, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, Math.PI, 0);
    c.closePath();
    c.fill();
  }

  /** Kubbe ve külah tepesindeki alem: ince bir çubuk ve küçük bir top. */
  function alem(c, x, y, s) {
    const lw = Math.max(1, s * 0.02);
    c.fillRect(x - lw / 2, y - s * 0.14, lw, s * 0.14);
    c.beginPath();
    c.arc(x, y - s * 0.16, Math.max(1, s * 0.03), 0, TAU);
    c.fill();
  }

  /** Cami: avlu duvarı, gövde, yarım ve küçük kubbeler, ana kubbe ve 2 ya da 4 minare. */
  function mosque(c, x, y, s, minarets) {
    c.fillRect(x - s * 1.5, y - s * 0.16, s * 3, s * 0.16 + 1);
    c.fillRect(x - s * 0.98, y - s * 0.4, s * 1.96, s * 0.4 + 1);
    for (const side of [-1, 1]) {
      dome(c, x + side * s * 0.58, y - s * 0.38, s * 0.3);
      dome(c, x + side * s * 0.9, y - s * 0.38, s * 0.11);
    }
    c.fillRect(x - s * 0.44, y - s * 0.56, s * 0.88, s * 0.2);
    dome(c, x, y - s * 0.54, s * 0.48);
    alem(c, x, y - s * 1.02, s);
    const spots = minarets === 4 ? [[1.15, 1.45], [1.42, 1.2]] : [[1.15, 1.4]];
    for (const [dx, height] of spots) {
      minaret(c, x - dx * s, y, s * height, s);
      minaret(c, x + dx * s, y, s * height, s);
    }
  }

  /** Minare: ince gövde, iki şerefe, sivri külah ve alem. */
  function minaret(c, x, y, height, s) {
    const bw = Math.max(2, s * 0.075);
    c.fillRect(x - bw / 2, y - height, bw, height + 1);
    for (const k of [0.62, 0.84]) c.fillRect(x - bw, y - height * k, bw * 2, Math.max(1, s * 0.03));
    c.beginPath();
    c.moveTo(x - bw * 0.62, y - height);
    c.lineTo(x, y - height - s * 0.32);
    c.lineTo(x + bw * 0.62, y - height);
    c.closePath();
    c.fill();
    alem(c, x, y - height - s * 0.3, s * 0.6);
  }

  /** Yuvarlak taş kule (Galata Kulesi gibi): seyir balkonu, konik külah, yanan pencereler. */
  function roundTower(c, x, y, s, windows) {
    const bw = s * 0.34;
    const top = y - s * 1.12;
    c.fillRect(x - bw / 2, top, bw, s * 1.12 + 1);
    c.fillRect(x - bw * 0.64, top - s * 0.02, bw * 1.28, Math.max(1.5, s * 0.06));
    c.beginPath();
    c.moveTo(x - bw * 0.56, top);
    c.lineTo(x, top - s * 0.46);
    c.lineTo(x + bw * 0.56, top);
    c.closePath();
    c.fill();
    alem(c, x, top - s * 0.44, s * 0.6);
    const size = Math.max(1.4, s * 0.045);
    for (const k of [-0.25, 0, 0.25]) windows.push({ x: x + k * bw, y: top + s * 0.12, w: size, h: size * 1.6 });
    windows.push({ x, y: top + s * 0.5, w: size, h: size * 1.6 });
  }

  /** Hisar: mazgallı sur ve konik çatılı kuleler; bayrakların yerini flags listesine yazar. */
  function fortress(c, x, y, s, flags, r) {
    const wallW = s * 2.1;
    const wallH = s * 0.42;
    c.fillRect(x - wallW / 2, y - wallH, wallW, wallH + 1);
    const m = Math.max(2, s * 0.07);
    for (let px = x - wallW / 2; px + m <= x + wallW / 2; px += m * 2) c.fillRect(px, y - wallH - m, m, m + 0.5);
    for (const [dx, tw, th] of [[-0.95, 0.42, 0.85], [0.05, 0.55, 1.12], [1, 0.4, 0.74]]) {
      const tx = x + dx * s;
      const half = (tw * s) / 2;
      const top = y - th * s;
      c.fillRect(tx - half, top, half * 2, th * s + 1);
      c.beginPath();
      c.moveTo(tx - half * 1.15, top);
      c.lineTo(tx, top - tw * s * 0.95);
      c.lineTo(tx + half * 1.15, top);
      c.closePath();
      c.fill();
      const pole = top - tw * s * 0.95 - s * 0.26;
      const lw = Math.max(1, s * 0.02);
      c.fillRect(tx - lw / 2, pole, lw, s * 0.28);
      flags.push({ x: tx + lw / 2, y: pole, size: s * 0.24, phase: r() * TAU });
    }
  }

  /** Ev: düz, beşik ya da küçük kubbeli çatı (roof = 0, 1, 2). */
  function house(c, x, y, bw, bh, roof) {
    c.fillRect(x - bw / 2, y - bh, bw, bh + 1);
    if (roof === 1) {
      c.beginPath();
      c.moveTo(x - bw * 0.58, y - bh);
      c.lineTo(x, y - bh - bw * 0.36);
      c.lineTo(x + bw * 0.58, y - bh);
      c.closePath();
      c.fill();
    } else if (roof === 2) {
      dome(c, x, y - bh, bw * 0.34);
    }
  }

  function cypress(c, x, y, height) {
    const half = height * 0.12;
    c.beginPath();
    c.moveTo(x, y - height);
    c.quadraticCurveTo(x + half * 1.7, y - height * 0.42, x + half * 0.35, y + 1);
    c.lineTo(x - half * 0.35, y + 1);
    c.quadraticCurveTo(x - half * 1.7, y - height * 0.42, x, y - height);
    c.closePath();
    c.fill();
  }

  /** Kalyon silueti (pruvası sağda), kıçında küçük bir fener. H: direklerle birlikte yükseklik. */
  function galleon(H, ratio) {
    const W = H * 1.2;
    const pad = 3;
    const HULL = '#140505';
    return prerender(W + pad * 2, H + pad * 2, ratio, (c) => {
      c.translate(pad, pad);
      const deck = H * 0.74;
      c.fillStyle = HULL;
      c.beginPath();
      c.moveTo(W * 0.01, deck - H * 0.13);
      c.lineTo(W * 0.2, deck - H * 0.13);
      c.lineTo(W * 0.25, deck);
      c.lineTo(W * 0.86, deck);
      c.lineTo(W * 0.99, deck - H * 0.09);
      c.quadraticCurveTo(W * 0.88, H, W * 0.64, H);
      c.lineTo(W * 0.2, H);
      c.quadraticCurveTo(W * 0.05, H * 0.96, W * 0.01, deck - H * 0.13);
      c.closePath();
      c.fill();
      c.strokeStyle = HULL;
      c.lineWidth = Math.max(1, H * 0.025);
      c.beginPath();
      c.moveTo(W * 0.86, deck - H * 0.02);
      c.lineTo(W * 0.99, deck - H * 0.22);
      c.stroke();

      const mast = Math.max(1.2, H * 0.03);
      for (const [mx, top, sail] of [[0.3, 0.12, 0.28], [0.54, 0.02, 0.34], [0.76, 0.16, 0.25]]) {
        const x = W * mx;
        c.fillStyle = '#2a0c0a';
        squareSail(c, x, H * (top + 0.08), W * sail * 0.72, H * 0.15);
        squareSail(c, x, H * (top + 0.27), W * sail, H * 0.3);
        c.fillStyle = HULL;
        c.fillRect(x - mast / 2, H * top, mast, deck - H * top);
        c.beginPath(); // flama, rüzgârla geriye uçar
        c.moveTo(x, H * top);
        c.lineTo(x - W * 0.09, H * (top + 0.025));
        c.lineTo(x, H * (top + 0.055));
        c.closePath();
        c.fill();
      }

      softGlow(c, W * 0.06, deck - H * 0.17, H * 0.12, '255, 180, 90', 0.8);
      c.fillStyle = '#ffcf8a';
      c.beginPath();
      c.arc(W * 0.06, deck - H * 0.17, Math.max(1, H * 0.018), 0, TAU);
      c.fill();
    });
  }

  /** Rüzgârla hafifçe şişmiş kare yelken. */
  function squareSail(c, x, y, sw, sh) {
    const bulge = sw * 0.14;
    c.beginPath();
    c.moveTo(x - sw / 2, y);
    c.lineTo(x + sw / 2, y);
    c.quadraticCurveTo(x + sw / 2 + bulge, y + sh / 2, x + sw / 2, y + sh);
    c.lineTo(x - sw / 2, y + sh);
    c.quadraticCurveTo(x - sw / 2 + bulge, y + sh / 2, x - sw / 2, y);
    c.closePath();
    c.fill();
  }


  /* ============================================================ GÜNEŞLİ GÜN */
  // Çizerek Anlatıyorum: güneşli bir günde kasabanın kenarı, gündelik hayat. Gökte
  // gülümseyen güneş, ağır ağır kayan bulutlar ve bir uçurtma; tepelerde evler, ağaçlar
  // ve yavaşça dönen bir yel değirmeni. Yoldan ara sıra bir araba geçer; kaldırımda
  // insanlar yürür (köpeğini gezdiren, elinde balonla çocuk, bisikletli), bankta biri
  // gazete okur. Hareket eden şeyler az ve yavaş: göz yormasın.

  function createDay() {
    const SKIN = ['#f6d2b5', '#eab896', '#c98d63', '#8d5a3b'];
    const SHIRT = ['#ff6b6b', '#4d96ff', '#ffc93c', '#6bcb77', '#b983ff', '#ff9f43', '#00b8a9', '#f78fb3'];
    const PANTS = ['#3d5a80', '#2b2d42', '#6c757d', '#7b5e57', '#264653'];
    const HAIR = ['#2b2118', '#5a3825', '#a0522d', '#e2b866', '#1c1c1c'];
    const WALLS = ['#fff1d6', '#ffe0c2', '#f7f3ea', '#ffd9d0'];
    const ROOFS = ['#e0604c', '#c9503f', '#f08a4b', '#b5523b'];
    const CARS = ['#ff6b6b', '#4d96ff', '#ffc93c', '#6bcb77', '#f4f4f4'];
    const TEXT_TOP = 130;    // kanal adı ve bölüm başlığı ekranın tepesinden bu
    const TEXT_BOTTOM = 240; // iki yükseklik (piksel) arasında durur

    let w = 0;
    let h = 0;
    let P = 40; // bir yetişkinin boyu (piksel)
    let backdrop = null;
    let street = null;
    let sun = null;
    let mill = null;
    let kites = [];
    let paper = null;
    let sheet = 20; // uçurtma yaprağının yarı genişliği
    let clouds = [];
    let carSprites = [];
    let car = null;
    let nextCar = 3;
    let flock = null;
    let nextFlock = 10;
    let walkers = [];
    let respawn = [];
    let lanes = [];
    let roadY = 0;

    function resize(width, height, ratio) {
      w = width;
      h = height;
      const r = seeded(71);
      const big = Math.max(w, h);
      const narrow = w < 700;
      const u = clamp(Math.min(w, h) * 0.05, 16, 40); // tepelerdeki ev ve ağaçların ölçüsü
      P = clamp(Math.min(w, h) * 0.075, 30, 58);
      roadY = h * 0.776;
      lanes = [h * 0.862, h * 0.896]; // kaldırımda arka ve ön şerit

      const ridge = (base, amp) => {
        const a = r() * TAU;
        const b = r() * TAU;
        return (x) => base - amp * (0.6 * Math.sin((x / w) * Math.PI * 1.6 + a) + 0.4 * Math.sin((x / w) * Math.PI * 3.7 + b));
      };
      const far = ridge(h * 0.6, h * 0.035);
      const mid = ridge(h * 0.67, h * 0.022);
      const fillRidge = (c, line, color) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, h);
        for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, line(x));
        c.lineTo(w, h);
        c.closePath();
        c.fill();
      };

      const sunR = clamp(Math.min(w, h) * 0.06, 22, 48);
      sun = { x: w * 0.84, y: h * 0.15, rays: sunRays(sunR, ratio), face: sunFace(sunR, ratio) };
      const millSize = u * 1.3;
      const millX = w * (narrow ? 0.88 : 0.8);
      mill = { x: millX, y: far(millX) + 2 - millSize * 1.52, size: millSize };

      // İki uçurtma: ikisi de üstüne resim çizilmiş birer defter yaprağı. Geniş ekranda
      // kartların iki yanında, dar ekranda kartların altında uçar; değirmene değmez.
      sheet = clamp(P * 0.5, 17, 30);
      paper = paperSheet(sheet, ratio);
      const side = (w - 680) / 2;                  // kartlarla ekranın kenarı arasındaki boşluk
      const beside = side > sheet * 4.4;
      const clear = millSize * 1.2 + sheet * 1.5;  // değirmen kanatlarından bu kadar uzak
      const lowY = Math.max(h * 0.47, TEXT_BOTTOM + 140);
      const kidX = w * (narrow ? 0.12 : 0.09);
      const leftX = beside ? Math.min(w * 0.17, side - sheet * 1.4) : w * 0.3;
      const rightX = beside ? clamp(w - side * 0.32, mill.x + clear, w - sheet * 1.4) : Math.min(w * 0.74, mill.x - clear);
      kites = [
        { // solda bir çocuk; yaprakta ampul
          dir: 1, flyerX: kidX, H: P * 0.68, kid: true,
          x: leftX, y: beside ? h * 0.3 : lowY, sketch: SKETCHES.bulb, start: 0.6,
          look: { skin: pick(SKIN, r), shirt: '#ff6b6b', pants: '#3d5a80', hair: pick(HAIR, r), cap: '#ffc93c' },
        },
        { // en sağda bir genç kız; yaprakta roket
          dir: -1, flyerX: Math.min(w - P * 0.6, rightX + (leftX - kidX)), H: P * 0.95, kid: false,
          x: rightX, y: beside ? h * 0.33 : lowY - sheet * 1.6, sketch: SKETCHES.rocket, start: 1.8,
          look: { skin: '#eab896', shirt: '#00b8a9', pants: '#2b2d42', hair: '#5a3825', long: true },
        },
      ];
      for (const k of kites) k.flyerY = h * 0.728;

      backdrop = prerender(w, h, ratio, (c) => {
        const sky = c.createLinearGradient(0, 0, 0, h * 0.66);
        sky.addColorStop(0, '#2f80d8');
        sky.addColorStop(0.5, '#559fe8');
        sky.addColorStop(1, '#c4e8ff');
        c.fillStyle = sky;
        c.fillRect(0, 0, w, h);
        softGlow(c, sun.x, sun.y, big * 0.5, '255, 240, 180', 0.35);

        fillRidge(c, far, '#a8db8d'); // uzak tepeler
        c.fillStyle = '#93cf7b';
        for (let x = r() * u * 2; x < w; x += u * span(r, 1.6, 3.4)) {
          if (Math.abs(x - millX) < millSize) continue;
          c.beginPath();
          c.arc(x, far(x) - u * 0.1, u * span(r, 0.22, 0.34), 0, TAU);
          c.fill();
        }
        windmillTower(c, millX, far(millX) + 2, millSize);

        // köyün olduğu tepe ve çayır: evler ve ağaçlar, arkadakiler önce çizilir
        fillRidge(c, mid, '#86cc6c');
        const things = [];
        for (const at of narrow ? [0.22, 0.6] : [0.12, 0.3, 0.55, 0.68]) {
          const x = w * (at + span(r, -0.02, 0.02));
          const y = mid(x) + u * 0.3;
          const s = u * span(r, 0.85, 1.05);
          const wall = pick(WALLS, r);
          const roof = pick(ROOFS, r);
          things.push({ y, draw: () => cottage(c, x, y, s, wall, roof) });
        }
        for (let x = r() * u * 2; x < w; x += u * span(r, 1.8, 3.6)) {
          const y = mid(x) + u * span(r, 0.25, 0.75);
          const s = u * span(r, 0.6, 0.95);
          things.push({ y, draw: () => leafyTree(c, x, y, s) });
        }
        things.sort((a, b) => a.y - b.y);
        for (const thing of things) thing.draw();

        // yol: üst kenar çizgisi ve kesik orta çizgi
        const roadTop = h * 0.735;
        const roadBottom = h * 0.79;
        c.fillStyle = '#8e97a4';
        c.fillRect(0, roadTop, w, roadBottom - roadTop);
        c.fillStyle = '#a9b1bc';
        c.fillRect(0, roadTop, w, Math.max(2, h * 0.004));
        c.fillStyle = 'rgba(255, 255, 255, 0.85)';
        const dash = clamp(w * 0.03, 18, 34);
        for (let x = r() * dash; x < w; x += dash * 2) c.fillRect(x, (roadTop + roadBottom) / 2 - 1.5, dash, 3);
      });

      // Ön taraf: yol kenarındaki çimen, ağaçlar, lambalar, kaldırım ve bank. Arabalar
      // bunun arkasından, yürüyenler önünden geçer.
      street = prerender(w, h, ratio, (c) => {
        const verge = h * 0.79;
        const walkTop = h * 0.83;
        const walkBottom = h * 0.912;
        c.fillStyle = '#7cc466';
        c.fillRect(0, verge, w, walkTop - verge + 1);
        const benchX = w * (narrow ? 0.68 : 0.62);
        const trees = [];
        for (let x = w * span(r, 0.02, 0.08); x < w + u; x += w * span(r, 0.2, 0.32)) {
          if (kites.every((k) => Math.abs(x - k.flyerX) > u * 1.4)) trees.push(x); // uçurtmacıları kapatmasın
        }
        for (const x of trees) leafyTree(c, x, walkTop + 2, u * span(r, 1.25, 1.55));

        c.fillStyle = '#ead9b8';
        c.fillRect(0, walkTop, w, walkBottom - walkTop);
        c.fillStyle = '#d3c09a';
        c.fillRect(0, walkTop, w, Math.max(2, h * 0.005));
        c.strokeStyle = 'rgba(150, 120, 80, 0.22)';
        c.lineWidth = 1;
        const tile = clamp(P * 1.1, 34, 60);
        c.beginPath();
        for (let x = 0; x < w + tile; x += tile) {
          c.moveTo(x, walkTop + 3);
          c.lineTo(x - tile * 0.25, walkBottom);
        }
        c.stroke();

        for (let i = 0; i < trees.length - 1; i++) {
          const x = (trees[i] + trees[i + 1]) / 2;
          if (Math.abs(x - benchX) > P) lampPost(c, x, walkTop + 2, P * 0.95);
        }
        const reader = { skin: pick(SKIN, r), shirt: pick(SHIRT, r), pants: pick(PANTS, r), hair: pick(HAIR, r) };
        benchWithReader(c, benchX, walkTop + P * 0.16, P, reader);

        const grass = c.createLinearGradient(0, walkBottom, 0, h);
        grass.addColorStop(0, '#6fc35c');
        grass.addColorStop(1, '#5aa94b');
        c.fillStyle = grass;
        c.fillRect(0, walkBottom, w, h - walkBottom);
        c.fillStyle = '#d3c09a';
        c.fillRect(0, walkBottom - 2, w, 3);
        for (let i = clamp(Math.round(w / 16), 16, 120); i > 0; i--) {
          const color = pick(['#ff6b8a', '#ffd24a', '#ffffff', '#b28cff', '#ff9f43'], r);
          flower(c, r() * w, walkBottom + span(r, 0.25, 0.85) * (h - walkBottom), clamp(P * 0.05, 1.6, 3), color);
        }
      });

      // Bulutlar kanal adının ve bölüm başlığının arkasından geçmesin (beyaz yazı beyaz
      // bulutta okunmaz): küçükler en tepede, büyükler yazıların altında dolaşır.
      clouds = [];
      for (let i = clamp(Math.round(w / 300), 3, 6); i > 0; i--) {
        const high = i % 2 === 0;
        const width = high ? clamp(w * span(r, 0.08, 0.12), 80, 140) : clamp(w * span(r, 0.14, 0.22), 100, 240);
        const half = width * 0.25;
        const y = high
          ? span(r, half + 6, Math.max(half + 6, TEXT_TOP - half))
          : span(r, TEXT_BOTTOM + half, Math.max(TEXT_BOTTOM + half, h * 0.47 - half)); // değirmenin üstünde kalır
        clouds.push({ sprite: puffyCloud(width, ratio), x: r() * w, y, vx: span(r, 3, 7) });
      }
      carSprites = CARS.map((color) => carSprite(color, clamp(P * 1.5, 46, 84), ratio));

      const count = clamp(Math.round(w / 240), 3, 6);
      walkers = Array.from({ length: count }, (_, i) => newWalker(((i + 0.2 + Math.random() * 0.6) / count) * w, Math.random() < 0.5 ? 1 : -1));
      respawn = [];
      car = null;
      nextCar = rand(2, 6);
      flock = null;
      nextFlock = rand(8, 16);
    }

    function newWalker(x, dir) {
      const roll = Math.random();
      const kind = roll < 0.15 ? 'bike' : roll < 0.33 ? 'dog' : roll < 0.48 ? 'kid' : 'walk';
      const lane = dir > 0 ? 0 : 1; // sağa gidenler arka, sola gidenler ön şeritte
      const H = P * (kind === 'kid' ? 0.68 : rand(0.92, 1.05)) * (lane === 0 ? 0.94 : 1);
      const pace = kind === 'bike' ? rand(46, 60) : kind === 'kid' ? rand(24, 30) : rand(19, 27);
      return {
        kind, lane, dir, x, H,
        speed: pace * (P / 46),
        step: Math.random() * TAU,
        look: {
          skin: pick(SKIN),
          shirt: pick(SHIRT),
          pants: pick(PANTS),
          hair: pick(HAIR),
          cap: Math.random() < 0.2 ? pick(SHIRT) : null,
          long: Math.random() < 0.4,
        },
        dog: pick(['#c68b59', '#8d6e63', '#6d4c41', '#3a3a3a']), // kaldırımdan ayırt edilsin diye açık renk yok
        balloon: pick(['#ff5a5f', '#ffd23f', '#4d96ff', '#b983ff']),
        bike: pick(['#e63946', '#2a9d8f', '#457b9d', '#f4a261']),
      };
    }

    function newFlock() {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const size = clamp(P * 0.11, 4, 7);
      const reach = size * 16;
      return {
        x: dir > 0 ? -reach : w + reach,
        y: rand(TEXT_BOTTOM + 20, Math.max(TEXT_BOTTOM + 20, h * 0.45)), // yazıların altından uçar
        vx: dir * Math.max(w / 20, 20),
        size,
        reach,
        birds: Array.from({ length: Math.round(rand(2, 4)) }, (_, i) => ({
          dx: i === 0 ? 0 : -dir * rand(size * 2.5, size * 10),
          dy: i === 0 ? 0 : rand(-size * 3, size * 3),
          flap: rand(5.5, 7.5),
          phase: Math.random() * TAU,
        })),
      };
    }

    function update(dt) {
      for (const cloud of clouds) {
        cloud.x += cloud.vx * dt;
        if (cloud.x - cloud.sprite.width / 2 > w) cloud.x = -cloud.sprite.width / 2;
      }

      if (car) {
        car.x += car.vx * dt;
        if (car.x < -car.sprite.width || car.x > w + car.sprite.width) {
          car = null;
          nextCar = rand(7, 15);
        }
      } else {
        nextCar -= dt;
        if (nextCar <= 0) {
          const dir = Math.random() < 0.5 ? 1 : -1;
          const sprite = pick(carSprites);
          car = { sprite, dir, x: dir > 0 ? -sprite.width : w + sprite.width, vx: dir * Math.max(w / 22, 40) };
        }
      }

      if (flock) {
        flock.x += flock.vx * dt;
        if (flock.x < -flock.reach || flock.x > w + flock.reach) {
          flock = null;
          nextFlock = rand(18, 32);
        }
      } else {
        nextFlock -= dt;
        if (nextFlock <= 0) flock = newFlock();
      }

      for (const p of walkers) {
        p.x += p.dir * p.speed * dt;
        p.step += (p.speed * dt) / (p.H * (p.kind === 'bike' ? 0.21 : 0.128)); // ayaklar kaymasın
      }
      // ekrandan çıkanın yerine biraz sonra kenardan yeni biri gelir
      walkers = walkers.filter((p) => {
        if (p.x > -P * 2.2 && p.x < w + P * 2.2) return true;
        respawn.push(rand(1.5, 6));
        return false;
      });
      for (let i = respawn.length - 1; i >= 0; i--) {
        respawn[i] -= dt;
        if (respawn[i] <= 0) {
          respawn.splice(i, 1);
          const dir = Math.random() < 0.5 ? 1 : -1;
          walkers.push(newWalker(dir > 0 ? -P * 2 : w + P * 2, dir));
        }
      }
    }

    function draw(c, t) {
      c.drawImage(backdrop.image, 0, 0, w, h);

      c.save(); // güneşin ışınları ağır ağır döner, yüzü sabit kalır
      c.translate(sun.x, sun.y);
      c.rotate(t * 0.06);
      c.drawImage(sun.rays.image, -sun.rays.width / 2, -sun.rays.height / 2, sun.rays.width, sun.rays.height);
      c.restore();
      drawSprite(c, sun.face, sun.x, sun.y);

      for (const cloud of clouds) drawSprite(c, cloud.sprite, cloud.x, cloud.y);
      millBlades(c, mill.x, mill.y, mill.size, t * 0.45);

      if (flock) {
        const s = flock.size;
        c.strokeStyle = 'rgba(40, 55, 80, 0.7)';
        c.lineWidth = Math.max(1.2, s * 0.25);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (const b of flock.birds) {
          const x = flock.x + b.dx;
          const y = flock.y + b.dy + Math.sin(t * 0.9 + b.phase) * s * 0.5;
          const flap = Math.sin(t * b.flap + b.phase);
          c.beginPath();
          c.moveTo(x - s, y - flap * s * 0.55);
          c.quadraticCurveTo(x - s * 0.45, y - s * 0.3 - flap * s * 0.12, x, y);
          c.quadraticCurveTo(x + s * 0.45, y - s * 0.3 - flap * s * 0.12, x + s, y - flap * s * 0.55);
          c.stroke();
        }
      }

      // çayırda uçurtma uçuranlar; yapraktaki resim sayfa açılınca kalemle çizilir
      for (const k of kites) {
        const phase = k.dir > 0 ? 0 : 2;
        const kx = k.x + Math.sin(t * 0.6 + phase) * w * 0.012;
        const ky = k.y + Math.sin(t * 0.9 + 1 + phase) * h * 0.012;
        const hand = person(c, k.flyerX, k.flyerY, k.H, k.dir, 0, k.look, { kid: k.kid, stand: true, armUp: true });
        c.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(hand[0], hand[1]);
        c.quadraticCurveTo((hand[0] + kx) / 2 + k.dir * w * 0.03, (hand[1] + ky) / 2 + h * 0.05, kx, ky + sheet * 0.4);
        c.stroke();
        const ink = reducedMotion.matches ? 1 : clamp((t - k.start) / 3.2, 0, 1);
        paperKite(c, kx, ky, sheet, t, k.dir, paper, k.sketch, ink);
      }

      if (car) {
        const { image, width: cw, height: ch } = car.sprite;
        c.save();
        c.translate(car.x, roadY);
        if (car.dir < 0) c.scale(-1, 1);
        c.drawImage(image, -cw / 2, -ch, cw, ch);
        c.restore();
      }

      c.drawImage(street.image, 0, 0, w, h);

      for (const lane of [0, 1]) { // önce arka şerit
        const y = lanes[lane];
        for (const p of walkers) {
          if (p.lane !== lane) continue;
          if (p.kind === 'bike') {
            cyclist(c, p.x, y, p.H, p.dir, p.step, p.look, p.bike);
            continue;
          }
          const collar = p.kind === 'dog' ? dog(c, p.x + p.dir * p.H * 0.62, y, p.H, p.dir, p.step, p.dog, t) : null;
          const front = person(c, p.x, y, p.H, p.dir, p.step, p.look, { kid: p.kind === 'kid', reach: p.kind !== 'walk' });
          if (collar) { // tasma
            c.strokeStyle = '#c0392b';
            c.lineWidth = 1.2;
            c.beginPath();
            c.moveTo(front[0], front[1]);
            c.quadraticCurveTo((front[0] + collar[0]) / 2, Math.max(front[1], collar[1]) + p.H * 0.06, collar[0], collar[1]);
            c.stroke();
          } else if (p.kind === 'kid') {
            balloon(c, front, p.H, p.balloon, p.dir, t);
          }
        }
      }
    }

    return { resize, update, draw };
  }

  /** Yandan görünen bir insan: ayakları (x, y) noktasında, dir yönüne bakar. Öndeki elinin yerini döndürür. */
  function person(c, x, y, H, dir, step, look, pose = {}) {
    const swing = pose.stand ? 0 : Math.sin(step) * 0.48;
    const bob = pose.stand ? 0 : Math.abs(Math.cos(step)) * H * 0.025;
    const leg = H * 0.4;
    const hipY = y - leg * 0.98 - bob;
    const shoulderY = hipY - H * (pose.kid ? 0.25 : 0.3);
    const headR = H * (pose.kid ? 0.15 : 0.12);
    c.lineCap = 'round';
    c.lineJoin = 'round';

    for (const k of [-1, 1]) { // bacaklar ve ayakkabılar
      const fx = x + Math.sin(swing * k) * leg;
      const fy = hipY + Math.cos(swing * k) * leg;
      c.strokeStyle = look.pants;
      c.lineWidth = H * 0.1;
      c.beginPath();
      c.moveTo(x, hipY);
      c.lineTo(fx, fy);
      c.stroke();
      c.strokeStyle = '#33313b';
      c.lineWidth = H * 0.07;
      c.beginPath();
      c.moveTo(fx - dir * H * 0.01, fy);
      c.lineTo(fx + dir * H * 0.06, fy);
      c.stroke();
    }

    const armLength = H * (pose.kid ? 0.25 : 0.29);
    const arm = (k) => {
      let a = -swing * 0.9 * k; // yürürken sallanır
      if (k === 1 && pose.armUp) a = dir * 2.5; // uçurtma ipini tutar
      else if (k === 1 && pose.reach) a = dir * 0.75; // tasmayı ya da balonu tutar
      const sy = shoulderY + H * 0.03;
      const hx = x + Math.sin(a) * armLength;
      const hy = sy + Math.cos(a) * armLength;
      c.strokeStyle = look.shirt;
      c.lineWidth = H * 0.075;
      c.beginPath();
      c.moveTo(x, sy);
      c.lineTo(hx, hy);
      c.stroke();
      c.fillStyle = look.skin;
      c.beginPath();
      c.arc(hx, hy, H * 0.035, 0, TAU);
      c.fill();
      return [hx, hy];
    };

    arm(-1);
    c.strokeStyle = look.shirt; // gövde
    c.lineWidth = H * (pose.kid ? 0.23 : 0.21);
    c.beginPath();
    c.moveTo(x, hipY - H * 0.02);
    c.lineTo(x, shoulderY + H * 0.04);
    c.stroke();
    personHead(c, x + dir * H * 0.01, shoulderY - headR * 1.05, headR, dir, look);
    return arm(1);
  }

  /** Baş: saç, yüz, göz ve isteğe bağlı şapka. */
  function personHead(c, x, y, r, dir, look) {
    c.fillStyle = look.hair;
    c.beginPath();
    c.arc(x - dir * r * 0.15, y - r * 0.12, r * 1.02, 0, TAU);
    if (look.long) {
      c.moveTo(x - dir * r * 0.55 + r * 0.5, y + r * 0.45);
      c.ellipse(x - dir * r * 0.55, y + r * 0.45, r * 0.5, r * 0.85, 0, 0, TAU);
    }
    c.fill();
    c.fillStyle = look.skin;
    c.beginPath();
    c.arc(x + dir * r * 0.1, y + r * 0.1, r * 0.9, 0, TAU);
    c.fill();
    c.fillStyle = '#2b2b33';
    c.beginPath();
    c.arc(x + dir * r * 0.5, y + r * 0.02, Math.max(0.8, r * 0.11), 0, TAU);
    c.fill();
    if (look.cap) {
      c.fillStyle = look.cap;
      c.beginPath();
      c.arc(x, y - r * 0.15, r, Math.PI, 0);
      c.closePath();
      c.fill();
      c.fillRect(x, y - r * 0.28, dir * r * 1.25, r * 0.22); // siperlik
    }
  }

  /** Köpek: ayakları y'de, yüzü dir yönüne; kuyruğunu sallar. Tasmanın takıldığı noktayı döndürür. */
  function dog(c, x, y, H, dir, step, color, t) {
    const s = H * 0.17;
    const legLength = H * 0.11;
    const bodyY = y - legLength - s * 0.3;
    c.lineCap = 'round';
    c.strokeStyle = color;
    c.lineWidth = Math.max(1.5, H * 0.045);
    for (const [dx, k] of [[-0.6, 1], [-0.35, -1], [0.45, -1], [0.7, 1]]) {
      const a = Math.sin(step * 1.5) * 0.5 * k;
      const lx = x + dir * dx * s;
      c.beginPath();
      c.moveTo(lx, bodyY + s * 0.15);
      c.lineTo(lx + Math.sin(a) * legLength, y);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(x - dir * s * 0.9, bodyY - s * 0.1);
    c.quadraticCurveTo(x - dir * s * 1.3, bodyY - s * 0.3, x - dir * s * 1.25, bodyY - s * 0.75 + Math.sin(t * 12) * s * 0.18);
    c.stroke();
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, bodyY, s, s * 0.42, 0, 0, TAU);
    c.fill();
    const hx = x + dir * s;
    const hy = bodyY - s * 0.45;
    c.beginPath();
    c.arc(hx, hy, s * 0.42, 0, TAU);
    c.moveTo(hx + dir * s * 0.38 + s * 0.26, hy + s * 0.1);
    c.ellipse(hx + dir * s * 0.38, hy + s * 0.1, s * 0.26, s * 0.18, 0, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(0, 0, 0, 0.25)'; // kulak
    c.beginPath();
    c.ellipse(hx - dir * s * 0.18, hy - s * 0.02, s * 0.15, s * 0.3, dir * 0.4, 0, TAU);
    c.fill();
    c.fillStyle = '#2b2b33';
    c.beginPath();
    c.arc(hx + dir * s * 0.62, hy + s * 0.05, Math.max(1, s * 0.09), 0, TAU);
    c.moveTo(hx + dir * s * 0.15 + Math.max(0.8, s * 0.07), hy - s * 0.1);
    c.arc(hx + dir * s * 0.15, hy - s * 0.1, Math.max(0.8, s * 0.07), 0, TAU);
    c.fill();
    return [hx - dir * s * 0.2, hy + s * 0.35];
  }

  /** Çocuğun elindeki balon; ipiyle birlikte hafifçe salınır. */
  function balloon(c, hand, H, color, dir, t) {
    const bx = hand[0] - dir * H * 0.12 + Math.sin(t * 1.1) * H * 0.04;
    const by = hand[1] - H * 0.95 + Math.sin(t * 1.4) * H * 0.03;
    c.strokeStyle = 'rgba(60, 60, 70, 0.6)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(hand[0], hand[1]);
    c.quadraticCurveTo(hand[0] - dir * H * 0.12, (hand[1] + by) / 2, bx, by + H * 0.24);
    c.stroke();
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(bx, by, H * 0.2, H * 0.24, 0, 0, TAU);
    c.moveTo(bx, by + H * 0.23);
    c.lineTo(bx - H * 0.04, by + H * 0.29);
    c.lineTo(bx + H * 0.04, by + H * 0.29);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255, 255, 255, 0.45)';
    c.beginPath();
    c.ellipse(bx - H * 0.07, by - H * 0.09, H * 0.045, H * 0.08, -0.4, 0, TAU);
    c.fill();
  }

  /** Bisikletli: tekerlekler döner, bacaklar pedal çevirir. */
  function cyclist(c, x, y, H, dir, step, look, frame) {
    const R = H * 0.21;
    const wy = y - R;
    const rear = x - dir * H * 0.34;
    const front = x + dir * H * 0.34;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#33313b';
    c.lineWidth = Math.max(1.5, H * 0.035);
    for (const wx of [rear, front]) {
      c.beginPath();
      c.arc(wx, wy, R, 0, TAU);
      c.stroke();
    }
    c.lineWidth = Math.max(0.8, H * 0.012);
    c.beginPath();
    for (const wx of [rear, front]) {
      for (let i = 0; i < 3; i++) {
        const a = step * dir + (i * Math.PI) / 3;
        c.moveTo(wx - Math.cos(a) * R, wy - Math.sin(a) * R);
        c.lineTo(wx + Math.cos(a) * R, wy + Math.sin(a) * R);
      }
    }
    c.stroke();

    const seat = [x - dir * H * 0.12, wy - H * 0.4];
    const bar = [front - dir * H * 0.06, wy - H * 0.46];
    c.strokeStyle = frame;
    c.lineWidth = Math.max(1.5, H * 0.04);
    c.beginPath();
    c.moveTo(rear, wy);
    c.lineTo(x, wy);
    c.lineTo(seat[0], seat[1] + H * 0.04);
    c.closePath();
    c.moveTo(x, wy);
    c.lineTo(bar[0], bar[1] + H * 0.08);
    c.lineTo(front, wy);
    c.moveTo(seat[0], seat[1] + H * 0.04);
    c.lineTo(bar[0], bar[1] + H * 0.08);
    c.lineTo(bar[0], bar[1]);
    c.stroke();

    for (const k of [0, 1]) { // pedal çeviren bacaklar
      const a = step + k * Math.PI;
      const px = x + Math.cos(a) * H * 0.1;
      const py = wy + Math.sin(a) * H * 0.1;
      c.strokeStyle = look.pants;
      c.lineWidth = H * 0.09;
      c.beginPath();
      c.moveTo(seat[0], seat[1]);
      c.lineTo((seat[0] + px) / 2 + dir * H * 0.1, (seat[1] + py) / 2 - H * 0.03);
      c.lineTo(px, py);
      c.stroke();
    }
    const shoulder = [seat[0] + dir * H * 0.12, seat[1] - H * 0.28];
    c.strokeStyle = look.shirt;
    c.lineWidth = H * 0.21;
    c.beginPath();
    c.moveTo(seat[0], seat[1] - H * 0.02);
    c.lineTo(shoulder[0], shoulder[1] + H * 0.03);
    c.stroke();
    c.lineWidth = H * 0.075;
    c.beginPath();
    c.moveTo(shoulder[0], shoulder[1] + H * 0.03);
    c.lineTo(bar[0], bar[1]);
    c.stroke();
    personHead(c, shoulder[0] + dir * H * 0.04, shoulder[1] - H * 0.13, H * 0.12, dir, look);
  }

  /** Bankta oturup gazete okuyan biri (sağa bakar). y: kaldırımın zemini. */
  function benchWithReader(c, x, y, P, look) {
    c.fillStyle = '#4a4a55';
    c.fillRect(x - P * 0.42, y - P * 0.3, P * 0.05, P * 0.3);
    c.fillRect(x + P * 0.37, y - P * 0.3, P * 0.05, P * 0.3);
    c.fillRect(x - P * 0.47, y - P * 0.64, P * 0.04, P * 0.32);
    c.fillRect(x + P * 0.43, y - P * 0.64, P * 0.04, P * 0.32);
    c.fillStyle = '#a0704a';
    for (const top of [0.34, 0.5, 0.64]) c.fillRect(x - P * 0.5, y - P * top, P, P * 0.07);

    const hx = x - P * 0.12; // kalça
    const hy = y - P * 0.37;
    c.lineCap = 'round';
    c.strokeStyle = look.pants;
    c.lineWidth = P * 0.1;
    c.beginPath();
    c.moveTo(hx, hy);
    c.lineTo(hx + P * 0.24, hy);
    c.lineTo(hx + P * 0.26, y - P * 0.03);
    c.stroke();
    c.strokeStyle = '#33313b';
    c.lineWidth = P * 0.07;
    c.beginPath();
    c.moveTo(hx + P * 0.25, y - P * 0.03);
    c.lineTo(hx + P * 0.33, y - P * 0.03);
    c.stroke();
    c.strokeStyle = look.shirt;
    c.lineWidth = P * 0.21;
    c.beginPath();
    c.moveTo(hx, hy - P * 0.02);
    c.lineTo(hx - P * 0.02, hy - P * 0.28);
    c.stroke();
    personHead(c, hx, hy - P * 0.43, P * 0.12, 1, look);
    c.save(); // gazete
    c.translate(hx + P * 0.2, hy - P * 0.32);
    c.rotate(-0.12);
    c.fillStyle = '#f7f7f2';
    c.fillRect(-P * 0.02, -P * 0.17, P * 0.2, P * 0.3);
    c.fillStyle = 'rgba(80, 80, 90, 0.45)';
    for (let i = 0; i < 4; i++) c.fillRect(P * 0.02, -P * 0.12 + i * P * 0.06, P * 0.13, P * 0.015);
    c.restore();
    c.strokeStyle = look.shirt;
    c.lineWidth = P * 0.075;
    c.beginPath();
    c.moveTo(hx, hy - P * 0.24);
    c.lineTo(hx + P * 0.18, hy - P * 0.24);
    c.stroke();
  }

  function lampPost(c, x, y, size) {
    c.fillStyle = '#3d4a5c';
    c.fillRect(x - size * 0.025, y - size * 1.6, size * 0.05, size * 1.6);
    c.fillRect(x - size * 0.07, y - size * 0.05, size * 0.14, size * 0.05);
    c.beginPath();
    c.moveTo(x - size * 0.12, y - size * 1.6);
    c.lineTo(x + size * 0.12, y - size * 1.6);
    c.lineTo(x + size * 0.07, y - size * 1.78);
    c.lineTo(x - size * 0.07, y - size * 1.78);
    c.closePath();
    c.fill();
    c.fillStyle = '#fff3c4';
    c.fillRect(x - size * 0.06, y - size * 1.72, size * 0.12, size * 0.1);
  }

  function leafyTree(c, x, y, s) {
    c.fillStyle = '#8b5e3c';
    c.fillRect(x - s * 0.08, y - s * 0.75, s * 0.16, s * 0.76);
    c.fillStyle = '#4fa34a';
    c.beginPath();
    for (const [dx, dy, radius] of [[0, -1.1, 0.52], [-0.36, -0.82, 0.38], [0.38, -0.84, 0.4]]) {
      c.moveTo(x + dx * s + radius * s, y + dy * s);
      c.arc(x + dx * s, y + dy * s, radius * s, 0, TAU);
    }
    c.fill();
    c.fillStyle = 'rgba(255, 255, 255, 0.14)';
    c.beginPath();
    c.arc(x - s * 0.14, y - s * 1.24, s * 0.24, 0, TAU);
    c.fill();
  }

  /** Kırmızı çatılı küçük ev: baca, kapı, pencere. y: zemin. */
  function cottage(c, x, y, s, wall, roof) {
    const W = s * 1.2;
    const H = s * 0.85;
    c.fillStyle = '#9b4a3c';
    c.fillRect(x + W * 0.2, y - H - s * 0.5, s * 0.14, s * 0.34);
    c.fillStyle = wall;
    c.fillRect(x - W / 2, y - H, W, H);
    c.fillStyle = roof;
    c.beginPath();
    c.moveTo(x - W * 0.62, y - H + 1);
    c.lineTo(x, y - H - s * 0.6);
    c.lineTo(x + W * 0.62, y - H + 1);
    c.closePath();
    c.fill();
    c.fillStyle = '#9a6a48';
    c.fillRect(x - W * 0.32, y - H * 0.55, W * 0.22, H * 0.55);
    c.fillStyle = '#bfe6ff';
    c.fillRect(x + W * 0.08, y - H * 0.7, W * 0.26, H * 0.3);
    c.fillStyle = 'rgba(255, 255, 255, 0.9)';
    c.fillRect(x + W * 0.2, y - H * 0.7, W * 0.025, H * 0.3);
  }

  function windmillTower(c, x, y, s) {
    c.fillStyle = '#f3ede2';
    c.beginPath();
    c.moveTo(x - s * 0.32, y);
    c.lineTo(x - s * 0.2, y - s * 1.4);
    c.lineTo(x + s * 0.2, y - s * 1.4);
    c.lineTo(x + s * 0.32, y);
    c.closePath();
    c.fill();
    c.fillStyle = '#d9604c';
    c.beginPath();
    c.moveTo(x - s * 0.27, y - s * 1.38);
    c.quadraticCurveTo(x, y - s * 1.85, x + s * 0.27, y - s * 1.38);
    c.closePath();
    c.fill();
    c.fillStyle = '#9a6a48';
    c.beginPath();
    c.moveTo(x - s * 0.08, y);
    c.lineTo(x - s * 0.08, y - s * 0.22);
    c.arc(x, y - s * 0.22, s * 0.08, Math.PI, 0);
    c.lineTo(x + s * 0.08, y);
    c.closePath();
    c.fill();
    c.fillStyle = '#8fb8d8';
    c.fillRect(x - s * 0.06, y - s * 0.9, s * 0.12, s * 0.16);
  }

  function millBlades(c, x, y, s, angle) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.fillStyle = '#fbf8f1';
    c.strokeStyle = 'rgba(150, 130, 110, 0.6)';
    c.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.fillRect(s * 0.1, -s * 0.03, s * 1.05, s * 0.06);
      c.fillRect(s * 0.35, s * 0.03, s * 0.8, s * 0.2);
      c.strokeRect(s * 0.35, s * 0.03, s * 0.8, s * 0.2);
    }
    c.fillStyle = '#8a6a50';
    c.beginPath();
    c.arc(0, 0, s * 0.08, 0, TAU);
    c.fill();
    c.restore();
  }

  /* Uçurtma olan defter yapraklarındaki çizimler. Ölçü birimi yaprağın yarı genişliği
     (x -1..1, y aşağı doğru artar). lines: kalemin sırayla çizdiği çizgiler; paint: en son
     boyanan yerler (nokta listesi ya da { circle: [x, y, yarıçap] }). */
  const SKETCHES = (() => {
    const deg = Math.PI / 180;
    const arc = (cx, cy, r, from, to) => {
      const points = [];
      const steps = Math.ceil(Math.abs(to - from) / (12 * deg));
      for (let i = 0; i <= steps; i++) {
        const a = from + ((to - from) * i) / steps;
        const k = r * (1 + 0.035 * Math.sin(a * 3 + 1)); // elle çizilmiş gibi hafif yamuk
        points.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k]);
      }
      return points;
    };
    const plus = (x, y, r) => [[[x - r, y], [x + r, y]], [[x, y - r], [x, y + r]]];
    const measured = (sketch) => {
      sketch.length = 0;
      for (const line of sketch.lines) {
        for (let i = 1; i < line.length; i++) {
          sketch.length += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
        }
      }
      return sketch;
    };

    // Ampul (fikir): cam, tel, duy ve çevresinde parlama çizgileri
    const glass = -0.2;
    const bulb = measured({
      lines: [
        [[-0.2, 0.53], [-0.235, 0.39], ...arc(0, glass, 0.52, 125 * deg, 415 * deg), [0.235, 0.39], [0.2, 0.53]],
        [[-0.11, 0.53], [-0.11, -0.05], [-0.055, -0.17], [0, -0.05], [0.055, -0.17], [0.11, -0.05], [0.11, 0.53]],
        [[-0.22, 0.53], [0.22, 0.53], [0.22, 0.8], [-0.22, 0.8], [-0.22, 0.53]],
        [[-0.22, 0.665], [0.22, 0.665]],
        [[-0.1, 0.8], [0, 0.92], [0.1, 0.8]],
        ...[200, 235, 270, 305, 340].map((a) => [
          [Math.cos(a * deg) * 0.68, glass + Math.sin(a * deg) * 0.68],
          [Math.cos(a * deg) * 0.9, glass + Math.sin(a * deg) * 0.9],
        ]),
      ],
      paint: [
        { color: '#ffd84a', shapes: [{ circle: [0, glass, 0.5] }, [[-0.27, 0.18], [0.27, 0.18], [0.2, 0.53], [-0.2, 0.53]]] },
        { color: '#b8c0cc', shapes: [[[-0.22, 0.53], [0.22, 0.53], [0.22, 0.8], [-0.22, 0.8]]] },
      ],
    });

    // Roket (keşif): gövde, pencere, kanatlar, alev ve iki yıldız
    const body = [[0, -1.02], [0.17, -0.86], [0.29, -0.62], [0.34, -0.3], [0.33, 0.1], [0.28, 0.46],
      [-0.28, 0.46], [-0.33, 0.1], [-0.34, -0.3], [-0.29, -0.62], [-0.17, -0.86], [0, -1.02]];
    const finLeft = [[-0.32, 0.06], [-0.6, 0.5], [-0.52, 0.64], [-0.28, 0.46]];
    const finRight = finLeft.map(([x, y]) => [-x, y]);
    const flame = [[-0.19, 0.46], [-0.21, 0.6], [-0.13, 0.76], [0, 0.97], [0.13, 0.76], [0.21, 0.6], [0.19, 0.46]];
    const rocket = measured({
      lines: [body, arc(0, -0.36, 0.15, -90 * deg, 270 * deg), finLeft, finRight, flame,
        ...plus(-0.62, -0.84, 0.1), ...plus(0.64, -0.45, 0.08)],
      paint: [
        { color: '#ff6b6b', shapes: [body] },
        { color: '#8fd3ff', shapes: [{ circle: [0, -0.36, 0.14] }] },
        { color: '#4d96ff', shapes: [finLeft, finRight] },
        { color: '#ffb02e', shapes: [flame] },
      ],
    });

    return { bulb, rocket };
  })();

  /** Defterden koparılmış yapraktan uçurtma; kuyruğu rüzgârda dalgalanır. s: yaprağın yarı
      genişliği, dir: ipin geldiği yan (1 = sol). ink 0..1: üstündeki resmin ne kadarı çizildi;
      çizilirken ucunda küçük bir kalem durur. */
  function paperKite(c, x, y, s, t, dir, paper, sketch, ink) {
    const hh = s * 1.25;
    c.save();
    c.translate(x, y);
    c.rotate(dir * 0.06 + Math.sin(t * 0.8 + dir) * 0.09);
    c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    c.lineWidth = 1.2;
    const tail = [];
    c.beginPath();
    c.moveTo(0, hh);
    for (let i = 1; i <= 14; i++) {
      const k = i / 14;
      const px = Math.sin(t * 2.4 + k * 6 + dir) * s * 0.3 * k + dir * k * s * 0.4;
      const py = hh + k * s * 2.4;
      tail.push([px, py]);
      c.lineTo(px, py);
    }
    c.stroke();
    for (const [i, color] of [[4, '#ffd24a'], [9, '#4d96ff'], [13, '#ff6b6b']]) { // fiyonklar
      const [px, py] = tail[i];
      c.fillStyle = color;
      c.beginPath();
      for (const side of [-1, 1]) {
        c.moveTo(px, py);
        c.lineTo(px + side * s * 0.2, py - s * 0.11);
        c.lineTo(px + side * s * 0.2, py + s * 0.11);
        c.closePath();
      }
      c.fill();
    }

    drawSprite(c, paper, 0, 0);
    const unit = s * 0.82;
    const paint = clamp((ink - 0.75) / 0.25, 0, 1); // önce çizgiler, en son boyalar
    const tip = drawSketch(c, sketch, unit, clamp(ink / 0.75, 0, 1), paint);
    if (ink > 0 && ink < 1) {
      const at = paint > 0 ? [(paint * 2 - 1) * unit, Math.sin(paint * 38) * unit * 0.45] : tip;
      if (at) pencil(c, at[0], at[1], s * 1.15);
    }
    c.restore();
  }

  /** Çizimi çizer: önce boyalar (paint 0..1, soldan sağa), üstüne çizgilerin ilk `amount`
      kadarı (0..1). Kalemin ucunun yerini döndürür. */
  function drawSketch(c, sketch, s, amount, paint) {
    if (paint > 0) {
      c.save();
      c.beginPath();
      c.rect(-s * 1.2, -s * 1.5, s * 2.4 * paint, s * 3);
      c.clip();
      c.translate(s * 0.035, s * 0.03); // boya çizgilerden biraz taşar, çocuk resmi gibi
      c.globalAlpha = 0.9;
      for (const { color, shapes } of sketch.paint) {
        c.fillStyle = color;
        c.beginPath();
        for (const shape of shapes) {
          if (shape.circle) {
            const [x, y, radius] = shape.circle;
            c.moveTo((x + radius) * s, y * s);
            c.arc(x * s, y * s, radius * s, 0, TAU);
          } else {
            shape.forEach(([x, y], i) => (i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s)));
            c.closePath();
          }
        }
        c.fill();
      }
      c.restore();
    }

    let left = amount * sketch.length;
    let tip = null;
    c.strokeStyle = '#3a3f4b';
    c.lineWidth = Math.max(1, s * 0.09);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    for (const line of sketch.lines) {
      if (left <= 0) break;
      c.moveTo(line[0][0] * s, line[0][1] * s);
      for (let i = 1; i < line.length && left > 0; i++) {
        const [ax, ay] = line[i - 1];
        const [bx, by] = line[i];
        const d = Math.hypot(bx - ax, by - ay);
        const f = Math.min(1, left / d);
        tip = [(ax + (bx - ax) * f) * s, (ay + (by - ay) * f) * s];
        c.lineTo(tip[0], tip[1]);
        left -= d;
      }
    }
    c.stroke();
    return tip;
  }

  /** Küçük kurşun kalem: ucu (x, y) noktasında, gövdesi sağ üste doğru. */
  function pencil(c, x, y, L) {
    const W = L * 0.17;
    c.save();
    c.translate(x, y);
    c.rotate(-0.95);
    c.fillStyle = '#f2cf9b'; // yontulmuş tahta
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(L * 0.24, -W / 2);
    c.lineTo(L * 0.24, W / 2);
    c.closePath();
    c.fill();
    c.fillStyle = '#3a3f4b'; // grafit uç
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(L * 0.09, -W * 0.19);
    c.lineTo(L * 0.09, W * 0.19);
    c.closePath();
    c.fill();
    c.fillStyle = '#ffc93c';
    c.fillRect(L * 0.24, -W / 2, L * 0.6, W);
    c.fillStyle = '#e0a82e';
    c.fillRect(L * 0.24, W * 0.12, L * 0.6, W * 0.38);
    c.fillStyle = '#c9ced6';
    c.fillRect(L * 0.84, -W / 2, L * 0.06, W);
    c.fillStyle = '#ff8fa3'; // silgi
    c.fillRect(L * 0.9, -W / 2, L * 0.1, W);
    c.restore();
  }

  /** Uçurtmanın kâğıdı: defter yaprağı (mavi satır çizgileri, kırmızı kenar çizgisi, kıvrık köşe). */
  function paperSheet(s, ratio) {
    const hh = s * 1.25;
    const fold = s * 0.3;
    const pad = s * 0.25;
    return prerender(s * 2 + pad * 2, hh * 2 + pad * 2, ratio, (c, width, height) => {
      c.translate(width / 2, height / 2);
      const outline = () => {
        c.beginPath();
        c.moveTo(-s, -hh);
        c.lineTo(s, -hh);
        c.lineTo(s, hh - fold);
        c.lineTo(s - fold, hh);
        c.lineTo(-s, hh);
        c.closePath();
      };
      c.save();
      c.translate(s * 0.07, s * 0.09);
      c.fillStyle = 'rgba(20, 60, 120, 0.2)'; // gölge
      outline();
      c.fill();
      c.restore();
      c.fillStyle = '#fffdf6';
      outline();
      c.fill();
      c.save();
      c.clip();
      c.lineWidth = Math.max(0.6, s * 0.025);
      c.strokeStyle = 'rgba(90, 150, 220, 0.38)';
      c.beginPath();
      for (let y = -hh + s * 0.42; y < hh; y += s * 0.28) {
        c.moveTo(-s, y);
        c.lineTo(s, y);
      }
      c.stroke();
      c.strokeStyle = 'rgba(235, 90, 90, 0.5)';
      c.beginPath();
      c.moveTo(-s * 0.76, -hh);
      c.lineTo(-s * 0.76, hh);
      c.stroke();
      c.restore();
      c.fillStyle = '#ece3cf'; // kıvrılan köşe
      c.beginPath();
      c.moveTo(s, hh - fold);
      c.lineTo(s - fold, hh - fold);
      c.lineTo(s - fold, hh);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(120, 100, 80, 0.4)';
      c.lineWidth = 1;
      outline();
      c.stroke();
    });
  }

  /** Güneşin ışınları (ayrı bir resim: yüz sabit kalırken bunlar döner). */
  function sunRays(R, ratio) {
    const S = R * 3.4;
    return prerender(S, S, ratio, (c) => {
      c.translate(S / 2, S / 2);
      c.strokeStyle = '#ffd84a';
      c.lineCap = 'round';
      c.lineWidth = R * 0.16;
      c.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const inner = i % 2 ? R * 1.22 : R * 1.18;
        const outer = i % 2 ? R * 1.45 : R * 1.6;
        c.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        c.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      }
      c.stroke();
    });
  }

  /** Gülümseyen güneşin yüzü. */
  function sunFace(R, ratio) {
    const S = R * 2.3;
    return prerender(S, S, ratio, (c) => {
      c.translate(S / 2, S / 2);
      const g = c.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
      g.addColorStop(0, '#fff1a8');
      g.addColorStop(1, '#ffd23f');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, R, 0, TAU);
      c.fill();
      c.fillStyle = 'rgba(255, 140, 120, 0.35)'; // yanaklar
      for (const side of [-1, 1]) {
        c.beginPath();
        c.arc(side * R * 0.5, R * 0.2, R * 0.16, 0, TAU);
        c.fill();
      }
      c.strokeStyle = '#b8741a';
      c.lineWidth = Math.max(1.5, R * 0.08);
      c.lineCap = 'round';
      c.beginPath();
      for (const side of [-1, 1]) { // mutlu, kapalı gözler
        c.moveTo(side * R * 0.3 + R * 0.12, -R * 0.12);
        c.arc(side * R * 0.3, -R * 0.12, R * 0.12, 0, Math.PI, true);
      }
      c.moveTo(Math.cos(0.2 * Math.PI) * R * 0.36, R * 0.05 + Math.sin(0.2 * Math.PI) * R * 0.36);
      c.arc(0, R * 0.05, R * 0.36, 0.2 * Math.PI, 0.8 * Math.PI);
      c.stroke();
    });
  }

  /** Pofuduk beyaz bulut; altı hafif mavimsi gölgeli. */
  function puffyCloud(width, ratio) {
    const height = width * 0.5;
    return prerender(width, height, ratio, (c) => {
      const base = height * 0.86;
      c.fillStyle = '#ffffff';
      c.beginPath();
      for (const [fx, fy, fr] of [[0.24, 0.62, 0.24], [0.44, 0.42, 0.34], [0.66, 0.5, 0.29], [0.8, 0.68, 0.18]]) {
        c.moveTo(width * fx + height * fr, height * fy);
        c.arc(width * fx, height * fy, height * fr, 0, TAU);
      }
      roundRectPath(c, width * 0.1, base - height * 0.3, width * 0.8, height * 0.3, height * 0.15);
      c.fill();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(170, 200, 235, 0.5)';
      c.fillRect(0, base - height * 0.16, width, height);
      c.globalCompositeOperation = 'source-over';
    });
  }

  /** Çizgi film arabası (önü sağda); tekerlekleri resmin alt kenarında. */
  function carSprite(color, L, ratio) {
    const H = L * 0.46;
    return prerender(L + 4, H + 2, ratio, (c) => {
      c.translate(2, 0);
      const bodyTop = H * 0.4;
      const bodyBottom = H * 0.8;
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(L * 0.2, bodyTop + 1);
      c.lineTo(L * 0.31, H * 0.06);
      c.lineTo(L * 0.66, H * 0.06);
      c.lineTo(L * 0.8, bodyTop + 1);
      c.closePath();
      roundRectPath(c, 0, bodyTop, L, bodyBottom - bodyTop, H * 0.14);
      c.fill();
      c.fillStyle = '#d6f1ff'; // camlar
      c.beginPath();
      c.moveTo(L * 0.25, bodyTop);
      c.lineTo(L * 0.34, H * 0.13);
      c.lineTo(L * 0.47, H * 0.13);
      c.lineTo(L * 0.47, bodyTop);
      c.closePath();
      c.moveTo(L * 0.52, bodyTop);
      c.lineTo(L * 0.52, H * 0.13);
      c.lineTo(L * 0.64, H * 0.13);
      c.lineTo(L * 0.75, bodyTop);
      c.closePath();
      c.fill();
      c.fillStyle = '#fff3b0'; // far
      c.fillRect(L * 0.95, bodyTop + H * 0.08, L * 0.05, H * 0.1);
      for (const x of [L * 0.23, L * 0.77]) {
        c.fillStyle = '#2f2f3a';
        c.beginPath();
        c.arc(x, bodyBottom, H * 0.19, 0, TAU);
        c.fill();
        c.fillStyle = '#c9cdd3';
        c.beginPath();
        c.arc(x, bodyBottom, H * 0.08, 0, TAU);
        c.fill();
      }
    });
  }

  /** Yuvarlak köşeli dikdörtgeni o anki yola ekler (beginPath ve fill çağırana kalır). */
  function roundRectPath(c, x, y, width, height, radius) {
    c.moveTo(x + radius, y);
    c.arcTo(x + width, y, x + width, y + height, radius);
    c.arcTo(x + width, y + height, x, y + height, radius);
    c.arcTo(x, y + height, x, y, radius);
    c.arcTo(x, y, x + width, y, radius);
    c.closePath();
  }

  function flower(c, x, y, s, color) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      c.moveTo(x + Math.cos(a) * s + s * 0.75, y + Math.sin(a) * s);
      c.arc(x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.75, 0, TAU);
    }
    c.fill();
    c.fillStyle = color === '#ffd24a' ? '#ffffff' : '#ffcf3f';
    c.beginPath();
    c.arc(x, y, s * 0.6, 0, TAU);
    c.fill();
  }


  /* ================================================================== GİZEM */

  /* The Framed Mysteries: gece, loş bir odada delil panosu. Şüphelilerin fotoğrafları,
     gazete kupürü, harita ve parmak izi kartı kırmızı iplerle kapüşonlu "?" fotoğrafına
     bağlı. Kırmızı keçeli kalem baş şüphelinin etrafına durmadan bir halka çizer: halka
     bitince biraz durur, etrafında soru işaretleri belirir, sonra silinir ve yeniden
     çizilir. Tavandaki lamba ağır ağır sallanır, ışığında toz zerreleri süzülür. Lambanın
     önünden sırayla farklı dedektiflerin gölgeleri geçer: biri gelir, durup panoyu inceler,
     o yola çıkınca öteki gelir; sanki hep birileri katili arıyor. */
  function createMystery() {
    const CONTENT_BOTTOM = 300; // dar ekranda logo, kanal adı ve kart bu yüksekliğe kadar iner

    /* DÜZENLE: halkanın döngüsü, saniye (çizilir, durur, soru işaretleri çıkar, silinir, bekler) */
    const RING = { draw: 1.9, hold: 0.8, ask: 3.2, fade: 0.9, rest: 0.7 };
    const RING_CYCLE = RING.draw + RING.hold + RING.ask + RING.fade + RING.rest;

    /* DÜZENLE: dedektiflerin gölgeleri */
    const SHADOW_ALPHA = 0.33;   // koyuluğu
    const WALK_SPEED = 0.25;     // saniyede boylarının kaçta kaçı kadar yürürler
    const NEXT_AFTER = [1.5, 4]; // biri yola çıktıktan kaç saniye sonra öteki gelir
    const LAYER = 0.35;          // gölgelerin çizildiği katmanın çözünürlüğü (bulanık olacak, küçük yeter)

    /* Her dedektif durunca ne yapar: anahtar kareler [saniye, değer].
       arm, bend: öndeki kolun omuz ve dirsek açısı (0 aşağı, π/2 ileri); far, farBend: arkadaki kol;
       head: 1 önüne, -1 arkasına bakar; tilt: başını eğer (+) ya da kaldırır (-). */
    const SCRIPTS = {
      fedora: { // fötr şapkalı, trençkotlu: büyüteçle panoyu inceler
        length: 7.4,
        arm: [[0.4, 0.06], [1.3, 1], [5.4, 1], [6.2, 0.06]],
        bend: [[0.4, 0.12], [1.3, 1.75], [5.4, 1.75], [6.2, 0.12]],
      },
      deerstalker: { // avcı şapkalı, pelerinli: piposunu tüttürür, arkasına bakar, çenesini tutup düşünür
        length: 8.2,
        head: [[0.6, 1], [0.9, -1], [2.1, -1], [2.4, 1]],
        arm: [[2.8, 0.06], [3.5, 1.1], [5.6, 1.1], [6.3, 0.06]],
        bend: [[2.8, 0.12], [3.5, 2.54], [5.6, 2.54], [6.3, 0.12]],
        tilt: [[2.8, 0], [3.5, 0.08], [5.6, 0.08], [6.3, 0]],
      },
      officer: { // kasketli polis: el feneriyle panoyu tarar
        length: 8.6,
        arm: [[0.3, 0.06], [1, 1.45], [7.4, 1.45], [8, 0.06]],
        bend: [[0.3, 0.12], [1, 0.2], [7.4, 0.2], [8, 0.12]],
        beam: [1.1, 7.3], // fenerin yandığı aralık
      },
      beret: { // bereli: not defterine yazar, arada başını kaldırıp panoya bakar
        length: 8.2,
        arm: [[0.4, 0.06], [1.1, 0.55], [6.8, 0.55], [7.4, 0.06]],
        bend: [[0.4, 0.12], [1.1, 1.3], [6.8, 1.3], [7.4, 0.12]],
        far: [[0.6, 0.08], [1.3, 0.8], [6.6, 0.8], [7.3, 0.08]],
        farBend: [[0.6, 0.15], [1.3, 1.25], [6.6, 1.25], [7.3, 0.15]],
        tilt: [[1, 0], [1.4, 0.3], [3, 0.3], [3.4, -0.12], [4.5, -0.12], [4.9, 0.3], [6.4, 0.3], [6.9, 0]],
      },
    };

    let w = 0;
    let h = 0;
    let W = 100; // bir fotoğrafın genişliği
    let pixelRatio = 1;
    let board = null;
    let items = {};
    let ring = null;
    let lamp = { x: 0, y: 0, R: 1, swing: 0 };
    let motes = [];
    let S = 600;        // dedektiflerin boyu
    let ground = 0;     // ayaklarının hizası (ekranın biraz altı)
    let stops = [];     // durup panoya baktıkları yerler (x)
    let detectives = [];
    let nextDetective = 2;
    let lastKind = '';
    let layers = null;  // gölgeler önce keskin çizilir (sharp), sonra bulanıklaştırılır (soft)

    function resize(width, height, ratio) {
      w = width;
      h = height;
      pixelRatio = ratio;
      const r = seeded(13);
      W = clamp(Math.min(w, h) * 0.16, 74, 140);
      const side = (w - 680) / 2;                      // kartlarla ekranın kenarı arasındaki boşluk
      const wide = side > W * 1.15;
      const item = (kind, x, y, angle, extra = {}) => ({ kind, x, y, angle: (angle * Math.PI) / 180, size: 1, ...extra });
      let links;
      if (wide) { // kartların iki yanında ve altında
        const left = (f) => side * f;
        const right = (f) => w - side * f;
        const hoodY = Math.max(h * 0.7, CONTENT_BOTTOM + W * 0.8);
        items = {
          hat: item('photo', left(0.5), h * 0.27, -7, { who: 'hat', color: '#3d6b6e' }),
          news: item('news', left(0.42), h * 0.56, 4),
          bob: item('photo', left(0.58), h * 0.83, 5, { who: 'bob', color: '#8a5262', crossed: true }),
          glasses: item('photo', right(0.5), h * 0.25, 6, { who: 'glasses', color: '#69703f' }),
          map: item('map', right(0.44), h * 0.55, -5),
          print: item('print', right(0.58), h * 0.83, -4),
          hood: item('photo', w * 0.5, hoodY, -3, { who: 'hood', color: '#9b2a2a', size: 1.1 }),
          note: item('note', w * 0.5 + W * 1.3, hoodY + W * 0.45, 8),
        };
        links = [['hat', 'hood'], ['glasses', 'hood'], ['bob', 'hood'], ['print', 'hood'], ['news', 'hat'], ['map', 'glasses']];
      } else { // dar ekran: hepsi kartın altında (ekran kısaysa pano aşağıda devam eder)
        const top = CONTENT_BOTTOM + W * 0.72;
        const Y = (f) => top + f * Math.max(W * 1.5, h - top - W * 0.7);
        items = {
          hat: item('photo', w * 0.26, Y(0), -6, { who: 'hat', color: '#3d6b6e' }),
          glasses: item('photo', w * 0.75, Y(0.05), 5, { who: 'glasses', color: '#69703f' }),
          hood: item('photo', w * 0.5, Y(0.5), -3, { who: 'hood', color: '#9b2a2a', size: 1.1 }),
          note: item('note', w * 0.83, Y(0.43), 8),
          bob: item('photo', w * 0.23, Y(1), 6, { who: 'bob', color: '#8a5262', crossed: true }),
          print: item('print', w * 0.77, Y(0.97), -5),
        };
        links = [['hat', 'hood'], ['glasses', 'hood'], ['bob', 'hood'], ['print', 'hood']];
      }

      // iğneler: her delilin üst ortasında (delil eğik duruyorsa iğne de onunla kayar)
      const pinY = { photo: -0.55, news: -0.39, map: -0.365, print: -0.27 };
      for (const it of Object.values(items)) {
        if (!(it.kind in pinY)) continue;
        const ly = pinY[it.kind] * W * it.size;
        it.pin = [it.x - ly * Math.sin(it.angle), it.y + ly * Math.cos(it.angle)];
      }

      board = prerender(w, h, ratio, (c) => {
        cork(c, w, h, r);
        for (const it of Object.values(items)) {
          c.save();
          c.translate(it.x, it.y);
          c.rotate(it.angle);
          evidence(c, it, W * it.size, ratio, r);
          c.restore();
        }
        for (const [a, b] of links) yarn(c, items[a].pin, items[b].pin, W);
        for (const it of Object.values(items)) if (it.pin) pushPin(c, it.pin[0], it.pin[1], W * 0.05);
      });

      // baş şüphelinin halkası ve etrafında belirecek soru işaretleri (yapışkan notun üstüne binmez)
      const hood = items.hood;
      const rx = W * 0.86;
      const ry = W * 0.98;
      ring = {
        points: ringPoints(hood.x, hood.y, rx, ry),
        width: Math.max(2, W * 0.03),
        marks: [
          { x: hood.x + rx * 0.84, y: hood.y - ry, size: W * 0.36, angle: 0.22, delay: 0, phase: 0 },
          { x: hood.x - rx, y: hood.y - ry * 0.78, size: W * 0.28, angle: -0.26, delay: 0.45, phase: 2 },
          { x: hood.x + rx * 1.3, y: hood.y - ry * 0.12, size: W * 0.22, angle: 0.34, delay: 0.9, phase: 4 },
        ],
      };

      lamp = {
        x: w * 0.5,
        y: wide ? h * 0.6 : Math.min(h * 0.72, items.hood.y - W * 0.3),
        R: Math.max(w, h) * 0.62,
        swing: w * 0.05,
      };
      motes = Array.from({ length: 24 }, () => newMote(true));

      // dedektifler: ayakları ekranın altından taşan büyük gölgeler; başları kartların altında
      // kalır (kartların arkasına saklanmaz). Baş şüphelinin iki yanında dururlar.
      S = clamp(Math.min(h * 0.64, w * 1.25, h - CONTENT_BOTTOM - 30), 220, 760);
      ground = h + S * 0.03;
      stops = (wide ? [0.22, 0.36, 0.64, 0.78] : [0.26, 0.74]).map((f) => w * f);
      detectives = [];
      nextDetective = rand(1.5, 3);
      const layer = () => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.ceil(w * LAYER));
        canvas.height = Math.max(1, Math.ceil(h * LAYER));
        return { canvas, c: canvas.getContext('2d') };
      };
      layers = { sharp: layer(), soft: layer() };
    }

    /** Lambanın ışığında süzülen toz zerresi (anywhere: ışığın içinde herhangi bir yerde). */
    function newMote(anywhere) {
      const a = Math.random() * TAU;
      const d = lamp.R * 0.45 * (anywhere ? Math.sqrt(Math.random()) : 1);
      return {
        x: lamp.x + Math.cos(a) * d,
        y: lamp.y + Math.sin(a) * d * 0.8,
        vx: rand(-5, 5),
        vy: rand(-4, 2),
        size: rand(0.6, 1.1),
        phase: Math.random() * TAU,
      };
    }

    /** Yeni dedektif: bir öncekinden farklı biri. Biri gidiyorsa onun ardından, aynı yönde yürür;
        çoğunlukla girdiği taraftaki boş yerlerden birinde durur. */
    function newDetective() {
      const kind = pick(Object.keys(SCRIPTS).filter((k) => k !== lastKind));
      lastKind = kind;
      const leaving = detectives.find((d) => d.state === 'out');
      const dir = leaving ? leaving.dir : Math.random() < 0.5 ? 1 : -1;
      let free = stops.filter((x) => detectives.every((d) => Math.abs(d.x - x) > S * 0.4));
      if (!free.length) free = stops;
      const near = free.filter((x) => (x - w / 2) * dir < 0);
      const stopX = pick(near.length && Math.random() < 0.6 ? near : free);
      return {
        kind,
        dir,
        stopX,
        script: SCRIPTS[kind],
        x: dir > 0 ? -S * 0.45 : w + S * 0.45,
        state: 'in', // in: geliyor, stop: panoya bakıyor, out: gidiyor
        time: 0,
        walk: 1,
        step: Math.random() * TAU,
        turn: Math.random() < 0.3, // giderken geldiği yöne döner
        beam: kind === 'officer' ? beamPath(stopX, dir) : null,
        spot: null,
        glint: null,
      };
    }

    /** El fenerinin ışığının panoda gezeceği yerler: önündeki iki delil, baş şüpheli de önündeyse
        en son o. Yalnızca polisin baktığı yöndeki deliller. */
    function beamPath(x0, dir) {
      const ahead = (it) => (it.x - x0) * dir > -W * 0.2;
      const path = [[x0 + dir * S * 0.28, ground - S * 0.76]];
      Object.values(items)
        .filter((it) => it !== items.hood && ahead(it))
        .sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0))
        .slice(0, 2)
        .forEach((it) => path.push([it.x, it.y]));
      if (ahead(items.hood)) path.push([items.hood.x, items.hood.y]);
      if (path.length < 2) path.push([x0 + dir * S * 0.6, ground - S * 0.6]);
      return path;
    }

    /** Fener ışığının o anki yeri ve parlaklığı (yanmıyorsa null). */
    function beamSpot(d) {
      if (d.state !== 'stop') return null;
      const [on, off] = d.script.beam;
      const a = clamp((d.time - on) / 0.35, 0, 1) * clamp((off - d.time) / 0.35, 0, 1);
      if (a <= 0) return null;
      const k = clamp((d.time - on) / (off - on), 0, 0.999) * (d.beam.length - 1);
      const i = Math.floor(k);
      const f = smooth(clamp((k - i) * 1.6, 0, 1)); // bir delilden ötekine kayar, biraz bekler
      const [ax, ay] = d.beam[i];
      const [bx, by] = d.beam[i + 1];
      return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, a };
    }

    /** Dedektifin o anki duruşu (detectiveFigure için). */
    function poseOf(d) {
      const p = { step: d.step, walk: d.walk, head: 1, tilt: 0, arm: 0.06, bend: 0.12, far: 0.08, farBend: 0.15, puff: 0, time: d.time };
      if (d.state !== 'stop') return p;
      const s = d.script;
      p.walk = d.walk * clamp(1 - d.time / 0.35, 0, 1); // durunca adımı yavaşça toplar
      for (const key of ['head', 'tilt', 'arm', 'bend', 'far', 'farBend']) if (s[key]) p[key] = track(s[key], d.time);
      const raised = clamp((p.arm - 0.06) / 0.9, 0, 1);
      if (d.kind === 'fedora') { // büyüteci ağır ağır gezdirir
        p.arm += Math.sin(d.time * 1.3) * 0.07 * raised;
        p.bend += Math.sin(d.time * 0.9 + 1) * 0.12 * raised;
        p.tilt += Math.sin(d.time * 1.3) * 0.06 * raised;
      } else if (d.kind === 'deerstalker') {
        p.puff = clamp(d.time / 1.2, 0, 1) * clamp(s.length - d.time, 0, 1);
      } else if (d.kind === 'officer' && d.spot) { // feneri ışığın gittiği yere tutar, başı da oraya döner
        const dx = ((d.spot.x - d.x) * d.dir) / S;
        const dy = (d.spot.y - (ground - S * 0.765)) / S;
        const aim = clamp(Math.atan2(dx, dy), 0.7, 2.3);
        p.arm += (aim - p.arm) * d.spot.a;
        p.tilt = clamp((Math.PI / 2 - aim) * 0.5, -0.25, 0.2) * d.spot.a;
      } else if (d.kind === 'beret' && p.tilt > 0.2) { // yazarken kalem oynar
        p.farBend += Math.sin(d.time * 13) * 0.05;
      }
      if (d.turn) p.head += (-1 - p.head) * smooth(clamp((d.time - s.length + 0.9) / 0.5, 0, 1));
      return p;
    }

    function update(dt, t) {
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.x += (m.vx + Math.sin(t * 0.4 + m.phase) * 3) * dt;
        m.y += m.vy * dt;
        if (Math.hypot(m.x - lamp.x, m.y - lamp.y) > lamp.R * 0.5) motes[i] = newMote(false);
      }

      for (const d of detectives) {
        d.time += dt;
        if (d.state === 'stop') {
          if (d.time >= d.script.length) {
            d.state = 'out';
            d.time = 0;
            if (d.turn) d.dir = -d.dir;
            nextDetective = rand(NEXT_AFTER[0], NEXT_AFTER[1]); // biri yola çıkınca öteki gelir
          }
          continue;
        }
        // gelirken durağına yaklaştıkça yavaşlar, giderken yavaş yavaş hızlanır
        const left = d.state === 'in' ? (d.stopX - d.x) * d.dir : Infinity;
        d.walk = d.state === 'in' ? clamp(left / (S * 0.3), 0.15, 1) : clamp(d.time / 0.9, 0.05, 1);
        const move = Math.min(left, d.walk * WALK_SPEED * S * dt);
        d.x += d.dir * move;
        d.step += move / (S * 0.1); // adımlar yürüdüğü yolla uyumlu, ayaklar kaymaz
        if (d.state === 'in' && left - move < 0.5) {
          d.state = 'stop';
          d.time = 0;
        }
      }
      detectives = detectives.filter((d) => d.x > -S * 0.6 && d.x < w + S * 0.6);

      if (nextDetective > 0) {
        nextDetective -= dt;
        if (nextDetective <= 0) {
          nextDetective = 0; // sonraki, bu dedektif durup yola çıkınca sayılmaya başlar
          detectives.push(newDetective());
        }
      }
    }

    /** Baş şüphelinin halkası: kalemle çizilir, durur, soru işaretleri çıkar, silinir. */
    function drawRing(c, t) {
      const still = reducedMotion.matches;
      const u = still ? RING.draw + RING.hold / 2 : t % RING_CYCLE;
      const alpha = 1 - clamp((u - RING.draw - RING.hold - RING.ask) / RING.fade, 0, 1);
      if (alpha <= 0) return;
      const points = ring.points;
      const n = smooth(clamp(u / RING.draw, 0, 1)) * (points.length - 1);
      let tip = points[0];
      c.globalAlpha = alpha;
      if (n > 0) {
        c.strokeStyle = 'rgba(205, 28, 38, 0.85)';
        c.lineWidth = ring.width;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(tip[0], tip[1]);
        for (let i = 1; i < points.length && i - 1 < n; i++) {
          const f = Math.min(1, n - (i - 1));
          const [ax, ay] = points[i - 1];
          const [bx, by] = points[i];
          tip = [ax + (bx - ax) * f, ay + (by - ay) * f];
          c.lineTo(tip[0], tip[1]);
        }
        c.stroke();
      }

      const asked = u - RING.draw - RING.hold; // soru işaretleri sırayla, zıplayarak çıkar
      for (const m of ring.marks) {
        const k = clamp((asked - m.delay) / 0.4, 0, 1);
        if (k <= 0) continue;
        const size = easeOutBack(k);
        c.save();
        c.globalAlpha = alpha * clamp(k * 4, 0, 1);
        c.translate(m.x, m.y + Math.sin(t * 1.7 + m.phase) * W * 0.02);
        c.rotate(m.angle + Math.sin(t * 2.1 + m.phase) * 0.07);
        c.scale(size, size);
        questionMark(c, 0, 0, m.size, '#d62b35');
        c.restore();
      }
      c.globalAlpha = 1;
      if (still) return;

      const lift = clamp((u - RING.draw) / 0.4, 0, 1); // çizim bitince kalem kalkıp kaybolur
      const show = clamp(u / 0.25, 0, 1) * (1 - lift);
      if (show > 0) {
        c.globalAlpha = show;
        marker(c, tip[0] + lift * W * 0.2, tip[1] - lift * W * 0.3, W * 0.6, pixelRatio);
        c.globalAlpha = 1;
      }
    }

    /** Dedektiflerin gölgeleri: önce küçük bir katmana keskin çizilir, sonra bulanıklaşıp
        panoya düşer. drift: lamba sallandıkça gölgeler de biraz kayar. */
    function drawShadows(c, drift) {
      const { sharp, soft } = layers;
      const a = sharp.c;
      a.setTransform(1, 0, 0, 1, 0, 0);
      a.clearRect(0, 0, sharp.canvas.width, sharp.canvas.height);
      a.fillStyle = '#000';
      a.strokeStyle = '#000';
      let left = w;
      let right = 0;
      for (const d of detectives) {
        const x = d.x + drift;
        const p = poseOf(d);
        a.setTransform(LAYER, 0, 0, LAYER, 0, 0);
        a.translate(x, ground);
        a.scale(d.dir * S, S);
        const lens = detectiveFigure(a, d.kind, p);
        d.glint = lens ? { x: x + d.dir * S * lens[0], y: ground + S * lens[1], a: 0.28 * clamp((p.arm - 0.4) / 0.6, 0, 1) } : null;
        left = Math.min(left, x - S * 0.55);
        right = Math.max(right, x + S * 0.55);
      }

      const margin = Math.ceil(S * 0.06 * LAYER); // bulanıklığın taşacağı pay
      const x0 = clamp(Math.floor(left * LAYER) - margin, 0, sharp.canvas.width);
      const x1 = clamp(Math.ceil(right * LAYER) + margin, 0, sharp.canvas.width);
      const y0 = clamp(Math.floor((ground - S * 1.1) * LAYER) - margin, 0, sharp.canvas.height);
      const y1 = sharp.canvas.height;
      if (x1 <= x0 || y1 <= y0) return;
      const b = soft.c;
      const away = soft.canvas.width + 64; // resim tuvalin dışına çizilir, yalnızca bulanık gölgesi düşer
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.clearRect(x0, y0, x1 - x0, y1 - y0);
      b.shadowColor = '#000';
      b.shadowBlur = S * 0.016 * LAYER;
      b.shadowOffsetX = away;
      b.drawImage(sharp.canvas, x0, y0, x1 - x0, y1 - y0, x0 - away, y0, x1 - x0, y1 - y0);
      b.shadowColor = 'transparent';
      c.globalAlpha = SHADOW_ALPHA;
      c.drawImage(soft.canvas, x0, y0, x1 - x0, y1 - y0, x0 / LAYER, y0 / LAYER, (x1 - x0) / LAYER, (y1 - y0) / LAYER);
      c.globalAlpha = 1;
    }

    function draw(c, t) {
      c.drawImage(board.image, 0, 0, w, h);
      drawRing(c, t);

      const swing = Math.sin(t * 0.5);
      for (const d of detectives) d.spot = d.kind === 'officer' ? beamSpot(d) : null;
      if (detectives.length) drawShadows(c, -swing * lamp.swing * 0.35);

      // tavandan sarkan lamba ağır ağır sallanır; ışığı panoda gidip gelir, kenarlar karanlık
      const lx = lamp.x + swing * lamp.swing;
      const ly = lamp.y - swing * swing * lamp.swing * 0.15;
      const dark = c.createRadialGradient(lx, ly, 0, lx, ly, lamp.R);
      dark.addColorStop(0, 'rgba(6, 8, 18, 0.04)');
      dark.addColorStop(0.4, 'rgba(6, 8, 18, 0.3)');
      dark.addColorStop(1, 'rgba(6, 8, 18, 0.84)');
      c.fillStyle = dark;
      c.fillRect(0, 0, w, h);
      softGlow(c, lx, ly, lamp.R * 0.45, '255, 196, 130', 0.1);

      // fenerin panoda gezen ışığı, büyüteç camının topladığı ışık
      c.globalCompositeOperation = 'lighter';
      for (const d of detectives) {
        if (d.spot) flashlight(c, d.spot.x, d.spot.y, W * 0.95, d.spot.a);
        if (d.glint && d.glint.a > 0) softGlow(c, d.glint.x, d.glint.y, S * 0.028, '255, 232, 190', d.glint.a);
      }
      c.globalCompositeOperation = 'source-over';

      c.fillStyle = 'rgb(255, 232, 196)';
      for (const m of motes) {
        const light = 1 - Math.hypot(m.x - lx, m.y - ly) / (lamp.R * 0.5);
        if (light <= 0) continue;
        c.globalAlpha = light * (0.45 + 0.25 * Math.sin(t * 1.3 + m.phase));
        c.beginPath();
        c.arc(m.x, m.y, m.size, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    }

    return { resize, update, draw };
  }

  /** Mantar pano: kahverengi zemin, yumuşak lekeler ve ince doku. */
  function cork(c, w, h, r) {
    c.fillStyle = '#5b4331';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      softGlow(c, r() * w, r() * h, span(r, 80, 260), r() < 0.5 ? '35, 22, 12' : '130, 98, 66', 0.22);
    }
    const count = Math.round((w * h) / 360);
    for (const color of ['rgba(28, 18, 10, 0.4)', 'rgba(125, 92, 62, 0.4)', 'rgba(170, 130, 90, 0.3)']) {
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < count; i++) {
        const s = span(r, 0.7, 2);
        c.rect(r() * w, r() * h, s, s);
      }
      c.fill();
    }
  }

  /** Panodaki bir delil, ortası (0, 0) noktasında. S: ölçüsü (fotoğrafın genişliği). */
  function evidence(c, it, S, ratio, r) {
    const shadow = () => { // panoya düşen yumuşak gölge
      c.shadowColor = 'rgba(0, 0, 0, 0.55)';
      c.shadowBlur = S * 0.08 * ratio;
      c.shadowOffsetX = S * 0.015 * ratio;
      c.shadowOffsetY = S * 0.04 * ratio;
    };
    if (it.kind === 'photo') polaroid(c, S, it, shadow);
    else if (it.kind === 'news') clipping(c, S, shadow, r);
    else if (it.kind === 'map') mapPiece(c, S, shadow);
    else if (it.kind === 'print') printCard(c, S, shadow);
    else stickyNote(c, S, shadow);
    c.shadowColor = 'transparent';
  }

  /** Polaroid fotoğraf: krem çerçeve, renkli fonda siyah siluet, altında el yazısı. */
  function polaroid(c, S, it, shadow) {
    const H = S * 1.2;
    const inset = S * 0.07;
    const top = -H / 2;
    const ps = S - inset * 2;
    const px = -ps / 2;
    const py = top + inset;
    shadow();
    c.fillStyle = '#ece6d8';
    c.fillRect(-S / 2, top, S, H);
    c.shadowColor = 'transparent';
    const g = c.createRadialGradient(0, py + ps * 0.4, ps * 0.05, 0, py + ps * 0.5, ps * 0.75);
    g.addColorStop(0, mix(it.color, '#ffffff', 0.3));
    g.addColorStop(1, mix(it.color, '#000000', 0.45));
    c.fillStyle = g;
    c.fillRect(px, py, ps, ps);
    c.save();
    c.beginPath();
    c.rect(px, py, ps, ps);
    c.clip();
    suspect(c, 0, py + ps, ps, it.who);
    c.restore();
    if (it.crossed) { // elenmiş şüpheli: kırmızı çarpı
      c.strokeStyle = 'rgba(200, 25, 35, 0.85)';
      c.lineWidth = S * 0.045;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px + ps * 0.12, py + ps * 0.12);
      c.quadraticCurveTo(px + ps * 0.55, py + ps * 0.45, px + ps * 0.88, py + ps * 0.9);
      c.moveTo(px + ps * 0.9, py + ps * 0.14);
      c.quadraticCurveTo(px + ps * 0.45, py + ps * 0.5, px + ps * 0.1, py + ps * 0.86);
      c.stroke();
    }
    scribble(c, -S * 0.3, top + H - S * 0.13, S * 0.6, S * 0.028);
  }

  /** Fotoğraftaki siyah siluet; omuzları fotoğrafın alt kenarından çıkar.
      who: hat (fötr şapkalı), bob (kısa saçlı, inci kolyeli), glasses (gözlüklü), hood (kapüşonlu "?"). */
  function suspect(c, x, bottom, ps, who) {
    const r = ps * 0.15;           // başın yarıçapı
    const hy = bottom - ps * 0.47; // başın ortası
    const neck = r * (who === 'bob' ? 0.36 : 0.45);
    c.fillStyle = '#0d0e13';
    c.beginPath();
    c.ellipse(x, bottom + ps * 0.06, ps * 0.4, ps * 0.3, 0, Math.PI, TAU); // omuzlar
    c.rect(x - neck, hy, neck * 2, ps * 0.3);                                 // boyun
    if (who === 'hood') {
      c.moveTo(x - r * 1.55, bottom);
      c.bezierCurveTo(x - r * 1.8, hy - r * 1.1, x - r * 0.9, hy - r * 1.75, x, hy - r * 1.75);
      c.bezierCurveTo(x + r * 0.9, hy - r * 1.75, x + r * 1.8, hy - r * 1.1, x + r * 1.55, bottom);
      c.closePath();
    } else if (who === 'bob') { // biraz uzun, oval yüz: yuvarlak çenesi saçın altından görünür
      c.moveTo(x + r * 0.9, hy + r * 0.05);
      c.ellipse(x, hy + r * 0.05, r * 0.9, r * 1.05, 0, 0, TAU);
    } else {
      c.moveTo(x + r, hy);
      c.arc(x, hy, r, 0, TAU);
    }
    c.fill();

    if (who === 'hat') {
      c.beginPath();
      c.ellipse(x, hy - r * 0.55, r * 1.75, r * 0.28, 0, 0, TAU); // siperlik
      c.moveTo(x - r * 0.95, hy - r * 0.55);
      c.lineTo(x - r * 0.84, hy - r * 1.45);
      c.quadraticCurveTo(x - r * 0.42, hy - r * 1.8, x, hy - r * 1.52);
      c.quadraticCurveTo(x + r * 0.42, hy - r * 1.8, x + r * 0.84, hy - r * 1.45);
      c.lineTo(x + r * 0.95, hy - r * 0.55);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.13)'; // şapka bandı
      c.fillRect(x - r * 0.92, hy - r * 0.86, r * 1.84, r * 0.2);
    } else if (who === 'bob') {
      c.beginPath(); // küt saç: uçları çene hizasında içe kıvrılır, çene ortada açıkta kalır
      c.moveTo(x - r * 1.2, hy + r * 0.66);
      c.bezierCurveTo(x - r * 1.38, hy - r * 0.1, x - r * 1.15, hy - r * 1.2, x, hy - r * 1.2);
      c.bezierCurveTo(x + r * 1.15, hy - r * 1.2, x + r * 1.38, hy - r * 0.1, x + r * 1.2, hy + r * 0.66);
      c.quadraticCurveTo(x + r, hy + r * 0.48, x + r * 0.72, hy + r * 0.42);
      c.lineTo(x - r * 0.72, hy + r * 0.42);
      c.quadraticCurveTo(x - r, hy + r * 0.48, x - r * 1.2, hy + r * 0.66);
      c.closePath();
      c.fill();
      c.fillStyle = '#efe6d2'; // boynun dibinde inci kolye, saç uçlarının altında küpeler
      c.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI * (0.1 + (0.8 * i) / 6);
        const bx = x + Math.cos(a) * r * 0.44;
        const by = hy + r * 1.38 + Math.sin(a) * r * 0.36;
        c.moveTo(bx + r * 0.1, by);
        c.arc(bx, by, r * 0.1, 0, TAU);
      }
      for (const k of [-1, 1]) {
        c.moveTo(x + k * r * 0.93 + r * 0.11, hy + r * 0.74);
        c.arc(x + k * r * 0.93, hy + r * 0.74, r * 0.11, 0, TAU);
      }
      c.fill();
    } else if (who === 'glasses') {
      c.beginPath();
      c.ellipse(x, hy - r * 0.3, r * 1.08, r * 0.78, 0, Math.PI, TAU); // saç
      c.fill();
      c.fillStyle = 'rgba(225, 235, 245, 0.22)'; // camlarda ışık
      c.strokeStyle = 'rgba(225, 235, 245, 0.9)';
      c.lineWidth = Math.max(1, r * 0.11);
      c.beginPath();
      for (const k of [-1, 1]) {
        c.moveTo(x + k * r * 0.42 + r * 0.28, hy + r * 0.05);
        c.ellipse(x + k * r * 0.42, hy + r * 0.05, r * 0.28, r * 0.22, 0, 0, TAU);
      }
      c.fill();
      c.moveTo(x - r * 0.14, hy);
      c.lineTo(x + r * 0.14, hy);
      c.stroke();
      const by = hy + r * 1.5; // papyon
      c.fillStyle = '#7b1d24';
      c.beginPath();
      for (const k of [-1, 1]) {
        c.moveTo(x, by);
        c.lineTo(x + k * r * 0.42, by - r * 0.22);
        c.lineTo(x + k * r * 0.42, by + r * 0.22);
        c.closePath();
      }
      c.fill();
    } else if (who === 'hood') {
      questionMark(c, x, hy + r * 0.2, r * 1.5, '#f2ede2');
    }
  }

  /** Keçeli kalemle çizilmiş soru işareti; (x, y) aşağı yukarı ortası, s boyu. */
  function questionMark(c, x, y, s, color) {
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = s * 0.17;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.arc(x, y - s * 0.24, s * 0.24, Math.PI * 1.1, Math.PI * 2.3);
    c.quadraticCurveTo(x, y + s * 0.02, x, y + s * 0.16);
    c.stroke();
    c.beginPath();
    c.arc(x, y + s * 0.4, s * 0.1, 0, TAU);
    c.fill();
  }

  /** El yazısına benzeyen, okunmayan karalama (iki kelime). */
  function scribble(c, x, y, width, size) {
    c.strokeStyle = 'rgba(30, 40, 70, 0.75)';
    c.lineWidth = Math.max(0.8, size * 0.45);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    for (const [from, to] of [[0, 0.42], [0.52, 1]]) {
      for (let i = 0; i <= 40; i++) {
        const t = from + ((to - from) * i) / 40;
        const px = x + t * width + Math.cos(t * 60) * size * 0.6;
        const py = y + Math.sin(t * 60) * size;
        if (i) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
    }
    c.stroke();
  }

  /** Gazete kupürü: yırtık kenarlar, manşet, haberin fotoğrafı ve yazı satırları. */
  function clipping(c, S, shadow, r) {
    const cw = S * 1.15;
    const ch = S * 0.9;
    const corners = [[-cw / 2, -ch / 2], [cw / 2, -ch / 2], [cw / 2, ch / 2], [-cw / 2, ch / 2]];
    shadow();
    c.fillStyle = '#d9d2c1';
    c.beginPath();
    c.moveTo(corners[0][0], corners[0][1]);
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = corners[k];
      const [bx, by] = corners[(k + 1) % 4];
      for (let i = 1; i <= 10; i++) {
        const t = i / 10;
        c.lineTo(ax + (bx - ax) * t + (r() - 0.5) * S * 0.03, ay + (by - ay) * t + (r() - 0.5) * S * 0.03);
      }
    }
    c.closePath();
    c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = '#25242a'; // manşet
    c.fillRect(-cw * 0.42, -ch * 0.38, cw * 0.84, ch * 0.1);
    c.fillRect(-cw * 0.42, -ch * 0.23, cw * 0.55, ch * 0.06);
    const fx = -cw * 0.42;
    const fy = -ch * 0.09;
    const fw = cw * 0.36;
    const fh = ch * 0.42;
    c.fillStyle = '#8d877b'; // haberin fotoğrafı
    c.fillRect(fx, fy, fw, fh);
    c.save();
    c.beginPath();
    c.rect(fx, fy, fw, fh);
    c.clip();
    suspect(c, fx + fw / 2, fy + fh, fw, 'hat');
    c.restore();
    c.fillStyle = 'rgba(55, 52, 50, 0.5)'; // yazı satırları
    for (let i = 0; i < 6; i++) c.fillRect(0, fy + i * ch * 0.075, cw * 0.42, ch * 0.03);
    c.fillRect(-cw * 0.42, ch * 0.4, cw * 0.84, ch * 0.03);
  }

  /** Haritadan bir parça: nehir, park, yollar; olay yeri kırmızıyla işaretli. */
  function mapPiece(c, S, shadow) {
    const mw = S * 1.1;
    const mh = S * 0.85;
    shadow();
    c.fillStyle = '#e4dbc1';
    c.fillRect(-mw / 2, -mh / 2, mw, mh);
    c.shadowColor = 'transparent';
    c.save();
    c.beginPath();
    c.rect(-mw / 2, -mh / 2, mw, mh);
    c.clip();
    c.fillStyle = '#b3cc9b'; // park
    c.beginPath();
    c.ellipse(-mw * 0.25, mh * 0.22, mw * 0.17, mh * 0.15, 0.3, 0, TAU);
    c.fill();
    c.lineCap = 'round';
    c.strokeStyle = '#8cb2c9'; // nehir
    c.lineWidth = S * 0.07;
    c.beginPath();
    c.moveTo(-mw * 0.6, -mh * 0.12);
    c.bezierCurveTo(-mw * 0.2, -mh * 0.35, mw * 0.05, mh * 0.45, mw * 0.6, mh * 0.22);
    c.stroke();
    c.strokeStyle = '#faf6ec'; // yollar
    c.lineWidth = S * 0.035;
    c.beginPath();
    c.moveTo(-mw / 2, -mh * 0.02);
    c.lineTo(mw / 2, -mh * 0.1);
    c.moveTo(mw * 0.1, -mh / 2);
    c.lineTo(mw * 0.16, mh / 2);
    c.moveTo(-mw * 0.34, -mh / 2);
    c.lineTo(-mw * 0.06, mh / 2);
    c.stroke();
    c.strokeStyle = 'rgba(0, 0, 0, 0.1)'; // katlanma izleri
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, -mh / 2);
    c.lineTo(0, mh / 2);
    c.moveTo(-mw / 2, 0);
    c.lineTo(mw / 2, 0);
    c.stroke();
    c.restore();
    const ox = mw * 0.29; // olay yeri
    const oy = -mh * 0.22;
    const k = S * 0.045;
    c.strokeStyle = '#cf2530';
    c.lineWidth = S * 0.03;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(ox, oy, S * 0.1, 0, TAU);
    c.moveTo(ox - k, oy - k);
    c.lineTo(ox + k, oy + k);
    c.moveTo(ox + k, oy - k);
    c.lineTo(ox - k, oy + k);
    c.stroke();
  }

  /** Parmak izi kartı: satırlı kart, mürekkepli parmak izi, el yazısı notlar. */
  function printCard(c, S, shadow) {
    const cw = S;
    const ch = S * 0.66;
    shadow();
    c.fillStyle = '#f1eee5';
    c.fillRect(-cw / 2, -ch / 2, cw, ch);
    c.shadowColor = 'transparent';
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(200, 70, 70, 0.55)';
    c.beginPath();
    c.moveTo(-cw / 2, -ch * 0.24);
    c.lineTo(cw / 2, -ch * 0.24);
    c.stroke();
    c.strokeStyle = 'rgba(100, 140, 200, 0.35)';
    c.beginPath();
    for (let y = -ch * 0.06; y < ch / 2; y += ch * 0.16) {
      c.moveTo(-cw / 2, y);
      c.lineTo(cw / 2, y);
    }
    c.stroke();
    scribble(c, -cw * 0.42, -ch * 0.36, cw * 0.3, S * 0.022);
    scribble(c, cw * 0.06, ch * 0.02, cw * 0.36, S * 0.02);
    scribble(c, cw * 0.06, ch * 0.18, cw * 0.26, S * 0.02);
    c.strokeStyle = 'rgba(35, 42, 60, 0.8)';
    c.lineWidth = Math.max(0.8, S * 0.011);
    for (let i = 1; i <= 7; i++) { // parmak izi
      const rx = S * 0.021 * i;
      const from = 0.4 + (i % 3) * 0.5;
      c.beginPath();
      c.ellipse(-cw * 0.2, ch * 0.12, rx, rx * 1.3, 0.25, from, from + TAU - 0.9);
      c.stroke();
    }
  }

  /** Sarı yapışkan not; üstünde koca bir soru işareti. */
  function stickyNote(c, S, shadow) {
    const s = S * 0.6;
    shadow();
    c.fillStyle = '#f3cf4a';
    c.beginPath();
    c.moveTo(-s / 2, -s / 2);
    c.lineTo(s / 2, -s / 2);
    c.lineTo(s / 2, s * 0.36);
    c.quadraticCurveTo(s * 0.44, s * 0.47, s * 0.3, s / 2); // kıvrılan köşe
    c.lineTo(-s / 2, s / 2);
    c.closePath();
    c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(0, 0, 0, 0.06)';
    c.fillRect(-s / 2, -s / 2, s, s * 0.16);
    questionMark(c, 0, s * 0.06, s * 0.62, '#23262e');
  }

  /** Kırmızı ip: iki iğnenin arasında hafifçe sarkar, panoya gölgesi düşer. */
  function yarn(c, a, b, W) {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2 + Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.05;
    const width = Math.max(1.4, W * 0.014);
    c.lineCap = 'round';
    for (const [d, color, k] of [[W * 0.02, 'rgba(0, 0, 0, 0.35)', 1.3], [0, '#c21f2a', 1]]) {
      c.strokeStyle = color;
      c.lineWidth = width * k;
      c.beginPath();
      c.moveTo(a[0] + d * 0.5, a[1] + d);
      c.quadraticCurveTo(mx + d * 0.5, my + d, b[0] + d * 0.5, b[1] + d);
      c.stroke();
    }
  }

  /** Raptiye: kırmızı, parlak başlı; altında gölgesi. */
  function pushPin(c, x, y, s) {
    c.fillStyle = 'rgba(0, 0, 0, 0.4)';
    c.beginPath();
    c.ellipse(x + s * 0.45, y + s * 0.6, s * 0.95, s * 0.7, 0, 0, TAU);
    c.fill();
    const g = c.createRadialGradient(x - s * 0.35, y - s * 0.35, s * 0.1, x, y, s);
    g.addColorStop(0, '#ff8a80');
    g.addColorStop(1, '#b3121b');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, s, 0, TAU);
    c.fill();
  }

  /** Keçeli kalemle çizilmiş kırmızı halkanın noktaları (baş şüpheli): bir turdan biraz
      fazla döner, uçları üst üste biner; kalem bu noktaları sırayla izler. */
  function ringPoints(x, y, rx, ry) {
    const points = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90;
      const a = -2.2 + t * (TAU + 0.7);
      const k = 1 + 0.04 * Math.sin(t * 11) + t * 0.05;
      points.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]);
    }
    return points;
  }

  /** Kırmızı keçeli kalem: ucu (x, y) noktasında, gövdesi sağ üste doğru; panoya gölgesi düşer. */
  function marker(c, x, y, L, ratio) {
    const W = L * 0.15;
    c.save();
    c.translate(x, y);
    c.rotate(-0.95);
    c.shadowColor = 'rgba(0, 0, 0, 0.45)';
    c.shadowBlur = L * 0.1 * ratio;
    c.shadowOffsetX = L * 0.05 * ratio;
    c.shadowOffsetY = L * 0.13 * ratio;
    c.fillStyle = '#ebe5d6'; // gövde
    c.beginPath();
    roundRectPath(c, L * 0.2, -W / 2, L * 0.62, W, W * 0.2);
    c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = 'rgba(0, 0, 0, 0.14)'; // gövdenin gölgede kalan yanı
    c.fillRect(L * 0.2, W * 0.12, L * 0.62, W * 0.38);
    c.fillStyle = 'rgba(255, 255, 255, 0.4)'; // parlama
    c.fillRect(L * 0.24, -W * 0.36, L * 0.54, W * 0.12);
    c.fillStyle = '#8d929c'; // ucu tutan kısım
    c.beginPath();
    c.moveTo(L * 0.09, -W * 0.3);
    c.lineTo(L * 0.2, -W / 2);
    c.lineTo(L * 0.2, W / 2);
    c.lineTo(L * 0.09, W * 0.3);
    c.closePath();
    c.fill();
    c.fillStyle = '#c21f2a'; // keçe uç, etiket bandı ve arka kapak
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(L * 0.1, -W * 0.26);
    c.lineTo(L * 0.1, W * 0.26);
    c.closePath();
    c.rect(L * 0.4, -W / 2, L * 0.14, W);
    roundRectPath(c, L * 0.8, -W * 0.56, L * 0.2, W * 1.12, W * 0.25);
    c.fill();
    c.restore();
  }

  /** El fenerinin panoya düşen ışığı: ortası parlak, kenarı yumuşak (toplama kipinde çizilir). */
  function flashlight(c, x, y, R, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, `rgba(255, 238, 200, ${0.24 * a})`);
    g.addColorStop(0.55, `rgba(255, 228, 180, ${0.17 * a})`);
    g.addColorStop(0.8, `rgba(255, 214, 160, ${0.05 * a})`);
    g.addColorStop(1, 'rgba(255, 214, 160, 0)');
    c.fillStyle = g;
    c.fillRect(x - R, y - R, R * 2, R * 2);
  }

  /** Anahtar kareler arasında yumuşak geçiş: keys = [[zaman, değer], ...], zamana göre sıralı. */
  function track(keys, time) {
    let [t0, v0] = keys[0];
    if (time <= t0) return v0;
    for (const [t1, v1] of keys) {
      if (time < t1) return v0 + (v1 - v0) * smooth((time - t0) / (t1 - t0));
      t0 = t1;
      v0 = v1;
    }
    return v0;
  }

  /** Bir dedektifin gölgesi için siyah siluet: ayakları (0, 0) noktasında, yüzü +x yönüne
      bakar, boyu 1 birim (çağıran büyütür).
      kind: fedora (fötr şapka, yakası kalkık trençkot, büyüteç), deerstalker (önü arkası
      siperlikli avcı şapkası, pelerin, pipo), officer (kasket, ceket, el feneri),
      beret (bere, küt saç, kemerli manto, not defteri).
      p: duruş (adım, kolların ve başın açıları). Büyüteç camının yerini döndürür. */
  function detectiveFigure(c, kind, p) {
    const swing = p.walk * Math.sin(p.step) * 0.34;
    const bob = p.walk * Math.abs(Math.cos(p.step)) * 0.012;
    const hipY = -0.47 - bob;
    const shY = -0.79 - bob; // omuz hizası
    const hem = swing * 0.05; // etek ucu bacaklarla biraz salınır
    c.lineCap = 'round';
    c.lineJoin = 'round';

    c.lineWidth = kind === 'officer' ? 0.056 : kind === 'beret' ? 0.04 : 0.05; // bacaklar
    for (const k of [-1, 1]) {
      const a = (swing + 0.045) * k; // ayakta dururken de iki bacak hafifçe ayrık
      const fx = Math.sin(a) * 0.45;
      const fy = hipY + Math.cos(a) * 0.45;
      c.beginPath();
      c.moveTo(0, hipY);
      c.lineTo(fx, fy);
      c.stroke();
      c.beginPath();
      c.ellipse(fx + 0.024, fy - 0.008, 0.046, 0.017, 0, 0, TAU);
      c.fill();
    }

    const sleeve = kind === 'beret' ? 0.04 : 0.048;
    const arm = (a1, bend) => { // omuzdan dirseğe, dirsekten ele; açı 0 aşağı, π/2 ileri, π yukarı
      const sy = shY + 0.025;
      const ex = Math.sin(a1) * 0.165;
      const ey = sy + Math.cos(a1) * 0.165;
      const a2 = a1 + bend;
      const hand = { x: ex + Math.sin(a2) * 0.15, y: ey + Math.cos(a2) * 0.15, ux: Math.sin(a2), uy: Math.cos(a2) };
      c.lineWidth = sleeve;
      c.beginPath();
      c.moveTo(0, sy);
      c.lineTo(ex, ey);
      c.lineTo(hand.x, hand.y);
      c.stroke();
      c.beginPath();
      c.arc(hand.x, hand.y, 0.021, 0, TAU);
      c.fill();
      return hand;
    };
    const back = arm(p.far + swing, p.farBend);

    c.beginPath(); // gövde
    if (kind === 'officer') { // bele kadar ceket, dik yaka
      c.moveTo(-0.028, shY - 0.045);
      c.lineTo(-0.06, shY - 0.01);
      c.quadraticCurveTo(-0.088, shY, -0.082, shY + 0.07);
      c.lineTo(-0.076, hipY + 0.04);
      c.lineTo(0.078, hipY + 0.04);
      c.quadraticCurveTo(0.096, shY + 0.13, 0.072, shY + 0.03);
      c.lineTo(0.042, shY - 0.01);
      c.lineTo(0.032, shY - 0.045);
    } else if (kind === 'beret') { // beli kemerli, eteği açılan manto
      c.moveTo(-0.024, shY - 0.03);
      c.lineTo(-0.054, shY - 0.006);
      c.quadraticCurveTo(-0.078, shY + 0.004, -0.072, shY + 0.07);
      c.quadraticCurveTo(-0.062, shY + 0.17, -0.058, hipY - 0.05);
      c.lineTo(-0.115 + hem, -0.2);
      c.lineTo(0.11 + hem, -0.195);
      c.lineTo(0.06, hipY - 0.05);
      c.quadraticCurveTo(0.09, shY + 0.12, 0.064, shY + 0.03);
      c.lineTo(0.036, shY - 0.006);
      c.lineTo(0.022, shY - 0.03);
    } else { // dizlere kadar uzun palto; trençkotun yakası kalkık
      const collar = kind === 'fedora' ? 0.035 : 0;
      c.moveTo(-0.03, shY - 0.035 - collar);
      c.lineTo(-0.062, shY - 0.012);
      c.quadraticCurveTo(-0.086, shY + 0.004, -0.08, shY + 0.07);
      c.lineTo(-0.072, hipY - 0.08);
      c.lineTo(-0.106 + hem, -0.24);
      c.lineTo(0.098 + hem, -0.235);
      c.lineTo(0.07, hipY - 0.08);
      c.quadraticCurveTo(0.092, shY + 0.12, 0.072, shY + 0.03);
      c.lineTo(0.045, shY - 0.012);
      c.lineTo(0.034 + collar * 0.5, shY - 0.032 - collar * 0.85);
      c.lineTo(0.02, shY - 0.04);
    }
    c.closePath();
    c.fill();
    c.fillRect(-0.02, shY - 0.09, 0.044, 0.1); // boyun
    if (kind === 'deerstalker') { // omuzlarda kısa pelerin
      c.beginPath();
      c.moveTo(-0.045, shY - 0.03);
      c.quadraticCurveTo(-0.115, shY - 0.005, -0.13 - hem, -0.6 - bob);
      c.lineTo(0.12 - hem, -0.59 - bob);
      c.quadraticCurveTo(0.108, shY - 0.005, 0.04, shY - 0.03);
      c.closePath();
      c.fill();
    }

    c.save(); // baş: boynun üstünde döner (önüne/arkasına bakar), eğilir
    c.translate(0.012, shY - 0.045);
    c.rotate(p.tilt);
    c.translate(0, -0.06);
    c.scale(Math.sign(p.head || 1) * (0.5 + 0.5 * Math.abs(p.head)), 1);
    c.beginPath();
    c.ellipse(0, 0, 0.054, 0.062, 0, 0, TAU);
    c.fill();
    c.beginPath(); // burun
    c.moveTo(0.042, -0.016);
    c.lineTo(0.071, 0.012);
    c.lineTo(0.044, 0.024);
    c.closePath();
    c.fill();
    c.beginPath(); // çene
    c.ellipse(0.024, 0.04, 0.03, 0.026, 0, 0, TAU);
    c.fill();
    if (kind === 'fedora') {
      c.beginPath(); // geniş siperlik
      c.ellipse(0.006, -0.036, 0.106, 0.0125, -0.05, 0, TAU);
      c.fill();
      c.beginPath(); // tepesi ortadan çökük
      c.moveTo(-0.056, -0.036);
      c.lineTo(-0.051, -0.094);
      c.quadraticCurveTo(-0.028, -0.108, -0.004, -0.095);
      c.quadraticCurveTo(0.022, -0.11, 0.047, -0.097);
      c.lineTo(0.057, -0.036);
      c.closePath();
      c.fill();
    } else if (kind === 'deerstalker') {
      c.beginPath(); // yuvarlak tepe
      c.ellipse(-0.002, -0.024, 0.064, 0.07, 0, Math.PI, TAU);
      c.fill();
      for (const k of [-1, 1]) { // önde ve arkada siperlik, tepede bağlı kulaklıklar
        c.beginPath();
        c.moveTo(k * 0.034, -0.04);
        c.quadraticCurveTo(k * 0.08, -0.034, k * 0.104, -0.011);
        c.lineTo(k * 0.05, -0.02);
        c.closePath();
        c.fill();
        c.beginPath();
        c.ellipse(k * 0.012, -0.096, 0.014, 0.007, k * 0.5, 0, TAU);
        c.fill();
      }
      c.lineWidth = 0.009; // pipo
      c.beginPath();
      c.moveTo(0.046, 0.03);
      c.quadraticCurveTo(0.076, 0.048, 0.086, 0.068);
      c.stroke();
      c.beginPath();
      c.moveTo(0.078, 0.05);
      c.lineTo(0.11, 0.046);
      c.lineTo(0.105, 0.082);
      c.quadraticCurveTo(0.094, 0.091, 0.083, 0.081);
      c.closePath();
      c.fill();
      for (let i = 0; i < 3 && p.puff > 0; i++) { // pipodan yükselen duman
        const f = (p.time * 0.55 + i / 3) % 1;
        c.fillStyle = `rgba(0, 0, 0, ${0.4 * Math.sin(f * Math.PI) * p.puff})`;
        c.beginPath();
        c.arc(0.1 + f * 0.03 + Math.sin(f * 7 + i) * 0.012, 0.04 - f * 0.15, 0.008 + f * 0.024, 0, TAU);
        c.fill();
      }
      c.fillStyle = '#000';
    } else if (kind === 'officer') {
      c.beginPath(); // kasket: geniş, düz tepe
      c.moveTo(-0.055, -0.03);
      c.lineTo(-0.064, -0.072);
      c.lineTo(-0.074, -0.088);
      c.lineTo(0.068, -0.102);
      c.quadraticCurveTo(0.072, -0.072, 0.056, -0.046);
      c.lineTo(0.056, -0.03);
      c.closePath();
      c.fill();
      c.beginPath(); // siperlik
      c.moveTo(0.04, -0.046);
      c.quadraticCurveTo(0.082, -0.043, 0.102, -0.026);
      c.lineTo(0.05, -0.031);
      c.closePath();
      c.fill();
    } else {
      c.beginPath(); // ensede küt saç
      c.moveTo(0.02, -0.064);
      c.quadraticCurveTo(-0.074, -0.072, -0.074, 0.004);
      c.quadraticCurveTo(-0.074, 0.052, -0.04, 0.068);
      c.lineTo(-0.01, 0.03);
      c.closePath();
      c.fill();
      c.beginPath(); // yana yatık bere
      c.ellipse(-0.012, -0.056, 0.074, 0.026, -0.16, 0, TAU);
      c.fill();
      c.beginPath();
      c.arc(-0.008, -0.084, 0.007, 0, TAU);
      c.fill();
    }
    c.restore();

    const front = arm(p.arm - swing, p.bend);
    if (kind === 'fedora') { // büyüteç: sapı ve içi boş camı (ışık geçer)
      c.lineWidth = 0.016;
      c.beginPath();
      c.moveTo(front.x, front.y);
      c.lineTo(front.x + front.ux * 0.06, front.y + front.uy * 0.06);
      c.stroke();
      const lx = front.x + front.ux * 0.1;
      const ly = front.y + front.uy * 0.1;
      c.lineWidth = 0.011;
      c.beginPath();
      c.arc(lx, ly, 0.04, 0, TAU);
      c.stroke();
      return [lx, ly];
    }
    if (kind === 'officer') { // el feneri
      c.lineCap = 'butt';
      c.lineWidth = 0.026;
      c.beginPath();
      c.moveTo(front.x - front.ux * 0.02, front.y - front.uy * 0.02);
      c.lineTo(front.x + front.ux * 0.07, front.y + front.uy * 0.07);
      c.stroke();
      c.lineWidth = 0.038;
      c.beginPath();
      c.moveTo(front.x + front.ux * 0.07, front.y + front.uy * 0.07);
      c.lineTo(front.x + front.ux * 0.1, front.y + front.uy * 0.1);
      c.stroke();
      c.lineCap = 'round';
    } else if (kind === 'beret') { // not defteri; arkadaki elde kalem
      c.save();
      c.translate(front.x, front.y);
      c.rotate(-0.35);
      c.fillRect(-0.012, -0.072, 0.05, 0.07);
      c.restore();
      c.lineWidth = 0.007;
      c.beginPath();
      c.moveTo(back.x, back.y);
      c.lineTo(back.x + 0.018, back.y - 0.036);
      c.stroke();
    }
    return null;
  }


  /* ======================================================== SUPERSTARN NOTES */

  /* Superstarn Notes sayfası: uygulamanın kendi uzay arka planı. Koyu bir gökyüzü, yumuşak
     bulutsular, irili ufaklı yıldızlar; yıldızlar yavaşça sola kayar (parlak dört köşeliler biraz
     daha hızlı: derinlik hissi), ağır ağır parıldar, ara sıra bir yıldız kayar. Renkler, sayfada seçilen temayı izler (<body data-notes-theme="...">);
     tema değişince yeni gökyüzü eskisinin üstüne yavaşça açılır. */
  const NOTES_THEMES = {
    // sky: yukarıdan aşağı renkler, glow: bulutsu rengi ve koyuluğu, star: yıldız rengi
    siyah: { sky: ['#000000', '#000000'], glow: ['60, 60, 70', 0.06], star: '255, 255, 255' },
    gri: { sky: ['#393d46', '#292c33', '#17191e'], glow: ['140, 146, 160', 0.08], star: '255, 255, 255' },
    beyaz: { sky: ['#f2f3f8', '#eef0f5', '#e7eaf0'], glow: ['255, 255, 255', 0.5], star: '22, 26, 44' },
    mor: { sky: ['#171634', '#15122e', '#15102b'], glow: ['110, 70, 200', 0.12], star: '255, 255, 255' },
    pembe: { sky: ['#4b1539', '#5b1743', '#711b50'], glow: ['230, 80, 160', 0.12], star: '255, 235, 246' },
    'toz-pembe': { sky: ['#fcc3de', '#f9b3d4', '#f59fc7'], glow: ['255, 255, 255', 0.3], star: '150, 20, 75' },
    mavi: { sky: ['#0b2049', '#0c2353', '#0c2961'], glow: ['50, 110, 230', 0.14], star: '255, 255, 255' },
    yesil: { sky: ['#0c2514', '#0d2a19', '#0e321f'], glow: ['60, 170, 90', 0.1], star: '230, 255, 170' },
    vip: { sky: ['#000000', '#000000'], glow: ['255, 170, 0', 0.05], star: '255, 196, 60' },
    yok: { sky: ['#16181d', '#16181d'], glow: null, star: null }, // temasız: düz gri, yıldız yok
  };

  function createNotes() {
    const DRIFT = { stars: 3, sparkles: 6 }; // DÜZENLE: yıldızların sola kayma hızı (piksel/saniye)
    let w = 0;
    let h = 0;
    let ratio = 1;
    let themeId = '';
    let sky = null;      // şu anki gökyüzü (bulutsular ve küçük yıldızlar dahil)
    let oldSky = null;   // tema değişirken altta kalan eski gökyüzü
    let fade = 1;        // 0 -> 1: yeni gökyüzü açılıyor
    let sparkles = [];
    let shot = null;
    let nextShot = 6;
    let drift = 0;       // geçen süre (saniye): yıldızlar bununla kayar

    const wanted = () => (document.body.dataset.notesTheme in NOTES_THEMES ? document.body.dataset.notesTheme : 'mavi');

    /** Gökyüzü: duran zemin (renk geçişi ve bulutsular; yumuşak olduğu için düşük çözünürlükte
        yeterli) ve üstünde kayan binlerce küçük yıldız (her temada aynı yerlerde). Yıldız katmanı
        yan yana iki kez çizilir: soldan çıkan yıldız sağdan girer. */
    function paintSky(id) {
      const t = NOTES_THEMES[id];
      const base = prerender(w, h, 1, (c) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        t.sky.forEach((color, i) => g.addColorStop(i / (t.sky.length - 1), color));
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        if (!t.star) return;
        const r = seeded(29);
        for (let i = 0; i < 7; i++) {
          softGlow(c, r() * w, r() * h, span(r, 160, 420), t.glow[0], t.glow[1] * span(r, 0.6, 1.2));
        }
      });
      if (!t.star) return { base, stars: null };
      const stars = prerender(w, h, ratio, (c) => {
        const r = seeded(31);
        const count = Math.round((w * h) / 2600);
        for (let i = 0; i < count; i++) {
          const size = r() < 0.9 ? span(r, 0.35, 0.9) : span(r, 0.9, 1.5);
          const x = r() * w;
          const y = r() * h;
          c.fillStyle = `rgba(${t.star}, ${span(r, 0.25, 0.85)})`;
          for (const at of [x, x - w]) { // sağ kenardaki yıldız katmanın başında da çizilir: ek yeri görünmez
            if (at < -2) continue;
            c.beginPath();
            c.arc(at, y, size, 0, TAU);
            c.fill();
          }
        }
      });
      return { base, stars };
    }

    function drawSky(c, s, alpha) {
      c.globalAlpha = alpha;
      c.drawImage(s.base.image, 0, 0, w, h);
      if (s.stars) {
        const x = -((drift * DRIFT.stars) % w);
        c.drawImage(s.stars.image, x, 0, w, h);
        c.drawImage(s.stars.image, x + w, 0, w, h);
      }
      c.globalAlpha = 1;
    }

    function resize(width, height, r) {
      w = width;
      h = height;
      ratio = r;
      themeId = wanted();
      sky = paintSky(themeId);
      oldSky = null;
      fade = 1;
      const rnd = seeded(41);
      const count = clamp(Math.round((w * h) / 45000), 14, 40);
      sparkles = Array.from({ length: count }, () => ({
        x: rnd() * w,
        y: rnd() * h,
        size: rnd() < 0.8 ? span(rnd, 2.5, 4.5) : span(rnd, 5, 8),
        speed: span(rnd, 0.5, 1.3),
        phase: rnd() * TAU,
      }));
      shot = null;
      nextShot = rand(4, 8);
    }

    function update(dt) {
      drift += dt;
      if (wanted() !== themeId) { // tema değişti: eskisinin üstüne yenisi açılsın
        themeId = wanted();
        oldSky = sky;
        sky = paintSky(themeId);
        fade = reducedMotion.matches ? 1 : 0;
      }
      if (fade < 1) fade = Math.min(1, fade + dt / 0.8);

      if (shot) {
        shot.t += dt;
        if (shot.t > shot.life) {
          shot = null;
          nextShot = rand(8, 15);
        }
      } else if ((nextShot -= dt) <= 0) {
        const fromLeft = Math.random() < 0.5;
        shot = {
          x: fromLeft ? rand(0.05, 0.45) * w : rand(0.55, 0.95) * w,
          y: rand(0.04, 0.35) * h,
          vx: (fromLeft ? 1 : -1) * Math.max(w, 600) * 0.55,
          vy: Math.max(h, 500) * 0.22,
          t: 0,
          life: 0.9,
        };
      }
    }

    function draw(c, t) {
      if (oldSky && fade < 1) drawSky(c, oldSky, 1);
      drawSky(c, sky, oldSky && fade < 1 ? fade : 1);
      if (fade >= 1) oldSky = null;

      const star = NOTES_THEMES[themeId].star;
      if (!star) return;
      c.fillStyle = `rgb(${star})`;
      const loop = w + 40; // parlak yıldızlar da kayar; ekrandan tamamen çıkınca öbür kenardan girer
      const shift = drift * DRIFT.sparkles;
      for (const s of sparkles) { // dört köşeli parlak yıldızlar ağır ağır parlayıp söner
        const glow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase)) ** 2;
        const x = ((((s.x - shift) % loop) + loop) % loop) - 20;
        c.globalAlpha = glow * (oldSky ? fade : 1);
        sparklePath(c, x, s.y, s.size * (0.75 + 0.25 * glow));
        c.fill();
      }
      c.globalAlpha = 1;

      if (shot) { // kayan yıldız: parlak baş, arkasında kısa bir iz
        const k = shot.t / shot.life;
        const x = shot.x + shot.vx * shot.t;
        const y = shot.y + shot.vy * shot.t;
        const len = 0.12;
        const alpha = Math.sin(Math.PI * k);
        const trail = c.createLinearGradient(x, y, x - shot.vx * len, y - shot.vy * len);
        trail.addColorStop(0, `rgba(${star}, ${0.85 * alpha})`);
        trail.addColorStop(1, `rgba(${star}, 0)`);
        c.strokeStyle = trail;
        c.lineWidth = 1.6;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - shot.vx * len, y - shot.vy * len);
        c.stroke();
      }
    }

    return { resize, update, draw };
  }


  /* ================================================================ motor */

  const SCENES = {
    space: createSpace,
    merge: createMerge,
    nature: createNature,
    history: createHistory,
    day: createDay,
    mystery: createMystery,
    notes: createNotes,
  };
  const createScene = SCENES[canvas.dataset.scene];
  if (!createScene) return;
  const scene = createScene();

  let width = 0;
  let height = 0;
  let ratio = 1;
  let frame = 0;
  let lastTime = 0;
  let clock = 0;

  /** Tuvali ekran boyutuna uydurur; boyut değiştiyse sahneyi yeniden yerleştirir. */
  function fit() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const r = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    if (!w || !h || (w === width && h === height && r === ratio)) return false;
    width = w;
    height = h;
    ratio = r;
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
    scene.resize(w, h, r);
    return true;
  }

  function render() {
    if (!width) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    scene.draw(ctx, clock);
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const elapsed = now - lastTime;
    if (elapsed < 1000 / FPS - 4 || !width) return;
    lastTime = now;
    const dt = Math.min(elapsed, 100) / 1000;
    clock += dt;
    scene.update(dt, clock);
    render();
  }

  function start() {
    if (frame || document.hidden || reducedMotion.matches) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
    canvas.dataset.state = 'running';
  }

  function stop(state) {
    cancelAnimationFrame(frame);
    frame = 0;
    canvas.dataset.state = state;
  }

  fit();
  render();
  if (reducedMotion.matches) canvas.dataset.state = 'still';
  else start();

  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      if (fit()) render();
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop('paused');
    else start();
  });

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      stop('still');
      render();
    } else {
      start();
    }
  });
})();
