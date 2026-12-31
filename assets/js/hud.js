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

// Kombat of Chaos: lettering, and everything drawn over a fight: life, the Chaos meter, the
// clock, rounds, chains of blows, the announcer's words and the cut-in of a Caos Total.
(() => {
  'use strict';
  const K = window.Kombat, I = K.ink, { W, H, clamp } = K, U = K.ui = {};
  const TITLE = '"New Rocker", "Barlow Condensed", serif', BOLD = '"Barlow Condensed", "Arial Narrow", sans-serif';

  // ── Lettering ─────────────────────────────────────────
  U.font = (size, kind = 'bold') => kind === 'title' ? `400 ${size}px ${TITLE}` : kind === 'plain' ? `700 ${size}px ${BOLD}` : `italic 800 ${size}px ${BOLD}`;
  U.text = (g, str, x, y, size = 24, { color = '#fff', align = 'left', kind = 'bold', line = 0, max, a = 1, upper = true } = {}) => {
    str = String(str ?? ''); if (upper) str = str.toUpperCase();
    g.save(); g.globalAlpha *= a; g.font = U.font(size, kind); g.textAlign = align; g.textBaseline = 'alphabetic';
    if (max) { const w = g.measureText(str).width; if (w > max) g.font = U.font(size * max / w, kind); }
    if (line) { g.lineWidth = line; g.lineJoin = 'round'; g.strokeStyle = '#050307'; g.strokeText(str, x, y); }
    g.fillStyle = color; g.fillText(str, x, y); g.restore();
  };
  // Big burning letters: titles and the announcer
  U.title = (g, str, x, y, size, { color, align = 'center', max = 1180 } = {}) => {
    str = String(str ?? '').toUpperCase();
    g.save();
    g.font = U.font(size, 'title');
    g.textAlign = align; const w = g.measureText(str).width; if (w > max) { size *= max / w; g.font = U.font(size, 'title'); }
    g.lineJoin = 'round';
    g.shadowColor = color || '#ff4a10';
    g.shadowBlur = size * .4; g.strokeStyle = '#080205'; g.lineWidth = size * .2; g.strokeText(str, x, y); g.shadowBlur = 0;
    g.strokeStyle = K.mix(color || '#ff5a1a', '#1a0204', .55); g.lineWidth = size * .09; g.strokeText(str, x, y + size * .025);
    const f = g.createLinearGradient(0, y - size * .78, 0, y + size * .06);
    f.addColorStop(0, '#ffffff');
    f.addColorStop(.42, K.mix(color || '#ffb43a', '#ffffff', .55));
    f.addColorStop(.56, color || '#ff7a1a'); f.addColorStop(1, K.mix(color || '#d4200e', '#1a0204', .3));
    g.fillStyle = f; g.fillText(str, x, y); g.restore();
  };
  // A slanted plate with a cut corner, the frame of every panel
  U.plate = (g, x, y, w, h, { fill = 'rgba(10,6,12,.82)', edge = '#6b2a22', slant = 14, line = 2.5 } = {}) => {
    const p = I.poly([[x + slant, y], [x + w, y], [x + w - slant, y + h], [x, y + h]]);
    g.fillStyle = fill; g.fill(p); if (edge) { g.strokeStyle = edge; g.lineWidth = line; g.stroke(p); } return p;
  };
  // A portrait over its fighter's colour: the model close up. Without it, the painted one, and for Deivid21 his flat head
  const heads = {};
  function drawnHead(def) {
    if (!heads[def.id]) {
      const m = K.rig.model(def, 'idle0');
      for (let i = 0; i < 40; i++) K.rig.step(m, 1);
      K.rig.paint(m, { rim: def.aura, shade: 'rgba(0,0,0,0)' }, 2.4);
      const c = heads[def.id] = K.canvas(420, 420), k = m.cv.width / K.rig.SIZE, n = K.rig.point(m.J, m.J.neck);
      c.getContext('2d').drawImage(m.cv, (K.rig.OX + n[0] - 62) * k, (K.rig.OY + n[1] - 100) * k, 142 * k, 142 * k, 0, 0, 420, 420);
    }
    return heads[def.id];
  }
  U.face = (def, mood) => {
    const near = K.rig.portrait(def, mood);
    if (near) return near; if (def.secret) return drawnHead(def); const im = K.img('fighters/portrait-' + def.id); return K.ready(im) ? im : null;
  };
  U.portrait = (g, def, x, y, size, { flip = false, path, dim = 0, back = true, mood = 0 } = {}) => {
    g.save(); g.clip(path || I.poly([[x, y], [x + size, y], [x + size, y + size], [x, y + size]]));
    if (back) {
      const r = g.createRadialGradient(x + size / 2, y + size * .42, size * .05, x + size / 2, y + size * .5, size * .8);
      r.addColorStop(0, K.mix(def.aura, '#0a0408', .35));
      r.addColorStop(1, '#0a0408'); g.fillStyle = r; g.fillRect(x - size, y - size, size * 3, size * 3);
    }
    const im = U.face(def, mood); if (im) { g.translate(flip ? x + size : x, y); if (flip) g.scale(-1, 1); g.drawImage(im, 0, 0, size, size); }
    g.restore(); if (dim) { g.save(); g.globalAlpha = dim; g.fillStyle = '#050308'; g.fill(path); g.restore(); }
  };

  // ── Over the fight ────────────────────────────────────
  // Everything on the right is the left side mirrored; words are drawn apart so they still read
  const BAR = 124, LONG = 440;
  const BONE = I.poly([[8, 14], [106, 14], [124, 30], [574, 30], [560, 66], [470, 66], [458, 80], [122, 80], [98, 118], [26, 118], [8, 98]]);
  const SPIKES = [[[106, 14], [120, 2], [122, 28]], [[8, 98], [-4, 112], [26, 118]], [[574, 30], [604, 24], [560, 66]], [[300, 30], [309, 18], [318, 30]], [[420, 30], [429, 20], [438, 30]]].map(I.poly);
  function side(g, f, F, t) {
    g.save(); if (f.side) { g.translate(W, 0); g.scale(-1, 1); }
    SPIKES.forEach(s => { g.fillStyle = '#b8b0a4'; g.fill(s); g.strokeStyle = '#08060a'; g.lineWidth = 3; g.stroke(s); });
    g.fillStyle = 'rgba(9,6,11,.9)';
    g.fill(BONE); g.strokeStyle = '#08060a'; g.lineWidth = 7; g.stroke(BONE); g.strokeStyle = '#b8b0a4'; g.lineWidth = 2.6; g.stroke(BONE);
    const hurt = f.stun > 0 || f.state === 'air', low = f.hp < 28;
    const box = I.poly([[16, 22], [102, 22], [116, 40], [92, 110], [30, 110], [16, 92]]);
    U.portrait(g, f.def, 14, 16, 102, { path: box, flip: !!f.side });
    if (hurt) { g.save(); g.globalAlpha = .35; g.fillStyle = '#ff1a10'; g.fill(box); g.restore(); }
    g.strokeStyle = f.def.aura; g.lineWidth = 2.4; g.stroke(box);
    const cell = (x, w, y, h) => I.poly([[x, y], [x + w, y], [x + w - h * .38, y + h], [x, y + h]]);
    g.save(); g.clip(I.poly([[BAR, 36], [BAR + LONG, 36], [BAR + LONG - 9, 60], [BAR - 4, 60]]));
    g.fillStyle = '#2a0a0e'; g.fillRect(BAR - 6, 36, LONG + 8, 24); g.fillStyle = '#ffe9c8'; g.fillRect(BAR - 6, 36, LONG * f.trail / 100 + 4, 24);
    const c = g.createLinearGradient(0, 36, 0, 60), k = low && t % 20 < 10;
    c.addColorStop(0, low ? '#ffb08a' : K.mix(f.def.aura, '#ffffff', .65));
    c.addColorStop(.45, k ? '#ffffff' : low ? '#ff3a20' : f.def.aura);
    c.addColorStop(1, low ? '#7a0a0a' : K.mix(f.def.aura, '#140408', .55)); g.fillStyle = c;
    const w = LONG * f.hp / 100;
    if (f.hp > 0) g.fill(cell(BAR - 6, w + 6, 36, 24)); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(BAR - 6, 38, w, 5);
    g.fillStyle = 'rgba(8,4,8,.55)'; for (let i = 1; i < 10; i++) g.fillRect(BAR + i * LONG / 10, 36, 1.6, 24); g.restore();
    // Rounds won: guitar picks
    for (let i = 0; i < 2; i++) {
      const x = 538 - i * 30, on = f.wins > i, p = I.blob([[x - 12, 74], [x, 71], [x + 12, 74], [x + 7, 88], [x, 97], [x - 7, 88]]);
      g.fillStyle = on ? '#ffc83a' : 'rgba(20,14,20,.85)';
      g.fill(p);
      g.strokeStyle = on ? '#fff0c0' : '#6d655c';
      g.lineWidth = 2; g.stroke(p); if (on) { I.lightOn(g); I.glow(g, x, 82, 26, '#ffb020', .5 + .2 * Math.sin(t / 9)); I.lightOff(g); }
    }
    // The Chaos meter, in three parts
    const my = 678, parts = Math.floor(f.meter / 100), full = parts >= 3;
    if (full) { I.lightOn(g); I.glow(g, 215, my + 10, 230, f.def.aura, .4 + .2 * Math.sin(t / 6), 50); I.lightOff(g); }
    for (let i = 0; i < 3; i++) {
      const x = 84 + i * 100, v = clamp(f.meter / 100 - i, 0, 1), frame = I.poly([[x + 7, my], [x + 101, my], [x + 94, my + 20], [x, my + 20]]);
      g.fillStyle = 'rgba(9,6,11,.9)';
      g.fill(frame);
      if (v > 0) {
        g.save();
        g.clip(frame);
        const m = g.createLinearGradient(0, my, 0, my + 20);
        m.addColorStop(0, '#ffffff');
        m.addColorStop(.4, v >= 1 ? f.def.aura : K.mix(f.def.aura, '#201018', .35));
        m.addColorStop(1, K.mix(f.def.aura, '#140408', .6));
        g.fillStyle = m;
        g.fillRect(x, my, 102 * v, 20);
        if (full) { g.fillStyle = `rgba(255,255,255,${.25 + .25 * Math.sin(t / 4 + i)})`; g.fillRect(x, my, 102, 20); } g.restore();
      }
      g.strokeStyle = v >= 1 ? '#ffffff' : '#8a8178'; g.lineWidth = 2; g.stroke(frame);
    }
    const badge = I.poly([[30, my - 16], [76, my - 16], [88, my + 6], [72, my + 30], [24, my + 30], [16, my + 4]]);
    g.fillStyle = '#0c080e'; g.fill(badge); g.strokeStyle = full ? '#ffffff' : f.def.aura; g.lineWidth = 3; g.stroke(badge);
    g.restore();
    const at = x => f.side ? W - x : x, al = f.side ? 'right' : 'left';
    U.text(g, f.def.name, at(134), 77, 19, { align: al });
    U.text(g, parts, at(52), my + 19, 34, { align: 'center', color: full ? '#fff' : f.def.aura });
    U.text(g, full ? K.tx('super_ready') : K.tx('chaos'), at(96), my - 7, 16, { align: al, color: full ? (t % 24 < 14 ? '#ffffff' : f.def.aura) : '#b8b0a4', line: 4 });
    // Blows in a row, on the side of the one who gives them
    const o = f === F.a ? F.b : F.a, y = 250;
    if (o.taken > 1 && o.showT > 0) {
      const k2 = K.out((86 - o.showT) / 8), x = at(46 - (1 - k2) * 60);
      U.text(g, o.taken, x, y, 92, { align: al, color: f.def.aura, line: 12 });
      const n = String(o.taken).length * 50 + 12;
      U.text(g, K.tx('hits'), f.side ? x - n : x + n, y - 26, 32, { align: al, line: 8 });
      U.text(g, Math.round(o.takenDmg) + '% ' + K.tx('damage'), f.side ? x - n : x + n, y + 2, 20, { align: al, color: '#ffd9a0', line: 6 });
    }
    if (f.say) U.text(g, f.say.text, at(46), 306, 30, { align: al, color: '#ffd23a', line: 8, a: Math.min(1, f.say.t / 12) });
    if (F.breakable(f) && !f.cpu) U.text(g, K.tx('break_hint'), at(46), 338, 20, { align: al, color: t % 10 < 6 ? '#ffffff' : '#ff5a3a', line: 6 });
  }
  U.hud = (g, F, t) => {
    if (F.phase === 'final' || F.phase === 'finale') { bars(g, K.out(F.phase === 'final' ? F.pt / 16 : 1)); banner(g, F, t); cutIn(g, F, t); return; }
    if (F.final) bars(g, 1 - K.out(F.pt / 16)); else F.list.forEach(f => side(g, f, F, t));
    if (!F.final) {
      const hex = I.poly([[W / 2 - 42, 12], [W / 2 + 42, 12], [W / 2 + 56, 46], [W / 2 + 30, 92], [W / 2, 104], [W / 2 - 30, 92], [W / 2 - 56, 46]]);
      g.fillStyle = 'rgba(9,6,11,.94)';
      g.fill(hex);
      g.strokeStyle = '#08060a';
      g.lineWidth = 7; g.stroke(hex); g.strokeStyle = F.time <= 10 && F.mode !== 'training' ? '#ff3a20' : '#b8b0a4'; g.lineWidth = 2.6; g.stroke(hex);
      U.text(g, F.mode === 'training' ? '∞' : String(F.time).padStart(2, '0'), W / 2 - 2, 72, 58, { align: 'center', color: F.time <= 10 && t % 30 < 15 ? '#ff5a3a' : '#fff' });
    }
    if (F.mode === 'training') {
      U.plate(g, W / 2 - 150, 112, 300, 48);
      U.text(g, K.tx('training'), W / 2, 131, 17, { align: 'center', color: '#ffb43a' });
      U.text(g, `${K.tx('best')}: ${F.best} ${K.tx('hits')} · ${Math.round(F.bestDmg)}%`, W / 2, 152, 17, { align: 'center' });
    }
    banner(g, F, t); cutIn(g, F, t);
  };
  const bars = (g, k) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, 74 * k); g.fillRect(0, H - 74 * k, W, 74 * k + 1); };
  function banner(g, F, t) {
    const b = F.banner;
    if (b) {
      const k = K.out(b.t / 9), out = clamp((b.life - b.t) / 10, 0, 1), size = 118 * (2.1 - 1.1 * k);
      g.save(); g.globalAlpha = Math.min(k * 1.4, out);
      g.fillStyle = 'rgba(5,2,6,.62)'; g.fill(I.poly([[-10, 300 - 70 * k], [W + 10, 268 - 70 * k], [W + 10, 330 + 70 * k], [-10, 352 + 70 * k]]));
      U.title(g, b.text, W / 2, 356, size, { color: b.color || undefined });
      if (b.small) U.text(g, b.small, W / 2, 246, 34, { align: 'center', line: 8 }); g.restore();
    }
    if (F.phase === 'finish' && !b) {
      const w = F.a.state === 'dizzy' ? F.b : F.a;
      if (!w.cpu && t % 40 < 30) U.text(g, K.tx('finisher_hint'), W / 2, 200, 34, { align: 'center', color: '#ffd23a', line: 9 });
    }
    if (F.phase === 'ko' && F.pt > 70 && F.winner && !b) {
      U.title(g, F.winner.def.name, W / 2, 230, 84, { color: F.winner.def.aura });
      U.text(g, K.tx('wins'), W / 2, 276, 38, { align: 'center', line: 9 });
    }
  }
  // A Caos Total or a Caos Final begins: the fighter's face tears across the picture
  function cutIn(g, F, t) {
    const s = F.superFlash; if (!s) return;
    const k = K.out(s.t / 10), out = K.ease((s.t - 40) / 9), d = s.f.side ? -1 : 1, h = 250 * k * (1 - out), y = 330, c = s.f.def.aura;
    if (h < 2) return;
    const p = I.poly([[-20, y - h * .5 - 34 * d], [W + 20, y - h * .5 + 34 * d], [W + 20, y + h * .5 + 34 * d], [-20, y + h * .5 - 34 * d]]);
    g.save();
    g.clip(p);
    const b = g.createLinearGradient(d > 0 ? 0 : W, 0, d > 0 ? W : 0, 0);
    b.addColorStop(0, K.mix(c, '#0a0408', .25)); b.addColorStop(1, '#0a0408'); g.fillStyle = b; g.fillRect(-20, 0, W + 40, H);
    I.lightOn(g);
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = .1 + (i % 4) * .07;
      g.fillStyle = i % 3 ? c : '#ffffff';
      const yy = y - 150 + (i * 47) % 300, w = 260 + (i * 91) % 420;
      g.fillRect(((i * 211 - t * 46 * d) % (W + w) + W + w) % (W + w) - w, yy, w, 2 + i % 4);
    }
    I.lightOff(g);
    const z = 470, x = (d > 0 ? 60 : W - 60 - z) + (1 - k) * -300 * d + s.t * 1.4 * d;
    U.portrait(g, s.f.def, x, y - z * (K.rig.portrait(s.f.def, 1) ? K.rig.EYES : s.f.def.eyes), z, { back: false, flip: d < 0, mood: 1 });
    g.restore();
    g.save();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 5;
    g.stroke(p);
    g.restore();
    if (h > 120) {
      const nx = d > 0 ? 850 : 430;
      U.text(g, F.phase === 'final' ? K.tx('finisher') : K.tx('super'), nx, y - 34, 30, { align: 'center', color: '#ffffff', line: 6 });
      U.title(g, K.tx(`moves.${s.f.def.id}.${F.phase === 'final' ? 3 : 2}`), nx, y + 42, 74, { color: c, max: 620 });
    }
  }
})();
