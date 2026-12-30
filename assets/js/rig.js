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

// Kombat of Chaos: the fighters' bodies. One skeleton solved from a pose, dressed for each
// fighter with ink and painted light, with their real heads (assets/img/fighters/) on top and
// hair and cords that swing on their own. Each fighter is drawn on their own small canvas,
// facing right, then lit from behind with the stage's colour and copied to the picture.
(() => {
  'use strict';
  const K = window.Kombat, I = K.ink, { mix } = K, { along, mid } = I;
  const R = K.rig = {};
  const SIZE = 740, OX = 370, OY = 640;                 // a fighter's canvas and where their feet stand in it
  const BONE = { thigh: 86, shin: 85, low: 54, high: 70, arm: 66, fore: 59, sole: 20 };
  R.SIZE = SIZE; R.OX = OX; R.OY = OY;

  // ── The skeleton ──────────────────────────────────────
  // Joints from a pose, in the fighter's own space: feet at 0,0, y down, facing right
  R.solve = p => {
    const leg = (a, b) => { const k = along([0, 0], a, BONE.thigh); return [k, along(k, b, BONE.shin)]; };
    const F = leg(p.ft, p.fs), N = leg(p.nt, p.ns);
    const stand = Math.max(F[1][1], N[1][1]) + BONE.sole;
    const hip = [p.x, -K.lerp(stand, p.h, p.g)];
    const put = (q, dx) => [hip[0] + q[0] + dx, hip[1] + q[1]];
    const up = 180 - p.lean, up2 = 180 - p.lean - p.chest;
    const waist = along(hip, up, BONE.low), neck = along(waist, up2, BONE.high);
    const side = up2 - 90;                              // toward the front of the chest
    const sf = along(along(neck, up2 + 180, 14), side, 33 - 24 * Math.max(0, p.tw) + 8 * Math.min(0, p.tw) * -1);
    const sn = along(along(neck, up2 + 180, 16), side, -36 + 38 * Math.max(0, p.tw) + 8 * Math.min(0, p.tw));
    const arm = (s, a, b) => { const e = along(s, a, BONE.arm); return [s, e, along(e, b, BONE.fore)]; };
    return { hip, waist, neck, chestAng: -(p.lean + p.chest), lowAng: -p.lean, headAng: -(p.lean + p.chest) * .55 - p.head,
      farArm: arm(sf, p.fa, p.fb), nearArm: arm(sn, p.na, p.nb),
      farLeg: [put([0, 0], 9), put(F[0], 9), put(F[1], 9)], nearLeg: [put([0, 0], -9), put(N[0], -9), put(N[1], -9)], p };
  };
  // A joint, with the whole body's turn applied
  R.point = (J, q) => {
    const a = I.rad(J.p.rot), dx = q[0] - J.hip[0], dy = q[1] - J.hip[1];
    return [J.hip[0] + dx * Math.cos(a) - dy * Math.sin(a), J.hip[1] + dx * Math.sin(a) + dy * Math.cos(a)];
  };

  // ── Hands and shoes ───────────────────────────────────
  function hand(g, p, ang, kind, skin, far) {
    const c = far ? mix(skin, '#050409', far) : skin, dark = mix(c, '#1a0a08', .55);
    I.at(g, p, ang, () => {
      if (kind === 'claw') {
        I.paint(g, I.blob([[-11, -6], [11, -6], [14, 12], [-13, 12]]), c, { line: 4 });
        for (let i = -1; i <= 2; i++)
          I.paint(g, I.poly([[i * 8 - 8, 9], [i * 8, 8], [i * 10 + 1, 42 - Math.abs(i) * 4], [i * 9 - 5, 24]]), '#cfc6ae', { line: 3 });
        return;
      }
      if (kind === 'open') {
        I.paint(g, I.blob([[-9, -5], [10, -5], [13, 14], [-10, 15]]), c, { line: 4 });
        for (let i = 0; i < 4; i++) I.paint(g, I.tube([[-8 + i * 6, 12], [-10 + i * 7.4, 30 - Math.abs(i - 1.5) * 3]], [3.8, 3]), c, { line: 3 });
        I.paint(g, I.tube([[10, 2], [21, 14]], [4.4, 3.2]), c, { line: 3 });
        return;
      }
      I.paint(g, I.blob([[-11, -4], [8, -7], [14, 4], [13, 18], [3, 24], [-9, 21], [-13, 9]]), c, { line: 4 });
      I.lines(g, null, [[-5, 22, -5, 16, -4, 12], [1, 23, 1, 17, 2, 13], [7, 21, 7, 16, 7, 12]], dark, 2);
      I.paint(g, I.tube([[11, 0], [9, 10], [0, 12]], [4.6, 4.6, 3.6]), c, { line: 2.4 });
    });
  }
  function shoe(g, p, ang, L, far) {
    const c = far ? mix(L.shoes, '#050409', far) : L.shoes, sole = far ? mix(L.sole, '#050409', far) : L.sole;
    I.at(g, p, -ang, () => {
      I.paint(g, I.blob([[-15, 11], [38, 11], [40, 19], [-14, 20]]), sole, { line: 4, glow: .2 });
      I.paint(g, I.blob([[-13, -13], [9, -13], [17, -2], [36, 4], [39, 13], [-14, 14], [-17, 2]]), c, { line: 4 });
      I.lines(g, null, [[8, -8, 13, -8, 14, -4], [13, -3, 18, -3, 19, 1], [18, 1, 23, 1, 25, 5]], mix(c, '#ffffff', .4), 2);
    });
  }

  // ── Instruments ───────────────────────────────────────
  // Guitars and the bass: origin at the bridge, the neck running up along -y
  function guitar(g, L) {
    const bass = L.body === 'bass', neckLen = bass ? 168 : 138, c = L.toolc;
    I.paint(g, I.poly([[-5, -20], [5, -20], [4, -neckLen], [-4, -neckLen]]), '#5a3a24', { line: 3.5 });
    I.lines(g, null, Array.from({ length: 9 }, (_, i) => { const y = -44 - i * (neckLen - 52) / 9; return [-4, y, 0, y, 4, y]; }), '#c9b48a', 1.3);
    I.paint(g, I.poly(bass ? [[-6, -neckLen], [6, -neckLen], [10, -neckLen - 30], [-2, -neckLen - 34], [-9, -neckLen - 14]] : [[-5, -neckLen], [5, -neckLen], [12, -neckLen - 27], [2, -neckLen - 20], [-7, -neckLen - 30]]), L.body === 'vee' ? c : '#17161c', { line: 3.5 });
    if (L.body === 'vee')
      I.paint(g, I.poly([[-9, -44], [9, -44], [16, -10], [45, 44], [28, 52], [0, 14], [-28, 52], [-45, 44], [-16, -10]]), c, { line: 4 });
    else if (bass)
      I.paint(g, I.blob([[-24, -66], [-12, -44], [10, -44], [27, -62], [25, -28], [21, -6], [31, 28], [10, 48], [-14, 47], [-31, 26], [-22, -8], [-29, -34]]), c, { line: 4 });
    else I.paint(g, I.blob([[-28, -58], [-12, -38], [9, -38], [29, -52], [23, -22], [19, -4], [30, 24], [12, 42], [-14, 42], [-31, 22], [-21, -6], [-27, -30]]), c, { line: 4 });
    g.fillStyle = '#0b0a0e'; g.fillRect(-9, -26, 18, 8); g.fillRect(-9, -4, 18, 8);
    g.fillStyle = '#cfd3da'; g.fillRect(-9, 14, 18, 5);
    g.strokeStyle = 'rgba(230,235,245,.75)'; g.lineWidth = .9; g.beginPath();
    for (let i = -2; i <= 2; i++) { g.moveTo(i * 1.7, 16); g.lineTo(i * 1.4, -neckLen - 4); } g.stroke();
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
  function lamp(g, p, ang) {
    I.at(g, p, ang, () => {
      I.paint(g, I.poly([[-7, -12], [7, -12], [7, 22], [12, 30], [12, 40], [-12, 40], [-12, 30], [-7, 22]]), '#24282b', { line: 3.4 });
      g.fillStyle = '#d9ffe9'; g.fillRect(-10, 38, 20, 5);
    });
  }
  const STRUM = ['riff', 'riff2', 'riffing', 'winriff', 'rocking', 'swing', 'swing0'];

  // ── Clothes ───────────────────────────────────────────
  // The chest's frame: origin at the neck, y down the spine, x toward the front
  const onChest = (g, J, draw) => I.at(g, J.neck, J.chestAng, draw);
  let skinPattern = null;
  function hide(g, path, J) {  // El Caos: strands of the creature on the cover, as skin
    const im = K.img('fighters/skin-caos');
    if (!K.ready(im)) return;
    if (!skinPattern) skinPattern = g.createPattern(im, 'repeat');
    g.save();
    g.clip(path);
    g.globalAlpha = .82;
    g.translate(J.hip[0], J.hip[1]);
    g.rotate(I.rad(J.p.lean)); g.scale(.62, .62); g.fillStyle = skinPattern; g.fillRect(-500, -700, 1000, 1200); g.restore();
    g.save(); g.clip(path); g.translate(-9, 7); g.globalAlpha = .55; g.strokeStyle = '#050308'; g.lineWidth = 16; g.stroke(path); g.restore();
  }
  function torsoPath(J, wide = 0) {
    const w = 1 + wide / 34, t = J.p.tw * 2.5;
    return I.tube([along(J.hip, J.lowAng, 12), mid(J.hip, J.waist, .5), J.waist, along(mid(J.waist, J.neck, .55), J.chestAng + 90, t), along(J.neck, J.chestAng, 10)], [31 * w, 29 * w, 34 * w, 47 * w, 39 * w], .3);
  }
  function arm(g, L, A, far, f) {
    const [s, e, h] = A, caos = L.top === 'caos';
    const bare = L.top === 'vest' || L.top === 'tee';
    const upA = Math.atan2(e[0] - s[0], e[1] - s[1]) * 180 / Math.PI, loA = Math.atan2(h[0] - e[0], h[1] - e[1]) * 180 / Math.PI;
    const cloth = L.top === 'open' || L.top === 'jacket' || L.top === 'hood' || L.top === 'hoodie' ? L.topc : L.topc;
    if (bare) {
      const p = I.limb(s, e, h, [17, 18, 13, 15, 9]);
      I.paint(g, p, L.skin, { far });
      I.lines(g, p, [[...mid(s, e, .72), ...mid(s, e, .9), ...mid(e, h, .12)], [...mid(e, h, .2), ...along(mid(e, h, .45), loA + 90, 5), ...mid(e, h, .8)]], mix(L.skin, '#3a1410', .45), 2);
      const sl = I.tube([s, mid(s, e, .35), mid(s, e, .66)], [22, 23, 21], .2);
      I.paint(g, sl, cloth, { far });
      if (L.watch && !far)
        I.at(g, mid(e, h, .82), loA, () => {
          I.paint(g, I.poly([[-11, -5], [11, -5], [11, 6], [-11, 6]]), '#17181e', { line: 3 }); g.fillStyle = '#7fd0ff'; g.fillRect(-4, -3, 9, 7);
        });
      if (L.top === 'tee') I.at(g, mid(e, h, .84), loA, () => { g.fillStyle = '#101513'; g.fillRect(-10, -5, 20, 9); });
    } else {
      const p = caos ? I.limb(s, e, h, [25, 23, 15, 20, 13]) : I.limb(s, e, h, [23, 22, 17, 18.5, 13.5]);
      I.paint(g, p, cloth, { far });
      if (caos) hide(g, p, f.J); else {
        const n = upA + 90, dark = mix(cloth, '#040308', .6), lit = mix(cloth, '#ffffff', .26);
        I.lines(g, p, [[...along(e, n, -14), ...along(e, n, 0), ...along(mid(e, h, .2), n, 10)], [...along(mid(s, e, .8), n, -14), ...along(mid(s, e, .86), n, 0), ...along(e, n, 9)], [...along(mid(e, h, .55), loA + 90, -13), ...mid(e, h, .6), ...along(mid(e, h, .72), loA + 90, 8)]], dark, 2.4);
        I.lines(g, p, [[...along(mid(s, e, .15), n, 9), ...along(mid(s, e, .4), n, 14), ...along(mid(s, e, .65), n, 10)]], lit, 2);
        I.at(g, mid(e, h, .93), loA, () => I.paint(g, I.poly([[-12.5, -5], [12.5, -5], [11.5, 6], [-11.5, 6]]), mix(cloth, '#040308', .3), { line: 3, far }));
      }
    }
    return loA;
  }
  function leg(g, L, A, foot, far, J) {
    const [h, k, a] = A, caos = L.top === 'caos';
    shoe(g, a, foot, L, far);
    if (caos)
      for (let i = 0; i < 3; i++)
        I.at(g, a, -foot, () => I.paint(g, I.poly([[20 + i * 8, 6], [28 + i * 8, 8], [38 + i * 9, 21], [24 + i * 8, 19]]), '#cfc6ae', { line: 2.6 }));
    const p = I.limb(h, k, a, [30, 28, 20, 21, 15]);
    I.paint(g, p, L.pants, { far });
    if (caos) { hide(g, p, J); return; }
    const an = Math.atan2(k[0] - h[0], k[1] - h[1]) * 180 / Math.PI, bn = Math.atan2(a[0] - k[0], a[1] - k[1]) * 180 / Math.PI;
    const dark = mix(L.pants, '#040308', .6), lit = mix(L.pants, '#ffffff', .24);
    I.lines(g, p, [[...along(k, an + 90, -18), ...along(k, an + 90, -4), ...along(mid(k, a, .1), an + 90, 11)], [...along(mid(h, k, .84), an + 90, -20), ...along(mid(h, k, .9), an + 90, -4), ...along(mid(h, k, .96), an + 90, 7)],
      [...along(mid(k, a, .7), bn + 90, -16), ...mid(k, a, .78), ...along(mid(k, a, .84), bn + 90, 12)], [...along(mid(k, a, .84), bn + 90, -16), ...mid(k, a, .92), ...along(mid(k, a, .95), bn + 90, 12)]], dark, 2.4);
    I.lines(g, p, [[...along(mid(h, k, .2), an + 90, 14), ...along(mid(h, k, .5), an + 90, 19), ...along(mid(h, k, .8), an + 90, 13)]], lit, 2);
    if (L.cargo)
      I.at(g, mid(h, k, .68), an, () => {
        I.paint(g, I.poly([[-14, -13], [12, -13], [13, 14], [-14, 15]]), mix(L.pants, '#ffffff', .05), { line: 2.6, far });
        I.lines(g, null, [[-14, -5, 0, -3, 12, -5]], dark, 2.2);
      });
  }

  function print(g, L) {
    const c = L.printc;
    switch (L.print) {
      case 'panel':  // a grey plate, torn at the edges
        I.paint(g, I.poly([[-16, 30], [17, 28], [18, 68], [9, 72], [-15, 70]]), c, { line: 0, glow: .3 });
        I.lines(g, null, [[-12, 40, 0, 33, 14, 42], [-13, 50, 2, 60, 15, 48], [-12, 62, 0, 54, 14, 64], [-3, 32, -6, 50, 0, 70]], '#3a3f49', 2.4);
        break;
      case 'mark':   // a small horned mark over the heart
        I.lines(g, null, [[4, 26, 9, 36, 13, 38], [24, 24, 19, 36, 13, 38], [13, 38, 12, 46, 14, 52], [7, 40, 13, 48, 19, 39]], c, 2.6); break;
      case 'art':    // a dense white engraving
        I.lines(g, null, [[-13, 24, 0, 16, 14, 24], [-14, 32, 2, 24, 15, 34], [-12, 44, -2, 30, 13, 44], [-14, 52, 4, 46, 14, 54], [-10, 62, 0, 52, 13, 64], [-13, 72, 2, 64, 13, 74], [-7, 24, -11, 50, -4, 78], [7, 22, 11, 48, 6, 80], [0, 20, 3, 50, 0, 82], [-13, 84, 0, 78, 13, 84]], c, 3.4);
        break;
      case 'd21':    // the light technician's number, lit
        g.save();
        g.shadowColor = c;
        g.shadowBlur = 14;
        g.fillStyle = c;
        g.font = 'italic 800 32px "Barlow Condensed", sans-serif';
        g.textAlign = 'center'; g.fillText('21', 3, 56); g.fillRect(-14, 63, 34, 3); g.restore(); break;
    }
  }

  function torso(g, f, L, J) {
    const T = torsoPath(J), dark = mix(L.topc, '#040308', .6), lit = mix(L.topc, '#ffffff', .24);
    const hem = (c, drop = 26, w = 36) => {  // the garment's skirt, over the thighs
      const p = I.tube([J.waist, J.hip, along(J.hip, J.lowAng * .6, drop)], [31, w - 1, w], .15);
      I.paint(g, p, c);
      I.lines(g, p, [[...along(J.hip, 90, -26), ...along(J.hip, 0, 8), ...along(J.hip, 90, 22)], [...along(along(J.hip, 0, drop - 7), 90, -40), ...along(J.hip, 0, drop), ...along(along(J.hip, 0, drop - 7), 90, 40)]], mix(c, '#040308', .6), 2.4);
    };
    const folds = () => {
      onChest(g, J, () => {
        I.lines(g, null, [[-33, 40, -20, 52, -6, 54], [-30, 62, -16, 74, 0, 72], [-24, 92, -10, 102, 12, 96], [32, 58, 20, 70, 14, 72]], dark, 2.6);
        I.lines(g, null, [[27, 18, 34, 36, 30, 54], [-20, 10, -28, 20, -31, 32]], lit, 2.2);
      });
    };
    switch (L.top) {
      case 'jacket': case 'hood': case 'hoodie': {
        hem(L.topc, L.top === 'hoodie' ? 20 : 28);
        I.paint(g, T, L.topc); g.save(); g.clip(T); folds(); g.restore();
        onChest(g, J, () => {
          if (L.top === 'hoodie') {  // a front pocket and a mark
            I.lines(g, null, [[-20, 112, -14, 88, -8, 84], [-8, 84, 8, 82, 20, 84], [20, 84, 25, 96, 28, 110]], dark, 3); print(g, L);
          } else {                   // a zip, pockets and seams
            I.lines(g, null, [[9, 2, 11, 60, 8, 128]], '#0a0910', 5); I.lines(g, null, [[9, 2, 11, 60, 8, 128]], L.trim, 1.6);
            I.lines(g, null, [[20, 78, 25, 90, 23, 104], [-20, 80, -17, 94, -20, 106]], dark, 3.4);
          }
        });
        break;
      }
      case 'open': {  // an open hoodie over a printed shirt
        I.paint(g, T, L.inner); g.save(); g.clip(T); onChest(g, J, () => print(g, L)); g.restore();
        g.save(); g.clip(T); onChest(g, J, () => {
          const l = I.blob([[-60, -10], [-10, -6], [-14, 40], [-20, 90], [-17, 150], [-60, 150]]), r = I.blob([[22, -8], [60, -8], [60, 150], [27, 150], [22, 92], [25, 42]]);
          I.paint(g, l, L.topc); I.paint(g, r, L.topc);
          I.lines(g, l, [[-40, 44, -26, 54, -14, 54], [-40, 70, -28, 80, -18, 76]], dark, 2.6);
          I.lines(g, null, [[-14, 8, -17, 60, -19, 126]], '#8f96a6', 1.6);
        }); g.restore();
        const back = I.tube([J.waist, J.hip, along(J.hip, J.lowAng, 22)], [31, 35, 36], .15);
        g.save();
        g.clip(back);
        I.paint(g, back, L.inner);
        I.at(g, J.hip, J.lowAng, () => {
          I.paint(g, I.poly([[-60, -60], [-20, -60], [-17, 60], [-60, 60]]), L.topc);
          I.paint(g, I.poly([[24, -60], [60, -60], [60, 60], [27, 60]]), L.topc);
        });
        g.restore();
        break;
      }
      case 'vest': {  // a padded vest, open over a shirt with an engraving
        I.paint(g, T, L.topc); g.save(); g.clip(T); onChest(g, J, () => print(g, L)); g.restore();
        const big = torsoPath(J, 5); g.save(); g.clip(big); onChest(g, J, () => {
          const l = I.blob([[-64, -14], [-12, -6], [-16, 40], [-20, 90], [-17, 160], [-64, 160]]), r = I.blob([[20, -8], [64, -8], [64, 160], [24, 160], [20, 92], [22, 42]]);
          [l, r].forEach(p => {
            I.paint(g, p, L.vest);
            I.lines(g, p, Array.from({ length: 8 }, (_, i) => [-64, 8 + i * 17, 0, 20 + i * 17, 64, 8 + i * 17]), mix(L.vest, '#040308', .6), 3);
            I.lines(g, p, Array.from({ length: 8 }, (_, i) => [-64, 12 + i * 17, 0, 24 + i * 17, 64, 12 + i * 17]), mix(L.vest, '#ffffff', .22), 1.8);
          });
        }); g.restore();
        g.strokeStyle = I.LINE; g.lineWidth = 3; g.stroke(big);
        break;
      }
      case 'tee': {
        hem(L.topc, 12, 33); I.paint(g, T, L.topc); g.save(); g.clip(T); folds(); g.restore();
        onChest(g, J, () => {
          print(g, L);
          I.lines(g, null, [[-10, 0, -2, 40, 4, 74], [18, 0, 12, 40, 4, 74]], '#0c1210', 3.4);
          I.paint(g, I.poly([[-5, 72], [13, 72], [13, 98], [-5, 98]]), '#dfe9e4', { line: 3 }); g.fillStyle = L.trim; g.fillRect(-3, 75, 14, 6);
        });
        I.at(g, along(J.hip, J.lowAng, -2), J.lowAng, () => {
          I.paint(g, I.poly([[-29, -5], [29, -5], [29, 7], [-29, 7]]), '#15181a', { line: 3 });
          I.paint(g, I.blob([[-26, 2], [-8, 2], [-8, 22], [-26, 22]]), '#2a2f31', { line: 3 }); g.fillStyle = L.trim; g.fillRect(-3, -4, 9, 9);
        });
        break;
      }
      case 'caos': {
        const big = torsoPath(J, 9); hem(L.topc, 30, 40); I.paint(g, big, L.topc); hide(g, big, J);
        g.save(); g.clip(big); onChest(g, J, () => {  // lava behind the ribs
          const k = .75 + .25 * Math.sin((f.clock || 0) / 9);
          g.shadowColor = L.trim; g.shadowBlur = 16; g.globalAlpha = k;
          I.lines(g, null, [[4, 20, 7, 60, 2, 112], [4, 34, 22, 30, 32, 42], [4, 34, -16, 30, -30, 44], [5, 54, 24, 52, 31, 64], [5, 54, -16, 52, -30, 66], [4, 74, 20, 74, 28, 84], [4, 74, -12, 74, -26, 86]], L.trim, 4.4);
          I.lines(g, null, [[4, 20, 7, 60, 2, 112]], '#ffe0a0', 1.8);
        }); g.restore();
      }
    }
  }

  // ── Heads ─────────────────────────────────────────────
  function crewHead(g, L, clock) {  // Deivid21: a cap, a headset, and a face kept in the dark
    I.paint(g, I.tube([[-2, 16], [0, -14]], [13, 13], .2), mix(L.skin, '#0a0806', .5), { line: 4 });
    I.paint(g, I.blob([[-24, -60], [6, -68], [24, -54], [27, -34], [30, -26], [25, -18], [22, -6], [8, 2], [-6, -4], [-20, -18], [-26, -40]]), mix(L.skin, '#0a0c0a', .62));
    I.lines(g, null, [[2, -10, 12, -6, 21, -11], [24, -30, 28, -26, 24, -24], [8, -3, 14, -1, 20, -7]], '#0a0806', 2.6);
    g.save();
    g.shadowColor = L.trim;
    g.shadowBlur = 16;
    I.paint(g, I.poly([[4, -43], [30, -44], [28, -33], [16, -30], [5, -32]]), '#0c1a14', { line: 3 });
    g.fillStyle = L.trim;
    g.globalAlpha = .8 + .2 * Math.sin((clock || 0) / 14); g.fill(I.poly([[8, -41], [28, -42], [27, -38], [8, -36]])); g.restore();
    I.paint(g, I.blob([[-27, -44], [-26, -66], [-6, -80], [16, -76], [28, -60], [27, -48], [4, -52], [-14, -44]]), '#1c2220');
    I.paint(g, I.blob([[20, -58], [46, -52], [48, -46], [24, -47]]), '#161b19', { line: 3.4 });
    I.paint(g, I.blob([[-20, -46], [-4, -46], [-3, -24], [-19, -24]]), '#2b3331', { line: 3.4 }); g.fillStyle = L.trim; g.fillRect(-14, -38, 6, 6);
    I.lines(g, null, [[-10, -26, -4, -6, 18, -8]], '#2b3331', 3.4);
    I.paint(g, I.blob([[16, -13], [24, -13], [24, -5], [16, -5]]), '#0e1211', { line: 2 });
  }
  function head(g, f, L, J) {
    const H = L.head, im = f.def.secret ? null : K.img('fighters/head-' + f.def.id);
    if (L.top === 'jacket')
      onChest(g, J, () => { I.paint(g, I.blob([[-40, 0], [-34, -20], [-10, -22], [6, -10], [2, 12], [-22, 16]]), mix(L.topc, '#040308', .2)); });
    if (L.top === 'open' || L.top === 'vest')
      onChest(g, J, () => {
        I.paint(g, I.blob([[-38, 4], [-32, -14], [-12, -16], [0, 0], [-10, 14], [-28, 16]]), mix(L.top === 'vest' ? L.vest : L.topc, '#040308', .25));
      });
    I.at(g, along(J.neck, J.chestAng, 6), J.headAng - H.tilt, () => {
      if (f.def.secret) { crewHead(g, L, f.clock); return; }
      if (!K.ready(im)) return;
      g.scale(H.s, H.s); g.drawImage(im, -H.x, -H.y);
      if (f.def.boss) {
        g.globalCompositeOperation = 'lighter';
        I.glow(g, 164 - H.x, 312 - H.y, 60, '#ff2a10', .8);
        I.glow(g, 352 - H.x, 302 - H.y, 52, '#ff2a10', .8); I.glow(g, 260 - H.x, 170 - H.y, 120, '#ff5a14', .28);
      }
    });
    if (['jacket', 'hood', 'hoodie', 'open', 'vest'].includes(L.top)) onChest(g, J, () => {  // the collar, in front of the neck
      const c = L.top === 'vest' ? L.vest : L.topc;
      if (L.top === 'jacket') I.paint(g, I.blob([[-34, 6], [-22, -12], [-8, -2], [8, 6], [22, -4], [31, 4], [24, 20], [8, 24], [-16, 22]]), c);
      else if (L.top === 'open') {
        I.paint(g, I.tube([[-26, -4], [-20, 14], [-12, 30]], [8, 8, 5]), c); I.paint(g, I.tube([[23, -4], [25, 14], [24, 30]], [7, 7, 5]), c);
      }
      else if (L.top === 'vest') {
        I.paint(g, I.tube([[-26, -6], [-20, 10], [-13, 26]], [9, 8, 5]), c); I.paint(g, I.tube([[22, -6], [23, 10], [21, 26]], [8, 7, 5]), c);
      }
      else I.paint(g, I.blob([[-36, 4], [-24, -6], [0, 8], [22, -4], [32, 4], [22, 20], [4, 26], [-20, 20]]), c);
    });
  }

  // ── Hair and cords, swinging ──────────────────────────
  // Chains of points hung from the head or the chest, pulled by gravity and left behind by movement
  const CHAINS = {
    misael: [{ on: 'chest', at: [2, 18], n: 3, len: 11, w: 1.8, color: '#e8ecf5' }, { on: 'chest', at: [17, 17], n: 3, len: 10, w: 1.8, color: '#e8ecf5' }],
    christian: [{ on: 'head', at: [-24, -62], n: 4, len: 13, w: 7, color: '#1d1514', back: true }],
    daniel: [{ on: 'chest', at: [-15, 8], n: 5, len: 14, w: 7.5, color: '#4a2f20', curl: true }, { on: 'chest', at: [-6, 14], n: 4, len: 14, w: 7, color: '#5b3a27', curl: true }, { on: 'chest', at: [24, 10], n: 4, len: 14, w: 7, color: '#4a2f20', curl: true }],
    eduardo: [{ on: 'chest', at: [-2, 22], n: 3, len: 12, w: 2, color: '#b9bfcc' }, { on: 'chest', at: [16, 20], n: 3, len: 13, w: 2, color: '#b9bfcc' }],
    caos: [{ on: 'chest', at: [-34, 4], n: 6, len: 20, w: 8, color: '#3c3626', back: true }, { on: 'chest', at: [-24, -2], n: 6, len: 23, w: 9, color: '#4a4430', back: true }, { on: 'chest', at: [30, 8], n: 5, len: 18, w: 7, color: '#3c3626', back: true }, { on: 'hip', at: [-22, 10], n: 4, len: 20, w: 8, color: '#3c3626' }, { on: 'hip', at: [20, 12], n: 4, len: 17, w: 7, color: '#4a4430' }],
  };
  const anchor = (J, c) => {
    const [o, a] = c.on === 'head' ? [along(J.neck, J.chestAng, 6), J.headAng] : c.on === 'hip' ? [J.hip, J.lowAng] : [J.neck, J.chestAng];
    const r = -I.rad(a);
    return R.point(J, [o[0] + c.at[0] * Math.cos(r) - c.at[1] * Math.sin(r), o[1] + c.at[0] * Math.sin(r) + c.at[1] * Math.cos(r)]);
  };
  R.swing = (f, dx, dy) => {
    const list = CHAINS[f.def.id]; if (!list || !f.J) return;
    f.chains ||= list.map(() => null);
    list.forEach((c, i) => {
      const a = anchor(f.J, c);
      let ch = f.chains[i];
      if (!ch || Math.hypot(ch[0].x - a[0], ch[0].y - a[1]) > 160)
        ch = f.chains[i] = Array.from({ length: c.n + 1 }, (_, k) => ({ x: a[0], y: a[1] + k * c.len, px: a[0], py: a[1] + k * c.len }));
      ch.forEach((q, k) => {
        if (!k) { q.x = a[0]; q.y = a[1]; return; }
        const vx = (q.x - q.px) * .86, vy = (q.y - q.py) * .86; q.px = q.x; q.py = q.y;
        q.x += vx - dx * .5; q.y += vy + 1.1 - dy * .4;
      });
      for (let r = 0; r < 3; r++) for (let k = 1; k <= c.n; k++) {
        const p = ch[k - 1], q = ch[k], ex = q.x - p.x, ey = q.y - p.y, d = Math.hypot(ex, ey) || 1, m = (d - c.len) / d;
        if (k === 1) { q.x -= ex * m; q.y -= ey * m; } else { p.x += ex * m * .4; p.y += ey * m * .4; q.x -= ex * m * .6; q.y -= ey * m * .6; }
      }
    });
  };
  function chains(g, f, back) {
    const list = CHAINS[f.def.id]; if (!list || !f.chains) return;
    list.forEach((c, i) => {
      if (!!c.back !== back || !f.chains[i]) return;
      const pts = f.chains[i].map((q, k) => [q.x + (c.curl && k ? Math.sin(k * 2.6 + i) * 3.4 : 0), q.y]);
      if (c.w < 3) {
        I.lines(g, null, pts.slice(1).map((q, k) => [...pts[k], ...mid(pts[k], q), ...q]), I.LINE, c.w + 3);
        I.lines(g, null, pts.slice(1).map((q, k) => [...pts[k], ...mid(pts[k], q), ...q]), c.color, c.w); return;
      }
      const path = I.tube(pts, pts.map((_, k) => c.w * (1 - k / pts.length * .75)));
      I.paint(g, path, c.color, { line: 4 });
      I.lines(g, path, pts.slice(1).map((q, k) => [pts[k][0] + 2, pts[k][1], ...mid(pts[k], q), q[0] - 1, q[1]]), mix(c.color, '#ffffff', .22), 1.8);
    });
  }

  // ── The whole fighter ─────────────────────────────────
  function body(g, f) {
    const L = f.def.look, J = f.J, p = J.p, anim = f.anim || 'idle';
    const strum = L.tool === 'guitar' && STRUM.includes(anim), caos = L.top === 'caos';
    const back = L.tool === 'guitar' && !strum && !f.noTool;
    g.save(); g.translate(J.hip[0], J.hip[1]); g.rotate(I.rad(p.rot)); g.translate(-J.hip[0], -J.hip[1]);
    if (back) onChest(g, J, () => { g.translate(-18, 74); g.rotate(-.62); g.scale(.9, .9); guitar(g, L); });  // slung over the back
    leg(g, L, J.farLeg, p.ff, .32, J);
    const fk = caos ? 'claw' : f.open ? 'open' : 'fist';
    const fa = arm(g, L, J.farArm, .3, f); hand(g, J.farArm[2], fa, strum ? 'open' : fk, L.skin, .25);
    if (L.tool === 'sticks') stick(g, along(J.farArm[2], fa, 8), fa + 62);
    leg(g, L, J.nearLeg, p.nf, 0, J);
    torso(g, f, L, J);
    if (back)
      onChest(g, J, () => { I.lines(g, null, [[-26, 0, 2, 44, 30, 96]], I.LINE, 9); I.lines(g, null, [[-26, 0, 2, 44, 30, 96]], '#3a3b45', 5.5); });
    head(g, f, L, J);
    if (strum) {  // in the hands: the bridge under the near hand, the neck toward the far one
      const n = J.nearArm[2], h = J.farArm[2], swing = anim.startsWith('swing');
      const o = swing ? mid(n, h, .5) : along(mid(J.hip, J.waist, .7), J.chestAng + 90, 14), a = Math.atan2(h[0] - o[0], h[1] - o[1]) * 180 / Math.PI;
      I.at(g, o, (swing ? p.nb : a) + 180, () => { if (swing) { g.translate(0, -30); g.rotate(Math.PI); g.scale(1.1, 1.1); } guitar(g, L); });
    }
    const na = arm(g, L, J.nearArm, 0, f);
    if (L.tool === 'mic') mic(g, along(J.nearArm[2], na, 10), na + 10);
    if (L.tool === 'light') lamp(g, along(J.nearArm[2], na, 6), na);
    if (L.tool === 'sticks') stick(g, along(J.nearArm[2], na, 8), na + 62);
    hand(g, J.nearArm[2], na, fk, L.skin, 0);
    g.restore();
  }

  // The part of the canvas a pose fills, in pixels: every joint, and room for heads, hair and guitars
  function extent(J, z, scale, px) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of [J.hip, J.neck, ...J.farArm, ...J.nearArm, ...J.farLeg, ...J.nearLeg]) {
      const [x, y] = R.point(J, q); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const pad = 150, at = (v, o) => Math.round(K.clamp(v * z + o * scale, 0, px)), x = at(x0 - pad, OX), y = at(y0 - pad, OY);
    return [x, y, Math.max(1, at(x1 + pad, OX) - x), Math.max(1, at(y1 + pad, OY) - y)];
  }
  // Lit from behind: a band of the stage's colour along the back and the top, and a cold one in front
  let spare = null;
  function band(cv, g, [x, y, w, h], color, dx, dy, a) {
    spare ||= K.canvas(cv.width, cv.height);
    if (spare.width !== cv.width) spare.width = spare.height = cv.width;
    const q = spare.getContext('2d'), copy = (px, py) => q.drawImage(cv, x, y, w, h, x + px, y + py, w, h);
    q.globalCompositeOperation = 'source-over'; q.clearRect(x, y, w, h); copy(0, 0);
    q.globalCompositeOperation = 'source-atop'; q.fillStyle = color; q.fillRect(x, y, w, h);
    q.globalCompositeOperation = 'destination-out'; copy(dx, dy);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.drawImage(spare, x, y, w, h, x, y, w, h); g.restore();
  }

  // Draws a fighter on their canvas. light: the stage's { rim, shade } · scale: pixels per unit
  R.paint = (f, light, scale) => {
    const px = Math.round(SIZE * scale);
    f.cv ||= K.canvas(px, px);
    if (f.cv.width !== px) { f.cv.width = f.cv.height = px; }
    const g = f.cv.getContext('2d'), z = (f.def.size || 1) * scale;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px);
    g.setTransform(z, 0, 0, z, OX * scale, OY * scale);
    chains(g, f, true); body(g, f); chains(g, f, false);
    const part = extent(f.J, z, scale, px);
    band(f.cv, g, part, light.rim, 3.4 * scale, 2.4 * scale, .9);
    if (K.options.effects) band(f.cv, g, part, '#dfe8ff', -2.4 * scale, 2 * scale, .28);
    g.save(); g.setTransform(scale, 0, 0, scale, 0, 0); g.globalCompositeOperation = 'source-atop';
    const d = g.createLinearGradient(0, OY - 260, 0, OY);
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
    m.clock++; K.motion.follow(m.now, K.motion.at(m.anim, m.clock), speed); m.J = R.solve(m.now); R.swing(m, 0, 0); return m;
  };
})();
