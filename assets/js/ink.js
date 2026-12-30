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

// Kombat of Chaos: the pen. Shapes with ink outlines and painted light, the way a comic is
// drawn, for the fighters and their instruments; and the soft glows every effect is made of.
(() => {
  'use strict';
  const K = window.Kombat, { mix } = K;
  const I = K.ink = {};
  I.LINE = '#08070b';

  // ── Points and directions ─────────────────────────────
  // Angles in degrees: 0 hangs straight down, positive swings toward the front
  const rad = a => a * Math.PI / 180;
  I.rad = rad;
  I.along = (p, ang, len) => [p[0] + Math.sin(rad(ang)) * len, p[1] + Math.cos(rad(ang)) * len];
  I.mid = (a, b, t = .5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  // A smooth closed shape through points
  I.blob = pts => {
    const p = new Path2D(), n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    p.moveTo(...m(pts[n - 1], pts[0]));
    for (let i = 0; i < n; i++) p.quadraticCurveTo(...pts[i], ...m(pts[i], pts[(i + 1) % n]));
    p.closePath(); return p;
  };
  I.poly = pts => { const p = new Path2D(); pts.forEach((q, i) => i ? p.lineTo(...q) : p.moveTo(...q)); p.closePath(); return p; };
  // A tube along a line of points, with a half width at each, or one for each side, [back, front]: limbs, hair
  I.tube = (pts, ws, cap = .7) => {
    const n = pts.length, l = [], r = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const [wl, wr] = Array.isArray(ws[i]) ? ws[i] : [ws[i], ws[i]], w = (wl + wr) / 2;
      l.push([pts[i][0] - dy * wl, pts[i][1] + dx * wl]); r.push([pts[i][0] + dy * wr, pts[i][1] - dx * wr]);
      if (cap && (i === 0 || i === n - 1)) {
        const s = i ? 1 : -1, c = [pts[i][0] + dx * w * cap * s, pts[i][1] + dy * w * cap * s];
        if (i) l.push(c); else l.unshift(c);
      }
    }
    return I.blob([...l, ...r.reverse()]);
  };
  // An arm or a leg: two bones, and the widths at nine places from the root to the end, so a
  // muscle, a knee or a calf can bulge to one side. k makes it all thicker or thinner
  const PLACES = [0, .22, .55, .9, 1, .15, .42, .75, 1];
  I.limb = (a, b, c, ws, k = 1) => I.tube(PLACES.map((t, i) => i < 5 ? I.mid(a, b, t) : I.mid(b, c, t)), ws.map(w => Array.isArray(w) ? w.map(v => v * k) : w * k), .45);

  // ── Paint ─────────────────────────────────────────────
  // An outline, then three tones: the light comes from the front and above. far: a limb on the far side,
  // darker · skin: no slanted lines ·
  // fade: [p, q], the outline grows from nothing at p to full at q, so a limb is born from the body
  // In the shadows, fine slanted lines, like the engravings on the band's covers
  let hatch = null;
  const hatching = g => {
    if (!hatch) {
      const c = K.canvas(8, 8), q = c.getContext('2d'); q.strokeStyle = '#030206'; q.lineWidth = 1.7;
      q.beginPath(); [-8, 0, 8].forEach(x => { q.moveTo(x - 1, 9); q.lineTo(x + 9, -1); }); q.stroke();
      hatch = g.createPattern(c, 'repeat');
    }
    return hatch;
  };
  I.pen = 1;                                            // how thick every line is: thinner beside the comic bodies
  I.paint = (g, path, color, { line = 4.5, far = 0, soft = 1, glow = .5, fade, skin = false } = {}) => {
    const base = far ? mix(color, '#050409', far) : color;
    let ink = I.LINE;
    if (fade) {
      ink = g.createLinearGradient(...fade[0], ...fade[1]);
      ink.addColorStop(0, 'rgba(8,7,11,0)'); ink.addColorStop(.35, 'rgba(8,7,11,.25)'); ink.addColorStop(1, I.LINE);
    }
    if (line) { g.strokeStyle = ink; g.lineWidth = line * I.pen; g.lineJoin = 'round'; g.stroke(path); }
    g.save(); g.clip(path);
    g.fillStyle = mix(base, '#040308', .5); g.fill(path);
    if (!skin && soft === 1 && line > 3.6 && I.pen === 1) { g.globalAlpha = .55; g.fillStyle = hatching(g); g.fill(path); g.globalAlpha = 1; }
    g.translate(7 * soft, -5 * soft); g.fillStyle = base; g.fill(path);
    g.translate(9 * soft, -7 * soft); g.globalAlpha = glow; g.fillStyle = mix(base, '#ffffff', .2); g.fill(path);
    g.restore();
  };
  // Real cloth over a painted shape: the folds of the band's own clothes, light and dark around a
  // middle grey (assets/img/fighters/cloth-*.webp). p, ang: a bone · box: where, from it · crop: the part used
  I.weave = (g, path, name, p, ang, box, crop, a = .85) => {
    const im = K.img('fighters/cloth-' + name); if (!K.ready(im)) return;
    g.save(); g.clip(path); g.translate(p[0], p[1]); g.rotate(-rad(ang)); g.globalCompositeOperation = 'overlay'; g.globalAlpha = a;
    if (box[2] < 0) { g.scale(-1, 1); g.drawImage(im, ...crop, -box[0], box[1], -box[2], box[3]); } else g.drawImage(im, ...crop, ...box);
    g.restore();
  };
  // Creases and seams: short curves [x0, y0, cx, cy, x1, y1], kept inside a shape
  I.lines = (g, path, list, color, w = 2.2) => {
    g.save(); if (path) g.clip(path);
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.beginPath();
    list.forEach(([a, b, c, d, e, f]) => { g.moveTo(a, b); g.quadraticCurveTo(c, d, e, f); });
    g.stroke(); g.restore();
  };
  // Draws in the frame of a bone: origin at p, x along the front, y along the bone's angle
  I.at = (g, p, ang, draw) => { g.save(); g.translate(p[0], p[1]); g.rotate(-rad(ang)); draw(g); g.restore(); };

  // ── Glows ─────────────────────────────────────────────
  const glows = {};
  const glowOf = color => {
    if (!glows[color]) {
      const c = glows[color] = K.canvas(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, '#ffffff');
      r.addColorStop(.12, K.alpha(mix(color, '#ffffff', .6), .95));
      r.addColorStop(.35, K.alpha(color, .5)); r.addColorStop(.7, K.alpha(color, .12)); r.addColorStop(1, K.alpha(color, 0));
      g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    }
    return glows[color];
  };
  // Light added to the picture: call between lightOn and lightOff
  I.lightOn = g => { g.save(); g.globalCompositeOperation = 'lighter'; };
  I.lightOff = g => g.restore();
  I.glow = (g, x, y, r, color, a = 1, ry = r) => {
    g.globalAlpha = K.clamp(a, 0, 1); g.drawImage(glowOf(color), x - r, y - ry, r * 2, ry * 2); g.globalAlpha = 1;
  };
  // A jagged bolt between two points, new on every call
  I.bolt = (g, a, b, color, w = 4, rough = 18) => {
    const n = Math.max(3, Math.hypot(b[0] - a[0], b[1] - a[1]) / 26 | 0), pts = [a];
    for (let i = 1; i < n; i++) { const p = I.mid(a, b, i / n); pts.push([p[0] + K.rand(-rough, rough), p[1] + K.rand(-rough, rough)]); }
    pts.push(b);
    const path = new Path2D(); pts.forEach((p, i) => i ? path.lineTo(...p) : path.moveTo(...p));
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = K.alpha(color, .28); g.lineWidth = w * 4; g.stroke(path);
    g.strokeStyle = color; g.lineWidth = w * 1.5; g.stroke(path);
    g.strokeStyle = '#ffffff'; g.lineWidth = w * .55; g.stroke(path);
  };
})();
