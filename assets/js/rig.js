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

// Kombat of Chaos: the fighters, put together. The body comes from body.js, in three dimensions;
// here it gets its real head (assets/img/fighters/), its instrument, and hair and cords that
// swing on their own. Without WebGL 2 the whole of it is drawn flat, from one skeleton dressed
// with ink and painted light. Each fighter is drawn on their own small canvas,
// facing right, then lit from behind with the stage's colour and copied to the picture.
(() => {
  'use strict';
  const K = window.Kombat, I = K.ink, { mix } = K, { along, mid } = I;
  const R = K.rig = {};
  const SIZE = 740, OX = 370, OY = 640;                 // a fighter's canvas and where their feet stand in it
  const BONE = { thigh: 86, shin: 85, low: 54, high: 70, arm: 66, fore: 59, sole: 22 };
  R.SIZE = SIZE; R.OX = OX; R.OY = OY;

  // ── The skeleton ──────────────────────────────────────
  // Joints from a pose, in the fighter's own space: feet at 0,0, y down, facing right
  R.solve = (p, def, f) => {
    if (f) p = { ...p, mood: mood(f) };
    const M = def && K.body?.model(def.id); if (M) return whole(p, M);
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
  // The same, from the model in three dimensions: its joints as they are seen, for all that is drawn flat around it
  function whole(p, M) {
    const U = K.body.U, b = K.body.pose(p, M.joints, p.mood), T = b.T, low = s => {
      const t = T['foot' + s], d = M.joints['toe' + s].map((v, i) => v - t.o[i]), sole = M.floor - M.joints['ankle' + s][1];
      return Math.min(...[[-.045, sole], [d[2] + .075, sole]].map(([z, y]) => t.at[1] + t.R[4] * y + t.R[5] * z));
    };
    const h = K.lerp(-Math.min(low('R'), low('L')) * U, p.h * 1.08, p.g), at = v => [p.x + v[0] * U, -h - v[1] * U];
    const limb = (...l) => l.map(n => at(T[n].at)), H = T.neck, top = M.joints.head.map((v, i) => v - H.o[i]);
    return { p, solid: b, hip: at([0, 0, 0]), waist: at(T.chest.at), neck: at(T.neck.at), skull: at(H.at.map((v, i) => v + H.R[i * 3] * top[0] + H.R[i * 3 + 1] * top[1] + H.R[i * 3 + 2] * top[2])),
      chestAng: -(p.lean + p.chest), lowAng: -p.lean, headAng: -(p.lean + p.chest) * .55 - p.head,
      farArm: limb('arm2L', 'fore1L', 'handL'), nearArm: limb('arm2R', 'fore1R', 'handR'), farLeg: limb('thigh2L', 'shinL', 'footL'), nearLeg: limb('thigh2R', 'shinR', 'footR') };
  }
  // A joint, with the whole body's turn applied
  R.point = (J, q) => {
    const a = I.rad(J.p.rot), dx = q[0] - J.hip[0], dy = q[1] - J.hip[1];
    return [J.hip[0] + dx * Math.cos(a) - dy * Math.sin(a), J.hip[1] + dx * Math.sin(a) + dy * Math.cos(a)];
  };

  // ── Hands and shoes ───────────────────────────────────
  function hand(g, p, ang, kind, skin, far) {
    const c = far ? mix(skin, '#050409', far) : skin, dark = mix(c, '#1a0a08', .55);
    I.at(g, p, ang, () => {
      if (kind !== 'claw') g.scale(1.16, 1.16);
      if (kind === 'claw') {
        I.paint(g, I.blob([[-11, -6], [11, -6], [14, 12], [-13, 12]]), c, { line: 4 });
        for (let i = -1; i <= 2; i++)
          I.paint(g, I.poly([[i * 8 - 8, 9], [i * 8, 8], [i * 10 + 1, 42 - Math.abs(i) * 4], [i * 9 - 5, 24]]), '#cfc6ae', { line: 3 });
        return;
      }
      if (kind === 'open') {
        I.paint(g, I.blob([[-9, -5], [10, -5], [13, 14], [-10, 15]]), c, { line: 4, skin: true });
        for (let i = 0; i < 4; i++) I.paint(g, I.tube([[-8 + i * 6, 12], [-10 + i * 7.4, 30 - Math.abs(i - 1.5) * 3]], [3.8, 3]), c, { line: 3 });
        I.paint(g, I.tube([[10, 2], [21, 14]], [4.4, 3.2]), c, { line: 3 });
        return;
      }
      I.paint(g, I.blob([[-11, -4], [8, -7], [14, 4], [13, 18], [3, 24], [-9, 21], [-13, 9]]), c, { line: 4, skin: true, soft: .7 });
      I.lines(g, null, [[-5, 22, -5, 16, -4, 12], [1, 23, 1, 17, 2, 13], [7, 21, 7, 16, 7, 12]], dark, 2);
      I.paint(g, I.tube([[11, 0], [9, 10], [0, 12]], [4.6, 4.6, 3.6]), c, { line: 2.4 });
    });
  }
  function shoe(g, p, ang, L, far) {
    const c = far ? mix(L.shoes, '#050409', far) : L.shoes, sole = far ? mix(L.sole, '#050409', far) : L.sole;
    I.at(g, p, -ang, () => {
      g.scale(1.14, 1.1);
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
  const angle = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI;
  // The trunk's outline, with the slope of the shoulders, the chest and the waist. b: how broad ·
  // drop: how far the garment falls below the hips · flare: how much it opens there
  function trunk(J, b = 1, drop = 16, flare = 0) {
    const at = (o, a, x, y) => along(along(o, a, y), a + 90, x * b), N = J.neck, c = J.chestAng, lo = J.lowAng, low = lo * .55;
    const tw = Math.max(0, J.p.tw), near = Math.min(-36 + 38 * tw - 15, -38), far = Math.max(33 - 24 * tw + 12, 36);
    return I.blob([at(N, c, -12, -12), at(N, c, -26, -3), at(N, c, near + 9, 3), at(N, c, near, 14), at(N, c, near + 4, 40), at(N, c, -41, 60), at(J.waist, lo, -33, -8), at(J.waist, lo, -31, 16), at(J.hip, lo, -34, -6),
      at(J.hip, low, -35 - flare, drop), at(J.hip, low, -35 - flare, drop), at(J.hip, low, 0, drop + 4), at(J.hip, low, 33 + flare, drop), at(J.hip, low, 33 + flare, drop), at(J.hip, lo, 32, -6),
      at(J.waist, lo, 28, 16), at(J.waist, lo, 31, -10), at(N, c, 44, 54), at(N, c, 45, 34), at(N, c, far, 14), at(N, c, far - 8, 4), at(N, c, 24, -2), at(N, c, 12, -12)]);
  }
  // Widths, [under or back, over or front], from the root to the end
  const SLEEVE = [[21, 19], [25, 25], [24, 24], [20, 19], [20, 17], [22, 21], [22, 20], [18, 17], [14, 14]];
  const SKINNED = [[17, 16], [20, 21], [18, 19], [14, 13], [14, 12], [16, 17], [16, 15], [11, 11], [9, 9]];
  const CLAWED = [[26, 24], [28, 29], [23, 24], [17, 16], [17, 15], [22, 21], [20, 19], [15, 15], [13, 13]];
  const TROUSER = [[31, 31], [32, 34], [27, 31], [21, 25], [19, 26], [23, 22], [27, 19], [21, 17], [18, 18]];

  function arm(g, L, A, far, f) {
    const [s, e, h] = A, upA = angle(s, e), loA = angle(e, h), fade = far ? undefined : [mid(s, e, .12), mid(s, e, .62)];
    if (L.top === 'caos') { const p = I.limb(s, e, h, CLAWED); I.paint(g, p, L.topc, { far, fade }); hide(g, p, f.J); return loA; }
    const dark = mix(L.topc, '#040308', .6);
    if (L.top === 'vest' || L.top === 'tee') {  // bare forearms, and a short sleeve
      const p = I.limb(s, e, h, SKINNED, L.build);
      I.paint(g, p, L.skin, { far, skin: true });
      I.lines(g, p, [[...along(mid(s, e, .7), upA - 90, 9), ...mid(s, e, .92), ...along(mid(e, h, .1), loA + 90, 6)], [...mid(e, h, .14), ...along(mid(e, h, .42), loA + 90, 7), ...mid(e, h, .78)], [...along(mid(e, h, .3), loA - 90, 9), ...along(mid(e, h, .5), loA - 90, 7), ...along(mid(e, h, .74), loA - 90, 4)]], mix(L.skin, '#3a1410', .5), 2);
      const sl = I.tube([along(s, upA + 180, 5), mid(s, e, .22), mid(s, e, .5), mid(s, e, .68)], [[21, 19], [25, 25], [25, 25], [24, 24]].map(w => w.map(v => v * L.build)), .5);
      I.paint(g, sl, L.topc, { far, fade }); I.weave(g, sl, 'shell', s, upA, [-28, -14, 56, 70], [0, 40, 128, 150], .6);
      const hand = mid(e, h, .82);
      if (L.watch && !far)
        I.at(g, hand, loA, () => {
          I.paint(g, I.poly([[-12, -5], [12, -5], [12, 6], [-12, 6]]), '#17181e', { line: 3 }); g.fillStyle = '#7fd0ff'; g.fillRect(-4, -3, 9, 7);
        });
      if (L.top === 'tee') I.at(g, hand, loA, () => I.paint(g, I.poly([[-12, -5], [12, -5], [11, 5], [-11, 5]]), '#141a18', { line: 2.6 }));
      return loA;
    }
    const p = I.limb(s, e, h, SLEEVE, L.build), [cloth, cut] = L.top === 'jacket' ? ['nylon', 224] : ['shell', 192], a = L.top === 'jacket' ? .82 : L.top === 'hood' ? .85 : .6;
    I.paint(g, p, L.topc, { far, fade });
    I.weave(g, p, cloth, s, upA, [-29, -26, 58, BONE.arm + 46], [4, 0, 120, cut], a);
    I.weave(g, p, cloth, e, loA, [-27, -14, 54, BONE.fore + 30], [4, cut, 120, 384 - cut], a);
    I.lines(g, p, [[...along(e, upA - 90, 17), ...along(e, upA - 90, 6), ...along(mid(e, h, .1), loA + 90, 4)], [...along(mid(s, e, .86), upA - 90, 18), ...along(mid(s, e, .92), upA - 90, 8), ...along(e, upA + 90, 2)]], dark, 2.4);
    I.at(g, mid(e, h, .95), loA, () => I.paint(g, I.poly([[-15, -6], [15, -6], [13.5, 6], [-13.5, 6]]), mix(L.topc, '#040308', .3), { line: 3.4, far }));
    return loA;
  }
  function leg(g, L, A, foot, far, J) {
    const [h, k, a] = A, caos = L.top === 'caos', an = angle(h, k), bn = angle(k, a);
    shoe(g, a, foot, L, far);
    if (caos)
      for (let i = 0; i < 3; i++)
        I.at(g, a, -foot, () => I.paint(g, I.poly([[22 + i * 9, 6], [31 + i * 9, 8], [42 + i * 10, 23], [27 + i * 9, 21]]), '#cfc6ae', { line: 2.6 }));
    const p = I.limb(h, k, a, TROUSER, caos ? 1 : L.build);
    I.paint(g, p, L.pants, { far });
    if (caos) { hide(g, p, J); return; }
    const dark = mix(L.pants, '#040308', .62);
    I.weave(g, p, 'denim', h, an, [-36, -18, 72, BONE.thigh + 38], [2, 0, 124, 224], .85);
    I.weave(g, p, 'denim', k, bn, [-30, -16, 60, BONE.shin + 34], [2, 224, 124, 190], .85);
    // The knee, and the cloth gathered over the shoe
    I.lines(g, p, [[...along(mid(h, k, .93), an + 90, 25), ...along(k, an + 90, 10), ...along(mid(k, a, .08), bn - 90, 4)], [...along(k, an - 90, 19), ...along(k, an - 90, 6), ...along(mid(k, a, .06), bn + 90, 8)], [...along(mid(k, a, .16), bn - 90, 20), ...along(mid(k, a, .13), bn - 90, 8), ...along(mid(k, a, .2), bn + 90, 6)],
      [...along(mid(k, a, .8), bn - 90, 20), ...mid(k, a, .87), ...along(mid(k, a, .82), bn + 90, 17)], [...along(mid(k, a, .9), bn - 90, 19), ...mid(k, a, .98), ...along(mid(k, a, .93), bn + 90, 17)]], dark, 2.4);
    if (L.cargo)
      I.at(g, mid(h, k, .64), an, () => {
        const pocket = I.poly([[-18, -15], [12, -14], [13, 15], [-17, 16]]);
        I.paint(g, pocket, mix(L.pants, '#ffffff', .04), { line: 2.8, far, soft: .6 }); I.lines(g, null, [[-18, -5, -2, -2, 12, -4]], dark, 2.4);
      });
  }

  // What is printed on a shirt, or a small mark
  function print(g, f, L) {
    const c = L.printc, im = L.print === 'photo' ? K.img('fighters/print-' + f.def.id) : null;
    if (im) { if (K.ready(im)) { g.save(); g.globalAlpha = .92; g.drawImage(im, ...L.at); g.restore(); } return; }
    if (L.print === 'mark')
      I.lines(g, null, [[4, 30, 9, 40, 13, 42], [24, 28, 19, 40, 13, 42], [13, 42, 12, 50, 14, 56], [7, 44, 13, 52, 19, 43]], c, 2.6);
    if (L.print === 'd21') {
      g.save();
      g.shadowColor = c;
      g.shadowBlur = 14;
      g.fillStyle = c;
      g.font = 'italic 800 32px "Barlow Condensed", sans-serif';
      g.textAlign = 'center'; g.fillText('21', 3, 60); g.fillRect(-14, 67, 34, 3); g.restore();
    }
  }
  // The folds of a jacket's body: the photo's zip lands on the drawn one, and its other half is mirrored
  function folds(g, path, J, a, b = 1) {
    I.weave(g, path, 'body', J.neck, J.chestAng, [-52 * b, -8, 62 * b, 168], [0, 0, 148, 256], a);
    I.weave(g, path, 'body', J.neck, J.chestAng, [52 * b, -8, -43 * b, 168], [40, 0, 108, 256], a);
  }
  const inside = (g, path, draw) => { g.save(); g.clip(path); draw(); g.restore(); };

  function torso(g, f, L, J) {
    const b = L.build, dark = mix(L.topc, '#040308', .6);
    switch (L.top) {
      case 'jacket': case 'hood': {  // closed, with a zip and pockets
        const T = trunk(J, b, 30, 2); I.paint(g, T, L.topc); folds(g, T, J, .85, b);
        inside(g, T, () => {
          I.at(g, J.hip, J.lowAng * .55, () => I.lines(g, null, [[-50, 21, 0, 27, 50, 21]], dark, 3));
          onChest(g, J, () => {
            I.lines(g, null, [[9, -4, 12, 60, 9, 170]], '#0a0910', 5.5);
            I.lines(g, null, [[9, -4, 12, 60, 9, 170]], L.trim, 1.8);
            I.lines(g, null, [[24, 88, 30, 100, 28, 118], [-24, 90, -21, 104, -25, 118]], dark, 4);
          });
        });
        break;
      }
      case 'hoodie': {  // a front pocket, a ribbed waist and a mark
        const T = trunk(J, b, 22, -1); I.paint(g, T, L.topc); folds(g, T, J, .6, b);
        inside(g, T, () => {
          onChest(g, J, () => {
            I.lines(g, null, [[-24, 128, -17, 98, -9, 93], [-9, 93, 8, 91, 22, 93], [22, 93, 28, 104, 32, 126]], dark, 3.2); print(g, f, L);
          });
          I.at(g, J.hip, J.lowAng * .55, () => {
            I.paint(g, I.poly([[-60, 9], [60, 9], [60, 40], [-60, 40]]), mix(L.topc, '#040308', .22), { line: 3.4 });
            I.lines(g, null, Array.from({ length: 13 }, (_, i) => [-48 + i * 8, 11, -48 + i * 8, 18, -48 + i * 8, 26]), dark, 1.6);
          });
        });
        break;
      }
      case 'open': case 'vest': {  // open over a printed shirt
        const vest = L.top === 'vest', T = trunk(J, b * (vest ? 1.05 : 1), vest ? 18 : 24, vest ? 0 : 2), coat = vest ? L.vest : L.topc, edge = mix(coat, '#040308', .6);
        I.paint(g, T, vest ? L.topc : L.inner);
        inside(g, T, () => {
          onChest(g, J, () => {
            I.lines(g, null, [[-10, 104, 0, 112, 20, 106], [-6, 124, 4, 130, 18, 124], [14, 88, 8, 98, 2, 100]], mix(vest ? L.topc : L.inner, '#040308', .5), 2.4);
            print(g, f, L);
          });
          const l = [[-80, -30], [-10, -10], [-15, 40], [-19, 90], [-19, 180], [-80, 180]], r = [[20, -10], [80, -30], [80, 180], [29, 180], [27, 90], [24, 40]];
          onChest(g, J, () => [l, r].forEach(q => I.paint(g, I.blob(q), coat, { line: 4 })));
          const side = q => {
            const p = new Path2D(), m = new DOMMatrix().translate(...J.neck).rotate(-J.chestAng); p.addPath(I.blob(q), m); return p;
          };
          if (vest) {
            I.weave(g, side(l), 'vest', J.neck, J.chestAng, [-60, -10, 48, 166], [0, 0, 128, 256], 1);
            I.weave(g, side(r), 'vest', J.neck, J.chestAng, [62, -10, -42, 166], [0, 0, 128, 256], 1);
            onChest(g, J, () => [[l, 1], [r, -1]].forEach(([q, d]) => {  // the quilting: a dark seam, and light on the roll under it
              const rows = Array.from({ length: 9 }, (_, i) => 12 + i * 18);
              I.lines(g, I.blob(q), rows.map(y => [-80, y - 6 * d, 0, y + 6, 80, y + 6 * d]), edge, 4);
              I.lines(g, I.blob(q), rows.map(y => [-80, y - 6 * d + 5, 0, y + 11, 80, y + 6 * d + 5]), mix(coat, '#ffffff', .24), 2);
            }));
          }
          else {
            I.weave(g, side(l), 'body', J.neck, J.chestAng, [-54, -8, 44, 168], [0, 0, 120, 256], .65);
            I.weave(g, side(r), 'body', J.neck, J.chestAng, [56, -8, -36, 168], [20, 0, 110, 256], .65);
          }
          onChest(g, J, () => I.lines(g, null, [[-13, 6, -17, 70, -18, 170], [22, 6, 26, 70, 28, 170]], vest ? edge : '#9298a6', 1.8));
        });
        break;
      }
      case 'tee': {  // the crew's shirt, their pass, and a belt with tools
        const T = trunk(J, b, 10); I.paint(g, T, L.topc); folds(g, T, J, .5, b);
        inside(g, T, () => onChest(g, J, () => {
          print(g, f, L); I.lines(g, null, [[-12, -4, -3, 40, 4, 80], [18, -4, 12, 40, 4, 80]], '#0c1210', 3.4);
          I.paint(g, I.poly([[-6, 78], [14, 78], [14, 106], [-6, 106]]), '#dfe9e4', { line: 3 }); g.fillStyle = L.trim; g.fillRect(-4, 81, 16, 7);
        }));
        I.at(g, along(J.hip, J.lowAng, 2), J.lowAng, () => {
          I.paint(g, I.poly([[-34, -6], [33, -6], [33, 7], [-34, 7]]), '#15181a', { line: 3 });
          I.paint(g, I.blob([[-32, 2], [-12, 2], [-12, 25], [-32, 25]]), '#2a2f31', { line: 3 }); g.fillStyle = L.trim; g.fillRect(-3, -5, 11, 11);
        });
        break;
      }
      case 'caos': {
        const T = trunk(J, 1.14, 26, 4); I.paint(g, T, L.topc); hide(g, T, J);
        inside(g, T, () => onChest(g, J, () => {  // lava behind the ribs
          g.shadowColor = L.trim; g.shadowBlur = 16; g.globalAlpha = .75 + .25 * Math.sin((f.clock || 0) / 9);
          I.lines(g, null, [[4, 20, 7, 60, 2, 112], [4, 34, 22, 30, 32, 42], [4, 34, -16, 30, -30, 44], [5, 54, 24, 52, 31, 64], [5, 54, -16, 52, -30, 66], [4, 74, 20, 74, 28, 84], [4, 74, -12, 74, -26, 86]], L.trim, 4.4);
          I.lines(g, null, [[4, 20, 7, 60, 2, 112]], '#ffe0a0', 1.8);
        }));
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
    if (!['hood', 'hoodie', 'caos'].includes(L.top))  // the neck, out of the shoulders
      I.paint(g, I.tube([along(J.neck, J.chestAng, 14), J.neck, along(J.neck, J.headAng + 180, 22)], [21, 16, 15], .2), mix(L.skin, '#1a0806', .28), { line: 3.6 });
    I.at(g, along(J.neck, J.chestAng, H.dy ?? -2), J.headAng - H.tilt, () => {
      if (f.def.secret) { crewHead(g, L, f.clock); return; }
      if (!K.ready(im)) return;
      g.scale(H.s, H.s); g.drawImage(im, -H.x, -H.y);
      if (f.def.boss) {
        embers(g, H);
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
    christian: [{ on: 'head', at: [-24, -62], n: 4, len: 13, w: 6, color: '#1d1514', back: true }],
    daniel: [[-20, 6, 5, '#3d2619'], [-15, 9, 6, '#4a2f20'], [-9, 13, 5, '#5b3a27'], [19, 12, 5, '#4a2f20'], [25, 9, 6, '#5b3a27'], [30, 6, 4, '#3d2619']].map(([x, y, n, color]) => ({ on: 'chest', at: [x, y], n, len: 12, w: 5, color, curl: true })),
    eduardo: [{ on: 'chest', at: [-2, 22], n: 3, len: 12, w: 2, color: '#b9bfcc' }, { on: 'chest', at: [16, 20], n: 3, len: 13, w: 2, color: '#b9bfcc' }],
    caos: [{ on: 'chest', at: [-34, 4], n: 6, len: 20, w: 8, color: '#3c3626', back: true }, { on: 'chest', at: [-24, -2], n: 6, len: 23, w: 9, color: '#4a4430', back: true }, { on: 'chest', at: [30, 8], n: 5, len: 18, w: 7, color: '#3c3626', back: true }, ...[-30, -22, -13, -4, 6, 15, 24].map((x, i) => ({ on: 'hip', at: [x, 2 + (i % 3) * 3], n: 5, len: [13, 18, 14, 21, 16, 19, 13][i], w: 6.5, color: i % 2 ? '#5a523c' : '#3c3626', curl: true }))],
  };
  const anchor = (J, c) => {
    const [o, a] = c.on === 'head' ? [J.skull ? along(along(J.skull, J.headAng, 36), J.headAng + 90, 5) : along(J.neck, J.chestAng, 6), J.headAng] : c.on === 'hip' ? [J.hip, J.lowAng] : [J.neck, J.chestAng];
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
        q.x += vx - Math.max(-.9, Math.min(.9, dx * .4)); q.y += vy + 1.5 - Math.max(-3, Math.min(3, dy * .4));
      });
      for (let r = 0; r < 3; r++) for (let k = 1; k <= c.n; k++) {
        const p = ch[k - 1], q = ch[k], ex = q.x - p.x, ey = q.y - p.y, d = Math.hypot(ex, ey) || 1, m = (d - c.len) / d;
        if (k === 1) { q.x -= ex * m; q.y -= ey * m; } else { p.x += ex * m * .4; p.y += ey * m * .4; q.x -= ex * m * .6; q.y -= ey * m * .6; }
      }
      // On their feet, nothing hangs further than some 30 degrees from straight down
      if (Math.abs(f.J.chestAng) < 60) for (let k = 1; k <= c.n; k++) {
        const p = ch[k - 1], q = ch[k], far = c.len * .5, ex = Math.max(-far, Math.min(far, q.x - p.x));
        q.x = p.x + ex; q.y = p.y + Math.sqrt(c.len * c.len - ex * ex);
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
      onChest(g, J, () => { I.lines(g, null, [[-30, 2, 4, 46, 40, 118]], I.LINE, 10); I.lines(g, null, [[-30, 2, 4, 46, 40, 118]], '#4a3a30', 6); });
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

  // ── The fighter in three dimensions ───────────────────
  // What is printed, zipped or sewn on their chest, painted once and laid over the model from the front: the
  // coat's half of the picture, then the shirt's. Its box: x, y, width and height in metres, from the hips
  const BOX = [-.26, -.16, .52, .78], CAP = [-.13, .26, .39], prints = {};
  function printed(def, M) {
    if (prints[def.id]) return prints[def.id];
    const L = def.look, cv = K.canvas(1920, 960), g = cv.getContext('2d'), k = 640 / BOX[2], ink = '#0a0910';
    if (def.boss) {
      const im = K.img('fighters/skin-caos');
      if (!K.ready(im)) return { cv: K.canvas(1, 1), box: BOX };
      const c = K.canvas(512, 512);
      c.getContext('2d').drawImage(im, im.width * .1, im.height * .1, im.width * .8, im.height * .8, 0, 0, 512, 512);
      return prints[def.id] = { cv: c, box: BOX };
    }
    const page = (n, draw) => {
      g.save();
      g.beginPath();
      g.rect(n * 640, 0, 640, 960);
      g.clip(); g.setTransform(k, 0, 0, -k, n * 640 - BOX[0] * k, (BOX[1] + BOX[3]) * k); g.lineCap = g.lineJoin = 'round'; draw(); g.restore();
    };
    const line = (c, w, ...pts) => {
      g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
    };
    const picture = (x, y, w, h, a = 1) => {
      const im = K.img('fighters/print-' + def.id);
      if (K.ready(im)) { g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(1, -1); g.drawImage(im, 0, 0, w, h); g.restore(); }
    };
    const both = draw => { for (const s of [-1, 1]) draw(s); };
    page(0, () => {
      if (L.top === 'jacket' || L.top === 'hood') {
        line(ink, .017, [0, .62], [0, -.16]); line(L.trim, .0055, [0, .62], [0, -.16]);
        both(s => { line(ink, .008, [s * .115, .17], [s * .15, .02]); line(mix(L.topc, '#ffffff', .2), .003, [s * .122, .17], [s * .157, .02]); });
        if (L.top === 'hood') line(ink, .004, [-.26, .40], [.26, .40]);
      }
      if (L.top === 'hoodie') {
        line(ink, .0045, [0, .62], [0, .55]);
        for (const s of [-1, 1]) line(ink, .0055, [s * .118, -.06], [s * .108, .03], [s * .062, .105]);   // the pocket
        line(ink, .0055, [-.062, .105], [.062, .105]);
        line(L.printc, .008, [-.052, .47], [-.02, .40], [0, .345]);
        line(L.printc, .008, [.052, .47], [.02, .40], [0, .345]);
        line(L.printc, .007, [0, .345], [-.004, .27]); line(L.printc, .006, [-.03, .335], [0, .30], [.03, .335]);
      }
      if (L.top === 'tee') {                            // the band's logo
        const im = K.img('logo'), w = .29, h = w * im.height / im.width;
        if (K.ready(im)) { g.save(); g.globalAlpha = .9; g.translate(-w / 2, .47); g.scale(1, -1); g.drawImage(im, 0, 0, w, h); g.restore(); }
      }
    });
    page(1, () => {
      if (def.id === 'christian') picture(-.075, .42, .15, .17, .9);
      if (def.id === 'nikolas') picture(-.085, .50, .17, .43);
    });
    const cap = [CAP[0], (M?.face?.eye[1] || 0) + .06, CAP[1], CAP[2]];
    if (L.capText) {                                      // sewn on the front of the cap
      g.fillStyle = '#ececef'; g.font = '400 250px "New Rocker", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.save(); g.translate(1600, 960 * (1 - .078 / CAP[2])); g.scale(.82, .95); g.fillText(L.capText, 0, 0); g.restore();
    }
    return prints[def.id] = { cv, box: BOX, cap };
  }
  // The colours of the model's materials, in its order
  const tint = L => {
    const vest = L.top === 'vest', coat = vest ? L.vest : L.topc, dark = mix(coat, '#0a0810', .45);
    return [L.skin, coat, L.pants, L.shoes, L.sole, vest ? L.topc : L.inner || L.topc, dark, mix(coat, '#ffffff', .05), L.topc, '#cfc6ae', '#15181a', L.trim || '#ffffff',
      L.skin, L.hair || '#1c1413', L.cap || '#1d1e25', L.visor || L.cap || '#1d1e25', '#121116', L.rubber || '#1a1718', L.lace || '#d9d4ca', mix(coat, '#0a0810', .08), '#0b080c', L.band || '#a9abb3', '#efe8da', '#4a0d12'];
  };
  // The mood of a face: calm, shouting as it hits, or in pain
  const HURT = ['hurt', 'gut', 'air', 'down', 'dizzy', 'limp', 'splat', 'knees'], CALM = ['idle', 'walk', 'back', 'crouch', 'block', 'cblock', 'jump', 'rise', 'intro', 'run', 'win', 'aim'];
  const mood = f => { const a = (f.anim || 'idle').replace(/\d+$/, ''); return f.mood ?? (HURT.includes(a) ? 2 : CALM.includes(a) ? 0 : 1); };
  function body3(g, f, M, light, scale, box) {
    const L = f.def.look, J = f.J, p = J.p, anim = f.anim || 'idle', z = f.def.size || 1, H = L.solid || L.head;
    const strum = L.tool === 'guitar' && STRUM.includes(anim), back = L.tool === 'guitar' && !strum && !f.noTool, more = K.options.effects ? 1.5 : 1.15;
    const px = Math.min(1500, Math.round(SIZE * scale * more)), k = 2 * K.body.U * z / SIZE, h = -J.hip[1];
    const m = px / g.canvas.width, part = [Math.floor(box[0] * m), Math.floor(box[1] * m), Math.ceil(box[2] * m), Math.ceil(box[3] * m)], [bx, by, bw, bh] = part;
    const cv = K.body.draw(M, J.solid, { px, part, view: [k, k, 2 * (OX + p.x * z) / SIZE - 1, 1 - 2 * (OY - h * z) / SIZE], colors: tint(L), print: printed(f.def, M),
      face: M.face && K.face(f.def.id, M.face, L.skin), mood: p.mood || 0, camo: L.camo, tiled: !!f.def.boss, hold: strum, rim: light.rim, rot: p.rot, unit: px / SIZE,
      hands: f.open ? ['open', 'open'] : strum ? ['fist', 'open'] : ['fist', 'fist'] });
    const tile = i => {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.imageSmoothingQuality = 'high'; g.drawImage(cv, px * i + bx, by, bw, bh, bx / m, by / m, bw / m, bh / m); g.restore();
    };
    const turned = draw => {
      g.save(); g.translate(J.hip[0], J.hip[1]); g.rotate(I.rad(p.rot)); g.translate(-J.hip[0], -J.hip[1]); draw(); g.restore();
    };
    const [, fe, fw] = J.farArm, [, ne, nw] = J.nearArm, fa = angle(fe, fw), na = angle(ne, nw);
    const cords = ['misael', 'eduardo', 'caos'].includes(f.def.id);   // the rest wear their hair in the model
    I.pen = .55; if (cords) chains(g, f, true);
    turned(() => {
      if (back) onChest(g, J, () => { g.translate(-22, 78); g.rotate(-.62); g.scale(1.06, 1.06); guitar(g, L); });
      if (L.tool === 'sticks') stick(g, along(fw, fa, 20), fa + 78);
    });
    tile(0);
    turned(() => {
      if (back)
        onChest(g, J, () => {
g.globalCompositeOperation = 'source-atop';
for (const [c, w] of [[I.LINE, 9.5], ['#5a4433', 6.6]]) I.lines(g, null, [[-24, -4, 14, 44, 46, 132]], c, w);
g.globalCompositeOperation = 'source-over';
        });
      if (!f.def.boss) return;                          // El Caos wears the face of the cover
      const im = K.img('fighters/head-' + f.def.id);
      if (K.ready(im)) I.at(g, J.skull, J.headAng - H.tilt, () => { g.scale(H.s, H.s); g.drawImage(im, -H.x, -H.y); embers(g, H); });
    });
    if (cords) chains(g, f, false);
    turned(() => {
      if (strum) {
        const swing = anim.startsWith('swing'), n = along(nw, na, 18), h2 = along(fw, fa, 16), o = swing ? mid(n, h2, .5) : along(mid(J.hip, J.waist, .9), J.chestAng + 90, 16), a = Math.atan2(h2[0] - o[0], h2[1] - o[1]) * 180 / Math.PI;
        I.at(g, o, (swing ? p.nb : a) + 180, () => { if (swing) { g.translate(0, -112); g.rotate(Math.PI); } g.scale(1.06, 1.06); guitar(g, L); });
      }
      const at = along(nw, na, 20);
      if (L.tool === 'mic') mic(g, at, na + 74);
      if (L.tool === 'light') lamp(g, at, na + 8);
      if (L.tool === 'sticks') stick(g, at, na + 78);
    });
    tile(1); I.pen = 1;
  }
  // Head and shoulders, close up, for the bars, the choosing and the cut-ins. EYES: how far down they are
  const PORTRAIT = 640, SPAN = 158; R.EYES = .43;
  const portraits = {};
  R.portrait = (def, face = 0) => portraits[def.id + face] ||= (() => {
    const M = !def.boss && K.body.model(def.id); if (!M) return null;
    const p = { ...K.motion.at('idle', 0), tw: 0, mood: face }, J = R.solve(p, def), t = J.solid.T.neck, e = M.face.eye, [x, y, z] = [0 - t.o[0], e[1] - t.o[1], .15 - t.o[2]], k = 2 * K.body.U / SPAN;
    const at = i => t.at[i] + t.R[i * 3] * x + t.R[i * 3 + 1] * y + t.R[i * 3 + 2] * z, cx = at(0) - 6 / K.body.U, cy = at(1), L = def.look;
    const cv = K.body.draw(M, J.solid, { px: PORTRAIT, part: [0, 0, PORTRAIT, PORTRAIT], view: [k, k, -cx * k, 1 - 2 * R.EYES - cy * k], colors: tint(L), print: printed(def, M), face: K.face(def.id, M.face, L.skin), mood: face, camo: L.camo, rim: def.aura, unit: PORTRAIT / SPAN, hands: ['fist', 'fist'] });
    const c = K.canvas(PORTRAIT, PORTRAIT); c.getContext('2d').drawImage(cv, 0, 0, PORTRAIT, PORTRAIT, 0, 0, PORTRAIT, PORTRAIT); return c;
  })();
  const embers = (g, H) => {
    g.globalCompositeOperation = 'lighter';
    I.glow(g, 164 - H.x, 312 - H.y, 60, '#ff2a10', .8);
    I.glow(g, 352 - H.x, 302 - H.y, 52, '#ff2a10', .8); I.glow(g, 260 - H.x, 170 - H.y, 120, '#ff5a14', .28);
  };

  // The part of the canvas a pose fills, in pixels: every joint, and room for heads, hair and guitars
  function extent(J, z, scale, px) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of [J.hip, J.neck, ...J.farArm, ...J.nearArm, ...J.farLeg, ...J.nearLeg]) {
      const [x, y] = R.point(J, q); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const pad = J.solid ? 190 : 150, at = (v, o) => Math.round(K.clamp(v * z + o * scale, 0, px)), x = at(x0 - pad, OX), y = at(y0 - pad, OY);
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
    const M = f.J.solid && K.body.model(f.def.id);
    const part = extent(f.J, z, scale, px); if (M) body3(g, f, M, light, scale, part); else { chains(g, f, true); body(g, f); chains(g, f, false); }
    if (!M || f.def.boss) {
      band(f.cv, g, part, light.rim, (M ? 1.9 : 3.4) * scale, (M ? 1.4 : 2.4) * scale, .9);
      if (K.options.effects) band(f.cv, g, part, '#dfe8ff', -2.4 * scale, 2 * scale, .28);
    }
    g.save(); g.setTransform(scale, 0, 0, scale, 0, 0); g.globalCompositeOperation = 'source-atop';
    const d = g.createLinearGradient(0, OY - (M ? 90 : 260), 0, OY + (M ? 90 : 0));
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
