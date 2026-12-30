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
  // A tube along a line of points, with a half width at each: limbs, torsos, hair
  I.tube = (pts, ws, cap = .7) => {
    const n = pts.length, l = [], r = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      l.push([pts[i][0] - dy * ws[i], pts[i][1] + dx * ws[i]]); r.push([pts[i][0] + dy * ws[i], pts[i][1] - dx * ws[i]]);
      if (cap && (i === 0 || i === n - 1)) {
        const s = i ? 1 : -1, c = [pts[i][0] + dx * ws[i] * cap * s, pts[i][1] + dy * ws[i] * cap * s];
        if (i) l.push(c); else l.unshift(c);
      }
    }
    return I.blob([...l, ...r.reverse()]);
  };
  // An arm or a leg: two bones with a rounded joint. w: half widths at the root, the muscle,
  // the joint, the calf and the end
  I.limb = (a, b, c, w) => I.tube([a, I.mid(a, b, .4), I.mid(a, b, .8), I.mid(b, I.mid(a, c), .1), I.mid(b, c, .3), I.mid(b, c, .7), c],
    [w[0], w[1], (w[1] + w[2]) / 2, w[2], w[3], (w[3] + w[4]) / 2, w[4]], .45);

  // ── Paint ─────────────────────────────────────────────
  // An outline, then three tones: the light comes from the front and above. far: a limb on the far side, darker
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
  I.paint = (g, path, color, { line = 4.5, far = 0, soft = 1, glow = .5 } = {}) => {
    const base = far ? mix(color, '#050409', far) : color;
    if (line) { g.strokeStyle = I.LINE; g.lineWidth = line; g.lineJoin = 'round'; g.stroke(path); }
    g.save(); g.clip(path);
    g.fillStyle = mix(base, '#040308', .5); g.fill(path);
    if (soft === 1 && line > 3.6) { g.globalAlpha = .55; g.fillStyle = hatching(g); g.fill(path); g.globalAlpha = 1; }
    g.translate(7 * soft, -5 * soft); g.fillStyle = base; g.fill(path);
    g.translate(9 * soft, -7 * soft); g.globalAlpha = glow; g.fillStyle = mix(base, '#ffffff', .2); g.fill(path);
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
