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

// Kombat of Chaos: the faces. The heads are models (assets/fighters/); their eyes, brows and mouths
// are drawn here by code, once, and laid over them from the front: as they are, shouting, and in
// pain. Everything is measured from the model's own eyes, nose and mouth.
(() => {
  'use strict';
  const K = window.Kombat, { mix } = K;
  const INK = '#120a0c';
  // What makes each one them. brow: [thick, angle, height] · eye: [wide, high, iris] · lid: how heavy ·
  // lip: colour · stubble: shade of a shaved beard · head: of a shaved head · lines: age and temper
  const FACES = {
    misael: { brow: [6.8, .10, 0], eye: [14, 6.6, '#2a1510'], lid: .42, lip: '#b0604e', lines: .8 },
    christian: { brow: [7, .30, 0], eye: [14, 6.8, '#2c1812'], lid: .3, lip: '#b8685a', stubble: .22, lines: .5 },
    daniel: { brow: [6, .16, 1], eye: [13, 6.2, '#35211a'], lid: .36, lip: '#b26a5a', lines: .7 },
    eduardo: { brow: [4.6, .26, 2.5], eye: [14.5, 6.8, '#26140f'], lid: .34, lip: '#bb6c5e', stubble: .16, lines: .4 },
    nikolas: { brow: [5.6, .14, 1], eye: [13.5, 6.6, '#2a1711'], lid: .32, lip: '#a85f50', stubble: .34, head: .30, lines: .5 },
    deivid: { brow: [6.6, .12, 0], eye: [13.6, 6.6, '#6f9ab5'], lid: .36, lip: '#bd7a6c', stubble: .20, lines: .45 },
  };
  const BOX = [-.17, -.2, .34, .5], PX = 512, pictures = {};   // metres around the middle of the eyes' line, upwards
  K.EXPRESSIONS = ['calm', 'shout', 'pain'];

  // face: the model's measures · skin: its colour. Returns { cv, box } with the three expressions side by side
  K.face = (id, face, skin) => pictures[id] ||= (() => {
    const cv = K.canvas(PX * 3, Math.round(PX * BOX[3] / BOX[2])), g = cv.getContext('2d'), k = PX / BOX[2], F = FACES[id], box = [BOX[0], face.eye[1] + BOX[1], BOX[2], BOX[3]];
    const u = face.k / 1000;                            // a millimetre of the face
    K.EXPRESSIONS.forEach((mood, n) => {
      g.save(); g.beginPath(); g.rect(PX * n, 0, PX, cv.height); g.clip();
      g.setTransform(k * u, 0, 0, k * u, PX * n - box[0] * k, (box[1] + box[3] - face.eye[1]) * k);  // millimetres from between the eyes, y down
      draw(g, F, { x: face.eye[0] / u, nose: (face.eye[1] - face.nose) / u, mouth: (face.eye[1] - face.mouth) / u, chin: (face.eye[1] - face.chin) / u, brow: (face.eye[1] - face.brow) / u, top: (face.eye[1] - face.top) / u }, skin, mood);
      g.restore();
    });
    return { cv, box };
  })();

  function draw(g, F, M, skin, mood) {
    const shade = mix(skin, '#6a1f1c', .34), deep = mix(skin, '#2a0c10', .62), shout = mood === 'shout', pain = mood === 'pain', angry = shout || pain ? 1 : 0;
    const path = (...p) => {
      g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) g.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]);
    };
    const fill = (c, a = 1) => {
      g.globalAlpha = a; g.fillStyle = c; g.fill(); g.globalAlpha = 1;
    }, line = (c, w, a = 1) => {
        g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); g.globalAlpha = 1;
      };
    const both = f => { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); f(s); g.restore(); } };
    // A shaved beard and head, as one flat shade with a soft edge
    if (F.stubble) {
      g.save(); g.shadowColor = mix(skin, '#1c1a24', .6); g.shadowBlur = 26; g.shadowOffsetX = 4000; g.globalAlpha = F.stubble; g.fillStyle = '#000';
      path(-4078, -6, -4070, M.mouth, -4044, M.chin - 4, -4000, M.chin + 22, -3956, M.chin - 4, -3930, M.mouth, -3922, -6, -3946, M.nose + 4, -3969, M.nose + 5, -4000, M.nose - 3, -4031, M.nose + 5, -4054, M.nose + 4, -4078, -6);
      g.fill(); g.restore();
    }
    // Shadows: the sockets, beside the nose, under it and under the lip
    both(() => {
      path(M.x - 17, -4, M.x - 6, -13, M.x + 15, -9, M.x + 21, -2, M.x + 14, 5, M.x, 9, M.x - 14, 7, M.x - 17, -4); fill(shade, .42);
      path(7, -6, 5, M.nose * .5, 13, M.nose - 6, 15, M.nose - 12, 10, M.nose - 16, 9, -2, 7, -6); fill(shade, .30);
    });
    path(-13, M.nose - 1, -6, M.nose + 6, 0, M.nose + 5, 6, M.nose + 6, 13, M.nose - 1, 6, M.nose + 1, 0, M.nose + 1, -6, M.nose + 1, -13, M.nose - 1);
    fill(shade, .6);
    // The nose: one side, the wings and the nostrils
    path(9.5, -3, 6, M.nose * .45, 9, M.nose - 14); line(deep, 1.5, .55);
    both(() => {
      path(15.5, M.nose - 9, 19, M.nose - 2, 13, M.nose + .5);
      line(INK, 1.9, .9); path(4.5, M.nose + 1.2, 8, M.nose - 2.2, 11.5, M.nose + .6); line(INK, 2.7);
    });
    // Eyes
    const [w, h, iris] = F.eye, open = shout ? 1.08 : pain ? .12 : .86;
    both(s => {
      g.save(); g.translate(M.x, .5); g.rotate(-.07); const H = h * open, top = H * (1 - F.lid * .55);
      if (pain) {
        path(-w - 1, -1, 0, 5.5, w + 1.5, -3.5); line(INK, 3.4); path(-w + 2, -6, 0, -1, w, -7.5); line(deep, 1.5, .7); g.restore(); return;
      }
      path(-w, 1.6, -w * .45, -top * 1.55, w * .35, -top * 1.35, w * .8, -top * 1.0, w + 1, -1.2, w * .5, H * 1.05, -w * .1, H * .95, -w * .6, H * .85, -w, 1.6);
      fill('#efe9e2');
      g.save();
      g.clip();
      const look = -s * .9;
      g.beginPath();
      g.arc(look, -.9, h * 1.16, 0, 7);
      g.fillStyle = iris;
      g.fill(); g.lineWidth = 1.3; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(look, -.9, h * .56, 0, 7); g.fillStyle = '#0a0506'; g.fill();
      path(-w, -h * 1.5, 0, -h * 2.4, w, -h * 1.5, w * .4, -top * .55, -w, -top * .2, -w, -h, -w, -h * 1.5); fill('#2a1218', .38); g.restore();
      g.beginPath(); g.arc(look + 1.9 * (s > 0 ? -1 : 1) * -1, -2.6, 1.35, 0, 7); g.fillStyle = '#fff'; g.fill();
      path(-w - .5, 2, -w * .45, -top * 1.65, w * .35, -top * 1.42, w * .85, -top * 1.05, w + 2.6, -2.2); line(INK, 3.1);
      path(-w * .55, H * 1.05, w * .3, H * 1.3, w + .6, .4);
      line(INK, 1.3, .75); path(-w * .7, -h * 1.75, 0, -h * 2.35, w * 1.05, -h * 1.25); line(deep, 1.4, .6);
      path(-w * .5, h * 2.0, w * .3, h * 2.6, w * .95, h * 1.5); line(shade, 1.6, .5 + F.lines * .4); g.restore();
    });
    // Brows: thick at the nose, thin at the temple; lower and closer when angry
    const [bt, slope, lift] = F.brow;
    both(() => {
      g.save(); g.translate(M.x, M.brow + .5 - lift + angry * 4); g.rotate(-slope * .55 + -angry * .26);
      path(-19 - angry, bt * .75, -14, -bt * .9, -6, -bt * 1.15, 4, -bt * 1.7, 11, -bt * .9, 18, -bt * .4, 21.5, bt * .9, 11, -bt * .1, 3, bt * -.25, -6, bt * .35, -19 - angry, bt * .75);
      fill(INK); g.restore();
    });
    if (F.lines > .45 || angry) both(() => { path(5, M.brow + 6, 3.6, M.brow, 5.2, M.brow - 7); line(deep, 1.6, angry ? .95 : .55); });
    both(() => { path(21, M.nose - 6, 29, M.nose + 5, 31, M.mouth - 3); line(deep, 1.6 + angry * .6, (.35 + F.lines * .35) * (1 + angry * .5)); });
    if (F.head) { path(-24, M.brow - 24, 0, M.brow - 28, 24, M.brow - 24); line(shade, 1.6, .5); }
    // The mouth
    const y = M.mouth;
    if (shout) {
      path(-25, y - 2, -14, y - 9, 0, y - 6.5, 14, y - 9, 25, y - 2, 23, y + 17, 0, y + 21, -23, y + 17, -25, y - 2); fill('#3a070b'); line(INK, 2.6);
      path(-20, y - 3, 0, y - 8.5, 20, y - 3, 18, y + 2.6, 0, y + 3.4, -18, y + 2.6, -20, y - 3);
      fill('#f1ebe0'); path(-14, y + 16, 0, y + 7, 14, y + 16, 0, y + 20, -14, y + 16); fill('#a8323a');
    } else if (pain) {
      path(-22, y + 3, -14, y - 6, 0, y - 4, 14, y - 6, 22, y + 3, 14, y + 8, 0, y + 7, -14, y + 8, -22, y + 3);
      fill('#f1ebe0');
      line(INK, 2.3);
      path(-20, y + 1.4, 0, y + .6, 20, y + 1.4);
      line(INK, 1.5); for (const x of [-12, -6, 0, 6, 12]) { path(x, y - 4, x, y, x, y + 6); line(INK, 1, .7); }
    } else {
      path(-20, y, -10, y - 5.5, -3, y - 5, 0, y - 3.6, 3, y - 5, 10, y - 5.5, 20, y, 10, y + 8, 0, y + 8.5, -10, y + 8, -20, y); fill(F.lip, .62);
      path(-22.5, y + 1.6, -12, y - 1.6, 0, y + .5, 12, y - 1.6, 22.5, y + 1.6);
      line(INK, 2.4); path(-9, y + 10.5, 0, y + 12.5, 9, y + 10.5); line(shade, 2.4, .8);
    }
  }
})();
