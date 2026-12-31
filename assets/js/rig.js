/*
 * Copyright (C) 2006 - 2026 Ley del Caos
 * Copyright (C) 2017 - 2026 Deivid Ignacio Parra (Deivid21)
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// Kombat of Chaos: the fighters on the stage. puppet.js hangs their illustrations from the skeleton;
// here they get their instrument, the energy around their fists, hair that lags behind, their
// portraits and the stage's light. Each fighter is drawn on their own small canvas, facing right,
// and then copied to the picture.
(() => {
  'use strict';
  const K = window.Kombat, I = K.ink, { along, mid } = I;
  const R = K.rig = {};
  const SIZE = 740, OX = 370, OY = 640;                 // a fighter's canvas and where their feet stand in it
  R.SIZE = SIZE; R.OX = OX; R.OY = OY;

  // ── The skeleton ──────────────────────────────────────
  // Joints from a pose, in the fighter's own space: feet at 0,0, y down, facing right
  R.solve = (p, def, f) => K.puppet.solve(f ? { ...p, mood: mood(f), air: f.y < 0 } : p, K.puppet.model(def.id));
  // A joint, with the whole body's turn applied
  R.point = (J, q) => {
    const a = I.rad(J.p.rot), dx = q[0] - J.hip[0], dy = q[1] - J.hip[1];
    return [J.hip[0] + dx * Math.cos(a) - dy * Math.sin(a), J.hip[1] + dx * Math.sin(a) + dy * Math.cos(a)];
  };
  const angle = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI;
  // The chest's frame: origin at the neck, y down the spine, x toward the front
  const onChest = (g, J, draw) => I.at(g, J.neck, J.chestAng, draw);
  // The mood of a face: calm, shouting as it hits, or in pain
  const HURT = ['hurt', 'gut', 'air', 'down', 'dizzy', 'limp', 'splat', 'knees'], CALM = ['idle', 'walk', 'back', 'crouch', 'block', 'cblock', 'jump', 'rise', 'intro', 'run', 'win', 'aim'];
  const mood = f => { const a = (f.anim || 'idle').replace(/\d+$/, ''); return f.mood ?? (HURT.includes(a) ? 2 : CALM.includes(a) ? 0 : 1); };
  // Their hair, left behind by the head and never quite still
  R.swing = (f, dx, dy) => {
    const h = R.point(f.J, f.J.neck), w = f.sway ||= { x: 0, y: 0, at: h, t: 0 }, vx = K.clamp(h[0] - w.at[0] + dx, -16, 16), vy = K.clamp(h[1] - w.at[1] + dy, -12, 12);
    w.t++; w.at = h; w.x += (-vx * .55 + Math.sin(w.t / 26) * .5 - w.x) * .2; w.y += (-vy * .3 - w.y) * .2;
  };

  // ── Instruments ───────────────────────────────────────
  // Guitars and the bass: origin at the bridge, the neck running up along -y
  function guitar(g, L) {
    const bass = L.body === 'bass', vee = L.body === 'vee', n = bass ? 168 : 138, c = L.toolc;
    // Varnish: lit above, dark below, with a bright edge
    const varnish = (path, strength = 1) => {
      const v = g.createLinearGradient(-30, -60, 24, 52);
      v.addColorStop(0, `rgba(255,255,255,${.34 * strength})`);
      v.addColorStop(.35, 'rgba(255,255,255,0)'); v.addColorStop(.6, 'rgba(0,0,0,.12)'); v.addColorStop(1, 'rgba(0,0,0,.58)');
      g.save(); g.clip(path); g.fillStyle = v; g.fillRect(-60, -n - 40, 120, n + 110);
      g.translate(1.6, 2.4); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.6; g.stroke(path); g.restore();
    };
    const part = (path, color, line, strength) => { I.paint(g, path, color, { line }); varnish(path, strength); };
    part(I.poly([[-5, -20], [5, -20], [4, -n], [-4, -n]]), '#4a2c1a', 4, .5);
    I.lines(g, null, Array.from({ length: 12 }, (_, i) => {
      const y = -44 - (n - 52) * (1 - .93 ** (i * 1.4)) * 1.55; return [-4, y, 0, y, 4, y];
    }).filter(l => l[1] > -n), '#d8c08e', 1.2);
    g.fillStyle = '#efe6d2'; for (const y of [.36, .54, .72, .86]) { g.beginPath(); g.arc(0, -n * y, 1.3, 0, 7); g.fill(); }
    part(I.poly(bass ? [[-6, -n], [6, -n], [10, -n - 30], [-2, -n - 34], [-9, -n - 14]] : [[-5, -n], [5, -n], [12, -n - 27], [2, -n - 20], [-7, -n - 30]]), vee ? c : '#17161c', 4, .7);
    g.fillStyle = '#c9ced8'; g.strokeStyle = I.LINE; g.lineWidth = 1.2;
    for (let i = 0; i < (bass ? 4 : 3); i++)
      for (const d of bass ? [1] : [-1, 1]) { g.beginPath(); g.arc(d * (8 + i * .7), -n - 6 - i * 7, 2.6, 0, 7); g.fill(); g.stroke(); }
    if (vee) part(I.poly([[-9, -44], [9, -44], [16, -10], [45, 44], [28, 52], [0, 14], [-28, 52], [-45, 44], [-16, -10]]), c, 5);
    else if (bass)
      part(I.blob([[-24, -66], [-12, -44], [10, -44], [27, -62], [25, -28], [21, -6], [31, 28], [10, 48], [-14, 47], [-31, 26], [-22, -8], [-29, -34]]), c, 5);
    else part(I.blob([[-28, -58], [-12, -38], [9, -38], [29, -52], [23, -22], [19, -4], [30, 24], [12, 42], [-14, 42], [-31, 22], [-21, -6], [-27, -30]]), c, 5);
    if (!vee) {
      const q = I.blob([[4, -38], [16, -34], [17, -10], [22, 22], [8, 32], [4, 6]]);
      g.fillStyle = 'rgba(12,11,16,.82)'; g.fill(q); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.stroke(q);
    }
    for (const y of [-26, -5]) {
      g.fillStyle = '#0b0a0e';
      g.fillRect(-10, y, 20, 9);
      g.strokeStyle = '#8b909c';
      g.lineWidth = 1.2;
      g.strokeRect(-10, y, 20, 9); g.fillStyle = '#c9ced8'; for (let i = -2; i <= 2; i++) g.fillRect(i * 3.4 - .7, y + 3.6, 1.5, 1.5);
    }
    g.fillStyle = '#d9dde4'; g.fillRect(-9, 14, 18, 5); g.strokeStyle = I.LINE; g.lineWidth = 1.2; g.strokeRect(-9, 14, 18, 5);
    for (const [x, y] of vee ? [[24, 26], [32, 38]] : [[15, 16], [18, 27]]) {
      g.beginPath(); g.arc(x, y, 2.8, 0, 7); g.fillStyle = '#1a191f'; g.fill(); g.strokeStyle = '#aeb3bf'; g.lineWidth = 1; g.stroke();
    }
    g.strokeStyle = 'rgba(236,240,248,.8)'; g.lineWidth = .8; g.beginPath();
    for (let i = -2; i <= 2; i++) { g.moveTo(i * 1.7, 16); g.lineTo(i * 1.4, -n - 4); } g.stroke();
  }
  function stick(g, p, ang) {
    I.at(g, p, ang, () => {
      I.paint(g, I.poly([[-2.6, -26], [2.6, -26], [2, 60], [-2, 60]]), '#e6cf9a', { line: 3 });
      I.paint(g, I.blob([[-3.6, 56], [3.6, 56], [3.6, 68], [-3.6, 68]]), '#f3e3bb', { line: 2.4 });
    });
  }
  function mic(g, p, ang) {
    I.at(g, p, ang, () => {
      I.paint(g, I.poly([[-5, -18], [5, -18], [6.5, 20], [-6.5, 20]]), '#26272f', { line: 3 });
      I.paint(g, I.blob([[-10, 18], [10, 18], [11, 32], [0, 40], [-11, 32]]), '#a6abb8', { line: 3 });
      I.lines(g, null, [[-9, 24, 0, 27, 9, 24], [-9, 31, 0, 34, 9, 31]], '#4a4d58', 1.6);
    });
  }
  const STRUM = ['riff', 'riff2', 'riffing', 'winriff', 'rocking', 'swing', 'swing0'];

  // ── The whole fighter ─────────────────────────────────
  function body(g, f, M, light, [bx, by, bw, bh]) {
    const L = f.def.look, J = f.J, p = J.p, anim = f.anim || 'idle', z = f.def.size || 1, strum = L.tool === 'guitar' && STRUM.includes(anim), back = L.tool === 'guitar' && !strum && !f.noTool;
    const full = g.canvas.width, m = K.options.effects ? Math.min(1.35, 1500 / full) : 1, px = Math.round(full * m), k = px / SIZE;
    const cv = K.puppet.draw(M, J, { px, view: [k * z, OX * k, OY * k], rim: light.rim, mood: p.mood || 0, sway: f.sway ? [f.sway.x, f.sway.y] : [0, 0], left: f.facing < 0 });
    const tile = i => {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.imageSmoothingQuality = 'high'; g.drawImage(cv, px * i + bx * m, by * m, bw * m, bh * m, bx, by, bw, bh); g.restore();
    };
    const turned = draw => {
      g.save(); g.translate(J.hip[0], J.hip[1]); g.rotate(I.rad(p.rot)); g.translate(-J.hip[0], -J.hip[1]); draw(); g.restore();
    };
    const [, fe, fw] = J.farArm, [, ne, nw] = J.nearArm, fa = angle(fe, fw), na = angle(ne, nw);
    I.pen = .7;
    turned(() => {
      if (back) onChest(g, J, () => { g.translate(-22, 78); g.rotate(-.62); g.scale(1.12, 1.12); guitar(g, L); });
      if (L.tool === 'sticks') stick(g, along(fw, fa, 16), fa + 78);
    });
    tile(0);
    turned(() => {
      if (strum) {
        const swing = anim.startsWith('swing'), n = along(nw, na, 14), h2 = along(fw, fa, 14), o = swing ? mid(n, h2, .5) : along(mid(J.hip, J.waist, .9), J.chestAng + 90, 16), a = Math.atan2(h2[0] - o[0], h2[1] - o[1]) * 180 / Math.PI;
        I.at(g, o, (swing ? p.nb : a) + 180, () => { if (swing) { g.translate(0, -112); g.rotate(Math.PI); } g.scale(1.12, 1.12); guitar(g, L); });
      }
      const at = along(nw, na, 16);
      if (L.tool === 'mic') mic(g, at, na + 74);
      if (L.tool === 'sticks') stick(g, at, na + 78);
    });
    tile(1); I.pen = 1;
    turned(() => { energy(g, along(fw, fa, 14), f, L.power || 'flame', 0); energy(g, along(nw, na, 14), f, L.power || 'flame', 1); });
  }
  // What burns around their fists, stronger as they strike
  function energy(g, [x, y], f, kind, n) {
    if (!K.options.effects) return;
    const hot = CALM.includes((f.anim || 'idle').replace(/\d+$/, '')) ? .45 : HURT.includes(f.anim) ? 0 : 1, t = f.clock || (f.sway?.t || 0), c = f.def.aura;
    if (!hot) return;
    g.save(); I.lightOn(g); I.glow(g, x, y, 34, c, .30 * hot + .05 * Math.sin(t / 5 + n));
    if (kind === 'bolt') {
      if ((t + n * 7) % 9 < 4 + hot * 3)
        for (let i = 0; i < 1 + hot * 2; i++) {
          const a = K.rand(0, 7), r = K.rand(20, 34);
          I.bolt(g, [x + Math.cos(a) * 14, y + Math.sin(a) * 14], [x + Math.cos(a) * r, y + Math.sin(a) * r], c, 1.6, 7);
        }
    }
    else for (let i = 0; i < 6; i++) {
      const u = ((t * (kind === 'smoke' ? .014 : .024) + i / 6 + n * .4) % 1), w = Math.sin(t / 9 + i * 2 + u * 5) * (4 + u * 9);
      I.glow(g, x + (i % 3 - 1) * 9 + w, y - u * 52 + 8, (kind === 'smoke' ? 11 + u * 9 : 13 * (1 - u * .7)), c, (1 - u) * .5 * hot, (kind === 'smoke' ? 13 : 20) * (1 - u * .4));
    }
    I.lightOff(g); g.restore();
  }

  // Head and shoulders, close up, for the bars, the choosing and the cut-ins. EYES: how far down they are
  const PORTRAIT = 640, SPAN = 158, portraits = {}; R.EYES = .43;
  R.portrait = (def, face = 0) => portraits[def.id + face] ||= (() => {
    const M = K.puppet.model(def.id); if (!M) return null;
    const J = R.solve({ ...K.motion.P.idle0, lean: 0, chest: 0, na: -14, nb: 20, fa: 10, fb: 40 }, def), k = PORTRAIT / (M.rig.span || SPAN), h = J.neck, c = K.canvas(PORTRAIT, PORTRAIT), g = c.getContext('2d');
    const cv = K.puppet.draw(M, J, { px: PORTRAIT, view: [k, PORTRAIT * .5 - (h[0] + (M.rig.look || 0)) * k, PORTRAIT * R.EYES - (h[1] - (M.rig.eyes || 50)) * k], rim: def.aura, mood: face });
    for (const i of [0, 1]) g.drawImage(cv, PORTRAIT * i, 0, PORTRAIT, PORTRAIT, 0, 0, PORTRAIT, PORTRAIT);
    return c;
  })();

  // The part of the canvas a pose fills, in pixels: every joint, and room for heads, hair and guitars
  function extent(J, z, scale, px) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of [J.hip, J.neck, ...J.farArm, ...J.nearArm, ...J.farLeg, ...J.nearLeg]) {
      const [x, y] = R.point(J, q); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const pad = 190, at = (v, o) => Math.round(K.clamp(v * z + o * scale, 0, px)), x = at(x0 - pad, OX), y = at(y0 - pad, OY);
    return [x, y, Math.max(1, at(x1 + pad, OX) - x), Math.max(1, at(y1 + pad, OY) - y)];
  }
  // Draws a fighter on their canvas. light: the stage's { rim, shade } · scale: pixels per unit
  R.paint = (f, light, scale) => {
    const px = Math.round(SIZE * scale), M = K.puppet.model(f.def.id);
    f.cv ||= K.canvas(px, px);
    if (f.cv.width !== px) { f.cv.width = f.cv.height = px; }
    const g = f.cv.getContext('2d'), z = (f.def.size || 1) * scale;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); if (!M) return f.cv;
    g.setTransform(z, 0, 0, z, OX * scale, OY * scale);
    body(g, f, M, light, extent(f.J, z, scale, px));
    g.save(); g.setTransform(scale, 0, 0, scale, 0, 0); g.globalCompositeOperation = 'source-atop';
    const d = g.createLinearGradient(0, OY - 90, 0, OY + 90);
    d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, light.shade); g.fillStyle = d; g.fillRect(0, 0, SIZE, SIZE);
    if (f.flash > 0) { g.fillStyle = K.alpha(f.flashColor || '#ffffff', Math.min(.85, f.flash)); g.fillRect(0, 0, SIZE, SIZE); }
    if (f.tint) { g.fillStyle = f.tint; g.fillRect(0, 0, SIZE, SIZE); }
    g.restore();
    return f.cv;
  };
  // Copies it to the picture with its feet at x, y
  R.stamp = (g, f, x, y, facing, a = 1, z = 1) => {
    g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(facing * z, z); g.drawImage(f.cv, -OX, -OY, SIZE, SIZE); g.restore();
  };
  // A fighter outside a fight, for the screens: { def, anim, t }
  R.model = (def, anim = 'idle') => ({ def, anim, now: K.motion.fresh(), clock: 0, J: null });
  R.step = (m, speed = .3) => {
    m.clock++; K.motion.follow(m.now, K.motion.at(m.anim, m.clock), speed); m.J = R.solve(m.now, m.def, m); R.swing(m, 0, 0); return m;
  };
})();
