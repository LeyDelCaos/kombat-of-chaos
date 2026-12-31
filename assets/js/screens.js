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

// Kombat of Chaos: every screen around the fights: the title, menus, choosing fighters and
// stages, the ladder of the arcade mode, the options, the pages of help and the endings.
// Each screen has step(), one frame of its life, and draw().
(() => {
  'use strict';
  const K = window.Kombat, N = K.input, U = K.ui, I = K.ink, A = K.audio, F = K.fight, { W, H, tx } = K;
  const G = K.game = { scene: 'loading', t: 0, two: false, picks: [0, 1], stage: 0, ladder: [], rung: 0, mode: 'arcade', continues: 0 };
  const S = K.scenes = {};
  K.install = { can: () => false, ask: () => {}, wanted: false };  // filled in by game.js, like the next one
  K.screen = { can: () => false, on: () => false, turn: () => {} };
  let frame = 0, fade = 0;
  G.go = (name, data) => {
    S[G.scene]?.leave?.(); G.scene = document.body.dataset.scene = name; G.t = 0; fade = 1; N.clear(); S[name].enter?.(data);
  };
  G.leave = () => { A.stop(); location.href = document.body.dataset.home || '/'; };

  // ── Pieces the screens share ──────────────────────────
  const dark = (g, a) => { g.fillStyle = `rgba(6,2,8,${a})`; g.fillRect(0, 0, W, H); };
  const scenery = (g, s, a = .6, drift = 1) => {
    K.drawStage(g, s, Math.sin(frame / 400) * 260 * drift, frame, A.beat()); K.drawAir(g, s, 0, frame, A.beat()); dark(g, a);
  };
  const version = g => U.text(g, 'v' + K.VERSION, W - 24, 700, 18, { align: 'right', color: '#8f8078', line: 4, upper: false });
  const hint = (g, text, y = 694) => U.text(g, text, W / 2, y, 19, { align: 'center', color: '#b9aea4', line: 5 });
  // A list of choices, for keys, pads and taps. items: { label, act, value, turn(±1), off }
  function List(make, { x = W / 2, y = 330, gap = 58, w = 470, size = 34 } = {}) {
    const L = { at: 0, items: [] };
    L.step = () => {
      L.items = make(); const n = L.items.length; L.at = Math.min(L.at, n - 1);
      if (N.any('down')) { L.at = (L.at + 1) % n; A.play('move'); } if (N.any('up')) { L.at = (L.at + n - 1) % n; A.play('move'); }
      let go = N.ok();
      L.items.forEach((it, i) => {
        if (N.tapIn(x - w / 2, y + i * gap - 38, w, gap - 4)) {
          L.at = i; if (it.turn) { it.turn(N.tap.x < x + w * .25 ? -1 : 1); A.play('move'); } else go = true; N.tap = null;
        }
      });
      const it = L.items[L.at], turn = N.any('right') ? 1 : N.any('left') ? -1 : 0;
      if (it.turn && (turn || go)) { it.turn(turn || 1); A.play('move'); } else if (go && it.act) { A.play('select'); it.act(); }
    };
    L.draw = g => (L.items.length ? L.items : make()).forEach((it, i) => {
      const on = i === L.at, yy = y + i * gap;
      U.plate(g, x - w / 2 + (on ? 0 : 14), yy - 37, w - (on ? 0 : 28), gap - 8, { fill: on ? 'rgba(150,20,14,.9)' : 'rgba(12,7,14,.78)', edge: on ? '#ffb46a' : '#4a2a2c' });
      if (it.value !== undefined) {
        U.text(g, it.label, x - w / 2 + 40, yy - 2, size * .82, { color: on ? '#fff' : '#cfc4ba', max: w * .5 });
        U.text(g, `‹ ${it.value} ›`, x + w / 2 - 34, yy - 2, size * .82, { align: 'right', color: on ? '#ffd23a' : '#a89c92', max: w * .42 });
      }
      else U.text(g, it.label, x, yy - 1, size, { align: 'center', color: on ? '#fff' : '#cfc4ba', max: w - 60 });
    });
    return L;
  }
  const back = to => { if (N.escape || N.any('kick')) { A.play('back'); G.go(to); return true; } return false; };
  // Fighters standing on a screen
  const crew = {};
  function stand(g, def, x, y, facing, anim, { z = 1, rim, shade = 'rgba(0,0,0,.5)', a = 1 } = {}) {
    const m = crew[def.id + facing] ||= Object.assign(K.rig.model(def, anim), { facing }); if (m.anim !== anim) { m.anim = anim; }
    if (m.seen !== frame) {
      K.rig.step(m, .2);
      if (!m.cv || (frame + m.def.id.length) % 2 === 0) K.rig.paint(m, { rim: rim || def.aura, shade }, Math.min(1.4, K.scale * z)); m.seen = frame;
    }
    K.rig.stamp(g, m, x, y, facing, a, z);
  }

  // ── Loading and title ─────────────────────────────────
  let loaded = 0, toLoad = 1;
  S.loading = {
    enter() {
      const fonts = document.fonts ? ['400 40px "New Rocker"', 'italic 800 40px "Barlow Condensed"', '700 40px "Barlow Condensed"'].map(f => document.fonts.load(f).catch(() => {})) : [];
      const pictures = [...K.logo.files, ...K.stageFiles(K.STAGES[0])];
      const all = [...fonts, ...pictures.map(p => K.load([p])), ...[...K.BAND, K.SECRET, K.BOSS].map(f => K.puppet.load(f.id).wait)];
      toLoad = all.length;
      Promise.all(all.map(p => Promise.resolve(p).then(() => { loaded++; }))).then(() => {
        if (G.scene === 'loading') G.go(G.first || 'title');
      });
    },
    step() {}, draw(g) {
      g.fillStyle = '#050206'; g.fillRect(0, 0, W, H); U.text(g, tx('loading'), W / 2, H / 2, 30, { align: 'center', color: '#8a6a5a' });
      g.fillStyle = '#241016';
      g.fillRect(W / 2 - 150, H / 2 + 34, 300, 5); g.fillStyle = '#ff6a1e'; g.fillRect(W / 2 - 150, H / 2 + 34, 300 * loaded / toLoad, 5);
    },
  };
  const logo = new Image(); logo.src = document.body.dataset.logo || '';
  const LOGO = 806;                                      // how wide the game's logo is on the title
  let rush = 0;                                          // frames since start was pressed: the face is on its way (logo.js)
  S.title = {
    enter() { rush = 0; },
    step() {
      const go = N.ok() || N.tap;
      if (rush) {
        rush++; if (K.logo.sounds[rush]) A.play(K.logo.sounds[rush]);
        if (rush > K.logo.LAST || go && rush > 10) { A.music(A.MENU); G.go('menu'); }
        return;
      }
      if (go && matchMedia('(prefers-reduced-motion: reduce)').matches) { A.play('start'); A.music(A.MENU); G.go('menu'); } else if (go) { rush = 1; A.play('start'); }
      if (N.escape) G.leave();
    },
    draw(g) {
      const near = K.logo.near(rush); g.save(); g.translate(W / 2, H / 2); g.scale(near, near); g.translate(-W / 2, -H / 2); scenery(g, K.STAGES[0], .34); g.restore();
      // Only the logos over the cover: the band's, small, presents; the game's takes the stage
      let v = g.createRadialGradient(W / 2, 330, 80, W / 2, 330, 620);
      v.addColorStop(0, 'rgba(120,24,8,.34)');
      v.addColorStop(.5, 'rgba(20,4,8,.30)'); v.addColorStop(1, 'rgba(4,1,5,.72)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
      v = g.createLinearGradient(0, 470, 0, H);
      v.addColorStop(0, 'rgba(5,2,6,0)'); v.addColorStop(1, 'rgba(5,2,6,.86)'); g.fillStyle = v; g.fillRect(0, 470, W, H);
      if (K.ready(logo)) {
        const w = 178, h = w * logo.naturalHeight / logo.naturalWidth, a = K.out(G.t / 40) * (1 - K.clamp(rush / 14, 0, 1));
        g.save();
        g.globalAlpha = .92 * a; g.shadowColor = '#000'; g.shadowBlur = 16; g.drawImage(logo, (W - w) / 2, 12 - 10 * (1 - a), w, h); g.restore();
        g.save();
        g.globalAlpha = a * .55;
        for (const d of [-1, 1]) {
          const l = g.createLinearGradient(W / 2 + d * 125, 0, W / 2 + d * 390, 0);
          l.addColorStop(0, '#d9b48a');
          l.addColorStop(1, 'rgba(217,180,138,0)'); g.fillStyle = l; g.fillRect(d > 0 ? W / 2 + 125 : W / 2 - 390, 72, 265, 1.6);
        }
        g.restore();
      }
      if (rush) { K.logo.rush(g, rush, W / 2, 110, LOGO); return; }
      const w = LOGO * (1.25 - .25 * K.out(G.t / 24)); K.logo.draw(g, W / 2, 110 + (LOGO - w) * .3, w, { beat: A.beat() });
      if (frame % 70 < 48) U.text(g, tx(K.touch ? 'tap_start' : 'press_start'), W / 2, 640, 38, { align: 'center', line: 9 });
      U.text(g, `© 2006 - 2026 Ley del Caos. ${tx('rights')}`, W / 2, 700, 18, { align: 'center', color: '#a08e84', line: 4, upper: false }); version(g);
    },
  };

  // ── Menus ─────────────────────────────────────────────
  const start = (mode, two) => () => { G.mode = mode; G.two = two; G.go('select'); };
  const menu = List(() => [
    { label: tx('arcade'), act: start('arcade', false) }, { label: tx('versus'), act: start('versus', true) }, { label: tx('training'), act: start('training', false) },
    { label: tx('how_to_play'), act: () => G.go('help') }, { label: tx('options'), act: () => G.go('options', 'menu') },
    ...(K.install.can() ? [{ label: tx('install'), act: K.install.ask }] : []), { label: tx('exit'), act: G.leave },
  ], { x: 330, y: 306, gap: 56 });
  S.menu = {
    enter() {
      A.music(A.MENU);
      if (K.install.wanted) {
        menu.step(); const i = menu.items.findIndex(it => it.act === K.install.ask); if (i >= 0) { menu.at = i; K.install.wanted = false; }
      }
    },
    step() { menu.step(); if (N.escape) { A.play('back'); G.go('title'); } },
    draw(g) {
      scenery(g, K.STAGES[Math.floor(frame / 900) % K.STAGES.length], .5);
      const who = K.roster()[Math.floor(frame / 450) % K.roster().length];
      stand(g, who, 930, 716, -1, frame % 450 > 300 ? ({ guitar: 'rocking', mic: 'winmic', sticks: 'windrum' }[who.look.tool] || 'win') : 'idle', { z: 1.36 });
      K.logo.draw(g, 330, 10, 440, { beat: A.beat() });
      menu.draw(g); version(g);
    },
  };
  const LEVELS = ['easy', 'normal', 'hard', 'chaos_level'], onOff = v => tx(v ? 'turned_on' : 'turned_off'), cycle = (key, n) => d => {
    K.options[key] = (K.options[key] + d + n) % n; K.saveOptions();
  }, volume = key => d => {
      K.options[key] = K.clamp(K.options[key] + d, 0, 10); K.saveOptions(); A.volume();
    };
  let from = 'menu';
  const options = List(() => [
    { label: tx('level'), value: tx(LEVELS[K.options.level]), turn: cycle('level', 4) }, { label: tx('music'), value: K.options.music, turn: volume('music') }, { label: tx('sound'), value: K.options.sound, turn: volume('sound') },
    { label: tx('effects'), value: tx(K.options.effects ? 'high' : 'low'), turn: cycle('effects', 2) }, { label: tx('shake'), value: onOff(K.options.shake), turn: cycle('shake', 2) },
    ...(K.screen.can() ? [{ label: tx('full_screen'), value: onOff(K.screen.on()), turn: K.screen.turn }] : []),
    ...(from === 'menu' ? [{ label: tx('credits'), act: () => G.go('credits') }] : []), { label: tx('back'), act: () => G.go(from) },
  ], { y: 234, w: 620, gap: 55 });
  S.options = { enter(f) {
    if (f) { from = f; options.at = 0; }
  }, step() {
      options.step(); if (G.scene === 'options') back(from);
    }, draw(g) {
        if (from === 'pause') { F.draw(g, K.scale, frame); dark(g, .7); } else scenery(g, K.stageById('material-grotesco'), .55);
        U.title(g, tx('options'), W / 2, 150, 86); options.draw(g);
      } };

  // ── Choosing ──────────────────────────────────────────
  const CELL = 128, tile = (x, y, w, h) => I.poly([[x + 16, y], [x + w, y], [x + w - 16, y + h], [x, y + h]]);
  let chosen = [false, false], after = 0;
  const slots = () => [...K.roster(), ...(K.unlocked ? [] : [null])];
  const cellX = (i, n) => W / 2 - n * (CELL + 8) / 2 + i * (CELL + 8);
  const statsOf = f => [['speed', (f.stats.speed - .85) / .3], ['power', (f.stats.power - .85) / .33], ['guard', (f.stats.guard - .85) / .3]];
  S.select = {
    enter() {
      chosen = [false, !G.two]; after = 0; N.typed = ''; A.music(A.MENU); K.load(K.roster().flatMap(f => K.stageFiles(K.stageById(f.stage))));
    },
    step() {
      const list = slots(), n = K.roster().length; G.picks = G.picks.map(p => Math.min(p, n - 1));
      if (N.typed.endsWith('DEIVID') && !K.unlocked) { K.unlock(); N.typed = ''; A.play('super'); G.said = 120; }
      if (G.said) G.said--;
      for (let p = 0; p < 2; p++) {
        if (chosen[p]) continue; const h = N.pads[p].hit, d = h.right ? 1 : h.left ? -1 : 0;
        if (d) { G.picks[p] = (G.picks[p] + d + n) % n; A.play('move'); }
        if (h.start || h.punch) { chosen[p] = true; A.play('select'); }
      }
      list.forEach((f, i) => {
        if (f && N.tapIn(cellX(i, list.length), 520, CELL, 140)) {
          const p = chosen[0] ? 1 : 0;
          if (!chosen[p]) { if (G.picks[p] === i) { chosen[p] = true; A.play('select'); } else { G.picks[p] = i; A.play('move'); } }
        }
      });
      if (chosen[0] && chosen[1]) { if (++after > 55) next(); return; }
      if (N.escape || N.any('kick')) { A.play('back'); if (G.two && chosen.some(Boolean)) chosen = [false, false]; else G.go('menu'); }
    },
    draw(g) {
      const list = slots(), me = K.roster()[G.picks[0]], st = K.stageById(me.stage); scenery(g, st, .5);
      U.title(g, tx('select'), W / 2, 74, 58);
      [0, 1].forEach(p => {
        if (p && !G.two) return; const f = K.roster()[G.picks[p]], x = p ? W - 250 : 250, d = p ? -1 : 1;
        I.lightOn(g); I.glow(g, x, 330, 320, f.aura, .35, 300); I.lightOff(g);
        stand(g, f, x, 505, d, chosen[p] ? ({ guitar: 'rocking', mic: 'winmic', sticks: 'windrum' }[f.look.tool] || 'win') : 'idle', { z: .94, shade: 'rgba(0,0,0,.35)' });
        const side = G.two ? 428 : 470, tX = p ? W - side : side, al = p ? 'right' : 'left';
        U.title(g, f.name, tX, 172, 62, { color: f.aura, align: al, max: G.two ? 196 : 310 });
        U.text(g, tx('role_' + f.role), tX, 204, 25, { align: al, color: '#e5d8cc', line: 6 });
        drawStats(tX, d, al, f, 236);
        if (!G.two) {
          U.plate(g, 800, 124, 440, 372);
          U.text(g, tx('moves_title'), 836, 164, 26, { color: '#ffb43a' });
          [['special', 0], ['down_special', 1], ['power_full', 2], ['finisher', 3]].forEach(([k, i]) => {
            U.text(g, tx(`moves.${f.id}.${i}`), 832, 208 + i * 76, 32, { max: 380, color: i > 1 ? f.aura : '#fff' });
            U.text(g, tx('key_' + k), 832, 234 + i * 76, 19, { color: '#bdb0a5', kind: 'plain', upper: false, max: 380 });
          });
        }
      });
      function drawStats(x, u, al, f, y) {
        statsOf(f).forEach(([k, v], i) => {
          const yy = y + i * 40;
          U.text(g, tx(k), x, yy, 19, { align: al, color: '#cabdb2', line: 5 });
          for (let b = 0; b < 10; b++) {
            g.fillStyle = b < Math.round(3 + K.clamp(v, 0, 1) * 7) ? f.aura : 'rgba(255,255,255,.14)';
            const bx = x + u * b * 20; g.fillRect(u > 0 ? bx : bx - 17, yy + 7, 17, 9);
          }
        });
      }
      list.forEach((f, i) => {
        const x = cellX(i, list.length), y = 520, p = tile(x, y, CELL, 140), on = G.picks[0] === i, on2 = G.two && G.picks[1] === i;
        if (f) U.portrait(g, f, x - 6, y, 140, { path: p, dim: on || on2 ? 0 : .35 });
        else { g.fillStyle = '#0c080f'; g.fill(p); U.title(g, '?', x + CELL / 2, y + 102, 84, { color: '#5a4a52' }); }
        g.strokeStyle = '#08060a';
        g.lineWidth = 6;
        g.stroke(p);
        g.strokeStyle = on && on2 ? '#ffffff' : on ? '#ff5a3a' : on2 ? '#4aa0ff' : '#6d625c';
        g.lineWidth = on || on2 ? 5 + Math.sin(frame / 5) * 1.5 : 2.4; g.stroke(p);
        if (f) U.text(g, f.name, x + CELL / 2 - 4, y + 132, 20, { align: 'center', line: 6, max: 104 });
        if (on) U.text(g, G.two ? tx('p1') : '', x + 20, y + 24, 22, { color: '#ff8a6a', line: 6 });
        if (on2) U.text(g, tx('p2'), x + CELL - 16, y + 24, 22, { align: 'right', color: '#8ac4ff', line: 6 });
      });
      hint(g, G.said ? tx('unlocked') : K.unlocked ? tx('hint_select') : `${tx('hint_select')} · ${tx('locked')}`);
    },
  };
  function next() {
    const me = K.roster()[G.picks[0]];
    if (G.mode === 'arcade') {
      const rest = K.BAND.filter(f => f.id !== me.id).sort(() => Math.random() - .5).slice(0, 4);
      G.ladder = [...rest, K.BOSS]; G.rung = 0; G.continues = 0; G.go('ladder');
    } else G.go('stage');
  }
  S.stage = {
    enter() { K.load(K.STAGES.flatMap(K.stageFiles)); },
    step() {
      const n = K.STAGES.length, d = N.any('right') ? 1 : N.any('left') ? -1 : 0; if (d) { G.stage = (G.stage + d + n) % n; A.play('move'); }
      let go = N.ok();
      K.STAGES.forEach((s, i) => {
        if (N.tapIn(76 + i * 162, 560, 154, 96)) { if (G.stage === i) go = true; else { G.stage = i; A.play('move'); } }
      });
      if (go) {
        A.play('select');
        const r = K.roster(), foe = G.two ? r[G.picks[1]] : K.pick(r.filter((f, i) => i !== G.picks[0]));
        G.match = { p1: r[G.picks[0]], p2: foe, stage: K.STAGES[G.stage] }; G.go('vs'); return;
      }
      back('select');
    },
    draw(g) {
      const s = K.STAGES[G.stage];
      scenery(g, s, .12);
      const v = g.createLinearGradient(0, 330, 0, H);
      v.addColorStop(0, 'rgba(5,2,6,0)'); v.addColorStop(1, 'rgba(5,2,6,.94)'); g.fillStyle = v; g.fillRect(0, 330, W, H);
      U.text(g, tx('select_stage'), W / 2, 62, 34, { align: 'center', line: 8 });
      U.title(g, s.name, W / 2, 492, 88); U.text(g, s.year, W / 2, 532, 26, { align: 'center', color: '#ffd9a0', line: 6 });
      K.STAGES.forEach((q, i) => {
        const x = 76 + i * 162, p = tile(x, 560, 154, 96), im = K.img('stages/' + q.id);
        g.save();
        g.clip(p);
        g.fillStyle = '#120a10';
        g.fill(p);
        if (K.ready(im)) g.drawImage(im, 420, 40, 760, 474, x, 560, 154, 96);
        if (i !== G.stage) { g.fillStyle = 'rgba(5,2,6,.5)'; g.fill(p); }
        g.restore(); g.strokeStyle = i === G.stage ? '#ffb46a' : '#5d5450'; g.lineWidth = i === G.stage ? 5 : 2; g.stroke(p);
      });
      hint(g, tx('hint_stage'));
    },
  };
  S.ladder = {
    enter() {
      const foe = G.ladder[G.rung];
      G.match = { p1: K.roster()[G.picks[0]], p2: foe, stage: K.stageById(foe.stage) }; K.load(K.stageFiles(G.match.stage)); A.music(A.MENU);
    },
    step() { if (G.t > 170 || (G.t > 24 && (N.ok() || N.tap))) G.go('vs'); if (N.escape) G.go('menu'); },
    draw(g) {
      scenery(g, K.stageById('origen'), .56); U.title(g, tx('your_destiny'), W / 2, 96, 72); const n = G.ladder.length;
      G.ladder.forEach((f, i) => {
        const boss = f.boss, w = boss ? 260 : 176, x = 66 + i * 204 + (boss ? 26 : 0), y = (boss ? 220 : 300 - i * 14), p = tile(x, y, w, w * 1.18), now = i === G.rung, done = i < G.rung, hide = boss && !now && G.rung < n - 1;
        if (now) { I.lightOn(g); I.glow(g, x + w / 2, y + w * .6, w, f.aura, .6 + .2 * Math.sin(frame / 8)); I.lightOff(g); }
        U.portrait(g, f, x - 10, y, w * 1.18, { path: p, dim: done ? .72 : hide ? .93 : now ? 0 : .4 });
        if (hide) U.title(g, '?', x + w / 2, y + w * .84, 150, { color: '#8a1a10' });
        g.strokeStyle = now ? '#ffffff' : '#6d625c';
        g.lineWidth = now ? 6 : 3;
        g.stroke(p);
        if (done)
          I.lines(g, p, [[x + 14, y + 10, x + w / 2 + 10, y + w * .5, x + w - 16, y + w * 1.12], [x + w - 10, y + 12, x + w / 2 - 12, y + w * .6, x + 12, y + w * 1.1]], '#d4200e', 13);
        U.text(g, hide ? '? ? ?' : f.name, x + w / 2 - 6, y + w * 1.18 + 32, 27, { align: 'center', line: 7, color: now ? '#ffd23a' : '#cfc4ba' });
      });
      hint(g, `${tx('stage_word')}: ${G.match.stage.name} · ${G.match.stage.year}`);
    },
  };
  S.vs = {
    enter() { A.play('fight'); G.set = false; K.load(K.stageFiles(G.match.stage)).then(() => { G.set = true; }); },
    step() { if (G.set && (G.t > 150 || (G.t > 50 && (N.ok() || N.tap)))) begin(); },
    draw(g) {
      const { p1, p2, stage } = G.match, k = K.out(G.t / 22), c = 1 - K.out((G.t - 20) / 14); scenery(g, stage, .5);
      [[p1, 0], [p2, 1]].forEach(([f, s]) => {
        const off = (1 - k) * (s ? 700 : -700);
        g.save();
        g.translate(off, 0);
        const p = s ? I.poly([[W / 2 + 96, 0], [W, 0], [W, H], [W / 2 - 84, H]]) : I.poly([[0, 0], [W / 2 + 84, 0], [W / 2 - 96, H], [0, H]]);
        g.save(); g.clip(p);
        const b = g.createRadialGradient(s ? 960 : 320, 330, 40, s ? 960 : 320, 330, 620);
        b.addColorStop(0, K.alpha(f.aura, .62)); b.addColorStop(1, 'rgba(8,3,8,.86)'); g.fillStyle = b; g.fillRect(0, 0, W, H);
        I.lightOn(g);
        for (let i = 0; i < 16; i++) {
          g.globalAlpha = .07 + i % 3 * .05;
          g.fillStyle = f.aura; const w = 240 + i * 71 % 300; g.fillRect((i * 173 + G.t * (s ? -22 : 22) + 9000) % (W + w) - w, i * 47 % H, w, 3);
        }
        I.lightOff(g); g.globalAlpha = 1;
        U.portrait(g, f, s ? 710 : 0, 46, 570, { back: false, flip: !!s });
        const d = g.createLinearGradient(0, 400, 0, H);
        d.addColorStop(0, 'rgba(5,2,6,0)'); d.addColorStop(.62, 'rgba(5,2,6,.96)'); g.fillStyle = d; g.fillRect(0, 400, W, 320); g.restore();
        g.strokeStyle = '#f2e6d8';
        g.lineWidth = 6; g.beginPath(); g.moveTo(s ? W / 2 + 96 : W / 2 + 84, 0); g.lineTo(s ? W / 2 - 84 : W / 2 - 96, H); g.stroke();
        U.title(g, f.name, s ? W - 50 : 50, 612, 92, { color: f.aura, align: s ? 'right' : 'left', max: 520 });
        U.text(g, tx('role_' + f.role), s ? W - 54 : 54, 650, 30, { align: s ? 'right' : 'left', line: 7 }); g.restore();
      });
      if (G.t > 18) U.title(g, 'VS', W / 2, 410, 190 * (1 + c * 1.6));
      U.text(g, `${stage.name} · ${stage.year}`, W / 2, 40, 26, { align: 'center', line: 7 });
      if (G.t > 18 && G.t < 24) { g.fillStyle = '#fff'; g.globalAlpha = .7; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
    },
  };

  // ── Fighting ──────────────────────────────────────────
  function begin() {
    const base = [.16, .4, .62, .82][K.options.level], skill = K.clamp(base + (G.mode === 'arcade' ? G.rung * .06 : .1), .1, .97);
    F.start({ ...G.match, mode: G.mode, level: skill }); A.music(G.match.stage.theme); G.go('fight');
  }
  S.fight = {
    step() {
      if ((N.escape || N.any('start')) && F.phase !== 'final') { A.play('back'); G.go('pause'); return; }
      F.step(N.pads); if (F.over) over(F.over);
    },
    draw(g) { F.draw(g, K.scale, frame); U.hud(g, F, frame); },
  };
  function over(w) {
    F.over = null; const won = w === F.a;
    if (G.mode !== 'arcade') { G.go('rematch', w); return; }
    if (!won) { G.go('continue'); return; }
    if (++G.rung >= G.ladder.length) { G.fresh = !K.unlocked; K.unlock(); G.go('ending'); } else G.go('ladder');
  }
  const DUMMY = ['stand', 'crouch', 'jump', 'block', 'fight'];
  const pause = List(() => [
    { label: tx('resume'), act: () => G.go('fight') }, ...(G.mode === 'training' ? [{ label: tx('rival'), value: tx('dummy_' + F.dummy), turn: d => {
      F.dummy = DUMMY[(DUMMY.indexOf(F.dummy) + d + DUMMY.length) % DUMMY.length];
    } }, { label: tx('reset'), act: () => {
        F.best = F.bestDmg = 0; F.reset(); G.go('fight');
      } }] : []),
    { label: tx('move_list'), act: () => G.go('help', { back: 'pause', page: 2, who: F.a.def }) }, { label: tx('options'), act: () => G.go('options', 'pause') }, { label: tx('change_fighter'), act: () => G.go('select') }, { label: tx('quit'), act: () => G.go('menu') },
  ], { y: 280, w: 560 });
  S.pause = { enter() {
    A.duck(true);
  }, leave() {
      A.duck(false);
    }, step() {
        pause.step(); if (G.scene === 'pause' && N.escape) G.go('fight');
      }, draw(g) {
          F.draw(g, K.scale, frame); dark(g, .66); U.title(g, tx('pause'), W / 2, 178, 96); pause.draw(g);
        } };
  const again = List(() => [{ label: tx('rematch'), act: begin }, { label: tx('change_fighter'), act: () => G.go('select') }, { label: tx('select_stage'), act: () => G.go('stage') }, { label: tx('quit'), act: () => G.go('menu') }], { x: 880, y: 330 });
  S.rematch = { enter(w) {
    G.champ = w.def; again.at = 0; A.music(A.MENU);
  }, step() {
      if (G.t > 20) again.step();
    }, draw(g) {
        scenery(g, G.match.stage, .5);
        stand(g, G.champ, 330, 690, 1, { guitar: 'rocking', mic: 'winmic', sticks: 'windrum' }[G.champ.look.tool] || 'win', { z: 1.3 });
        U.title(g, G.champ.name, 880, 170, 96, { color: G.champ.aura, max: 640 });
        U.text(g, tx('wins'), 880, 224, 44, { align: 'center', line: 9 }); again.draw(g);
      } };
  S.continue = {
    enter() { A.music(null); A.play('finisher'); },
    step() {
      const n = 9 - Math.floor(G.t / 60);
      if (G.t > 20 && (N.ok() || N.tap)) { G.continues++; A.play('start'); G.go('vs'); return; }
      if (G.t % 60 === 0) A.play('tick'); if (n < 0 || N.escape) G.go('gameover');
    },
    draw(g) {
      scenery(g, K.stageById('origen'), .74, 0);
      const me = G.match.p1;
      stand(g, me, 330, 640, 1, 'knees', { z: 1.25, shade: 'rgba(0,0,0,.6)' });
      U.title(g, tx('continue'), 850, 250, 96, { max: 700 });
      U.title(g, Math.max(0, 9 - Math.floor(G.t / 60)), 850, 500, 230 * (1.2 - .2 * K.out((G.t % 60) / 12)), { color: '#ffd23a' });
      if (frame % 60 < 42) U.text(g, tx(K.touch ? 'tap_start' : 'press_start'), 850, 600, 36, { align: 'center', line: 8 });
    },
  };
  S.gameover = { enter() {
    A.play('ko');
  }, step() {
      if (G.t > 240 || (G.t > 40 && (N.ok() || N.tap || N.escape))) G.go('title');
    }, draw(g) {
        scenery(g, K.stageById('origen'), .8, 0); U.title(g, tx('game_over'), W / 2, 400, 150 * (1.4 - .4 * K.out(G.t / 40)), { color: '#d4200e' });
      } };
  S.ending = {
    enter() { A.music(0); }, step() { if (G.t > 200 && (N.ok() || N.tap || N.escape)) G.go('credits'); },
    draw(g) {
      const me = G.match.p1;
      scenery(g, K.stageById('un-nuevo-origen'), .36);
      stand(g, me, 300, 712, 1, { guitar: 'rocking', mic: 'winmic', sticks: 'windrum' }[me.look.tool] || 'win', { z: 1.4 });
      U.title(g, tx('congrats'), 850, 190, 88, { max: 780 });
      (K.tx('ending') || []).forEach((l, i) => U.text(g, l, 850, 280 + i * 48, 34, { align: 'center', line: 8, a: K.clamp((G.t - 40 - i * 30) / 30, 0, 1) }));
      if (G.fresh && G.t > 150) {
        U.plate(g, 560, 470, 580, 84, { fill: 'rgba(6,30,18,.88)', edge: '#3cff8c' });
        U.text(g, tx('unlocked'), 850, 523, 32, { align: 'center', color: '#3cff8c', max: 520 });
      }
      if (G.t > 200 && frame % 60 < 42) U.text(g, tx(K.touch ? 'tap_start' : 'press_start'), 850, 640, 30, { align: 'center', line: 7 });
    },
  };

  // ── Pages to read ─────────────────────────────────────
  let page = 0, helpBack = 'menu', who = 0;
  S.help = {
    enter(d) { page = d?.page || 0; helpBack = d?.back || 'menu'; who = Math.max(0, K.roster().indexOf(d?.who)); },
    step() {
      const n = K.roster().length, d = N.any('right') ? 1 : N.any('left') ? -1 : N.tap ? (N.tap.x > W / 2 ? 1 : -1) : 0, max = 2 + n;
      if (d) { const at = K.clamp((page < 2 ? page : 2 + who) + d, 0, max - 1); page = Math.min(at, 2); if (at >= 2) who = at - 2; A.play('move'); }
      if (N.ok()) { A.play('back'); G.go(helpBack); } else back(helpBack);
    },
    draw(g) {
      if (helpBack === 'pause') { F.draw(g, K.scale, frame); dark(g, .78); } else scenery(g, K.stageById('un-nuevo-origen'), .66);
      if (page < 2) {
        U.title(g, tx(page ? 'help_fight' : 'help_keys'), W / 2, 100, 68); U.plate(g, 110, 132, 1060, 520);
        const rows = tx(page ? 'howto_fight' : 'howto_keys');
        if (page)
          rows.forEach(([k, v], i) => {
            U.text(g, k, 160, 180 + i * 46, 25, { color: '#ffb43a', max: 330 });
            U.text(g, v, 510, 180 + i * 46, 24, { kind: 'plain', upper: false, max: 620 });
          });
        else rows.forEach((r, i) => r.forEach((c, j) => U.text(g, c, [160, 520, 770, 1000][j], 186 + i * 48, i ? 25 : 22, { color: i === 0 ? '#ffb43a' : j ? '#fff' : '#d8ccc0', kind: j && i ? 'plain' : 'bold', upper: !(j && i), max: [340, 230, 210, 150][j] })));
      } else {
        const f = K.roster()[who];
        stand(g, f, 260, 690, 1, 'idle', { z: 1.22 });
        U.title(g, f.name, 500, 120, 82, { color: f.aura, align: 'left' }); U.plate(g, 480, 150, 700, 500);
        tx('list_moves').forEach((r, i) => {
          const y = 192 + i * 40, name = r[0].replace(/^\$(\d)$/, (_, n) => tx(`moves.${f.id}.${n}`));
          U.text(g, name, 528, y, 25, { color: r[0][0] === '$' ? f.aura : '#fff', max: 300 });
          U.text(g, r[1], 1140, y, 22, { align: 'right', kind: 'plain', color: '#e8dccf', upper: false, max: 290 });
        });
      }
      hint(g, tx('hint_pages'));
    },
  };
  S.credits = {
    step() { if (G.t > 20 && (N.ok() || N.tap || N.escape || N.any('kick'))) G.go('title'); },
    draw(g) {
      scenery(g, K.stageById('beffect'), .7);
      K.logo.name(g, W / 2, 8, 272);
      tx('credits_text').forEach(([h, b], i) => {
        U.text(g, h, W / 2, 156 + i * 68, 21, { align: 'center', color: '#ffb43a', line: 5 });
        U.text(g, b, W / 2, 184 + i * 68, 25, { align: 'center', kind: 'plain', upper: false, line: 6, max: 1160 });
      });
    },
  };
  S.installhelp = { step() {
    if (G.t > 20 && (N.ok() || N.tap || N.escape)) G.go('menu');
  }, draw(g) {
      scenery(g, K.STAGES[0], .7);
      U.title(g, tx('install'), W / 2, 190, 84);
      tx('install_apple').forEach((l, i) => U.text(g, l, W / 2, 310 + i * 60, 36, { align: 'center', color: i ? '#fff' : '#ffb43a', line: 8, max: 1140 }));
      hint(g, tx(K.touch ? 'tap_start' : 'press_start'));
    } };

  // ── One frame ─────────────────────────────────────────
  G.step = () => {
    frame++; G.t++; if (fade > 0) fade -= .09;
    if (G.t < 30) N.tap = null;                          // a double tap is for the screen before, not for what this one has there
    S[G.scene].step();
  };
  G.draw = g => {
    S[G.scene].draw(g);
    if (fade > 0) { g.fillStyle = `rgba(0,0,0,${K.clamp(fade, 0, 1)})`; g.fillRect(0, 0, W, H); }
    if (A.muted()) U.text(g, tx('muted'), W - 24, H - 46, 18, { align: 'right', color: '#ffb43a', line: 5 });
  };
  G.busy = () => G.scene === 'fight';
})();
