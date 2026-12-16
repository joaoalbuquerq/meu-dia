/* Fundos animados do Meu dia — desenhados num único canvas atrás do app.
   Cada cena desenha um quadro a partir do tempo; com "reduzir movimento" o quadro fica parado. */
(() => {
  'use strict';

  const KEY = 'meu-dia.bg';
  const canvas = document.getElementById('bg');
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const rand = (a, b) => a + Math.random() * (b - a);
  let W = 0, H = 0, DPR = 1, scene = null, parts = [], raf = 0, last = 0;

  function sky(top, bottom) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  function glow(x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function hills(t, layers) {
    layers.forEach(([color, base, amp, len, speed], i) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + 20; x += 20) {
        const y = H * base + Math.sin(x / len + t * speed + i * 1.7) * amp + Math.sin(x / (len * 0.43) - t * speed * 0.6) * amp * 0.35;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
    });
  }

  const SCENES = {
    estrelas: {
      name: 'Céu estrelado',
      preview: 'radial-gradient(circle at 30% 30%, #fff 0 1px, transparent 2px), radial-gradient(circle at 70% 55%, #fff 0 1px, transparent 2px), radial-gradient(circle at 50% 20%, #eec5fd 0 1px, transparent 2px), linear-gradient(#3A0B4D, #14031B)',
      init() {
        parts = Array.from({ length: Math.round((W * H) / 5200) }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(0.4, 1.6), ph: rand(0, 6.3), sp: rand(0.6, 2) }));
        this.shoot = null;
        this.nextShoot = 3;
      },
      draw(t, dt) {
        sky('#3A0B4D', '#14031B');
        glow(W * 0.8, H * 0.15, Math.max(W, H) * 0.45, '#8d31b0', 0.35);
        for (const s of parts) {
          s.x -= dt * 4 * s.r;
          if (s.x < -2) s.x = W + 2;
          ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * s.sp * 0.6 + s.ph));
          ctx.fillStyle = s.r > 1.2 ? '#eec5fd' : '#ffffff';
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.3); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // estrela cadente de vez em quando
        this.nextShoot -= dt;
        if (!this.shoot && this.nextShoot <= 0) {
          this.shoot = { x: rand(W * 0.2, W), y: rand(0, H * 0.4), life: 0 };
          this.nextShoot = rand(5, 11);
        }
        if (this.shoot) {
          const s = this.shoot;
          s.life += dt;
          const k = s.life / 0.9;
          const x = s.x - k * W * 0.35, y = s.y + k * H * 0.22;
          const g = ctx.createLinearGradient(x, y, x + 120, y - 75);
          g.addColorStop(0, 'rgba(255,255,255,.9)');
          g.addColorStop(1, 'rgba(238,197,253,0)');
          ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.globalAlpha = Math.sin(Math.min(1, k) * Math.PI);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 120, y - 75); ctx.stroke();
          ctx.globalAlpha = 1;
          if (k >= 1) this.shoot = null;
        }
      },
    },
    aurora: {
      name: 'Aurora',
      preview: 'radial-gradient(circle at 25% 35%, #C27BE0aa, transparent 55%), radial-gradient(circle at 75% 60%, #eec5fd88, transparent 50%), linear-gradient(#2A0838, #12021A)',
      init() {
        parts = [
          { c: '#8d31b0', r: 0.55, sx: 0.07, sy: 0.05, px: 0.3, py: 0.3, a: 0.55 },
          { c: '#eec5fd', r: 0.35, sx: 0.05, sy: 0.08, px: 0.7, py: 0.4, a: 0.28 },
          { c: '#C27BE0', r: 0.45, sx: 0.09, sy: 0.04, px: 0.5, py: 0.75, a: 0.4 },
          { c: '#6A1A8A', r: 0.6, sx: 0.04, sy: 0.06, px: 0.15, py: 0.8, a: 0.5 },
        ];
      },
      draw(t) {
        sky('#2A0838', '#12021A');
        const m = Math.max(W, H);
        ctx.globalCompositeOperation = 'lighter';
        for (const [i, b] of parts.entries()) {
          const x = W * (b.px + 0.18 * Math.sin(t * b.sx + i));
          const y = H * (b.py + 0.14 * Math.cos(t * b.sy + i * 2));
          glow(x, y, m * b.r, b.c, b.a * (0.8 + 0.2 * Math.sin(t * 0.3 + i)));
        }
        ctx.globalCompositeOperation = 'source-over';
      },
    },
    colinas: {
      name: 'Colinas ao entardecer',
      preview: 'radial-gradient(circle at 70% 40%, #F3D2FF 0 6%, transparent 7%), linear-gradient(transparent 60%, #5E1A7D 60% 75%, #24062E 75%), linear-gradient(#3E0B52, #9346B8)',
      init() {
        parts = Array.from({ length: 5 }, (_, i) => ({ x: rand(0, W), y: rand(H * 0.08, H * 0.35), w: rand(120, 260), sp: rand(6, 14), a: rand(0.06, 0.12) }));
      },
      draw(t, dt) {
        sky('#3E0B52', '#9346B8');
        const sx = W * 0.72, sy = H * 0.42 + Math.sin(t * 0.05) * 6;
        glow(sx, sy, Math.min(W, H) * 0.35, '#F6D7FF', 0.35);
        ctx.fillStyle = '#F3D2FF';
        ctx.beginPath(); ctx.arc(sx, sy, Math.min(W, H) * 0.06, 0, 6.3); ctx.fill();
        for (const c of parts) {
          c.x += c.sp * dt;
          if (c.x - c.w > W) c.x = -c.w;
          ctx.globalAlpha = c.a; ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.ellipse(c.x, c.y, c.w, c.w * 0.18, 0, 0, 6.3); ctx.fill();
        }
        ctx.globalAlpha = 1;
        hills(t, [['#7C2CA0', 0.64, 26, 260, 0.08], ['#5E1A7D', 0.73, 22, 200, -0.11], ['#40105A', 0.82, 18, 170, 0.14], ['#24062E', 0.9, 14, 140, -0.18]]);
      },
    },
    neve: {
      name: 'Neve',
      preview: 'radial-gradient(circle at 20% 30%, #fff 0 2px, transparent 3px), radial-gradient(circle at 60% 60%, #fff 0 2px, transparent 3px), radial-gradient(circle at 80% 25%, #fff 0 1.5px, transparent 2.5px), linear-gradient(#430b57, #1C0627)',
      init() {
        parts = Array.from({ length: Math.round((W * H) / 9000) }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(0.8, 2.8), sp: rand(18, 55), ph: rand(0, 6.3) }));
      },
      draw(t, dt) {
        sky('#430b57', '#1C0627');
        ctx.fillStyle = '#fff';
        for (const f of parts) {
          f.y += f.sp * dt * (f.r / 2);
          if (f.y > H + 4) { f.y = -4; f.x = rand(0, W); }
          ctx.globalAlpha = 0.35 + f.r / 4;
          ctx.beginPath(); ctx.arc(f.x + Math.sin(t * 0.8 + f.ph) * 12, f.y, f.r, 0, 6.3); ctx.fill();
        }
        ctx.globalAlpha = 1;
        hills(t * 0, [['#5E1C78', 0.86, 18, 240, 0], ['#3A0B4A', 0.93, 12, 180, 0]]);
      },
    },
    vagalumes: {
      name: 'Vaga-lumes',
      preview: 'radial-gradient(circle at 30% 60%, #eec5fd 0 3px, transparent 8px), radial-gradient(circle at 70% 35%, #F6D7FF 0 3px, transparent 8px), linear-gradient(#260A33, #0F0215)',
      init() {
        parts = Array.from({ length: Math.round((W * H) / 26000) + 12 }, () => ({ x: rand(0, W), y: rand(0, H), sp: rand(8, 22), ph: rand(0, 6.3), r: rand(1.5, 3) }));
      },
      draw(t, dt) {
        sky('#260A33', '#0F0215');
        for (const f of parts) {
          f.y -= f.sp * dt;
          if (f.y < -10) { f.y = H + 10; f.x = rand(0, W); }
          const x = f.x + Math.sin(t * 0.5 + f.ph) * 30;
          const a = 0.25 + 0.75 * Math.max(0, Math.sin(t * 1.2 + f.ph));
          glow(x, f.y, f.r * 9, '#E3A6FA', a * 0.5);
          ctx.globalAlpha = a; ctx.fillStyle = '#FBEFFF';
          ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.3); ctx.fill();
        }
        ctx.globalAlpha = 1;
      },
    },
    liso: {
      name: 'Liso, sem movimento',
      preview: 'linear-gradient(#33093F, #1D0626)',
      static: true,
      init() {},
      draw() {
        sky('#33093F', '#1D0626');
        glow(W / 2, -H * 0.1, Math.max(W, H) * 0.7, '#5A1673', 0.8);
      },
    },
  };

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (scene) { scene.init(); frame(performance.now(), true); }
  }

  function frame(now, once) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    scene.draw(now / 1000, dt);
    if (!once) loop();
  }
  function loop() {
    cancelAnimationFrame(raf);
    if (document.hidden || reduceMotion.matches || scene.static) return;
    raf = requestAnimationFrame((n) => frame(n));
  }

  function set(name) {
    if (!SCENES[name]) name = 'estrelas';
    scene = SCENES[name];
    try { localStorage.setItem(KEY, name); } catch (e) { /* sem storage */ }
    document.documentElement.dataset.bg = name;
    scene.init();
    last = performance.now();
    frame(last, true);
    loop();
  }
  function current() {
    try { return localStorage.getItem(KEY) || 'estrelas'; } catch (e) { return 'estrelas'; }
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); loop(); } });
  reduceMotion.addEventListener?.('change', loop);

  resize();
  set(current());
  window.MeuDiaBg = { set, current, scenes: Object.entries(SCENES).map(([id, s]) => ({ id, name: s.name, preview: s.preview })) };
})();
