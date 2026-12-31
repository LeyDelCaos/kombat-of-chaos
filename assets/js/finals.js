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

// Kombat of Chaos: the Caos Final of each fighter, the way to end the deciding round with
// down + special. Each one is a short scene: step() moves it a frame, back() draws behind the
// fighters and front() before them.
(() => {
  'use strict';
  const K = window.Kombat, X = K.fx, I = K.ink, A = K.audio, { FLOOR, rand, clamp } = K;
  const shadowOf = f => {
    const c = K.canvas(f.cv.width, f.cv.height), q = c.getContext('2d');
    q.drawImage(f.cv, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#020403'; q.fillRect(0, 0, c.width, c.height); return c;
  };
  const gone = l => { l.hidden = true; };

  // Each scene: end, its frames; at(s, t), what happens; back / front, what is drawn
  const SCENES = {
    // Misael: one last scream, and the rival comes apart
    scream: { end: 210, at(s, t) {
      const { w, l, d } = s;
      if (t === 1) w.anim = 'growl';
      if (t < 48) {
        X.embers(w.x + d * 40, FLOOR - 270, w.def.aura, 2, 70); if (t % 12 === 0) X.ring(w.x + d * 40, FLOOR - 270, w.def.aura, 40 + t * 3, 14);
      }
      if (t === 48) { w.anim = 'scream'; A.play('sp_growl'); A.play('super'); l.anim = 'hurt'; }
      if (t > 48 && t < 150) {
        K.fight.shake(7);
        if (t % 5 === 0) X.ring(w.x + d * (110 + (t % 3) * 30), FLOOR - 250, t % 2 ? '#ffffff' : w.def.aura, 330, 20);
        l.x += d * .5 + rand(-3, 3); l.flash = .25 + .2 * Math.sin(t); l.flashColor = w.def.aura;
      }
      if (t === 112) { X.shatter(l, l.x, FLOOR, [d * 5, -1.4], 'ash'); gone(l); A.play('sp_fire'); }
    }, front(g, s, t) {
      if (t > 48 && t < 150)
        for (let i = 0; i < 3; i++) X.shape(g, 'wave', s.w.x + s.d * (150 + ((t * 13 + i * 90) % 270)), FLOOR - 235, s.d, t, s.w.def.aura, true);
    } },

    // Christian: the storm answers his guitar
    lightning: { end: 215, at(s, t) {
      const { w, l, d } = s, neck = [w.x + d * 90, FLOOR - 330];
      if (t === 1) w.anim = 'winriff';
      if (t === 34 || t === 50) { X.column(neck[0], '#ff5a50', 30, 12); A.play('thunder'); K.fight.shake(12); X.flash(...neck, '#ffffff', 170, 10); }
      if (t === 62) { w.anim = 'riffing'; l.anim = 'limp'; A.play('super'); }
      if (t > 62 && t < 140) {
        l.y += (-95 - l.y) * .06;
        l.flash = t % 6 < 3 ? .9 : 0;
        l.flashColor = t % 12 < 6 ? '#ffffff' : '#ff3a30';
        K.fight.shake(6); if (t % 7 === 0) { A.play('sp_bolt'); X.sparks(l.x, FLOOR - 270, '#ff8a80', 10, 0, 14); }
      }
      if (t === 140) {
        X.column(l.x, '#ff3a30', 170, 34);
        X.ring(l.x, FLOOR - 200, '#ff8a80', 480, 30);
        X.shatter(l, l.x, FLOOR + l.y, [0, -5], 'ash');
        gone(l); X.rocks(l.x, 14); A.play('thunder'); A.play('ko'); K.fight.shake(30); w.anim = 'winriff';
      }
    }, front(g, s, t) {
      if (t > 62 && t < 140) {
        const { w, l, d } = s;
        I.lightOn(g);
        I.bolt(g, [w.x + d * 90, FLOOR - 250], [l.x, FLOOR - 270 + l.y], '#ff3a30', 6, 26);
        if (t % 3) I.bolt(g, [l.x + rand(-90, 90), -30], [l.x, FLOOR - 340 + l.y], '#ffd0c8', 5, 30); I.lightOff(g);
      }
    } },

    // Daniel: a wall of amplifiers, and feedback that sends the rival against the screen
    feedback: { end: 250, at(s, t) {
      const { w, l } = s;
      if (t === 1) { w.anim = 'riff'; A.play('sp_quake'); }
      if (t < 50) { if (t % 6 === 0) { X.dust(l.x + s.d * 130, 6); K.fight.shake(5); } }
      if (t === 62) { w.anim = 'riffing'; A.play('feedback'); }
      if (t > 62 && t < 104) {
        l.anim = 'hurt';
        l.x += rand(-3, 3); if (t % 5 === 0) X.ring(l.x + s.d * 130, FLOOR - 190, '#ffffff', 260, 16); K.fight.shake(4 + (t - 62) / 5);
      }
      if (t === 104) {
        l.anim = 'air'; X.ring(l.x, FLOOR - 200, '#ffffff', 620, 26); X.flash(l.x, FLOOR - 200, '#c9d6ea', 320, 16); A.play('ko'); l.rate = .5;
      }
      if (t > 104 && t <= 128) {
        const k = K.ease((t - 104) / 24); l.zoom = 1 + k * 2.5; l.x += (K.fight.vx - l.x) * .16; l.y = -170 * Math.sin(k * 1.6) + 1150 * k * k;
      }
      if (t === 128) { s.crack = true; l.anim = 'splat'; A.play('glass'); K.fight.shake(40); }
      if (t > 146) { l.y += (t - 146) * .55; }
      if (t === 205) gone(l);
    }, back(g, s, t) {
      const k = K.out(t / 46), x = s.l0 + s.d * 60;
      for (let i = -1; i <= 1; i++) for (let j = 0; j < 4; j++) {
        const p = t > 62 && t < 128 ? rand(-3, 3) : 0, ax = x + i * 128 + p, ay = FLOOR - 2 - j * 112 * k + (1 - k) * 140;
        if (ay - 112 > FLOOR) continue; g.save(); g.beginPath(); g.rect(-9999, -400, 99999, FLOOR + 398); g.clip();
        I.paint(g, I.poly([[ax - 60, ay - 108], [ax + 60, ay - 108], [ax + 60, ay], [ax - 60, ay]]), '#1b1a22', { line: 5, soft: .5 });
        g.fillStyle = '#08070c'; g.beginPath(); g.arc(ax, ay - 54, 44, 0, 7); g.fill(); g.strokeStyle = '#3a3a48'; g.lineWidth = 4; g.stroke();
        const m = t > 62 ? .5 + .5 * Math.sin(t * 1.3 + i + j) : 0;
        g.fillStyle = '#22222c';
        g.beginPath();
        g.arc(ax, ay - 54, 26 + m * 7, 0, 7);
        g.fill(); g.fillStyle = '#4a4a5a'; g.beginPath(); g.arc(ax, ay - 54, 10 + m * 3, 0, 7); g.fill(); g.restore();
      }
    } },

    // Eduardo: the low end opens the ground
    fault: { end: 220, at(s, t) {
      const { w, l } = s;
      if (t === 1) w.anim = 'riff';
      if (t === 26) { w.anim = 'riffing'; A.play('sp_quake'); }
      if (t > 26 && t < 150) {
        K.fight.shake(5);
        if (t % 5 === 0) { X.rocks(l.x + rand(-140, 140), 2, '#5a2e1c'); X.embers(l.x, FLOOR, '#ff7a1a', 3, 120); }
        if (t % 24 === 0) A.play('sp_quake');
      }
      if (t === 62) l.anim = 'limp';
      if (t > 62 && t < 150) {
        l.sunk = (l.sunk || .1) + 1.2 + (t - 62) * .075; l.x += rand(-2, 2); l.flash = .3 + (t - 62) / 260; l.flashColor = '#ff6a1a';
      }
      if (t === 150) { gone(l); X.column(l.x, '#ff8a1e', 150, 36); X.rocks(l.x, 18, '#5a2e1c'); A.play('ko'); K.fight.shake(28); w.anim = 'winriff'; }
    }, back(g, s, t) {
      const k = t < 150 ? K.out((t - 26) / 40) : 1 - K.ease((t - 150) / 22); if (k <= 0) return;
      g.save();
      g.fillStyle = '#1a0604';
      g.beginPath();
      for (let i = 0; i <= 30; i++) {
        const a = i / 30 * 6.283;
        g.lineTo(s.l0 + Math.cos(a) * (190 + Math.sin(i * 2.3) * 22) * k, FLOOR + 8 + Math.sin(a) * (40 + Math.sin(i * 3.1) * 7) * k);
      }
      g.fill(); g.strokeStyle = '#ff7a1a'; g.lineWidth = 5; g.stroke(); g.restore();
      I.lightOn(g);
      I.glow(g, s.l0, FLOOR + 4, 230 * k, '#ff6a1a', .95, 90 * k); I.glow(g, s.l0, FLOOR - 90, 240 * k, '#ff3a0a', .5, 220 * k); I.lightOff(g);
    } },

    // Nikolas: two giant sticks, and the rival is the drum
    hammer: { end: 225, at(s, t) {
      const { w, l } = s;
      if (t === 1) w.anim = 'windrum'; if (t === 34) { w.anim = 'drumming'; l.anim = 'knees'; }
      const i = s.hits.indexOf(t);
      if (i >= 0) {
        const last = i === s.hits.length - 1;
        s.deep = (s.deep || 0) + (last ? 130 : 46);
        X.impact(l.x, FLOOR - 230 + s.deep, w.def.aura, last ? 2.6 : 1.5);
        X.dust(l.x, 9);
        X.rocks(l.x, last ? 16 : 5);
        A.play(last ? 'ko' : 'drum');
        A.play('heavy'); K.fight.shake(last ? 32 : 14); if (last) { X.ring(l.x, FLOOR, w.def.aura, 520, 28, .3); w.anim = 'windrum'; }
      }
      l.sunk = (l.sunk || .1) + ((s.deep || 0) - (l.sunk || 0)) * .5; if (t === 158) gone(l);
    }, front(g, s, t) {
      if (t < 34 || t > 172) return;
      const next = s.hits.findIndex(h => h >= t), i = next < 0 ? s.hits.length - 1 : next, h = s.hits[i], side = i % 2 ? 1 : -1, before = h - t;
      [side, -side].forEach((d, n) => {
        const lift = n ? .55 : before >= 0 ? K.ease(Math.min(1, before / 13)) : K.ease(Math.min(1, -before / 12)) * .9, x = s.l0, y = FLOOR - 250 + (s.deep || 0);
        g.save();
        g.translate(x + d * 300, y - 300);
        g.rotate(d * (.78 - lift * .75));
        I.paint(g, I.poly([[-19, -620], [19, -620], [13, 400], [-13, 400]]), '#d9bd82', { line: 7, soft: 1.4 });
        I.paint(g, I.blob([[-22, 385], [22, 385], [26, 425], [0, 450], [-26, 425]]), '#efdcae', { line: 7, soft: 1.4 }); g.restore();
      });
    } },

    // Deivid21: lights out. When they come back, only the shadow is left
    blackout: { end: 215, at(s, t) {
      const { w, l } = s;
      if (t === 1) { w.anim = 'aim'; A.play('sp_blackout'); }
      if (t === 44) A.play('switch'); if (t === 72 || t === 84 || t === 96) A.play('switch');
      if (t > 60 && t < 128) {
        l.anim = 'hurt';
        l.flash = .3 + (t - 60) / 130;
        l.flashColor = '#d8ffe8'; if (t % 4 === 0) X.sparks(l.x, FLOOR - rand(60, 340), '#3cff8c', 5, 0, 8); K.fight.shake(3);
      }
      if (t === 128) {
        X.column(l.x, '#3cff8c', 260, 34);
        X.flash(l.x, FLOOR - 190, '#ffffff', 520, 22);
        A.play('sp_beam'); A.play('ko'); K.fight.shake(26); if (l.cv) s.mark = shadowOf(l); gone(l); w.anim = 'win';
      }
    }, back(g, s, t) {
      const k = t < 128 ? K.ease(t / 24) : 1 - K.ease((t - 134) / 26);
      if (k > 0) { g.fillStyle = `rgba(0,0,0,${.93 * k})`; g.fillRect(s.l0 - 3000, -300, 6000, 1400); }
      if (s.mark) {
        g.save();
        g.translate(s.l.x, FLOOR + 6);
        g.transform(s.l.facing, 0, .5, .24, 0, 0);
        g.globalAlpha = .85; g.drawImage(s.mark, -K.rig.OX, -K.rig.OY, K.rig.SIZE, K.rig.SIZE); g.restore();
      }
      if (t > 44 && t < 134) {
        I.lightOn(g);
        [[0, '#ffffff', 44], [-520, '#3cff8c', 72], [520, '#35e0c8', 84], [-260, '#a0ffcc', 96]].forEach(([dx, c, from]) => {
          if (t < from) return;
          const gr = g.createLinearGradient(0, -100, 0, FLOOR);
          gr.addColorStop(0, K.alpha(c, .6));
          gr.addColorStop(1, K.alpha(c, .12));
          g.fillStyle = gr;
          g.beginPath();
          g.moveTo(s.l.x + dx - 12, -100);
          g.lineTo(s.l.x + dx + 12, -100);
          g.lineTo(s.l.x + 130, FLOOR + 10); g.lineTo(s.l.x - 130, FLOOR + 10); g.fill(); I.glow(g, s.l.x, FLOOR + 4, 180, c, .5, 30);
        });
        I.lightOff(g);
      }
    }, front(g, s, t) {
      if (t > 100 && t < 130) {
        I.lightOn(g);
        for (let i = 0; i < 6; i++) {
          g.strokeStyle = '#3cff8c';
          g.lineWidth = 3;
          g.globalAlpha = .8;
          const y = FLOOR - 30 - i * 62 + Math.sin(t / 3 + i) * 20;
          g.beginPath(); g.moveTo(s.w.x + s.d * 175, FLOOR - 306); g.lineTo(s.l.x + s.d * 420, y); g.stroke();
        }
        I.lightOff(g);
      }
    } },

    // El Caos: the claws of the cover close on the rival, and take them below
    origin: { end: 220, at(s, t) {
      const { w, l } = s;
      if (t === 1) { w.anim = 'charge'; A.play('sp_growl'); }
      if (t > 14 && t < 60 && t % 5 === 0) { X.rocks(l.x + rand(-170, 170), 3, '#4a3a28'); X.dust(l.x, 5); K.fight.shake(7); A.play('step'); }
      if (t === 70) { l.anim = 'limp'; A.play('heavy'); X.impact(l.x, FLOOR - 200, w.def.aura, 2); K.fight.shake(20); w.anim = 'scream'; }
      if (t > 84 && t < 160) {
        s.down = (s.down || 0) + (t - 84) * .13;
        l.sunk = Math.max(.1, s.down);
        l.flash = .3; l.flashColor = '#ff3a10'; K.fight.shake(4); if (t % 6 === 0) X.embers(l.x, FLOOR - 20, '#ff5a14', 5, 130);
      }
      if (t === 160) {
        gone(l); X.column(l.x, '#ff4a14', 190, 36); X.ring(l.x, FLOOR, '#ff7a1a', 520, 28, .3); A.play('ko'); K.fight.shake(30); w.anim = 'win';
      }
    }, back(g, s, t) {
      const k = K.out((t - 10) / 40) * (t > 160 ? 1 - K.ease((t - 160) / 20) : 1);
      if (k > 0) { I.lightOn(g); I.glow(g, s.l0, FLOOR, 330 * k, '#ff3a0a', .9, 100 * k); I.lightOff(g); claws(g, s, t, [-1, 1], .62); }
    }, front(g, s, t) {
        claws(g, s, t, [-1, 0, 1], 1);
      } },
  };
  function claws(g, s, t, list, near) {
    const up = K.out((t - 14) / 40), shut = K.ease((t - 56) / 14), down = s.down || 0; if (up <= 0 || t > 162) return;
    g.save(); g.beginPath(); g.rect(s.l0 - 900, -400, 1800, FLOOR + 410); g.clip();
    list.forEach(i => {
      const x = s.l0 + i * (250 - shut * 105) * near + (i ? 0 : 20), base = FLOOR + 40 + down + (1 - up) * 430, h = 430 * near, lean = -i * (40 + shut * 95) + (i ? 0 : -14);
      const p = I.tube([[x, base], [x + i * 34, base - h * .38], [x + i * 26 + lean * .3, base - h * .7], [x + lean, base - h]], [40 * near, 33 * near, 25 * near, 8], .4);
      I.paint(g, p, '#5a5340', { line: 6, soft: 1.8, far: near < 1 ? .4 : 0 });
      I.lines(g, p, [[x - 14, base, x + i * 34 - 14, base - h * .4, x + lean, base - h], [x + 14, base, x + i * 34 + 10, base - h * .4, x + lean, base - h]], '#1c1810', 5);
      I.paint(g, I.poly([[x + lean * .72 - 17, base - h * .84], [x + lean * .72 + 17, base - h * .84], [x + lean * 1.7, base - h * 1.2]]), '#d8cfb4', { line: 5 });
    });
    g.restore();
  }

  const N = K.finals = {};
  N.start = (F, w, l) => {
    const d = l.x > w.x ? 1 : -1;
    l.x = clamp(l.x, 520, K.STAGE - 520);
    F.final = { w, l, d, t: 0, l0: l.x, name: w.def.final, hits: [50, 72, 92, 108, 122, 142] };
    F.phase = 'final'; F.pt = 0; F.banner = null; F.superFlash = { f: w, t: 0 };
    [w, l].forEach(f => { f.move = null; f.stun = 0; f.y = 0; f.vx = f.vy = 0; f.ghost = false; f.rate = .2; }); w.facing = d; l.facing = -d;
    F.set(w, 'script', 'charge'); F.set(l, 'script', 'dizzy'); A.play('finisher');
  };
  N.step = F => {
    const s = F.final, scene = SCENES[s.name]; s.t++;
    s.w.x += (s.l0 - s.d * 330 - s.w.x) * .1; F.focus = { x: (s.w.x + s.l0) / 2 + s.d * 40, z: 1.08 };
    F.dim = .55; scene.at(s, s.t);
    if (s.t < scene.end) return false;
    F.focus = null; return true;
  };
  const showing = F => F.final && (F.phase === 'final' || F.phase === 'finale' || F.phase === 'ko');
  N.back = (g, F, t) => { if (showing(F)) SCENES[F.final.name].back?.(g, F.final, F.phase === 'final' ? F.final.t : 9999, t); };
  N.front = (g, F, t) => {
    if (!showing(F)) return; const s = F.final;
    if (F.phase === 'final') SCENES[s.name].front?.(g, s, s.t, t);
    if (s.crack) {  // the glass of the screen, broken
      const cx = F.vx + 20, cy = 330; g.save(); g.globalAlpha = .9;
      for (let i = 0; i < 17; i++) {
        const a = i / 17 * 6.283 + Math.sin(i * 7) * .2;
        let x = cx, y = cy;
        g.strokeStyle = i % 3 ? 'rgba(235,245,255,.8)' : 'rgba(10,12,18,.8)';
        g.lineWidth = 3.4 - i % 3;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 7; k++) {
          const q = a + Math.sin(i * 13 + k * 5) * .38; x += Math.cos(q) * (40 + k * 17); y += Math.sin(q) * (40 + k * 17); g.lineTo(x, y);
        }
        g.stroke();
      }
      g.strokeStyle = 'rgba(235,245,255,.45)';
      g.lineWidth = 2;
      [70, 140, 235].forEach((r, n) => {
        g.beginPath();
        for (let i = 0; i <= 17; i++) {
          const a = i / 17 * 6.283 + Math.sin(i % 17 * 7) * .2, m = r * (.85 + .25 * Math.sin(i % 17 * 3 + n));
          g.lineTo(cx + Math.cos(a) * m, cy + Math.sin(a) * m);
        }
        g.stroke();
      });
      g.restore();
    }
  };
})();
