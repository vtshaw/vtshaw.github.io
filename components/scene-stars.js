/* S4 字符星空 — layered glyph stars drifting with parallax and twinkling over a faint nebula;
   the pointer nudges nearby stars aside and leaves a short glowing wake that settles over 2.5s; shooting stars cross now and then;
   a click sets off a burst. */
(function () {
  "use strict";
  const { hash, fbm, smooth } = HC;
  HC.define("scene-stars", (host) => {
    let stars = [], shots = [], bursts = [], trail = [], nextShot = 1.5;
    return HC.stage(host, {
      resize(S) {
        const n = Math.round((S.W * S.H) / 1100);
        stars = Array.from({ length: n }, (_, i) => ({ x: hash(i, 1) * S.W, y: hash(i, 2) * S.H, z: 0.2 + hash(i, 3) * 0.8, ph: hash(i, 4) * 6, tw: 1 + hash(i, 5) * 3 }));
      },
      down(S, x, y) { bursts.push({ x, y, t: S.t }); },
      frame(S, dt) {
        const { g, W, H, P, t } = S, p = HC.pal;
        // nebula band
        HC.font(g, 11, 500);
        const cell = 14;
        for (let y = cell / 2; y < H; y += cell) for (let x = cell / 2; x < W; x += cell) {
          const band = Math.exp(-(((y - H * 0.55 + (x - W / 2) * 0.35) / (H * 0.22)) ** 2));
          // fbm is bounded by 1, so these cells can never meet the draw threshold.
          if (band < 0.28) continue;
          const n = fbm(x * 0.008 + t * 0.03, y * 0.012) * band;
          if (n < 0.28) continue;
          g.fillStyle = HC.col(p.water, p.bg, 0.75 - smooth(0.28, 0.6, n) * 0.4, 1);
          g.fillText(n > 0.45 ? ":" : ".", x, y);
        }
        bursts = bursts.filter((b) => t - b.t < 1.6);
        // wake: the pointer leaves a trail of points; stars near the pointer and near the fresh
        // trail are nudged aside and brighten, then settle back as the trail ages out (2.5s)
        const R = 64, RT = 46, LIFE = 2.5;
        if (P.in) { const l = trail[trail.length - 1]; if (!l || Math.hypot(P.x - l.x, P.y - l.y) > 10) trail.push({ x: P.x, y: P.y, t }); }
        trail = trail.filter((q) => t - q.t < LIFE).slice(-80);
        for (const s of stars) {
          s.x -= s.z * 9 * dt; if (s.x < -10) s.x += W + 20;
          let x = s.x, y = s.y, boost = 0;
          let wk = 0, wx = 0, wy = 0;
          if (P.in) {
            const dx = x - P.x, dy = y - P.y, d = Math.hypot(dx, dy) || 1;
            if (d < R) { wk = 1 - d / R; wx = dx / d; wy = dy / d; }
          }
          for (const q of trail) {
            const dx = x - q.x, dy = y - q.y;
            if (Math.abs(dx) > RT || Math.abs(dy) > RT) continue;
            const d = Math.hypot(dx, dy) || 1;
            if (d >= RT) continue;
            const k = (1 - d / RT) * (1 - (t - q.t) / LIFE) * 0.8;
            if (k > wk) { wk = k; wx = dx / d; wy = dy / d; }
          }
          if (wk > 0) { const push = 18 * wk * wk; x += wx * push; y += wy * push; boost = wk; }
          for (const b of bursts) {
            const age = t - b.t, dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy) || 1, ring = age * 300;
            const k = Math.exp(-(((d - ring) / 30) ** 2)) * (1 - age / 1.6);
            x += (dx / d) * 18 * k; y += (dy / d) * 18 * k; boost = Math.max(boost, k);
          }
          const b = s.z * (0.55 + 0.45 * Math.sin(t * s.tw + s.ph)) + boost * 0.6;
          if (b < 0.18) continue;
          HC.font(g, b > 0.85 ? 15 : 12);
          g.fillStyle = boost > 0.2 ? HC.col(p.active, p.accent, boost, 1) : HC.col(p.ink, p.bg, 1 - Math.min(1, b), 1);
          g.fillText(b > 0.85 ? "*" : b > 0.55 ? "+" : "·", x, y);
        }
        // burst rings
        HC.font(g, 13);
        for (const bu of bursts) {
          const age = t - bu.t, r = age * 300, n = Math.max(8, Math.floor((r * 6.28) / 18));
          g.fillStyle = HC.col(p.accent, p.bg, age / 1.6, 1);
          for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.fillText(i % 3 ? "·" : "*", bu.x + Math.cos(a) * r, bu.y + Math.sin(a) * r); }
        }
        // shooting stars
        nextShot -= dt;
        if (nextShot <= 0) { nextShot = 2 + Math.random() * 3; shots.push({ x: W * (0.3 + Math.random() * 0.8), y: -10, vx: -320, vy: 190, life: 0 }); }
        shots = shots.filter((s) => s.y < H + 40 && s.x > -60);
        for (const s of shots) {
          s.x += s.vx * dt; s.y += s.vy * dt;
          for (let i = 0; i < 9; i++) {
            g.fillStyle = HC.col(p.active, p.bg, i / 9, 1);
            g.fillText(i === 0 ? "*" : "/", s.x - s.vx * 0.022 * i, s.y - s.vy * 0.022 * i);
          }
        }
      },
    });
  });
})();
