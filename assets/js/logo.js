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

// Kombat of Chaos: the game's logo, El Caos over the name. Two pictures: the letters
// (assets/img/kombat-letters.webp) and the face (kombat-face.webp), whose jaw is kept apart so that it can roar.
(() => {
  'use strict';
  const K = window.Kombat, I = K.ink, L = K.logo = {};
  const { W, H, clamp, lerp, ease } = K;
  L.files = ['kombat-letters', 'kombat-face'];
  // The whole logo is one wide: the letters start at `letters`; the face, `face` wide, at `top`
  const SHAPE = { high: .585, letters: .1524, face: .2736, top: .0059 }; L.high = SHAPE.high;
  // The face's own picture, 1000 wide: how high it is and, below it, the jaw, which belongs `jaw` down
  const FACE = { high: 1261, jaw: 890, drop: 190, eyes: [[345, 618], [660, 618]], mouth: [508, 1080] };
  // Where the jaw comes apart, tooth by tooth
  const TEETH = [[212, 894], [248, 921], [288, 967], [330, 1009], [376, 1045], [427, 1112], [439, 1079], [509, 1033], [582, 1079], [594, 1112], [639, 1045], [685, 1009], [727, 967], [767, 921], [803, 894]];
  const slack = x => ease((x - 190) / 230) * ease((825 - x) / 230);   // it hangs from the cheeks: the chin moves most

  // The face. x: its middle · y: its top · w: how wide · open: 0 shut to 1 roaring · glow: its eyes
  L.face = (g, x, y, w, open = 0, glow = 1) => {
    const im = K.img('kombat-face'); if (!K.ready(im)) return;
    const u = im.naturalWidth / 1000, k = w / 1000, low = (im.naturalHeight / u - FACE.high), drop = px => open * FACE.drop * slack(px);
    g.save(); g.translate(x - w / 2, y); g.scale(k, k);
    if (open > .01) {
      g.fillStyle = '#050102'; g.fill(I.poly([...TEETH.map(([a, b]) => [a, b - 8]), ...TEETH.map(([a, b]) => [a, b + drop(a) + 26]).reverse()]));
      I.lightOn(g); I.glow(g, FACE.mouth[0], FACE.mouth[1] + drop(508) * .7, 230, '#ff2a04', open * .55, 110 * open + 8); I.lightOff(g);
      for (let a = 160, step = 20; a < 860; a += step) {   // in slices, each slanted to meet the next one
        const tilt = (drop(a + step) - drop(a)) / step; g.save(); g.transform(1, tilt, 0, 1, 0, drop(a) - tilt * a);
        g.drawImage(im, a * u, FACE.high * u, (step + 1) * u, low * u, a, FACE.jaw, step + 1, low); g.restore();
      }
    }
    else g.drawImage(im, 0, FACE.high * u, 1000 * u, low * u, 0, FACE.jaw, 1000, low);
    g.drawImage(im, 0, 0, 1000 * u, FACE.high * u, 0, 0, 1000, FACE.high);
    I.lightOn(g);
    for (const [a, b] of FACE.eyes) { I.glow(g, a, b, 120 + 60 * glow, '#ff4a10', .55 * glow, 70 + 40 * glow); I.glow(g, a, b, 46, '#ffd890', .5 * glow, 26); }
    I.lightOff(g); g.restore();
  };
  const letters = (g, x, y, w) => { const im = K.img('kombat-letters'); if (K.ready(im)) g.drawImage(im, x - w / 2, y + SHAPE.letters * w, w, w * im.naturalHeight / im.naturalWidth); };
  // The logo. x: its middle · y: its top · w: how wide. Its eyes burn with the drum
  L.draw = (g, x, y, w, { beat = 0, open = 0 } = {}) => {
    L.face(g, x, y + SHAPE.top * w, SHAPE.face * w, open, .3 + .7 * beat); letters(g, x, y, w);
  };
  // Only the letters, for the screens with little room
  L.name = (g, x, y, w) => letters(g, x, y - SHAPE.letters * w, w);

  // ── The way in ────────────────────────────────────────
  // On start, the face draws back, comes at the player with a roar, and swallows the screen. t: frames since then
  const BACK = 14, RUSH = 54; L.LAST = BACK + RUSH;
  L.sounds = { [BACK - 2]: 'sp_growl', [BACK + 28]: 'thunder', [L.LAST - 5]: 'heavy' };
  const sparks = Array.from({ length: 46 }, (_, i) => ({ a: i * 2.399, from: 90 + i * 37 % 170, far: 500 + i * 71 % 420, late: (i * 13 % 20) / 20, size: 1.6 + i % 5 * .8 }));
  // How near the scenery behind has to be drawn
  L.near = t => 1 + .55 * clamp((t - BACK) / RUSH, 0, 1) ** 2;
  L.rush = (g, t, x, y, w) => {
    const back = ease(t / BACK), u = clamp((t - BACK) / RUSH, 0, 1), full = K.options.effects, shake = K.options.shake ? (back * 2.5 + ease(u * 1.6) * 9) * (u < 1 ? 1 : 0) : 0;
    const dx = Math.sin(t * 2.3) * shake, dy = Math.cos(t * 3.1) * shake, fw = SHAPE.face * w, size = fw * (1 - .13 * back) * Math.exp(3.05 * u ** 1.7), open = ease((u - .06) / .42);
    // The name is blown away from the middle
    const gone = clamp(u * 2.3, 0, 1);
    if (gone < 1) {
      const z = 1 + gone * gone * .9; g.save(); g.globalAlpha = 1 - gone; g.translate(x + dx * .6, y + w * .36 + dy * .6 + gone * gone * 130); g.scale(z, z); letters(g, 0, -w * .36, w); g.restore();
    }
    g.fillStyle = `rgba(4,0,2,${.72 * ease(u * 1.5)})`; g.fillRect(0, 0, W, H);
    // Embers that fly past
    if (u > 0) {
      I.lightOn(g); g.lineCap = 'round';
      for (const s of full ? sparks : sparks.slice(0, 16)) {
        const v = clamp(u * 1.7 - s.late * .7, 0, 1); if (!v || v >= 1) continue;
        const r = lerp(s.from, s.far + 420, v * v), c = Math.cos(s.a), n = Math.sin(s.a) * .72, tail = 12 + 120 * v * v;
        g.strokeStyle = v < .5 ? '#ffb45a' : '#ff6a1e'; g.globalAlpha = Math.min(1, v * 5) * (1 - v * .5); g.lineWidth = s.size * (1 + v * 2);
        g.beginPath(); g.moveTo(W / 2 + c * r, 350 + n * r); g.lineTo(W / 2 + c * (r + tail), 350 + n * (r + tail)); g.stroke();
      }
      I.lightOff(g);
    }
    // The point that stays still goes from the top of the face to its mouth, so the camera ends up inside
    const k = size / 1000, still = lerp(560, FACE.mouth[1] + FACE.drop * .55, ease(u * 1.15)), cy = lerp(y + SHAPE.top * w + 560 * fw / 1000, H * .52, ease(u * 1.3));
    I.lightOn(g); I.glow(g, x + dx, cy + dy, Math.min(900, size * .95), '#ff3408', .35 * ease(t / BACK)); I.lightOff(g);
    L.face(g, x + dx, cy + dy - still * k, size, open, .6 + .4 * back);
    // And the dark inside
    const dark = ease((u - .74) / .24); if (dark > 0) { g.fillStyle = `rgba(3,0,1,${dark})`; g.fillRect(0, 0, W, H); }
  };
})();
