/* ==========================================================================
   Hareketli arka planlar
   --------------------------------------------------------------------------
   <canvas class="scene" data-scene="..."> üzerine çizer:
     space  -> ana menü: çizgi film tarzı uzay (yıldızlar, gezegenler, kayan yıldız, UFO)
     arcade -> Satisfying Merge: neon ızgara, süzülen jöle toplar ve yıldızlar, birleşme efekti
     nature -> Canlıların Evreninden: gece ormanı, ateş böcekleri, düşen yapraklar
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
  const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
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


  /* ================================================================= ARCADE */

  function createArcade() {
    // Satisfying Merge logosundaki şeker renkleri
    const COLORS = ['#ff4fb8', '#ffd23f', '#4ee86a', '#38b8ff', '#ff9a3c', '#a65bff', '#3fe3e0'];
    const PIXEL_COLORS = ['#8be9ff', '#ff9ad9', '#ffffff'];
    const MERGE_TIME = 1.1;
    const BURST_TIME = 0.6;
    const POP_TIME = 0.55;
    const balls = COLORS.map(jellySprite);
    const candyStars = COLORS.map(candyStarSprite);

    let w = 0;
    let h = 0;
    let horizon = 0;
    let backdrop = null;
    let pixels = [];
    let pieces = [];
    let merges = [];
    let bursts = [];
    let baseCount = 0;
    let nextMerge = 1.5;

    function resize(width, height, ratio) {
      w = width;
      h = height;
      horizon = h * 0.72;
      const r = seeded(11);
      const big = Math.max(w, h);

      backdrop = prerender(w, h, ratio, (c) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#0b0e2e');
        g.addColorStop(0.7, '#1c1247');
        g.addColorStop(1, '#2a1150');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        softGlow(c, w * 0.12, h * 0.18, big * 0.45, '255, 70, 180', 0.12);
        softGlow(c, w * 0.92, h * 0.32, big * 0.45, '60, 180, 255', 0.1);
        softGlow(c, w * 0.5, horizon, big * 0.55, '170, 70, 255', 0.16);

        // neon zemin ızgarası: ufka doğru birleşen dikey çizgiler
        const lines = c.createLinearGradient(0, horizon, 0, h);
        lines.addColorStop(0, 'rgba(255, 110, 210, 0.03)');
        lines.addColorStop(1, 'rgba(255, 110, 210, 0.24)');
        c.strokeStyle = lines;
        c.lineWidth = 1;
        c.beginPath();
        for (let i = -12; i <= 12; i++) {
          c.moveTo(w / 2 + (i / 12) * w * 0.08, horizon);
          c.lineTo(w / 2 + (i / 12) * w * 1.6, h);
        }
        c.stroke();

        // parlayan ufuk çizgisi
        const line = c.createLinearGradient(0, horizon - 10, 0, horizon + 10);
        line.addColorStop(0, 'rgba(255, 120, 220, 0)');
        line.addColorStop(0.5, 'rgba(255, 120, 220, 0.35)');
        line.addColorStop(1, 'rgba(255, 120, 220, 0)');
        c.fillStyle = line;
        c.fillRect(0, horizon - 10, w, 20);
      });

      pixels = Array.from({ length: clamp(Math.round((w * h) / 7000), 30, 170) }, () => ({
        x: Math.round(r() * w),
        y: Math.round(r() * horizon * 0.95),
        size: r() < 0.8 ? 2 : 3,
        color: pick(PIXEL_COLORS, r),
        base: span(r, 0.3, 0.8),
        speed: span(r, 0.8, 2.4),
        phase: r() * TAU,
      })).sort((a, b) => a.color.localeCompare(b.color));

      baseCount = clamp(Math.round((w * h) / 60000), 7, 20);
      pieces = Array.from({ length: baseCount }, () => newPiece(Math.random() * h));
      merges = [];
      bursts = [];
    }

    function newPiece(y = h + 30) {
      const isStar = Math.random() < 0.28;
      return {
        isStar,
        color: Math.floor(Math.random() * COLORS.length),
        x: Math.random() * w,
        y,
        r: isStar ? rand(7, 12) : rand(8, 20),
        vy: -rand(7, 15),
        sway: rand(6, 16),
        swaySpeed: rand(0.3, 0.8),
        phase: Math.random() * TAU,
        rot: Math.random() * TAU,
        spin: rand(-0.5, 0.5),
        alpha: rand(0.3, 0.5),
        pop: 1,
      };
    }

    function update(dt) {
      for (const p of pieces) {
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        if (p.pop < 1) p.pop = Math.min(1, p.pop + dt / POP_TIME);
      }
      // yukarıdan çıkan parça alttan geri gelir (birleşmeden doğan fazlalar kaybolur)
      for (let i = pieces.length - 1; i >= 0; i--) {
        if (pieces[i].y < -pieces[i].r * 3) {
          if (pieces.length > baseCount) pieces.splice(i, 1);
          else pieces[i] = newPiece();
        }
      }

      // birleşme: iki top kayarak buluşur, "pop!" ile bir üst renge dönüşür
      nextMerge -= dt;
      if (nextMerge <= 0) {
        merges.push({ x: rand(0.08, 0.92) * w, y: rand(0.15, 0.85) * h, r: rand(8, 13), color: Math.floor(Math.random() * COLORS.length), t: 0 });
        nextMerge = rand(3.5, 6.5);
      }
      for (let i = merges.length - 1; i >= 0; i--) {
        const m = merges[i];
        m.t += dt;
        if (m.t >= MERGE_TIME) {
          merges.splice(i, 1);
          const next = (m.color + 1) % COLORS.length;
          bursts.push({ x: m.x, y: m.y, r: m.r * 1.5, color: next, t: 0 });
          pieces.push({ ...newPiece(m.y), x: m.x, sway: 0, isStar: false, color: next, r: m.r * 1.5, alpha: 0.55, pop: 0 });
        }
      }
      for (const b of bursts) b.t += dt;
      bursts = bursts.filter((b) => b.t < BURST_TIME);
    }

    function draw(c, t) {
      c.drawImage(backdrop.image, 0, 0, w, h);

      // zemin çizgileri yavaşça izleyiciye doğru akar
      const depth = h - horizon;
      const shift = (t * 0.1) % 1;
      c.lineWidth = 1;
      for (let i = 0; i < 9; i++) {
        const z = (i + shift) / 9;
        const y = horizon + depth * z * z;
        c.strokeStyle = `rgba(255, 110, 210, ${0.04 + 0.2 * z})`;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }

      let color = '';
      for (const p of pixels) {
        if (p.color !== color) {
          color = p.color;
          c.fillStyle = color;
        }
        c.globalAlpha = p.base * (0.5 + 0.5 * Math.sin(t * p.speed + p.phase));
        c.fillRect(p.x, p.y, p.size, p.size);
      }

      for (const p of pieces) {
        const scale = p.pop < 1 ? 0.45 + 0.55 * easeOutBack(p.pop) : 1;
        const size = p.r * 2 * scale;
        const x = p.x + Math.sin(t * p.swaySpeed + p.phase) * p.sway;
        c.globalAlpha = p.alpha;
        if (p.isStar) {
          c.save();
          c.translate(x, p.y);
          c.rotate(p.rot);
          drawSprite(c, candyStars[p.color], 0, 0, size, size);
          c.restore();
        } else {
          drawSprite(c, balls[p.color], x, p.y, size, size);
        }
      }

      for (const m of merges) {
        const gap = m.r * 1.8 * (1 - easeInOut(Math.min(1, m.t / MERGE_TIME)));
        const size = m.r * 2 * easeOutBack(Math.min(1, m.t / 0.3)); // hızlıca büyüyerek belirir
        c.globalAlpha = 0.55;
        drawSprite(c, balls[m.color], m.x - gap, m.y, size, size);
        drawSprite(c, balls[m.color], m.x + gap, m.y, size, size);
      }

      for (const b of bursts) {
        const q = b.t / BURST_TIME;
        c.globalAlpha = 0.65 * (1 - q);
        c.strokeStyle = COLORS[b.color];
        c.lineWidth = 3 * (1 - q) + 0.5;
        c.beginPath();
        c.arc(b.x, b.y, b.r * (1 + 1.4 * q), 0, TAU);
        c.stroke();
        c.fillStyle = '#ffffff';
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * TAU + 0.3;
          const distance = b.r * (1.1 + 1.8 * q);
          sparklePath(c, b.x + Math.cos(angle) * distance, b.y + Math.sin(angle) * distance, 3.5 * (1 - q) + 1);
          c.fill();
        }
      }
      c.globalAlpha = 1;
    }

    return { resize, update, draw };
  }

  /** Parlak jöle top. */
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
      c.fillStyle = 'rgba(255, 255, 255, 0.45)';
      c.beginPath();
      c.arc(32 + r * 0.4, 32 + r * 0.36, r * 0.08, 0, TAU);
      c.fill();
    });
  }

  /** Köşeleri yuvarlak, parlak şeker yıldız. */
  function candyStarSprite(color) {
    return prerender(64, 64, 2, (c) => {
      const cx = 32;
      const cy = 34;
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const distance = i % 2 ? 12 : 24;
        c.lineTo(cx + Math.cos(angle) * distance, cy + Math.sin(angle) * distance);
      }
      c.closePath();
      const g = c.createLinearGradient(0, cy - 24, 0, cy + 24);
      g.addColorStop(0, mix(color, '#ffffff', 0.4));
      g.addColorStop(1, mix(color, '#000000', 0.15));
      c.fillStyle = g;
      c.strokeStyle = g;
      c.lineJoin = 'round';
      c.lineWidth = 6;
      c.stroke();
      c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.6)';
      c.beginPath();
      c.ellipse(cx - 5, cy - 9, 4, 2.2, -0.5, 0, TAU);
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


  /* ================================================================ motor */

  const SCENES = { space: createSpace, arcade: createArcade, nature: createNature };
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
