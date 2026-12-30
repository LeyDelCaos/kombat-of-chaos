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

// Kombat of Chaos: sparks, shockwaves, projectiles and everything else that shines or breaks.
// Positions are the stage's: x along its width, y down the picture.
(() => {
  'use strict';
  const K = window.Kombat, I = K.ink, { rand, FLOOR } = K;
  const X = K.fx = {};
  let bits = [], rings = [], flashes = [], shards = [], columns = [];

  X.clear = () => { bits = []; rings = []; flashes = []; shards = []; columns = []; };
  const room = () => bits.length < (K.options.effects ? 420 : 160);

  // ── Makers ────────────────────────────────────────────
  X.sparks = (x, y, color, n = 12, dir = 0, power = 9) => {
    for (let i = 0; i < n && room(); i++) {
      const a = rand(6.283), v = rand(power * .3, power);
      bits.push({ kind: 'spark', x, y, vx: Math.cos(a) * v + dir * power * .5, vy: Math.sin(a) * v - 2, life: rand(12, 30), max: 30, w: rand(1.4, 3.6), color, g: .34 });
    }
  };
  X.ink = (x, y, dir, n = 8) => {  // splashes of ink, near black and red
    for (let i = 0; i < n && room(); i++)
      bits.push({ kind: 'ink', x, y, vx: dir * rand(1, 8) + rand(-2, 2), vy: rand(-8, -1), life: rand(30, 60), max: 60, w: rand(2, 6), color: i % 3 ? '#7a0b12' : '#14070a', g: .5 });
  };
  X.embers = (x, y, color, n = 6, spread = 30) => {
    for (let i = 0; i < n && room(); i++)
      bits.push({ kind: 'ember', x: x + rand(-spread, spread), y: y + rand(-spread, spread), vx: rand(-1.4, 1.4), vy: rand(-3.4, -.6), life: rand(24, 60), max: 60, w: rand(4, 10), color, g: -.03 });
  };
  X.dust = (x, n = 7, dir = 0) => {
    for (let i = 0; i < n && room(); i++)
      bits.push({ kind: 'dust', x: x + rand(-24, 24), y: FLOOR + rand(-6, 4), vx: dir * rand(1, 4) + rand(-2.4, 2.4), vy: rand(-1.6, -.2), life: rand(18, 36), max: 36, w: rand(10, 26), color: '#8f8084', g: -.01 });
  };
  X.rocks = (x, n = 8, color = '#4a3a38') => {
    for (let i = 0; i < n && room(); i++)
      bits.push({ kind: 'rock', x: x + rand(-40, 40), y: FLOOR - 6, vx: rand(-5, 5), vy: rand(-15, -5), life: rand(40, 70), max: 70, w: rand(5, 15), color, g: .62, a: rand(6), va: rand(-.3, .3) });
  };
  X.ring = (x, y, color, size = 120, life = 18, flat = 1) => rings.push({ x, y, color, size, life, max: life, flat });
  X.flash = (x, y, color, size = 110, life = 9) => flashes.push({ x, y, color, size, life, max: life, a: rand(3) });
  X.column = (x, color, w = 60, life = 26) => columns.push({ x, color, w, life, max: life });

  X.impact = (x, y, color, power = 1, dir = 0) => {
    X.flash(x, y, color, 70 + 60 * power, 7 + 3 * power); X.sparks(x, y, color, 8 + 9 * power, dir, 8 + 5 * power);
    X.sparks(x, y, '#ffffff', 4, dir, 7); X.ink(x, y, dir, 3 + 5 * power);
    if (power > 1) X.ring(x, y, color, 130 * power, 16);
  };
  X.guard = (x, y) => { X.flash(x, y, '#7ab8ff', 60, 7); X.sparks(x, y, '#a8d4ff', 9, 0, 9); X.ring(x, y, '#7ab8ff', 70, 10); };

  // A fighter's picture broken into pieces that fly off. push: [x, y] · mode: ash drifts up, stone falls
  X.shatter = (f, x, y, push = [0, 0], mode = 'ash') => {
    if (!f.cv) return;
    const src = K.canvas(f.cv.width, f.cv.height); src.getContext('2d').drawImage(f.cv, 0, 0);
    const S = K.rig.SIZE, n = mode === 'ash' ? 22 : 30, k = src.width / S, q = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
    for (let i = 0; i < S / n; i++) for (let j = 0; j < S / n; j++) {
      const px = Math.floor((i + .5) * n * k), py = Math.floor((j + .5) * n * k);
      if (px >= src.width || py >= src.height || q[(py * src.width + px) * 4 + 3] < 40) continue;
      const lx = (i + .5) * n - K.rig.OX, ly = (j + .5) * n - K.rig.OY;
      shards.push({ src, sx: i * n * k, sy: j * n * k, sw: n * k, n, face: f.facing, x: x + lx * f.facing, y: y + ly, vx: push[0] * rand(.4, 1.2) + rand(-1.5, 1.5), vy: push[1] * rand(.4, 1.2) + rand(-2, 1), a: 0, va: rand(-.14, .14), wait: mode === 'ash' ? rand(0, 26) + Math.abs(ly + 380) * .05 : rand(0, 4), life: rand(50, 90), max: 90, mode });
    }
  };

  // ── Every frame ───────────────────────────────────────
  X.step = () => {
    for (const b of bits) {
      b.x += b.vx;
      b.y += b.vy;
      b.vy += b.g;
      b.vx *= .97; b.life--; if (b.a !== undefined) b.a += b.va; if (b.y > FLOOR + 6 && b.g > 0) { b.y = FLOOR + 6; b.vy *= -.35; b.vx *= .6; }
    }
    bits = bits.filter(b => b.life > 0);
    rings.forEach(r => r.life--); rings = rings.filter(r => r.life > 0);
    flashes.forEach(r => r.life--); flashes = flashes.filter(r => r.life > 0);
    columns.forEach(r => r.life--); columns = columns.filter(r => r.life > 0);
    for (const s of shards) {
      if (s.wait-- > 0) continue;
      s.x += s.vx; s.y += s.vy; s.a += s.va; s.life--;
      if (s.mode === 'ash') {
        s.vy -= .07; s.vx += .05 * Math.sin(s.y / 30);
      } else { s.vy += .7; if (s.y > FLOOR) { s.y = FLOOR; s.vy *= -.3; s.vx *= .6; s.va *= .5; } }
    }
    shards = shards.filter(s => s.life > 0);
  };
  X.busy = () => shards.length > 0;

  X.draw = g => {
    for (const s of shards) {
      const k = s.life / s.max; g.save(); g.globalAlpha = Math.min(1, k * 1.8); g.translate(s.x, s.y); g.scale(s.face, 1); g.rotate(s.a);
      const z = s.mode === 'ash' ? .5 + k * .6 : 1;
      g.drawImage(s.src, s.sx, s.sy, s.sw, s.sw, -s.n * z / 2, -s.n * z / 2, s.n * z + .8, s.n * z + .8); g.restore();
    }
    for (const b of bits) {
      const k = b.life / b.max;
      if (b.kind === 'dust') { g.globalAlpha = k * .3; g.fillStyle = b.color; g.beginPath(); g.arc(b.x, b.y, b.w * (1.6 - k), 0, 7); g.fill(); }
      else if (b.kind === 'ink') {
        g.globalAlpha = Math.min(1, k * 2);
        g.fillStyle = b.color; g.beginPath(); g.ellipse(b.x, b.y, b.w * .6 + Math.abs(b.vx) * .5, b.w * .5, Math.atan2(b.vy, b.vx), 0, 7); g.fill();
      }
      else if (b.kind === 'rock') {
        g.globalAlpha = Math.min(1, k * 2);
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.a);
        I.paint(g, I.poly([[-b.w, -b.w * .5], [b.w * .2, -b.w], [b.w, b.w * .1], [b.w * .1, b.w * .8], [-b.w * .8, b.w * .5]]), b.color, { line: 3, soft: .3 });
        g.restore();
      }
    }
    g.globalAlpha = 1;
    I.lightOn(g);
    for (const c of columns) {
      const k = c.life / c.max, w = c.w * (.5 + k * .6);
      const d = g.createLinearGradient(c.x - w, 0, c.x + w, 0);
      d.addColorStop(0, K.alpha(c.color, 0));
      d.addColorStop(.35, K.alpha(c.color, .7 * k));
      d.addColorStop(.5, `rgba(255,255,255,${.9 * k})`);
      d.addColorStop(.65, K.alpha(c.color, .7 * k));
      d.addColorStop(1, K.alpha(c.color, 0));
      g.fillStyle = d; g.fillRect(c.x - w, -40, w * 2, FLOOR + 44); I.glow(g, c.x, FLOOR, w * 2.6, c.color, k, w * .7);
    }
    for (const b of bits) {
      const k = b.life / b.max;
      if (b.kind === 'spark') {
        g.globalAlpha = Math.min(1, k * 2);
        g.strokeStyle = b.color;
        g.lineWidth = b.w * (.4 + k);
        g.lineCap = 'round'; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 2.4, b.y - b.vy * 2.4); g.stroke();
      }
      else if (b.kind === 'ember') I.glow(g, b.x, b.y, b.w * (.5 + k), b.color, k);
    }
    for (const r of rings) {
      const k = 1 - r.life / r.max, s = r.size * K.out(k);
      g.globalAlpha = 1 - k;
      g.strokeStyle = r.color;
      g.lineWidth = 12 * (1 - k) + 1;
      g.beginPath(); g.ellipse(r.x, r.y, s, s * r.flat, 0, 0, 7); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 4 * (1 - k) + .5; g.stroke();
    }
    for (const f of flashes) {
      const k = f.life / f.max, s = f.size * (1.25 - k * .4); I.glow(g, f.x, f.y, s, f.color, k);
      g.globalAlpha = k; g.fillStyle = '#ffffff'; g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = f.a + i / 16 * 6.283, m = i % 2 ? s * .12 : s * (.5 + .35 * Math.sin(i * 5 + f.a)) * k;
        g.lineTo(f.x + Math.cos(a) * m, f.y + Math.sin(a) * m);
      }
      g.fill();
    }
    I.lightOff(g); g.globalAlpha = 1;
  };

  // ── The specials' shapes ──────────────────────────────
  // x, y: the middle · d: which way · t: frames alive · big: the amplified version
  const SHAPES = {
    wave(g, x, y, d, t, c, z) {
      for (let i = 0; i < 4; i++) {
        const r = (34 + i * 15 + Math.sin(t / 2 + i) * 4) * z;
        g.globalAlpha = .9 - i * .17;
        g.strokeStyle = i ? c : '#ffffff';
        g.lineWidth = (8 - i * 1.4) * z;
        g.beginPath(); g.ellipse(x - d * (30 - i * 5) * z, y, r * .62, r, 0, d > 0 ? -1.15 : 1.99, d > 0 ? 1.15 : 4.29); g.stroke();
      }
      I.glow(g, x, y, 90 * z, c, .55);
    },
    bolt(g, x, y, d, t, c, z) {
      I.glow(g, x, y, 80 * z, c, .8);
      for (let i = 0; i < (z > 1 ? 3 : 2); i++) I.bolt(g, [x - d * 95 * z, y + rand(-10, 10)], [x + d * 45, y + rand(-14, 14)], c, 3.4 * z, 15);
    },
    saw(g, x, y, d, t, c, z) {
      I.glow(g, x, y, 92 * z, c, .6);
      g.save();
      g.translate(x, y);
      g.rotate(t * .35 * d);
      for (let k = 0; k < 2; k++) {
        g.globalAlpha = 1 - k * .45;
        g.strokeStyle = k ? c : '#ffffff';
        g.lineWidth = 4 - k;
        g.beginPath();
        for (let i = 0; i <= 28; i++) {
          const a = i / 28 * 6.283, r = (i % 2 ? 40 : 24 + k * 6) * z * (1 - k * .3); g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.stroke();
      }
      g.restore();
    },
    sticks(g, x, y, d, t, c, z) {
      I.glow(g, x, y, 60 * z, c, .5);
      for (let i = 0; i < 2; i++) {
        const a = t * .55 * d + i * 1.571, u = Math.cos(a) * 44 * z, v = Math.sin(a) * 44 * z;
        g.lineCap = 'round';
        g.globalAlpha = 1;
        g.strokeStyle = '#ffe9b8';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(x - u, y - v);
        g.lineTo(x + u, y + v);
        g.stroke(); g.globalAlpha = .3; g.lineWidth = 3; g.strokeStyle = c; g.beginPath(); g.arc(x, y, 44 * z, a - 1.3 * d, a, d < 0); g.stroke();
      }
    },
    beam(g, x, y, d, t, c, z) {
      const L = 95 * z;
      g.globalAlpha = .4;
      g.fillStyle = c;
      g.fillRect(x - L, y - 11 * z, L * 2, 22 * z);
      g.globalAlpha = .9;
      g.fillRect(x - L, y - 5 * z, L * 2, 10 * z);
      g.fillStyle = '#ffffff';
      g.fillRect(x - L, y - 2.4 * z, L * 2, 4.8 * z); I.glow(g, x + d * L, y, 66 * z, c, 1); I.glow(g, x, y, 130, c, .35, 34);
    },
    fire(g, x, y, d, t, c, z) {
      for (let i = 0; i < 8; i++)
        I.glow(g, x - d * i * 15, y + Math.sin(t * .5 + i) * 6, (54 - i * 5) * z, i < 2 ? '#ffd070' : i < 5 ? '#ff7a1a' : '#ff2a10', .9 - i * .09);
    },
    quake(g, x, y, d, t, c, z) {
      I.glow(g, x, FLOOR, 110 * z, c, .7, 40);
      g.globalAlpha = 1;
      for (let i = 0; i < 6; i++) {
        const h = (28 + ((i * 37 + t * 9) % 46)) * z, px = x - d * 44 + d * i * 16;
        g.fillStyle = i % 2 ? '#ffd9a0' : c;
        g.beginPath(); g.moveTo(px - 10, FLOOR + 4); g.lineTo(px + d * 5, FLOOR - h); g.lineTo(px + 10, FLOOR + 4); g.fill();
      }
    },
  };
  X.shape = (g, shape, x, y, d, t, color, big) => {
    I.lightOn(g); SHAPES[shape]?.(g, x, y, d, t, color, big ? 1.4 : 1); I.lightOff(g); g.globalAlpha = 1;
  };
  // Trails left by shots
  X.trail = (s, color) => {
    if (s.t % 2) return;
    if (s.shape === 'fire') X.embers(s.x, s.y, '#ff7a1a', 2, 20);
    else if (s.shape === 'quake') { X.dust(s.x, 1); if (s.t % 6 === 0) X.rocks(s.x, 2); } else X.embers(s.x, s.y, color, 1, 16);
  };
})();
