/* ==========================================================================
   Hareketli arka planlar
   --------------------------------------------------------------------------
   <canvas class="scene" data-scene="..."> üzerine çizer:
     space  -> ana menü: çizgi film tarzı uzay (yıldızlar, gezegenler, kayan yıldız, UFO)
     merge  -> Satisfying Merge: oyundaki gibi düşen, yığılan ve birleşen meyveler
     nature -> Canlıların Evreninden: gece ormanı, ateş böcekleri, düşen yapraklar
     history -> Saltanat Defteri: gün batımında eski bir şehir, deniz, kalyon, martılar
     doodle -> Çizerek Anlatıyorum: kara tahtada renkli tebeşirle eğlenceli çizimler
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


  /* ================================================================== ÇİZİM */
  // Çizerek Anlatıyorum: kara tahtaya renkli tebeşirle çizilmiş, ortalığa karışık
  // dağılmış eğlenceli çizimler. Gündelik hayat (kahve, saat, ev, bisiklet, pizza,
  // kedi ...) ve keşifler (ampul, roket, atom, büyüteç, gezegen, DNA ...). Çizimler
  // hafifçe süzülür; ampuller ara sıra fikir gelmiş gibi yanar, çarklar döner, kâğıt
  // uçaklar uçar, bir kalem boş bir yere yeni bir şey çizer ve sonra siler.

  function createDoodle() {
    const CHALK = ['#f6f1e7', '#f6f1e7', '#ffd95a', '#ff92b8', '#7dd8ff', '#a3e67f', '#ffae5e', '#c7a9ff'];
    const OBJECTS = ['bulb', 'rocket', 'atom', 'magnifier', 'planet', 'globe', 'flask', 'gear', 'dna', 'book', 'cup',
      'clock', 'house', 'bicycle', 'sun', 'cloud', 'pizza', 'cat', 'plant', 'headphones', 'text', 'bulb'];
    const SMALL = ['star', 'sparkle', 'heart', 'question', 'exclaim', 'spiral', 'arrow', 'squiggle', 'note', 'star'];
    const WORDS = ['E=mc²', '?!', 'WOW!', '1+1=2', 'a²+b²'];
    const FONT = '"Modestic Sans", "Segoe UI", sans-serif';
    const HOLD_TIME = 2.6;   // kalemin çizdiği şekil ekranda kalır ...
    const FADE_TIME = 0.9;   // ... sonra silinir
    const glow = glowSprite('255, 225, 130');

    let w = 0;
    let h = 0;
    let ratio = 1;
    let size = 20;
    let backdrop = null;
    let doodles = [];
    let planeSprite = null;
    let plane = null;
    let nextPlane = 3;
    let pencilSprite = null;
    let job = null;
    let nextJob = 1.5;

    // Yazılar (E=mc² gibi) marka yazı tipiyle çizilir; yazı tipi geç yüklenirse yeniden hazırlanır.
    if (document.fonts && !document.fonts.check(`700 20px ${FONT}`)) {
      document.fonts.load(`700 20px ${FONT}`).then(() => {
        for (const d of doodles) if (d.kind === 'text') d.sprite = doodleSprite(d);
      }).catch(() => {});
    }

    function resize(width, height, pixelRatio) {
      w = width;
      h = height;
      ratio = pixelRatio;
      const r = seeded(67);
      size = clamp(Math.min(w, h) * 0.05, 18, 34); // bir çizimin yarı boyu
      const big = Math.max(w, h);

      backdrop = prerender(w, h, ratio, (c) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#22272c');
        g.addColorStop(1, '#181b1f');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        // silinmiş eski çizimlerden kalan tebeşir tozu
        for (let i = 0; i < 9; i++) softGlow(c, r() * w, r() * h, span(r, 0.12, 0.3) * big, '255, 255, 255', span(r, 0.025, 0.05));
        // silgi izleri: geniş, çok silik yaylar
        c.lineCap = 'round';
        c.strokeStyle = 'rgba(255, 255, 255, 0.025)';
        for (let i = 0; i < 6; i++) {
          const x = r() * w * 0.6;
          const y = r() * h;
          c.lineWidth = span(r, 24, 56);
          c.beginPath();
          c.moveTo(x, y);
          c.bezierCurveTo(x + w * 0.15, y - span(r, 10, 60), x + w * 0.3, y + span(r, 10, 60), x + w * span(r, 0.35, 0.5), y + span(r, -30, 30));
          c.stroke();
        }
        // tebeşir zerreleri ve aralara serpilmiş minik artılar, halkalar
        c.fillStyle = '#ffffff';
        for (let i = clamp(Math.round((w * h) / 1400), 200, 1400); i > 0; i--) {
          c.globalAlpha = span(r, 0.03, 0.1);
          c.fillRect(r() * w, r() * h, 1, 1);
        }
        c.strokeStyle = '#f6f1e7';
        c.lineWidth = 1.4;
        for (let i = clamp(Math.round((w * h) / 9000), 30, 160); i > 0; i--) {
          const x = r() * w;
          const y = r() * h;
          const k = size * span(r, 0.12, 0.22);
          c.globalAlpha = span(r, 0.12, 0.28);
          c.beginPath();
          if (r() < 0.5) {
            c.moveTo(x - k, y);
            c.lineTo(x + k, y);
            c.moveTo(x, y - k);
            c.lineTo(x, y + k);
          } else {
            c.arc(x, y, k * 0.5, 0, TAU);
          }
          c.stroke();
        }
        c.globalAlpha = 1;
        const vignette = c.createRadialGradient(w / 2, h / 2, big * 0.3, w / 2, h / 2, big * 0.8);
        vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vignette.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
        c.fillStyle = vignette;
        c.fillRect(0, 0, w, h);
      });

      // Çizimler hafifçe kaydırılmış bir ızgaraya karışık dağılır. Aynı çizim art arda
      // gelmesin diye türler karıştırılmış bir torbadan sırayla çekilir.
      const bags = {};
      const take = (list) => {
        if (!bags[list[0]] || !bags[list[0]].length) {
          const bag = list.slice();
          for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(r() * (i + 1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
          }
          bags[list[0]] = bag;
        }
        return bags[list[0]].pop();
      };
      // Kanal adının ve başlığın arkası sakin kalsın: oradaki çizimler daha silik.
      const quietX = w / 2;
      const quietY = Math.min(170, h * 0.22);
      const quietRX = Math.min(w * 0.45, 420);
      const quietRY = 240;
      const add = (kind, x, y, scale) => {
        const distance = Math.hypot((x - quietX) / quietRX, (y - quietY) / quietRY);
        const quiet = 0.22 + 0.78 * clamp((distance - 0.6) / 0.5, 0, 1);
        doodles.push({
          kind, x, y,
          size: size * scale,
          color: pick(CHALK, r),
          word: kind === 'text' ? pick(WORDS, r) : '',
          rot: kind === 'text' ? span(r, -0.25, 0.25) : span(r, -0.55, 0.55),
          alpha: span(r, 0.55, 0.85) * quiet,
          quiet,
          bob: span(r, 1.5, 3.5),
          bobSpeed: span(r, 0.6, 1.3),
          sway: span(r, 0.4, 0.9),
          spin: span(r, 0.25, 0.55) * (r() < 0.5 ? 1 : -1),
          phase: r() * TAU,
          lightIn: span(r, 1, 9), // ampuller: bir sonraki yanışa kalan süre
          lightT: 0,
          light: 0,
        });
      };

      doodles = [];
      const cell = size * 3.3;
      let row = 0;
      for (let y = cell * 0.35; y < h + cell * 0.5; y += cell * 0.88, row++) {
        for (let x = (row % 2) * cell * 0.5; x < w + cell * 0.5; x += cell) {
          const jx = x + span(r, -0.28, 0.28) * cell;
          const jy = y + span(r, -0.28, 0.28) * cell;
          if (r() < 0.72) add(take(OBJECTS), jx, jy, span(r, 0.8, 1.15));
          else add(take(SMALL), jx, jy, span(r, 0.4, 0.62));
          if (r() < 0.3) add(take(SMALL), jx + cell * span(r, 0.35, 0.55), jy + cell * span(r, 0.3, 0.5), span(r, 0.3, 0.45));
        }
      }
      for (const d of doodles) d.sprite = doodleSprite(d);

      planeSprite = paperPlane(size * 0.75, ratio);
      pencilSprite = pencil(size * 3.4, ratio);
      plane = null;
      nextPlane = rand(2, 5);
      job = null;
      nextJob = rand(1, 2);
    }

    /** Bir çizimi bir kez küçük bir resme çizer; sonra her karede yalnızca bu resim oynatılır. */
    function doodleSprite(d) {
      const s = d.size;
      const text = d.kind === 'text';
      return prerender(text ? s * 4.6 : s * 2.8, text ? s * 2 : s * 2.8, ratio, (c, W, H) => {
        c.translate(W / 2, H / 2);
        c.strokeStyle = d.color;
        c.fillStyle = d.color;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        if (text) {
          c.font = `700 ${s * 0.95}px ${FONT}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(d.word, 0, 0);
          c.globalAlpha = 0.35;
          c.fillText(d.word, s * 0.05, -s * 0.04);
          return;
        }
        const shape = DOODLES[d.kind](s);
        if (shape.fill) {
          c.globalAlpha = 0.16;
          c.fill(shape.fill);
          c.globalAlpha = 1;
        }
        chalkLine(c, shape.lines, clamp(s * 0.085, 1.3, 2.8));
        for (const [x, y, radius] of shape.dots || []) {
          c.beginPath();
          c.arc(x, y, radius, 0, TAU);
          c.fill();
        }
      });
    }

    function newPlane() {
      return {
        dir: Math.random() < 0.5 ? 1 : -1,
        k: 0,
        duration: rand(8, 12),
        y0: rand(0.15, 0.85) * h,
        amp: rand(0.04, 0.1) * h,
        waves: rand(0.8, 1.6),
        phase: rand(0, TAU),
        trail: [],
        x: 0,
        y: 0,
      };
    }

    function placePlane(p) {
      const travel = w + 160;
      p.x = p.dir > 0 ? -80 + travel * p.k : w + 80 - travel * p.k;
      p.y = p.y0 + p.amp * Math.sin(p.k * TAU * p.waves + p.phase);
    }

    /** Kalemin yeni işi: kartlardan uzak boş bir yere bir şekil çizmek. */
    function newJob() {
      const R = clamp(Math.min(w, h) * 0.075, 26, 64);
      const side = (w - 760) / 2; // kart sütununun yanındaki boşluk
      let x;
      let y;
      if (side >= R * 2.6) {
        const inset = rand(R * 1.3, side - R * 1.3);
        x = Math.random() < 0.5 ? inset : w - inset;
        y = rand(0.2, 0.85) * h;
      } else {
        x = rand(0.2, 0.8) * w;
        y = rand(0.62, 0.86) * h;
      }
      const strokes = pick(PENCIL_SHAPES)().map((stroke) => densify(stroke).map(([px, py]) => [x + px * R, y + py * R]));
      const total = strokes.reduce((n, stroke) => n + stroke.length, 0);
      return { strokes, total, drawTime: clamp(total * 0.022, 1.4, 3.6), color: pick(CHALK), t: 0 };
    }

    function update(dt) {
      for (const d of doodles) {
        if (d.kind !== 'bulb') continue;
        if (d.lightIn > 0) {
          d.lightIn -= dt;
          continue;
        }
        d.lightT += dt;
        d.light = Math.sin(Math.PI * clamp(d.lightT / 1.8, 0, 1));
        if (d.lightT >= 1.8) {
          d.lightT = 0;
          d.light = 0;
          d.lightIn = rand(5, 12);
        }
      }

      if (plane) {
        plane.k += dt / plane.duration;
        placePlane(plane);
        plane.trail.push([plane.x, plane.y]);
        if (plane.trail.length > 70) plane.trail.shift();
        if (plane.k >= 1) {
          plane = null;
          nextPlane = rand(6, 12);
        }
      } else {
        nextPlane -= dt;
        if (nextPlane <= 0) {
          plane = newPlane();
          placePlane(plane);
        }
      }

      if (job) {
        job.t += dt;
        if (job.t > job.drawTime + HOLD_TIME + FADE_TIME) {
          job = null;
          nextJob = rand(0.8, 2.5);
        }
      } else {
        nextJob -= dt;
        if (nextJob <= 0) job = newJob();
      }
    }

    function draw(c, t) {
      c.drawImage(backdrop.image, 0, 0, w, h);

      for (const d of doodles) {
        let y = d.y + Math.sin(t * d.bobSpeed + d.phase) * d.bob;
        let angle = d.rot + Math.sin(t * d.sway + d.phase) * 0.06;
        let scale = 1;
        let alpha = d.alpha;
        if (d.kind === 'gear') {
          angle = d.rot + t * d.spin; // çarklar döner
        } else if (d.kind === 'star' || d.kind === 'sparkle' || d.kind === 'heart') {
          const k = Math.sin(t * d.bobSpeed * 2 + d.phase); // parlar
          scale = 1 + 0.1 * k;
          alpha *= 0.8 + 0.2 * k;
        } else if (d.kind === 'question' || d.kind === 'exclaim') {
          y = d.y - Math.abs(Math.sin(t * d.bobSpeed * 1.6 + d.phase)) * d.bob * 2; // zıplar
        }
        if (d.light > 0) { // ampul yandı: fikir geldi!
          c.globalAlpha = d.light * 0.85 * d.quiet;
          drawSprite(c, glow, d.x, y - d.size * 0.3, d.size * 4.4, d.size * 4.4);
          alpha += (1 - alpha) * d.light * d.quiet;
        }
        const { image, width: sw, height: sh } = d.sprite;
        c.globalAlpha = alpha;
        c.save();
        c.translate(d.x, y);
        c.rotate(angle);
        if (scale !== 1) c.scale(scale, scale);
        c.drawImage(image, -sw / 2, -sh / 2, sw, sh);
        c.restore();
      }
      c.globalAlpha = 1;

      if (plane) {
        if (plane.trail.length > 1) { // arkasında kesik çizgili bir iz
          c.save();
          c.setLineDash([5, 8]);
          c.strokeStyle = '#f6f1e7';
          c.globalAlpha = 0.3;
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(plane.trail[0][0], plane.trail[0][1]);
          for (const [x, y] of plane.trail) c.lineTo(x, y);
          c.stroke();
          c.restore();
        }
        const climb = plane.amp * TAU * plane.waves * Math.cos(plane.k * TAU * plane.waves + plane.phase);
        c.save();
        c.translate(plane.x, plane.y);
        if (plane.dir < 0) c.scale(-1, 1); // sola uçarken ters dönmesin, aynalansın
        c.rotate(Math.atan2(climb, w + 160));
        c.globalAlpha = 0.9;
        drawSprite(c, planeSprite, 0, 0);
        c.restore();
      }

      if (job) {
        const progress = clamp(job.t / job.drawTime, 0, 1);
        const fade = 1 - clamp((job.t - job.drawTime - HOLD_TIME) / FADE_TIME, 0, 1);
        const path = new Path2D();
        let budget = Math.max(2, Math.floor(progress * job.total));
        let tip = null;
        for (const stroke of job.strokes) {
          if (budget <= 0) break;
          const n = Math.min(stroke.length, budget);
          path.moveTo(stroke[0][0], stroke[0][1]);
          for (let i = 1; i < n; i++) path.lineTo(stroke[i][0], stroke[i][1]);
          tip = stroke[n - 1];
          budget -= n;
        }
        c.strokeStyle = job.color;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.globalAlpha = 0.85 * fade;
        chalkLine(c, path, clamp(size * 0.1, 1.6, 3));
        // kalem çizerken şeklin ucunda durur, bitince yavaşça kaybolur
        const pencilAlpha = 1 - clamp((job.t - job.drawTime) / 0.5, 0, 1);
        if (tip && pencilAlpha > 0) {
          c.globalAlpha = pencilAlpha;
          c.save();
          c.translate(tip[0], tip[1]);
          c.rotate(-0.85);
          c.drawImage(pencilSprite.image, 0, -pencilSprite.height / 2, pencilSprite.width, pencilSprite.height);
          c.restore();
        }
        c.globalAlpha = 1;
      }
    }

    return { resize, update, draw };
  }

  /** Tebeşir çizgisi: yol iki kez çizilir, ikincisi hafif kaymış ve silik (elle çizilmiş gibi). */
  function chalkLine(c, path, width) {
    c.lineWidth = width;
    c.stroke(path);
    c.save();
    c.globalAlpha *= 0.35;
    c.translate(width * 0.45, -width * 0.3);
    c.stroke(path);
    c.restore();
  }

  /** Çizgiyi eşit aralıklı noktalara böler; kalem sabit hızla çizsin. */
  function densify(stroke, step = 0.06) {
    const out = [stroke[0]];
    for (let i = 1; i < stroke.length; i++) {
      const [x0, y0] = stroke[i - 1];
      const [x1, y1] = stroke[i];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
      for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
    }
    return out;
  }

  const circlePoints = (cx, cy, radius, count) => Array.from({ length: count + 1 }, (_, i) => {
    const a = -Math.PI / 2 + (i / count) * TAU;
    return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius];
  });

  // Kalemin boş bir yere çizdiği şekiller: çizgi listesi, noktalar -1..1 aralığında.
  const PENCIL_SHAPES = [
    () => [Array.from({ length: 64 }, (_, i) => { // kalp
      const t = (i / 63) * TAU;
      return [(16 * Math.sin(t) ** 3) / 17, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17];
    })],
    () => [Array.from({ length: 11 }, (_, i) => { // yıldız
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const radius = i % 2 ? 0.42 : 1;
      return [Math.cos(a) * radius, Math.sin(a) * radius];
    })],
    () => [Array.from({ length: 72 }, (_, i) => { // sarmal
      const a = i * 0.27;
      const radius = 0.08 + (i / 71) * 0.92;
      return [Math.cos(a) * radius, Math.sin(a) * radius];
    })],
    () => [ // gülen yüz
      circlePoints(0, 0, 1, 48),
      circlePoints(-0.35, -0.25, 0.08, 8),
      circlePoints(0.35, -0.25, 0.08, 8),
      Array.from({ length: 16 }, (_, i) => {
        const a = 0.2 * Math.PI + (i / 15) * 0.6 * Math.PI;
        return [Math.cos(a) * 0.55, Math.sin(a) * 0.55];
      }),
    ],
    () => [Array.from({ length: 56 }, (_, i) => [-1 + (i / 55) * 2, Math.sin((i / 55) * TAU * 2) * 0.32])], // dalga
    () => [ // güneş
      circlePoints(0, 0, 0.45, 36),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * TAU;
        return [[Math.cos(a) * 0.62, Math.sin(a) * 0.62], [Math.cos(a) * 0.95, Math.sin(a) * 0.95]];
      }),
    ],
  ];

  /** Kâğıt uçak (burnu sağda). */
  function paperPlane(s, ratio) {
    return prerender(s * 2.4, s * 1.6, ratio, (c, W, H) => {
      c.translate(W / 2, H / 2);
      const p = new Path2D();
      p.moveTo(s, 0);
      p.lineTo(-s, -s * 0.55);
      p.lineTo(-s * 0.42, 0);
      p.closePath();
      p.moveTo(s, 0);
      p.lineTo(-s * 0.42, 0);
      p.lineTo(-s * 0.68, s * 0.5);
      p.closePath();
      c.fillStyle = '#f6f1e7';
      c.strokeStyle = '#f6f1e7';
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.globalAlpha = 0.22;
      c.fill(p);
      c.globalAlpha = 1;
      chalkLine(c, p, clamp(s * 0.09, 1.3, 2.4));
    });
  }

  /** Sarı kurşun kalem; ucu solda (x = 0), boyu L. */
  function pencil(L, ratio) {
    const T = L * 0.16; // kalınlık
    return prerender(L + 2, T + 4, ratio, (c, W, H) => {
      const m = H / 2;
      const outline = '#2b2118';
      c.lineJoin = 'round';
      c.lineWidth = Math.max(1, L * 0.012);
      c.strokeStyle = outline;
      // açılmış tahta ve grafit uç
      c.fillStyle = '#f0c995';
      c.beginPath();
      c.moveTo(1, m);
      c.lineTo(L * 0.2, m - T / 2);
      c.lineTo(L * 0.2, m + T / 2);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#3b3b3b';
      c.beginPath();
      c.moveTo(1, m);
      c.lineTo(L * 0.07, m - T * 0.18);
      c.lineTo(L * 0.07, m + T * 0.18);
      c.closePath();
      c.fill();
      // gövde, üstünde iki ince yiv
      c.fillStyle = '#ffcf3f';
      c.fillRect(L * 0.2, m - T / 2, L * 0.64, T);
      c.strokeRect(L * 0.2, m - T / 2, L * 0.64, T);
      c.strokeStyle = 'rgba(160, 100, 0, 0.5)';
      c.beginPath();
      for (const dy of [-T / 6, T / 6]) {
        c.moveTo(L * 0.2, m + dy);
        c.lineTo(L * 0.84, m + dy);
      }
      c.stroke();
      // metal bilezik ve pembe silgi
      c.strokeStyle = outline;
      c.fillStyle = '#c9cdd3';
      c.fillRect(L * 0.84, m - T / 2, L * 0.07, T);
      c.strokeRect(L * 0.84, m - T / 2, L * 0.07, T);
      c.fillStyle = '#ff8fa8';
      c.beginPath();
      c.moveTo(L * 0.91, m - T / 2);
      c.lineTo(L * 0.92, m - T / 2);
      c.arc(L * 0.92, m, T / 2, -Math.PI / 2, Math.PI / 2);
      c.lineTo(L * 0.91, m + T / 2);
      c.closePath();
      c.fill();
      c.stroke();
    });
  }

  // Tahtadaki çizimler: her biri (0, 0) merkezli ve yaklaşık s yarıçaplı.
  //   lines: tebeşir çizgisi   fill: hafif renkli dolgu   dots: dolu küçük daireler
  const DOODLES = {
    bulb(s) { // ampul
      const glass = new Path2D();
      glass.moveTo(-s * 0.3, s * 0.2);
      glass.bezierCurveTo(-s * 0.78, -s * 0.18, -s * 0.58, -s * 0.92, 0, -s * 0.92);
      glass.bezierCurveTo(s * 0.58, -s * 0.92, s * 0.78, -s * 0.18, s * 0.3, s * 0.2);
      glass.lineTo(s * 0.28, s * 0.42);
      glass.lineTo(-s * 0.28, s * 0.42);
      glass.closePath();
      const lines = new Path2D(glass);
      for (const [y, half] of [[0.56, 0.26], [0.69, 0.22], [0.81, 0.12]]) {
        lines.moveTo(-s * half, s * y);
        lines.lineTo(s * half, s * y);
      }
      lines.moveTo(-s * 0.13, s * 0.42);
      lines.lineTo(-s * 0.13, s * 0.06);
      lines.lineTo(-s * 0.06, -s * 0.1);
      lines.lineTo(0, s * 0.06);
      lines.lineTo(s * 0.06, -s * 0.1);
      lines.lineTo(s * 0.13, s * 0.06);
      lines.lineTo(s * 0.13, s * 0.42);
      for (const a of [-2.5, -1.57, -0.64]) { // ışık çizgileri
        lines.moveTo(Math.cos(a) * s * 0.82, -s * 0.32 + Math.sin(a) * s * 0.82);
        lines.lineTo(Math.cos(a) * s * 1.02, -s * 0.32 + Math.sin(a) * s * 1.02);
      }
      return { lines, fill: glass };
    },

    rocket(s) {
      const body = new Path2D();
      body.moveTo(0, -s);
      body.bezierCurveTo(s * 0.45, -s * 0.6, s * 0.38, s * 0.2, s * 0.26, s * 0.46);
      body.lineTo(-s * 0.26, s * 0.46);
      body.bezierCurveTo(-s * 0.38, s * 0.2, -s * 0.45, -s * 0.6, 0, -s);
      body.closePath();
      const lines = new Path2D(body);
      lines.moveTo(s * 0.15, -s * 0.32);
      lines.arc(0, -s * 0.32, s * 0.15, 0, TAU);
      for (const side of [-1, 1]) {
        lines.moveTo(side * s * 0.33, s * 0.05);
        lines.lineTo(side * s * 0.6, s * 0.55);
        lines.lineTo(side * s * 0.27, s * 0.46);
      }
      lines.moveTo(-s * 0.15, s * 0.52);
      lines.quadraticCurveTo(-s * 0.1, s * 0.86, 0, s * 1.02);
      lines.quadraticCurveTo(s * 0.1, s * 0.86, s * 0.15, s * 0.52);
      return { lines, fill: body };
    },

    atom(s) {
      const lines = new Path2D();
      for (const a of [0, Math.PI / 3, -Math.PI / 3]) {
        lines.moveTo(Math.cos(a) * s * 0.95, Math.sin(a) * s * 0.95);
        lines.ellipse(0, 0, s * 0.95, s * 0.34, a, 0, TAU);
      }
      return { lines, dots: [[0, 0, s * 0.13]] };
    },

    magnifier(s) { // büyüteç
      const lens = new Path2D();
      lens.arc(-s * 0.2, -s * 0.2, s * 0.53, 0, TAU);
      const lines = new Path2D(lens);
      const n = s * 0.09; // sapın yarı kalınlığı
      lines.moveTo(s * 0.2 - n, s * 0.2 + n);
      lines.lineTo(s * 0.88 - n, s * 0.88 + n);
      lines.lineTo(s * 0.88 + n, s * 0.88 - n);
      lines.lineTo(s * 0.2 + n, s * 0.2 - n);
      lines.moveTo(-s * 0.2 + s * 0.36 * Math.cos(3.6), -s * 0.2 + s * 0.36 * Math.sin(3.6));
      lines.arc(-s * 0.2, -s * 0.2, s * 0.36, 3.6, 4.5);
      return { lines, fill: lens };
    },

    planet(s) {
      const ball = new Path2D();
      ball.arc(0, 0, s * 0.55, 0, TAU);
      const lines = new Path2D(ball);
      lines.moveTo(Math.cos(-0.35) * s, Math.sin(-0.35) * s);
      lines.ellipse(0, 0, s, s * 0.3, -0.35, 0, TAU);
      return { lines, fill: ball, dots: [[-s * 0.18, -s * 0.22, s * 0.07], [s * 0.2, s * 0.18, s * 0.05]] };
    },

    globe(s) { // dünya küresi
      const ball = new Path2D();
      ball.arc(0, 0, s * 0.85, 0, TAU);
      const lines = new Path2D(ball);
      lines.moveTo(s * 0.85, 0);
      lines.ellipse(0, 0, s * 0.85, s * 0.26, 0, 0, TAU);
      lines.moveTo(s * 0.38, 0);
      lines.ellipse(0, 0, s * 0.38, s * 0.85, 0, 0, TAU);
      lines.moveTo(0, -s * 0.85);
      lines.lineTo(0, s * 0.85);
      return { lines, fill: ball };
    },

    flask(s) { // deney şişesi
      const glass = new Path2D();
      glass.moveTo(-s * 0.2, -s * 0.9);
      glass.lineTo(-s * 0.2, -s * 0.32);
      glass.lineTo(-s * 0.72, s * 0.82);
      glass.lineTo(s * 0.72, s * 0.82);
      glass.lineTo(s * 0.2, -s * 0.32);
      glass.lineTo(s * 0.2, -s * 0.9);
      const lines = new Path2D(glass);
      lines.moveTo(-s * 0.3, -s * 0.9);
      lines.lineTo(s * 0.3, -s * 0.9);
      const liquid = new Path2D();
      liquid.moveTo(-s * 0.47, s * 0.26);
      liquid.quadraticCurveTo(-s * 0.2, s * 0.14, 0, s * 0.26);
      liquid.quadraticCurveTo(s * 0.2, s * 0.38, s * 0.47, s * 0.26);
      lines.addPath(liquid);
      liquid.lineTo(s * 0.72, s * 0.82);
      liquid.lineTo(-s * 0.72, s * 0.82);
      liquid.closePath();
      for (const [x, y, radius] of [[0.05, 0.02, 0.07], [-0.1, -0.16, 0.05], [0.08, -0.4, 0.04]]) {
        lines.moveTo(s * (x + radius), s * y);
        lines.arc(s * x, s * y, s * radius, 0, TAU);
      }
      return { lines, fill: liquid };
    },

    gear(s) { // çark
      const outline = new Path2D();
      const teeth = 8;
      const step = TAU / teeth;
      for (let i = 0; i < teeth; i++) {
        const a = i * step;
        const points = [[a - step * 0.5, 0.7], [a - step * 0.22, 0.7], [a - step * 0.16, 0.95], [a + step * 0.16, 0.95], [a + step * 0.22, 0.7]];
        points.forEach(([angle, radius], j) => {
          const x = Math.cos(angle) * s * radius;
          const y = Math.sin(angle) * s * radius;
          if (i === 0 && j === 0) outline.moveTo(x, y);
          else outline.lineTo(x, y);
        });
      }
      outline.closePath();
      const lines = new Path2D(outline);
      lines.moveTo(s * 0.26, 0);
      lines.arc(0, 0, s * 0.26, 0, TAU);
      return { lines, fill: outline };
    },

    dna(s) {
      const lines = new Path2D();
      const steps = 28;
      for (const shift of [0, Math.PI]) {
        for (let i = 0; i <= steps; i++) {
          const k = i / steps;
          const x = Math.sin(k * TAU * 1.25 + shift) * s * 0.42;
          const y = (k * 2 - 1) * s * 0.95;
          if (i === 0) lines.moveTo(x, y);
          else lines.lineTo(x, y);
        }
      }
      for (let i = 1; i < 10; i++) { // basamaklar
        const k = i / 10;
        const x = Math.sin(k * TAU * 1.25) * s * 0.42;
        const y = (k * 2 - 1) * s * 0.95;
        lines.moveTo(x, y);
        lines.lineTo(-x, y);
      }
      return { lines };
    },

    book(s) { // açık kitap
      const pages = new Path2D();
      for (const side of [-1, 1]) {
        pages.moveTo(0, -s * 0.5);
        pages.quadraticCurveTo(side * s * 0.45, -s * 0.72, side * s * 0.95, -s * 0.56);
        pages.lineTo(side * s * 0.95, s * 0.62);
        pages.quadraticCurveTo(side * s * 0.45, s * 0.48, 0, s * 0.7);
        pages.closePath();
      }
      const lines = new Path2D(pages);
      for (const side of [-1, 1]) {
        for (const y of [-0.25, -0.05, 0.15, 0.35]) {
          lines.moveTo(side * s * 0.22, s * y);
          lines.lineTo(side * s * 0.75, s * (y - 0.03));
        }
      }
      return { lines, fill: pages };
    },

    cup(s) { // tabaklı kahve fincanı
      const body = new Path2D();
      body.moveTo(-s * 0.58, -s * 0.18);
      body.lineTo(s * 0.58, -s * 0.18);
      body.lineTo(s * 0.46, s * 0.62);
      body.quadraticCurveTo(0, s * 0.82, -s * 0.46, s * 0.62);
      body.closePath();
      const lines = new Path2D(body);
      lines.moveTo(s * 0.55, 0);
      lines.bezierCurveTo(s * 0.95, -s * 0.05, s * 0.95, s * 0.45, s * 0.5, s * 0.42);
      for (const x of [-0.22, 0.14]) { // buhar
        lines.moveTo(s * x, -s * 0.32);
        lines.bezierCurveTo(s * (x - 0.16), -s * 0.5, s * (x + 0.16), -s * 0.66, s * x, -s * 0.9);
      }
      lines.moveTo(-s * 0.8, s * 0.82);
      lines.quadraticCurveTo(0, s * 0.98, s * 0.8, s * 0.82);
      return { lines, fill: body };
    },

    clock(s) { // çalar saat
      const face = new Path2D();
      face.arc(0, s * 0.1, s * 0.68, 0, TAU);
      const lines = new Path2D(face);
      for (const side of [-1, 1]) { // ziller
        const cx = side * s * 0.5;
        const cy = -s * 0.62;
        const start = side > 0 ? -0.75 * Math.PI : -1.25 * Math.PI;
        lines.moveTo(cx + Math.cos(start) * s * 0.24, cy + Math.sin(start) * s * 0.24);
        lines.arc(cx, cy, s * 0.24, start, start + Math.PI);
        lines.closePath();
        lines.moveTo(side * s * 0.42, s * 0.66); // ayaklar
        lines.lineTo(side * s * 0.6, s * 0.95);
      }
      lines.moveTo(0, s * 0.1);
      lines.lineTo(0, -s * 0.32);
      lines.moveTo(0, s * 0.1);
      lines.lineTo(s * 0.28, s * 0.24);
      return { lines, fill: face, dots: [[0, s * 0.1, s * 0.06]] };
    },

    house(s) {
      const walls = new Path2D();
      walls.rect(-s * 0.6, -s * 0.1, s * 1.2, s * 0.92);
      const lines = new Path2D(walls);
      lines.moveTo(-s * 0.82, -s * 0.04); // çatı
      lines.lineTo(0, -s * 0.86);
      lines.lineTo(s * 0.82, -s * 0.04);
      lines.rect(-s * 0.16, s * 0.36, s * 0.32, s * 0.46); // kapı
      lines.rect(s * 0.24, s * 0.06, s * 0.24, s * 0.22); // pencere
      lines.moveTo(s * 0.36, s * 0.06);
      lines.lineTo(s * 0.36, s * 0.28);
      lines.moveTo(s * 0.24, s * 0.17);
      lines.lineTo(s * 0.48, s * 0.17);
      lines.moveTo(s * 0.34, -s * 0.5); // baca ve duman
      lines.lineTo(s * 0.34, -s * 0.8);
      lines.lineTo(s * 0.52, -s * 0.8);
      lines.lineTo(s * 0.52, -s * 0.32);
      lines.moveTo(s * 0.43, -s * 0.9);
      lines.bezierCurveTo(s * 0.3, -s * 1.02, s * 0.6, -s * 1.08, s * 0.5, -s * 1.22);
      return { lines, fill: walls };
    },

    bicycle(s) {
      const lines = new Path2D();
      for (const x of [-0.55, 0.55]) {
        lines.moveTo(s * (x + 0.4), s * 0.35);
        lines.arc(s * x, s * 0.35, s * 0.4, 0, TAU);
      }
      lines.moveTo(-s * 0.55, s * 0.35);
      lines.lineTo(-s * 0.02, s * 0.35);
      lines.lineTo(-s * 0.2, -s * 0.2);
      lines.lineTo(-s * 0.55, s * 0.35);
      lines.moveTo(-s * 0.02, s * 0.35);
      lines.lineTo(s * 0.4, -s * 0.22);
      lines.lineTo(s * 0.55, s * 0.35);
      lines.moveTo(-s * 0.2, -s * 0.2);
      lines.lineTo(s * 0.4, -s * 0.22);
      lines.moveTo(-s * 0.34, -s * 0.28); // sele
      lines.lineTo(-s * 0.06, -s * 0.28);
      lines.moveTo(s * 0.4, -s * 0.22); // gidon
      lines.lineTo(s * 0.34, -s * 0.42);
      lines.lineTo(s * 0.52, -s * 0.46);
      return { lines };
    },

    sun(s) { // gülümseyen güneş
      const disc = new Path2D();
      disc.arc(0, 0, s * 0.46, 0, TAU);
      const lines = new Path2D(disc);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        lines.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
        lines.lineTo(Math.cos(a) * s * 0.92, Math.sin(a) * s * 0.92);
      }
      lines.moveTo(-s * 0.2, s * 0.1);
      lines.quadraticCurveTo(0, s * 0.3, s * 0.2, s * 0.1);
      return { lines, fill: disc, dots: [[-s * 0.15, -s * 0.1, s * 0.05], [s * 0.15, -s * 0.1, s * 0.05]] };
    },

    cloud(s) {
      const shape = new Path2D();
      shape.moveTo(-s * 0.78, s * 0.32);
      shape.arc(-s * 0.52, s * 0.08, s * 0.3, Math.PI * 0.85, Math.PI * 1.6);
      shape.arc(-s * 0.08, -s * 0.12, s * 0.42, Math.PI * 1.2, Math.PI * 1.88);
      shape.arc(s * 0.48, s * 0.06, s * 0.32, Math.PI * 1.4, Math.PI * 0.45);
      shape.closePath();
      return { lines: shape, fill: shape };
    },

    pizza(s) { // pizza dilimi
      const slice = new Path2D();
      slice.moveTo(-s * 0.72, -s * 0.55);
      slice.quadraticCurveTo(0, -s * 0.85, s * 0.72, -s * 0.55);
      slice.lineTo(0, s * 0.92);
      slice.closePath();
      const lines = new Path2D(slice);
      lines.moveTo(-s * 0.62, -s * 0.4);
      lines.quadraticCurveTo(0, -s * 0.66, s * 0.62, -s * 0.4);
      for (const [x, y, radius] of [[-0.24, -0.2, 0.12], [0.2, -0.24, 0.1], [0.02, 0.22, 0.1]]) {
        lines.moveTo(s * (x + radius), s * y);
        lines.arc(s * x, s * y, s * radius, 0, TAU);
      }
      return { lines, fill: slice };
    },

    cat(s) { // kedi
      const head = new Path2D();
      head.moveTo(-s * 0.62, -s * 0.05);
      head.lineTo(-s * 0.55, -s * 0.72);
      head.lineTo(-s * 0.2, -s * 0.38);
      head.quadraticCurveTo(0, -s * 0.45, s * 0.2, -s * 0.38);
      head.lineTo(s * 0.55, -s * 0.72);
      head.lineTo(s * 0.62, -s * 0.05);
      head.bezierCurveTo(s * 0.75, s * 0.55, -s * 0.75, s * 0.55, -s * 0.62, -s * 0.05);
      head.closePath();
      const lines = new Path2D(head);
      lines.moveTo(-s * 0.06, s * 0.08); // burun ve ağız
      lines.lineTo(s * 0.06, s * 0.08);
      lines.lineTo(0, s * 0.15);
      lines.closePath();
      for (const side of [-1, 1]) {
        lines.moveTo(0, s * 0.15);
        lines.quadraticCurveTo(side * s * 0.06, s * 0.27, side * s * 0.15, s * 0.2);
        for (const dy of [-0.06, 0.06]) { // bıyıklar
          lines.moveTo(side * s * 0.28, s * (0.12 + dy * 0.4));
          lines.lineTo(side * s * 0.8, s * (0.08 + dy * 1.6));
        }
      }
      return { lines, fill: head, dots: [[-s * 0.22, -s * 0.1, s * 0.06], [s * 0.22, -s * 0.1, s * 0.06]] };
    },

    plant(s) { // saksıda çiçek
      const pot = new Path2D();
      pot.moveTo(-s * 0.42, s * 0.25);
      pot.lineTo(s * 0.42, s * 0.25);
      pot.lineTo(s * 0.32, s * 0.92);
      pot.lineTo(-s * 0.32, s * 0.92);
      pot.closePath();
      const lines = new Path2D(pot);
      lines.moveTo(-s * 0.48, s * 0.38);
      lines.lineTo(s * 0.48, s * 0.38);
      lines.moveTo(0, s * 0.25);
      lines.quadraticCurveTo(-s * 0.08, -s * 0.2, 0, -s * 0.62);
      for (const [x, y, a, len] of [[-0.03, -0.05, -2.5, 0.5], [-0.02, -0.28, -0.6, 0.48], [-0.02, -0.55, -2.1, 0.38]]) {
        const bx = s * x;
        const by = s * y;
        const tx = bx + Math.cos(a) * s * len;
        const ty = by + Math.sin(a) * s * len;
        const nx = -Math.sin(a) * s * len * 0.35;
        const ny = Math.cos(a) * s * len * 0.35;
        lines.moveTo(bx, by);
        lines.quadraticCurveTo((bx + tx) / 2 + nx, (by + ty) / 2 + ny, tx, ty);
        lines.quadraticCurveTo((bx + tx) / 2 - nx, (by + ty) / 2 - ny, bx, by);
      }
      return { lines, fill: pot };
    },

    headphones(s) { // kulaklık
      const lines = new Path2D();
      lines.moveTo(-s * 0.66, s * 0.2);
      lines.arc(0, s * 0.2, s * 0.66, Math.PI, 0);
      const cups = new Path2D();
      for (const side of [-1, 1]) {
        cups.moveTo(side * s * 0.67 + s * 0.2, s * 0.35);
        cups.ellipse(side * s * 0.67, s * 0.35, s * 0.2, s * 0.32, 0, 0, TAU);
      }
      lines.addPath(cups);
      return { lines, fill: cups };
    },

    // küçük süsler
    star(s) {
      const p = new Path2D();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const radius = i % 2 ? s * 0.42 : s;
        if (i === 0) p.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
        else p.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      }
      p.closePath();
      return { lines: p, fill: p };
    },

    sparkle(s) {
      const p = new Path2D();
      p.moveTo(0, -s);
      p.quadraticCurveTo(0, 0, s, 0);
      p.quadraticCurveTo(0, 0, 0, s);
      p.quadraticCurveTo(0, 0, -s, 0);
      p.quadraticCurveTo(0, 0, 0, -s);
      p.closePath();
      return { lines: p, fill: p };
    },

    heart(s) {
      const p = new Path2D();
      p.moveTo(0, s * 0.85);
      p.bezierCurveTo(-s * 1.1, s * 0.1, -s * 0.6, -s * 0.85, 0, -s * 0.35);
      p.bezierCurveTo(s * 0.6, -s * 0.85, s * 1.1, s * 0.1, 0, s * 0.85);
      p.closePath();
      return { lines: p, fill: p };
    },

    question(s) {
      const p = new Path2D();
      p.moveTo(-s * 0.4, -s * 0.45);
      p.bezierCurveTo(-s * 0.4, -s * 1.0, s * 0.45, -s * 1.0, s * 0.42, -s * 0.45);
      p.bezierCurveTo(s * 0.4, -s * 0.1, 0, -s * 0.1, 0, s * 0.35);
      return { lines: p, dots: [[0, s * 0.72, s * 0.11]] };
    },

    exclaim(s) {
      const p = new Path2D();
      p.moveTo(0, -s * 0.9);
      p.lineTo(0, s * 0.35);
      return { lines: p, dots: [[0, s * 0.72, s * 0.11]] };
    },

    spiral(s) {
      const p = new Path2D();
      for (let i = 0; i <= 40; i++) {
        const a = i * 0.45;
        const radius = s * 0.06 + (i / 40) * s * 0.85;
        if (i === 0) p.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
        else p.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      }
      return { lines: p };
    },

    arrow(s) { // kıvrık ok
      const p = new Path2D();
      p.moveTo(-s * 0.9, s * 0.4);
      p.quadraticCurveTo(-s * 0.1, -s * 0.7, s * 0.8, -s * 0.2);
      p.moveTo(s * 0.45, -s * 0.5);
      p.lineTo(s * 0.8, -s * 0.2);
      p.lineTo(s * 0.4, -s * 0.02);
      return { lines: p };
    },

    squiggle(s) { // zikzak
      const p = new Path2D();
      p.moveTo(-s, 0);
      for (let i = 1; i <= 8; i++) {
        p.quadraticCurveTo(-s + (i - 0.5) * s * 0.25, (i % 2 ? -1 : 1) * s * 0.35, -s + i * s * 0.25, 0);
      }
      return { lines: p };
    },

    note(s) { // nota
      const p = new Path2D();
      p.moveTo(s * 0.12, s * 0.55);
      p.lineTo(s * 0.12, -s * 0.85);
      p.quadraticCurveTo(s * 0.35, -s * 0.5, s * 0.62, -s * 0.45);
      return { lines: p, dots: [[-s * 0.1, s * 0.6, s * 0.24]] };
    },
  };


  /* ================================================================ motor */

  const SCENES = { space: createSpace, merge: createMerge, nature: createNature, history: createHistory, doodle: createDoodle };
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
