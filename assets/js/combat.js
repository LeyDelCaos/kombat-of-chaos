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

// Kombat of Chaos: the fight. Moves and what they do, chains and juggles, guard, throws, the
// Chaos meter with its amplified specials, breakers and Caos Total, the computer's play, the
// rounds and the camera. Sixty steps a second, the same on every machine.
(() => {
  'use strict';
  const K = window.Kombat, X = K.fx, R = K.rig, I = K.ink, { W, H, FLOOR, STAGE, clamp, rand } = K;
  const A = K.audio;
  const GRAV = .92, EDGE = 70, SEG = 100, FULL = 3 * SEG;

  // ── Moves ─────────────────────────────────────────────
  // poses: wind-up and blow · start, active, recover: frames · box: [ahead, width, height of its low side, height]
  // level: high | mid | low | over (blocked standing only) · stun: frames the rival is held · push: how far they slide
  // next: the move that follows on another punch · cancel: a special can follow · launch, trip: how the rival falls
  const MOVES = {
    jab: { poses: ['jab0', 'jab1'], start: 4, active: 3, recover: 9, dmg: 4, box: [10, 178, 225, 110], level: 'high', stun: 17, push: 5, next: 'cross', cancel: true },
    cross: { poses: ['cross0', 'cross1'], start: 6, active: 3, recover: 11, dmg: 5, box: [10, 182, 215, 110], level: 'high', stun: 20, push: 6, next: 'hook', cancel: true, step: 3 },
    hook: { poses: ['hook0', 'hook1'], start: 9, active: 4, recover: 17, dmg: 8, box: [10, 188, 205, 100], level: 'mid', stun: 25, push: 11, cancel: true, sfx: 'heavy', step: 4, hard: 1 },
    kick: { poses: ['kick0', 'kick1'], start: 9, active: 4, recover: 16, dmg: 8, box: [20, 200, 170, 110], level: 'mid', stun: 22, push: 11, cancel: true, hard: 1 },
    axe: { poses: ['axe0', 'axe1'], start: 18, active: 4, recover: 17, dmg: 10, box: [20, 165, 60, 290], level: 'over', stun: 26, push: 8, trip: true, sfx: 'heavy', hard: 1, step: 3 },
    sweep: { poses: ['sweep0', 'sweep1'], start: 8, active: 4, recover: 19, dmg: 6, box: [10, 210, 0, 70], level: 'low', stun: 18, push: 6, trip: true, low: true },
    upper: { poses: ['upper0', 'upper1'], start: 7, active: 6, recover: 25, dmg: 11, box: [0, 125, 90, 370], level: 'mid', stun: 30, push: 5, launch: -19, cancel: true, sfx: 'heavy', low: true, hard: 1.4 },
    airkick: { poses: ['airkick', 'airkick'], start: 5, active: 40, recover: 0, dmg: 8, box: [0, 180, 30, 150], level: 'over', stun: 22, push: 8, air: true },
    airpunch: { poses: ['airpunch', 'airpunch'], start: 4, active: 40, recover: 0, dmg: 7, box: [0, 158, 90, 150], level: 'over', stun: 20, push: 6, air: true },
    grab: { poses: ['grab0', 'grab0'], start: 6, active: 2, recover: 20, grab: true },
  };
  K.MOVES = MOVES;

  function Fighter(def, side) {
    return { def, side, x: 0, y: 0, vx: 0, vy: 0, facing: side ? -1 : 1, hp: 100, trail: 100, meter: 0, wins: 0,
      state: 'idle', t: 0, move: null, id: 0, hit: 0, stun: 0, inv: 0, juggle: 0, buffer: null, bufT: 0, tap: null,
      taken: 0, takenDmg: 0, showT: 0, cool: 0, flash: 0, anim: 'idle', now: K.motion.fresh(), clock: 0, J: null, ghosts: [], ai: { t: 0, plan: 'wait', skill: .5, wait: 0 } };
  }

  const F = K.fight = { on: false };
  let a, b, shots = [], stop = 0, shake = 0, slow = 0, serial = 1;

  const ground = f => f.y >= 0;
  const other = f => f === a ? b : a;
  const FREE = ['idle', 'walk', 'run', 'crouch', 'block', 'cblock', 'land'];
  const free = f => FREE.includes(f.state) && !f.stun;
  const DOWN = ['down', 'rise', 'ko', 'dizzy', 'script', 'thrown'];
  const set = (f, state, anim) => { f.state = state; f.t = 0; if (anim) f.anim = anim; };
  const tall = f => (f.def.size || 1);

  // ── Starting ──────────────────────────────────────────
  // mode: arcade | versus | training · level: 0 to 1, how well the computer plays
  F.start = ({ p1, p2, stage, mode, level = .5 }) => {
    a = Fighter(p1, 0); b = Fighter(p2, 1); F.a = a; F.b = b; F.list = [a, b];
    Object.assign(F, { on: true, mode, stage, round: 1, over: null, dummy: 'stand', best: 0, bestDmg: 0 });
    b.cpu = mode !== 'versus'; b.ai.skill = level;
    if (p1 === p2) b.tint = 'rgba(20,40,120,.3)';
    newRound();
  };
  function newRound() {
    F.list.forEach((f, i) => {
      Object.assign(f, { x: STAGE / 2 + (i ? 230 : -230), y: 0, vx: 0, vy: 0, facing: i ? -1 : 1, hp: 100, trail: 100, stun: 0, inv: 0, juggle: 0, taken: 0, showT: 0, move: null, flash: 0, cool: 0, chains: null, hidden: false, lost: false, bounced: false, guarding: false, low: false, airHit: false, sunk: 0, zoom: 1, ghost: false, bolt: 0, rate: .3, ghosts: [], open: false, noTool: false });
      set(f, 'idle', 'idle'); if (F.mode === 'training') f.meter = FULL;
    });
    shots = []; X.clear(); stop = 0; shake = 0; slow = 0; F.superFlash = null; F.final = null; F.dim = 0;
    Object.assign(F, { time: 99, tick: 0, phase: F.mode === 'training' ? 'play' : 'intro', pt: 0, winner: null, banner: null, zoom: 1.12, vx: STAGE / 2, first: false });
    if (F.phase === 'intro') { say(K.tx('round') + ' ' + F.round, 74); A.play('round'); }
  }
  F.reset = newRound;
  const say = F.say = (text, life = 60, color = null, small = '') => { F.banner = { text, t: 0, life, color, small }; };

  // ── Doing things ──────────────────────────────────────
  function doMove(f, name) {
    const m = MOVES[name];
    f.move = m; f.name = name; f.id = serial++; f.hit = 0; f.big = false; f.wasHit = false;
    set(f, 'attack', m.poses[0]); if (!m.air) f.vx = 0; f.buffer = null;
    A.play('whoosh');
  }
  function doSpecial(f, key, big = false) {
    const s = f.def[key];
    f.move = { ...s, special: true, level: s.low ? 'low' : 'mid', stun: 26, push: 10, sfx: 'heavy', hard: 1.2 };
    f.name = key; f.id = serial++; f.hit = 0; f.big = big; f.wasHit = false; f.vx = 0;
    if (big) { f.move.dmg *= 1.45; f.inv = 12; f.flash = .7; f.flashColor = f.def.aura; X.ring(f.x, FLOOR + f.y - 180, f.def.aura, 200, 20); }
    set(f, 'attack', s.pose === 'swing' ? 'swing0' : s.pose === 'drum' ? 'drum0' : s.pose === 'blast' ? 'charge' : s.pose); f.buffer = null;
    A.play('charge');
  }
  // Caos Total: the picture stops, then the fighter charges in
  function doSuper(f) {
    f.meter = 0; f.move = { super: true }; f.id = serial++; f.hit = 0; f.vx = 0; set(f, 'super', 'charge'); f.inv = 60; f.buffer = null;
    F.superFlash = { f, t: 0 }; A.play('super');
  }
  const breakable = f => ['hurt', 'air'].includes(f.state) && f.meter >= 2 * SEG && !f.broke && f.hp > 0;
  function doBreak(f) {  // two parts of the meter: throws the rival off in the middle of a chain
    const o = other(f);
    f.meter -= 2 * SEG;
    f.stun = 0; f.inv = 34; f.vy = 0; f.vx = 0; f.broke = 40; set(f, ground(f) ? 'idle' : 'jump', 'charge'); f.flash = .9; f.flashColor = '#ffffff';
    X.ring(f.x, FLOOR + f.y - 180, f.def.aura, 380, 24); X.flash(f.x, FLOOR + f.y - 180, f.def.aura, 220, 14); A.play('break'); shake = 14; stop = 8;
    o.move = null; o.vx = -o.facing * 16; o.stun = 24; o.state === 'super' || set(o, 'hurt', 'gut');
    f.say = { text: K.tx('breaker'), t: 60 };
  }

  // What a player asks for: a press is kept for a few frames, so chains come easy
  function control(f, inp) {
    const o = other(f), fwd = f.facing > 0 ? inp.right : inp.left, back = f.facing > 0 ? inp.left : inp.right;
    const want = inp.hit.special && inp.block || inp.hit.block && inp.special ? 'power' : inp.hit.special ? 'special' : inp.hit.punch ? 'punch' : inp.hit.kick ? 'kick' : null;
    if (want) { f.buffer = { want, down: inp.down, fwd, up: inp.up }; f.bufT = 11; } else if (f.bufT > 0 && --f.bufT === 0) f.buffer = null;
    const q = f.buffer;
    if (q?.want === 'power' && breakable(f)) { doBreak(f); f.buffer = null; return; }
    if (f.state === 'attack') {  // chains and cancels, once the blow lands or is blocked
      const m = f.move;
      if (q && f.wasHit && !m.air && f.t > m.start) {
        if (q.want === 'punch' && m.next && !q.down) return doMove(f, m.next);
        if (q.want === 'punch' && q.down && (f.name === 'jab' || f.name === 'cross')) return doMove(f, 'upper');
        if (q.want === 'kick' && ['jab', 'cross'].includes(f.name)) return doMove(f, q.down ? 'sweep' : 'kick');
        if (m.cancel && (q.want === 'special' || q.want === 'power')) return cast(f, q);
        if (f.name === 'upper' && q.up) { f.move = null; f.vy = -18; f.vx = 6 * f.facing; f.y = -1; set(f, 'jump', 'jump'); f.buffer = null; }
      }
      return;
    }
    if (f.stun > 0) { if (ground(f) && inp.block && f.state === 'block') f.low = inp.down; return; }
    if (!FREE.includes(f.state) && f.state !== 'jump') return;
    if (!ground(f)) {
      if (q && !f.airHit) {
        if (q.want === 'kick') { doMove(f, 'airkick'); f.airHit = true; } else if (q.want === 'punch') { doMove(f, 'airpunch'); f.airHit = true; }
      }
      return;
    }
    if (q) {
      if (q.want === 'power' || q.want === 'special') { if (cast(f, q)) return; }
      else if (q.want === 'punch') {
        if (inp.down) return doMove(f, 'upper');
        if (fwd && Math.abs(o.x - f.x) < 150 && ground(o) && !DOWN.includes(o.state)) return doMove(f, 'grab');
        return doMove(f, 'jab');
      } else if (q.want === 'kick') return doMove(f, inp.down ? 'sweep' : fwd && f.state !== 'run' ? 'axe' : 'kick');
    }
    // Two quick taps: a run forward, a hop back
    const dir = inp.hit.right ? 'right' : inp.hit.left ? 'left' : null;
    if (dir) {
      const front = (dir === 'right') === (f.facing > 0);
      if (f.tap && f.tap.dir === dir && f.clock - f.tap.t < 15) {
        f.tap = null;
        if (front) set(f, 'run', 'run');
        else { set(f, 'hop', 'hop'); f.vx = -f.facing * 13; f.inv = 9; X.dust(f.x, 4, f.facing); A.play('jump'); return; }
      } else f.tap = { dir, t: f.clock };
    }
    const sp = f.def.stats.speed;
    if (inp.block) { const s = inp.down ? 'cblock' : 'block'; if (f.state !== s) set(f, s, s); f.vx = 0; }
    else if (inp.down) { if (f.state !== 'crouch') set(f, 'crouch', 'crouch'); f.vx = 0; }
    else if (inp.up) {
      set(f, 'jump', 'jump');
      f.vy = -20; f.y = -1; f.vx = fwd ? 7.4 * f.facing * sp : back ? -6.4 * f.facing * sp : 0; f.airHit = false; X.dust(f.x, 4); A.play('jump');
    }
    else if (f.state === 'run' && fwd) { f.vx = 11 * f.facing * sp; if (f.t % 12 === 0) { X.dust(f.x, 2, -f.facing); A.play('step'); } }
    else if (fwd) { if (f.state !== 'walk' || f.anim !== 'walk') set(f, 'walk', 'walk'); f.vx = 5.4 * f.facing * sp; }
    else if (back) { if (f.state !== 'walk' || f.anim !== 'back') set(f, 'walk', 'back'); f.vx = -4.4 * f.facing * sp; }
    else { if (f.state !== 'idle') set(f, 'idle', 'idle'); f.vx = 0; }
  }
  // Special, amplified special (one part of the meter) or Caos Total (all three)
  function cast(f, q) {
    f.buffer = null;
    if (q.want === 'power' && f.meter >= FULL && !q.down) { doSuper(f); return true; }
    const key = q.down ? 's2' : 's1', big = q.want === 'power' && f.meter >= SEG;
    if (key === 's1' && shots.some(s => s.from === f) && !big) return false;
    if (key === 's2' && f.cool > 0 && !big) return false;
    if (big) f.meter -= SEG;
    doSpecial(f, key, big); return true;
  }

  // ── Blows ─────────────────────────────────────────────
  const boxOf = (f, [ahead, w, low, h]) => {
    const z = tall(f) * f.def.stats.reach, x = f.facing > 0 ? f.x + ahead : f.x - ahead - w * z; return { x, y: -f.y + low, w: w * z, h: h * z };
  };
  function body(f) {
    const z = tall(f), low = ['crouch', 'cblock'].includes(f.state) || (f.state === 'attack' && f.move?.low && f.name !== 's1'), h = f.state === 'air' ? 210 : low ? 230 : 350;
    return { x: f.x - 44 * z, y: -f.y + (f.state === 'air' ? 60 : 0), w: 88 * z, h: h * z };
  }
  const meet = (p, q) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;
  const can = o => (!DOWN.includes(o.state) || o.state === 'dizzy') && o.inv <= 0 && !(o.state === 'air' && o.juggle > 6);
  const gain = (f, n) => { f.meter = Math.min(FULL, f.meter + n); };

  // from hits o. m: the move · at: where it lands
  function strike(from, o, m, dmg, at) {
    const guard = o.state === 'block' || o.state === 'cblock' || (o.guarding && o.stun > 0);
    const holds = guard && ground(o) && (o.low ? m.level !== 'over' : m.level !== 'low');
    const push = m.push * from.facing;
    if (holds) {
      const chip = m.special || m.super ? dmg * .14 : 0; o.hp = Math.max(m.super ? 0 : 1, o.hp - chip);
      o.stun = Math.round(m.stun * .62);
      o.guarding = true; o.vx = push * .85; gain(from, 2); gain(o, 2.5); X.guard(at[0], at[1]); A.play('block'); stop = 4;
      if (o.hp <= 0) knockout(from, o);
      return false;
    }
    o.guarding = false;
    if (F.phase === 'finish') {
      stop = 8;
      o.state = 'air';
      o.anim = 'air';
      o.t = 0; o.vy = -13; o.vx = push * .8; X.impact(at[0], at[1], from.def.aura, 1.6, from.facing); A.play('heavy'); endRound(from); return true;
    }
    const chained = o.stun > 0 || o.state === 'air';
    o.taken = chained ? o.taken + 1 : 1; if (!chained) o.takenDmg = 0;
    const counter = o.state === 'attack' && o.t < (o.move?.start ?? 0);
    const real = dmg * Math.max(.32, 1 - .1 * (o.taken - 1)) * from.def.stats.power / o.def.stats.guard * (counter ? 1.2 : 1);
    o.hp = Math.max(0, o.hp - real); o.takenDmg += real; o.showT = 80; if (!m.special || !from.big) gain(from, 3 + dmg * .75); gain(o, 2 + dmg * .55);
    if (F.mode === 'training') { F.best = Math.max(F.best, o.taken); F.bestDmg = Math.max(F.bestDmg, o.takenDmg); }
    if (!F.first) {
      F.first = true; if (F.mode !== 'training') { from.say = { text: K.tx('first_blood'), t: 80 }; gain(from, 20); }
    } else if (counter) from.say = { text: K.tx('counter'), t: 50 };
    const hard = m.hard || .6;
    X.impact(at[0], at[1], m.special ? from.def.aura : '#ffcf8a', hard, from.facing); A.play(m.sfx === 'heavy' || hard > 1 ? 'heavy' : 'hit');
    stop = Math.round(5 + hard * 5); shake = Math.max(shake, hard * 9); o.flash = .55; o.flashColor = '#ffffff';
    o.move = null; o.buffer = null; if (o.state === 'super') F.superFlash = null;
    if (o.hp <= 0) { knockout(from, o, m); return true; }
    if (m.launch || m.trip || !ground(o)) {
      o.juggle++;
      o.stun = 0;
      o.vy = m.launch ? (typeof m.launch === 'number' ? m.launch : -18) : m.trip ? -8 : -10.5;
      if (o.juggle > 1) o.vy *= .92; o.vx = push * (m.trip ? .7 : .55); o.y = Math.min(o.y, -1); set(o, 'air', 'air'); o.inv = 0;
    } else {
      o.stun = m.stun + (counter ? 6 : 0); o.vx = push; set(o, 'hurt', m.level === 'low' || m.level === 'mid' && hard < 1.1 ? 'gut' : 'hurt');
    }
    // Against the edge, the one who hits slides back instead
    if ((o.x < EDGE + 60 && push < 0) || (o.x > STAGE - EDGE - 60 && push > 0)) if (ground(from) && !m.special) from.vx = -push * .8;
    return true;
  }
  const hitPoint = (f, box, o) => [clamp(box.x + box.w / 2, o.x - 46, o.x + 46) - f.facing * 14, FLOOR - clamp(box.y + box.h / 2, -o.y + 40, -o.y + 320)];

  function attackStep(f) {
    const m = f.move, o = other(f), t = f.t;
    if (!m) { set(f, 'idle', 'idle'); return; }
    if (m.special) return specialStep(f, m, o, t);
    if (t === m.start - 1 && m.step) f.vx = m.step * f.facing * 2.4;
    if (t === m.start) { f.anim = m.poses[1]; if (m.launch) X.dust(f.x, 4); }
    if (t >= m.start && t < m.start + m.active && !f.hit) {
      if (m.grab) { if (Math.abs(o.x - f.x) < 158 && ground(o) && can(o) && o.state !== 'attack') { throwing(f, o); return; } }
      else {
        const box = boxOf(f, m.box); if (can(o) && meet(box, body(o))) { f.hit = 1; f.wasHit = true; strike(f, o, m, m.dmg, hitPoint(f, box, o)); }
      }
    }
    if (f.state !== 'attack') return;
    if (m.grab && t === m.start + m.active) f.anim = 'land';
    if (ground(f) && !m.air) f.vx *= .82;
    if (!m.air && t >= m.start + m.active + m.recover) { f.move = null; set(f, 'idle', 'idle'); }
  }
  function throwing(f, o) {
    f.hit = 1; f.move = null; set(f, 'throw', 'grab0'); o.move = null; o.stun = 0; set(o, 'thrown', 'gut'); f.inv = o.inv = 70; A.play('grab');
  }
  function throwStep(f) {
    const o = other(f), d = f.facing;
    if (f.t < 10) { o.x += (f.x + d * 78 - o.x) * .4; o.facing = -d; }
    else if (f.t < 24) { f.anim = 'grab1'; o.anim = 'air'; o.x += (f.x + d * 10 - o.x) * .3; o.y += (-250 - o.y) * .3; }
    else if (f.t === 24) { f.anim = 'grab2'; o.state = 'air'; o.t = 0; o.juggle = 9; o.vy = 7; o.vx = d * 13; o.inv = 20; }
    else if (f.t === 32) {
      const dmg = 12 * f.def.stats.power / o.def.stats.guard;
      o.hp = Math.max(0, o.hp - dmg);
      o.taken = 1;
      gain(f, 16);
      gain(o, 10); X.impact(o.x, FLOOR - 30, '#ffcf8a', 1.4, d); X.dust(o.x, 10); A.play('thud'); shake = 16; stop = 7; if (o.hp <= 0) knockout(f, o);
    }
    else if (f.t > 48 && f.state === 'throw') set(f, 'idle', 'idle');
  }

  function specialStep(f, m, o, t) {
    const at = m.start, aura = f.def.aura;
    if (t < at && t % 3 === 0) X.embers(f.x + f.facing * 40, FLOOR + f.y - 210, aura, 2, 50);
    if (t === at) {
      if (m.kind !== 'teleport') f.anim = { swing: 'swing', drum: 'drum', blast: 'blast', riff: 'riffing' }[m.pose] || m.pose;
      A.play('sp_' + m.shape);
    }
    let end = at + (m.active || m.frames || 1) + m.recover;
    switch (m.kind) {
      case 'shot':
        if (t === at) {
          shots.push({ from: f, m, shape: m.shape, x: f.x + f.facing * 110, y: FLOOR + f.y - m.y, v: m.speed * f.facing * (f.big ? 1.2 : 1), t: 0, big: f.big, hits: (m.hits || 1) + (f.big ? 1 : 0), cool: 0 });
          X.flash(f.x + f.facing * 110, FLOOR + f.y - m.y, aura, 90, 8);
        }
        break;
      case 'burst':
        if (t >= at && t < at + m.active) {
          if (t === at || (m.every && (t - at) % m.every === 0)) {
            f.hit = 0;
            X.ring(f.x + f.facing * (m.x + m.w / 2), FLOOR - (m.y || 0) - 170, aura, m.w * (f.big ? 1.2 : .9), 16); shake = Math.max(shake, 6);
          }
          const box = boxOf(f, [m.x, m.w * (f.big ? 1.25 : 1), m.y || 0, m.h]);
          if (!f.hit && can(o) && meet(box, body(o))) {
            f.hit = 1;
            f.wasHit = true;
            const last = !m.every || t - at >= m.active - m.every;
            strike(f, o, { ...m, launch: m.launch || (m.every && last), hard: m.every && !last ? .7 : 1.3 }, m.dmg, hitPoint(f, box, o));
          }
        }
        break;
      case 'rush':
        if (t >= at && t < at + m.frames) {
          f.vx = m.speed * f.facing * (f.big ? 1.2 : 1); f.ghost = true; if (t % 4 === 0) X.dust(f.x, 1, -f.facing);
          if (m.every && (t - at) % m.every === 0) { f.hit = 0; }
          const box = boxOf(f, [10, m.w, m.y, m.h]), last = m.every && t - at >= m.frames - m.every;
          if (!f.hit && can(o) && meet(box, body(o))) {
            f.hit = 1;
            f.wasHit = true;
            if (Math.abs(o.x - f.x) < 110) f.vx *= .3;
            strike(f, o, { ...m, trip: m.down, launch: last ? -14 : 0, push: m.every && !last ? 9 : 12, stun: 20, hard: m.every && !last ? .7 : 1.4 }, m.dmg, hitPoint(f, box, o));
            if (!m.every) end = f.t;
          }
        } else if (t >= at + m.frames) { f.vx *= .7; f.ghost = false; }
        break;
      case 'pillar': {  // comes up under the rival, after a warning
        if (t === 4) f.mark = o.x;
        if (t > 4 && t < at) {
          f.mark += clamp(o.x - f.mark, -4, 4) * (t < at - 9 ? 1 : 0);
          if (t % 4 === 0) { X.embers(f.mark, FLOOR - 4, aura, 3, 34); X.ring(f.mark, FLOOR, aura, 70, 10, .25); }
        }
        const spots = f.big ? [-120, 0, 120] : [0];
        if (t === at) {
          spots.forEach(dx => {
            X.column(f.mark + dx, aura, m.w * .7, 26);
            X.rocks(f.mark + dx, 9, m.shape === 'lava' ? '#5a2a1a' : '#4a4048'); X.embers(f.mark + dx, FLOOR - 120, aura, 12, 90);
          });
          shake = 14;
        }
        if (t >= at && t < at + m.active && !f.hit && can(o) && o.y > -m.h)
          if (spots.some(dx => Math.abs(o.x - f.mark - dx) < m.w * .6 + 20)) {
            f.hit = 1; f.wasHit = true; strike(f, o, { ...m, hard: 1.4, launch: -19 }, m.dmg, [o.x, FLOOR - 140]);
          }
        break;
      }
      case 'teleport':
        if (t === 4) { X.flash(f.x, FLOOR - 190, aura, 180, 12); A.play('sp_blackout'); F.dim = .8; }
        if (t === m.start) {
          X.embers(f.x, FLOOR - 190, aura, 16, 90);
          f.x = clamp(o.x + (o.x > f.x ? 1 : -1) * 120, EDGE, STAGE - EDGE);
          f.facing = o.x > f.x ? 1 : -1;
          f.anim = 'land'; X.flash(f.x, FLOOR - 190, aura, 160, 10); f.inv = 6; f.ai.plan = K.pick(['punch', 'sweep', 'kick']); f.ai.t = 20;
        }
        if (f.big && t === m.start + 4) { doMove(f, 'upper'); return; }
        break;
    }
    if (f.t >= end && f.state === 'attack') { f.move = null; f.ghost = false; f.cool = m.kind === 'shot' ? 20 : 46; set(f, 'idle', 'idle'); }
  }

  function shotStep() {
    for (const s of shots) {
      const o = other(s.from), m = s.m, z = s.big ? 1.3 : 1;
      s.t++; s.x += s.v; if (s.cool) s.cool--;
      if (m.chase && s.t < 60) s.y += clamp(FLOOR + o.y - 200 - s.y, -1, 1) * m.chase * 60;
      if (m.back && s.t > 26 && !s.returned) {
        s.v -= Math.sign(s.v0 ??= s.v) * 1.2; if (Math.sign(s.v) !== Math.sign(s.v0)) s.returned = true;
      } else if (s.returned) { s.v = clamp(s.v - Math.sign(s.v0) * 1.2, -18, 18); if (Math.abs(s.x - s.from.x) < 40) s.dead = true; }
      X.trail(s, s.from.def.aura);
      const box = { x: s.x - m.w * z / 2, w: m.w * z, y: FLOOR - s.y - m.h * z / 2, h: m.h * z };
      if (!s.cool && !s.dead && can(o) && meet(box, body(o))) {
        s.hits--; s.cool = 12; if (s.hits <= 0) s.dead = true; s.from.wasHit = true;
        const f = s.from, face = f.facing; f.facing = Math.sign(s.v) || face;
        strike(f, o, { ...m, trip: m.down && s.hits <= 0, stun: 24, push: 9, hard: 1.1 }, m.dmg, [o.x - Math.sign(s.v) * 30, s.y]); f.facing = face;
      }
      const c = shots.find(q => q !== s && q.from !== s.from && !q.dead && !s.dead && Math.abs(q.x - s.x) < 60 && Math.abs(q.y - s.y) < 110);
      if (c) { X.impact(s.x, s.y, '#ffffff', 1.2); A.play('block'); if (s.big === c.big) s.dead = c.dead = true; else (s.big ? c : s).dead = true; }
      if (s.x < -120 || s.x > STAGE + 120 || s.t > 200) s.dead = true;
    }
    shots = shots.filter(s => !s.dead);
  }

  // ── Caos Total ────────────────────────────────────────
  function superStep(f) {
    const o = other(f), t = f.t, d = f.facing, aura = f.def.aura;
    if (!f.hit) {
      if (t < 8) return;
      if (t === 8) { f.anim = 'run'; A.play('whoosh'); }
      f.vx = 19 * d; f.ghost = true; X.embers(f.x, FLOOR - 180, aura, 3, 80);
      if (can(o) && o.y > -180 && Math.abs(o.x - f.x) < 135) {
        const holds = ['block', 'cblock'].includes(o.state) || (o.guarding && o.stun > 0);
        f.vx = 0; f.ghost = false;
        if (holds) {
          strike(f, o, { super: true, level: 'mid', stun: 40, push: 16 }, 40, [o.x - d * 30, FLOOR - 200]);
          f.move = null; f.stun = 12; set(f, 'idle', 'idle'); return;
        }
        f.hit = 1;
        f.t = 0;
        f.inv = 200;
        o.inv = 200;
        o.move = null;
        o.stun = 0;
        o.vx = o.vy = 0;
        o.y = 0;
        set(o, 'script', 'hurt');
        o.facing = -d;
        f.anim = { guitar: 'riffing', mic: 'scream', sticks: 'blast', light: 'aim', claws: 'blast' }[f.def.look.tool];
        A.play('heavy'); shake = 14; stop = 10; o.taken = 0; o.takenDmg = 0;
      } else if (t > 34) { f.vx = 0; f.ghost = false; f.move = null; f.inv = 0; f.stun = 16; set(f, 'idle', 'idle'); }
      return;
    }
    // It connected: ten blows with the fighter's own power, then a launch
    F.dim = 1; f.x += (o.x - d * 190 - f.x) * .2; o.x = clamp(o.x, EDGE + 200, STAGE - EDGE - 200);
    if (t % 9 === 0 && t <= 90) {
      const real = (t === 90 ? 9 : 3) * f.def.stats.power / o.def.stats.guard, y = FLOOR - rand(90, 300);
      o.hp = Math.max(t < 90 ? 1 : 0, o.hp - real);
      o.taken++; o.takenDmg += real; o.showT = 80; o.anim = o.taken % 2 ? 'hurt' : 'gut'; o.flash = .6; shake = 12;
      X.impact(o.x, y, aura, 1.2, d); A.play(t % 2 ? 'hit' : 'heavy');
      const e = f.def.super;
      if (e === 'lightning') {
        f.bolt = 6; X.column(o.x + rand(-60, 60), aura, 26, 10);
      } else if (e === 'quake' || e === 'chaos') {
        X.column(o.x + rand(-90, 90), aura, 54, 18); X.rocks(o.x, 5);
      } else if (e === 'light') X.column(o.x + rand(-140, 140), aura, 34, 14);
        else X.ring(o.x - d * 70, y, aura, 190, 16);
    }
    if (t < 90 && t % 4 === 0) {
      const s = { voice: 'wave', feedback: 'saw', blast: 'sticks', light: 'beam', lightning: 'bolt', quake: 'quake', chaos: 'fire' }[f.def.super];
      (F.sprays ||= []).push({ s, x: f.x + d * 90, y: s === 'quake' ? FLOOR : FLOOR - rand(140, 280), d, t: 0, c: aura });
    }
    if (t === 96) {
      f.inv = 0;
      o.inv = 0;
      o.juggle = 5;
      o.y = -1;
      o.vy = -20;
      o.vx = d * 9;
      set(o, 'air', 'air');
      X.impact(o.x, FLOOR - 180, aura, 2.4, d);
      X.ring(o.x, FLOOR - 160, aura, 420, 28); A.play('ko'); shake = 26; stop = 14; if (o.hp <= 0) { knockout(f, o); return; }
    }
    if (t > 118 && f.state === 'super') { f.move = null; set(f, 'idle', 'idle'); }
  }

  // ── Rounds ────────────────────────────────────────────
  function knockout(w, l) {
    if (F.mode === 'training') {
      l.hp = 100; l.trail = 100; if (l.state !== 'air') { set(l, 'air', 'air'); l.y = -1; l.vy = -10; l.vx = w.facing * 6; } return;
    }
    shots = [];
    w.buffer = null; l.stun = 0; l.move = null; l.guarding = false; slow = 46; shake = 20; X.ring(l.x, FLOOR + l.y - 170, '#ffffff', 460, 30);
    if (w.wins + 1 >= 2 && F.phase === 'play') {
      // The deciding blow doesn't end it: whoever gave it is freed at once, on the ground or in the air, and the loser stands dazed
      F.phase = 'finish';
      F.pt = 0;
      w.ghost = false; w.move = null; w.inv = 0; w.vx *= .3; set(w, ground(w) ? 'idle' : 'jump', ground(w) ? 'idle' : 'fallin'); w.airHit = true;
      l.vx = 0; l.inv = 0; set(l, 'dizzy', 'dizzy'); say(K.tx('finish_it'), 100, '#ff2a1a'); A.play('finish'); A.duck(true); return;
    }
    l.vy = -14;
    l.y = Math.min(l.y, -1); l.vx = w.facing * 8; set(l, 'air', 'air'); w.move = null; w.ghost = false; if (ground(w)) set(w, 'idle', 'idle');
    endRound(w);
  }
  function endRound(w) {
    F.phase = 'ko'; F.pt = 0; F.winner = w; A.duck(false);
    if (!w) { say(K.tx('time'), 110); return; }
    w.wins++; const clean = w.hp >= 99.5;
    say(F.timeOut ? K.tx('time') : clean ? K.tx('perfect') : K.tx('ko'), 110, clean ? '#ffd23a' : '#ff2a1a'); A.play('ko');
    other(w).lost = true;
  }
  const winPose = f => ({ mic: 'winmic', guitar: 'rocking', sticks: 'windrum' }[f.def.look.tool] || 'win');

  function phases(inputs) {
    F.pt++;
    if (F.phase === 'intro') {
      F.zoom += (1 - F.zoom) * .03; if (F.pt === 78) { say(K.tx('fight'), 46, '#ff2a1a'); A.play('fight'); } if (F.pt > 92) F.phase = 'play';
    }
    else if (F.phase === 'play' && F.mode !== 'training') {
      if (++F.tick >= 60) { F.tick = 0; F.time--; if (F.time <= 10 && F.time > 0) A.play('tick'); }
      if (F.time <= 0) {
        F.timeOut = true;
        const w = Math.abs(a.hp - b.hp) < .01 ? null : a.hp > b.hp ? a : b;
        F.list.forEach(f => { f.move = null; f.ghost = false; if (ground(f)) set(f, 'idle', 'idle'); });
        shots = []; endRound(w); if (w) set(other(w), 'ko', 'knees'); F.timeOut = false;
      }
    } else if (F.phase === 'finish') {
      const w = a.state === 'dizzy' ? b : a, l = other(w), inp = inputs[w === a ? 0 : 1];
      const ask = w.cpu ? F.pt === 80 && w.ai.skill > .35 : inp.down && inp.hit.special;
      if (ask && ground(w) && ['idle', 'walk', 'run', 'crouch', 'block', 'cblock', 'land', 'attack'].includes(w.state)) {
        K.finals.start(F, w, l); return;
      }
      if (F.pt > 300) { l.y = -1; l.vy = -6; l.vx = -l.facing * 3; set(l, 'air', 'air'); endRound(w); }
    } else if (F.phase === 'final') { if (K.finals.step(F)) { F.phase = 'finale'; F.pt = 0; } }
    else if (F.phase === 'finale' && F.pt === 1) {
      const w = F.final.w; endRound(w); say(K.tx('finisher'), 130, w.def.aura, w.def.name); set(w, 'win', winPose(w));
    }
    if (F.phase === 'ko') {
      const w = F.winner;
      if (F.pt === 60 && w && ground(w)) { w.move = null; set(w, 'win', winPose(w)); A.play('cheer'); }
      if (F.pt > (F.final ? 230 : 190)) { if (w && w.wins >= 2) { F.over = w; F.on = false; } else { F.round++; newRound(); } }
    }
  }

  // ── Moving ────────────────────────────────────────────
  function move(f) {
    f.t++;
    f.clock++;
    if (f.inv > 0) f.inv--;
    if (f.cool > 0) f.cool--;
    if (f.broke > 0) f.broke--; if (f.flash > 0) f.flash -= .08; if (f.showT > 0) f.showT--; if (f.say && --f.say.t <= 0) f.say = null;
    if (f.state === 'script') return;
    if (f.state === 'attack') attackStep(f); else if (f.state === 'super') superStep(f); else if (f.state === 'throw') throwStep(f);
    if (f.stun > 0) {
      f.stun--;
      f.vx *= .86;
      if (f.guarding) f.anim = f.low ? 'cblock' : 'block';
      if (!f.stun) { f.guarding = false; f.vx = 0; if (f.state === 'hurt') set(f, 'idle', 'idle'); }
    }
    if (f.state === 'thrown') return;
    if (f.y < 0 || f.vy < 0) {
      f.vy += f.state === 'air' ? GRAV * (.86 + f.juggle * .05) : GRAV; f.y += f.vy;
      if (f.state === 'jump' && f.vy > 3) f.anim = 'fallin';
      if (f.y >= 0) {
        f.y = 0;
        if (f.state === 'air') {
          X.dust(f.x, 9);
          A.play('thud');
          shake = Math.max(shake, 8);
          if (f.vy > 13 && !f.bounced) {
            f.bounced = true; f.vy = -6; f.vx *= .6; f.y = -1;
          } else {
              f.bounced = false; f.vy = 0; f.vx *= .3; f.juggle = 0; set(f, f.hp <= 0 || f.lost ? 'ko' : 'down', 'down');
            }
        }
        else {
          f.vy = 0;
          f.vx = 0; f.airHit = false; if (f.state === 'attack' || f.state === 'jump') { f.move = null; set(f, 'land', 'land'); } X.dust(f.x, 3);
        }
      }
    }
    if (f.state === 'dizzy') f.vx = 0;
    if (f.state === 'land' && f.t > 4) set(f, 'idle', 'idle');
    if (f.state === 'hop') { f.vx *= .9; if (f.t > 16) set(f, 'idle', 'idle'); }
    if (f.state === 'down') { f.vx *= .85; if (f.t > 26) { set(f, 'rise', 'rise'); } }
    if (f.state === 'rise') { f.vx = 0; f.inv = 8; if (f.t > 14) set(f, 'idle', 'idle'); }
    if (f.state === 'ko') f.vx *= .85;
    f.x = clamp(f.x + f.vx, EDGE, STAGE - EDGE);
    if (ground(f) && free(f) && f.state !== 'run') f.facing = other(f).x >= f.x ? 1 : -1;
  }
  const QUICK = ['attack', 'super', 'throw', 'hurt', 'air'];
  function pose(f) {
    const dx = (f.x - (f.lastX ?? f.x)) * f.facing, dy = f.y - (f.lastY ?? f.y);
    K.motion.follow(f.now, K.motion.at(f.anim, f.clock), QUICK.includes(f.state) ? .48 : f.state === 'script' ? f.rate || .3 : .3);
    if (f.turned !== f.facing) { f.turned = f.facing; f.chains = null; }
    f.J = R.solve(f.now, f.def, f); R.swing(f, clamp(dx, -14, 14), clamp(dy, -10, 10)); f.lastX = f.x; f.lastY = f.y;
    if (f.ghost && f.clock % 3 === 0) f.ghosts.push({ x: f.x, y: f.y, facing: f.facing, life: 12, cv: null });
    f.ghosts.forEach(h => h.life--); f.ghosts = f.ghosts.filter(h => h.life > 0);
    f.trail += (f.hp - f.trail) * (f.stun || f.state === 'air' ? .01 : .07);
  }

  // One step of the fight. inputs: what each player holds and has just pressed
  F.step = inputs => {
    if (F.superFlash) {
      const s = F.superFlash;
      s.t++;
      F.dim = 1;
      s.f.clock++;
      K.motion.follow(s.f.now, K.motion.at('charge'), .25);
      s.f.J = R.solve(s.f.now, s.f.def, s.f);
      X.step(); if (s.t % 2) X.embers(s.f.x, FLOOR + s.f.y - 190, s.f.def.aura, 5, 110); if (s.t > 48) F.superFlash = null; return;
    }
    F.dim = Math.max(0, F.dim - .06); if (F.banner && ++F.banner.t > F.banner.life) F.banner = null;
    if (stop > 0) { stop--; F.list.forEach(f => { f.flash = Math.max(0, f.flash - .05); }); hold(inputs); return; }
    if (slow > 0) { slow--; if (slow % 3) { hold(inputs); return; } }
    const live = F.phase === 'play' || F.phase === 'finish';
    const mine = [inputs[0], b.cpu ? F.mode === 'training' ? dummy(b) : K.think(b, a, shots, F) : inputs[1]];
    if (live) F.list.forEach((f, i) => { if (f.state !== 'dizzy' && f.state !== 'script') control(f, mine[i]); });
    phases(inputs);
    F.list.forEach(move);
    if (F.phase !== 'final') shotStep();
    if (F.mode === 'training')
      F.list.forEach(f => {
        if (!f.stun && f.state !== 'air' && other(f).state !== 'super') {
          f.hp = Math.min(100, f.hp + 1.2); if (f.meter < FULL && f.state !== 'attack' && f.state !== 'super') f.meter = Math.min(FULL, f.meter + 2);
        }
      });
    // Kept apart, on the stage and in the picture
    const [l, r] = a.x < b.x ? [a, b] : [b, a], gap = 118 * (tall(a) + tall(b)) / 2;
    if (F.phase !== 'final' && !['air', 'thrown', 'throw', 'down', 'ko'].includes(l.state) && !['air', 'thrown', 'throw', 'down', 'ko'].includes(r.state) && Math.abs(l.y - r.y) < 200 && r.x - l.x < gap) {
      const p = (gap - r.x + l.x) / 2; l.x = clamp(l.x - p, EDGE, STAGE - EDGE - gap); r.x = clamp(r.x + p, l.x + gap * .98, STAGE - EDGE);
    }
    if (F.phase !== 'final') { const c = F.vx; F.list.forEach(f => { f.x = clamp(f.x, c - W / 2 + 50, c + W / 2 - 50); }); }
    F.list.forEach(pose); X.step();
    (F.sprays ||= []).forEach(s => { s.x += s.d * 26; s.t++; }); F.sprays = F.sprays.filter(s => s.t < 9);
    // The camera
    const midX = (a.x + b.x) / 2, far = Math.abs(a.x - b.x), want = F.focus ? F.focus.x : midX;
    F.vx += (clamp(want, W / 2, STAGE - W / 2) - F.vx) * .12;
    const zoom = F.focus ? F.focus.z : F.phase === 'intro' ? F.zoom : F.phase === 'finish' ? 1.1 : clamp(1.1 - (far - 300) / 3400, 1, 1.09);
    F.zoom += (zoom - F.zoom) * .06; if (shake > 0) shake *= .86; if (shake < .4) shake = 0;
  };
  // Presses made while the picture is stopped still count
  function hold(inputs) {
    F.list.forEach((f, i) => {
      if (f.cpu) return;
      const inp = inputs[i], fwd = f.facing > 0 ? inp.right : inp.left, w = inp.hit.special && inp.block || inp.hit.block && inp.special ? 'power' : inp.hit.special ? 'special' : inp.hit.punch ? 'punch' : inp.hit.kick ? 'kick' : null;
      if (w) { f.buffer = { want: w, down: inp.down, fwd, up: inp.up }; f.bufT = 11; }
    });
  }
  F.shake = n => { shake = Math.max(shake, n); };
  F.set = set; F.shots = () => shots; F.breakable = breakable;

  // ── The computer ──────────────────────────────────────
  const press = (inp, k) => { inp[k] = true; inp.hit[k] = true; };
  function dummy(f) {
    const inp = { hit: {} };
    if (F.dummy === 'block') {
      inp.block = true; inp.down = a.move?.level === 'low';
    } else if (F.dummy === 'crouch') inp.down = true;
      else if (F.dummy === 'jump' && ground(f) && f.t > 40) press(inp, 'up'); else if (F.dummy === 'fight') return K.think(f, a, shots, F);
    return inp;
  }
  K.think = (f, o, shots, F) => {
    const inp = { hit: {} }, ai = f.ai, s = ai.skill, d = Math.abs(o.x - f.x), to = o.x > f.x ? 'right' : 'left', away = to === 'right' ? 'left' : 'right';
    if (F.phase === 'finish') { if (F.pt > 90) { if (d > 150) inp[to] = true; else if (F.pt % 30 === 0) press(inp, 'punch'); } return inp; }
    if (['hurt', 'air'].includes(f.state)) {
      if (breakable(f) && f.taken >= 3 && Math.random() < s * .035) { inp.block = true; press(inp, 'special'); } return inp;
    }
    // Following up a blow that landed
    if (f.state === 'attack' && f.wasHit && !f.move?.special) {
      if (f.t % 4 === 0 && Math.random() < s * 1.05) {
        if (f.name === 'hook' || f.name === 'kick') {
          if (o.state !== 'block' && f.meter >= FULL && Math.random() < .5) {
            inp.block = true; press(inp, 'special');
          } else { inp.down = Math.random() < .5; press(inp, 'special'); }
        }
        else if (f.name === 'upper') { if (Math.random() < .5) press(inp, 'special'); else { inp.up = true; press(inp, 'kick'); } }
        else press(inp, Math.random() < .75 ? 'punch' : 'kick');
      }
      return inp;
    }
    if (!free(f) && f.state !== 'jump') return inp;
    // Guarding: reads the blow after a moment, better the higher the skill
    const threat = o.state === 'attack' && !o.move?.air && d < 230 || o.state === 'super', shot = shots.find(q => q.from !== f && Math.abs(q.x - f.x) < 230 && Math.sign(q.v) === Math.sign(f.x - q.x));
    if (threat || shot || (o.state === 'attack' && d < 200)) {
      if (ai.saw !== (o.id || shot)) {
        ai.saw = o.id || shot; ai.guard = Math.random() < .06 + s * .62; ai.leap = shot && Math.random() < .3 + s * .2;
      }
      if (o.t > 11 - s * 9 || shot) {
        if (shot && ai.leap && Math.abs(shot.x - f.x) < 170 && ground(f)) { press(inp, 'up'); inp[to] = true; return inp; }
        if (ai.guard) { inp.block = true; const lv = o.move?.level; inp.down = (lv === 'low' || shot?.m.low) && Math.random() < .5 + s; return inp; }
      }
    }
    // Rising blow against a jump; a throw against a guard
    if (o.y < -40 && o.vy > 0 && d < 190 && Math.random() < s * .16) { inp.down = true; press(inp, 'punch'); return inp; }
    if (['block', 'cblock'].includes(o.state) && d < 140 && Math.random() < .02 + s * .1) { inp[to] = true; press(inp, 'punch'); return inp; }
    if (!ground(f)) { if (d < 190 && f.vy > 0 && !f.airHit) press(inp, Math.random() < .6 ? 'kick' : 'punch'); return inp; }
    if (o.state === 'down' || o.state === 'rise') { if (d < 170) inp[away] = true; return inp; }
    if (--ai.t <= 0) {
      ai.t = 8 + rand(34 - s * 24) | 0; const r = Math.random();
      if (f.meter >= FULL && d < 420 && r < .25 + s * .35) ai.plan = d < 300 && o.state !== 'block' ? 'super' : 'near';
      else if (d > 480) ai.plan = r < .34 ? 'shoot' : r < .5 && s > .4 ? 'run' : r < .9 ? 'near' : 'wait';
      else if (d > 210) ai.plan = r < .42 ? 'near' : r < .56 ? 'shoot' : r < .7 ? 'leap' : r < .84 ? 'special' : r < .92 ? 'run' : 'wait';
      else ai.plan = r < .3 ? 'punch' : r < .44 ? 'kick' : r < .55 ? 'sweep' : r < .63 ? 'axe' : r < .7 ? 'upper' : r < .8 ? (['block', 'cblock'].includes(o.state) ? 'grab' : 'punch') : r < .88 ? 'back' : r < .94 ? 'special' : 'guard';
    }
    const once = () => { ai.plan = 'wait'; };
    switch (ai.plan) {
      case 'near': inp[to] = true; if (d < 160) ai.t = 0; break;
      case 'run': if (f.state !== 'run') { f.state = 'run'; f.t = 0; f.anim = 'run'; }
        inp[to] = true; if (d < 180) { press(inp, 'punch'); once(); } break;
      case 'shoot': press(inp, 'special'); if (f.meter >= SEG * 1.5 && s > .5) inp.block = true; once(); break;
      case 'special': inp.down = true; press(inp, 'special'); once(); break;
      case 'super': inp.block = true; press(inp, 'special'); once(); break;
      case 'leap': press(inp, 'up'); inp[to] = true; once(); break;
      case 'punch': if (d < 165) { press(inp, 'punch'); once(); } else inp[to] = true; break;
      case 'kick': if (d < 190) { press(inp, 'kick'); once(); } else inp[to] = true; break;
      case 'sweep': if (d < 200) { inp.down = true; press(inp, 'kick'); once(); } else inp[to] = true; break;
      case 'axe': if (d < 180) { inp[to] = true; press(inp, 'kick'); once(); } else inp[to] = true; break;
      case 'upper': inp.down = d < 150; if (d < 150) { press(inp, 'punch'); once(); } else inp[to] = true; break;
      case 'grab': inp[to] = true; if (d < 145) { press(inp, 'punch'); once(); } break;
      case 'back': inp[away] = true; break;
      case 'guard': inp.block = true; break;
    }
    return inp;
  };

  // ── The picture ───────────────────────────────────────
  F.draw = (g, scale, t) => {
    const s = F.stage, beat = A.beat(), cam = F.vx - STAGE / 2;
    const sx = K.options.shake && shake ? rand(-shake, shake) : 0, sy = K.options.shake && shake ? rand(-shake, shake) * .6 : 0;
    g.save(); g.translate(sx, sy);
    g.translate(W / 2, FLOOR); g.scale(F.zoom, F.zoom); g.translate(-W / 2, -FLOOR);
    K.drawStage(g, s, cam, t, beat);
    const dim = F.superFlash || F.phase === 'final' ? 1 : F.dim;
    if (dim > .02) { g.fillStyle = `rgba(2,0,6,${.68 * dim})`; g.fillRect(-80, -80, W + 160, H + 160); }
    g.save(); g.translate(W / 2 - F.vx, 0);
    K.finals.back(g, F, t);
    const order = F.list.slice().sort((p, q) => (['attack', 'super', 'throw'].includes(p.state) ? 1 : 0) - (['attack', 'super', 'throw'].includes(q.state) ? 1 : 0));
    // With low effects each fighter is painted anew every other frame, in turns
    order.forEach(f => { if (f.J && !f.hidden && (K.options.effects || !f.cv || (t + f.side) % 2)) R.paint(f, s, Math.min(1.5, scale * F.zoom)); });
    order.forEach(f => {
      if (!f.J || f.hidden) return;
      const y = FLOOR + f.y, k = clamp(1 + f.y / 420, .25, 1);
      if (!f.sunk) {
        g.save();
        g.globalAlpha = s.wet * .5 * k;
        g.beginPath();
        g.rect(f.x - 370, FLOOR, 740, H - FLOOR);
        g.clip(); g.translate(0, FLOOR * 2 + 2); g.scale(1, -1); R.stamp(g, f, f.x, y, f.facing); g.restore();
        g.fillStyle = `rgba(0,0,0,${.5 * k})`;
        g.beginPath(); g.ellipse(f.x, FLOOR + 3, (f.state === 'down' || f.state === 'ko' ? 170 : 100) * k * tall(f), 12 * k, 0, 0, 7); g.fill();
      }
    });
    order.forEach(f => {
      if (!f.J || f.hidden) return;
      const y = FLOOR + f.y;
      if (f.meter >= FULL || f.state === 'super' || f.big && f.state === 'attack') {
        I.lightOn(g);
        I.glow(g, f.x, y - 170, 220, f.def.aura, .3 + .14 * Math.sin(t / 5), 280);
        I.lightOff(g); if (t % 5 === 0) X.embers(f.x, y - 90, f.def.aura, 1, 80);
      }
      f.ghosts.forEach(h => {
        g.save(); g.globalCompositeOperation = 'lighter'; R.stamp(g, f, h.x, FLOOR + h.y, h.facing, h.life / 12 * .35); g.restore();
      });
      g.save(); if (f.sunk) { g.beginPath(); g.rect(f.x - 370, -100, 740, FLOOR + 104); g.clip(); }
      R.stamp(g, f, f.x + (stop > 0 && f.state === 'hurt' ? rand(-5, 5) : 0), y + (f.sunk || 0), f.facing, f.fade ?? 1, f.zoom || 1); g.restore();
      if (f.state === 'dizzy')
        for (let i = 0; i < 4; i++) {
          const an = t / 11 + i * 1.571;
          I.lightOn(g); I.glow(g, f.x + Math.cos(an) * 42, y - 390 * tall(f) + Math.sin(an) * 10, 15, '#ffd23a', .9); I.lightOff(g);
        }
      if (f.bolt > 0) {
        f.bolt--;
        I.lightOn(g);
        const o = other(f);
        I.bolt(g, [f.x + f.facing * 90, y - 230], [o.x, FLOOR - rand(100, 300)], f.def.aura, 5);
        I.bolt(g, [o.x + rand(-60, 60), -20], [o.x, FLOOR - 200], '#ffffff', 4, 26); I.lightOff(g);
      }
    });
    F.sprays?.forEach(p => X.shape(g, p.s, p.x, p.y, p.d, p.t, p.c, true));
    shots.forEach(p => X.shape(g, p.shape, p.x, p.y, Math.sign(p.v) || 1, p.t, p.from.def.aura, p.big));
    F.list.forEach(f => {
      if (f.state === 'attack' && f.move?.shape && f.t >= f.move.start && f.t < f.move.start + (f.move.active || f.move.frames || 0)) specialGlow(g, f, f.move, t);
    });
    X.draw(g); K.finals.front(g, F, t);
    g.restore();
    K.drawAir(g, s, cam, t, beat);
    g.restore();
  };
  // The light of the specials that stay with the fighter
  function specialGlow(g, f, m, t) {
    const c = f.def.aura, d = f.facing, k = f.t - m.start, y = FLOOR + f.y; I.lightOn(g);
    if (m.shape === 'growl')
      for (let i = 0; i < 4; i++) {
        const r = 60 + ((k * 16 + i * 60) % 240);
        g.globalAlpha = 1 - r / 300;
        g.strokeStyle = i % 2 ? c : '#ffffff';
        g.lineWidth = 9 - r / 40; g.beginPath(); g.ellipse(f.x + d * 60, y - 260, r, r * 1.05, 0, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
      }
    else if (m.shape === 'tremolo')
      for (let i = 0; i < 6; i++) {
        g.globalAlpha = .85 - i * .1;
        g.strokeStyle = i % 2 ? c : '#ffffff';
        g.lineWidth = 3;
        g.beginPath();
        for (let x = 0; x <= 200; x += 10)
          g.lineTo(f.x + d * (30 + x), y - 110 - i * 34 + Math.sin(x / 13 + t * .9 + i) * 15 * Math.sin(x / 200 * Math.PI));
        g.stroke();
      }
    else if (m.shape === 'swing') {
      g.globalAlpha = .7;
      g.strokeStyle = c;
      g.lineWidth = 34;
      g.beginPath();
      g.arc(f.x + d * 10, y - 190, 150, d > 0 ? -1.4 : Math.PI + 1.4, d > 0 ? .5 : Math.PI - .5, d < 0);
      g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.stroke();
    }
    else if (m.shape === 'blast')
      for (let i = 0; i < 3; i++) {
        const an = rand(-.8, .8);
        g.globalAlpha = .7;
        g.strokeStyle = i ? c : '#ffffff';
        g.lineWidth = 5; g.beginPath(); g.moveTo(f.x + d * 60, y - 200 + an * 60); g.lineTo(f.x + d * 175, y - 200 + an * 150); g.stroke();
      }
    I.lightOff(g); g.globalAlpha = 1;
  }
})();
