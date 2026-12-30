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

// Kombat of Chaos: keyboards, gamepads and the touch pad, merged into what each player holds
// (pads) and has just pressed (pads[p].hit); and taps on the picture, for the menus.
(() => {
  'use strict';
  const K = window.Kombat, N = K.input = {};
  const KEYS = [
    { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], punch: ['KeyJ'], kick: ['KeyK'], block: ['KeyL'], special: ['KeyI'], power: ['KeyO'], start: ['Enter', 'Space'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], punch: ['Numpad1', 'Comma'], kick: ['Numpad2', 'Period'], block: ['Numpad3', 'Slash'], special: ['Numpad5', 'Semicolon'], power: ['Numpad6', 'Quote'], start: ['NumpadEnter'] },
  ];
  const BTN = N.BTN = ['left', 'right', 'up', 'down', 'punch', 'kick', 'block', 'special', 'power', 'start'];
  const held = new Set(), tapped = new Set(), touch = {}, pulse = {};  // tapped, pulse: a press shorter than a frame still counts once
  const prev = [{}, {}];
  N.pads = [{ hit: {} }, { hit: {} }]; N.typed = ''; N.tap = null; N.escape = false;
  let tapNext = null, escNext = false;
  const wake = () => K.audio.wake();

  addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'Quote'].includes(e.code)) e.preventDefault();
    wake(); if (e.repeat) return;
    if (e.code === 'Escape') escNext = true;
    if (e.code === 'KeyM') K.audio.mute();
    held.add(e.code); tapped.add(e.code);
    if (e.key.length === 1) N.typed = (N.typed + e.key.toUpperCase()).slice(-12);
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); Object.keys(touch).forEach(k => { touch[k] = false; }); });

  // Where a finger is over a box, from 0 to 1 each way; the page may have turned the game a quarter (.kombat-turned)
  const over = (box, e) => {
    const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    return document.body.classList.contains('kombat-turned') ? [y, 1 - x] : [x, y];
  };
  // Buttons of the touch pad, and its stick: eight ways from the middle of the circle
  document.querySelectorAll('[data-pad]').forEach(b => {
    const k = b.dataset.pad;
    const on = e => {
      e.preventDefault(); touch[k] = pulse[k] = true; b.classList.add('on'); wake();
    };
    const off = e => { e.preventDefault(); touch[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => b.addEventListener(t, off));
  });
  const stick = document.querySelector('[data-stick]');
  if (stick) {
    const knob = stick.firstElementChild, DIR = ['left', 'right', 'up', 'down'];
    const aim = e => {
      e.preventDefault();
      const [x, y] = over(stick, e).map(v => v * 2 - 1), d = Math.hypot(x, y), far = d > .28;
      const want = { left: far && x < -.38 * d, right: far && x > .38 * d, up: far && y < -.5 * d, down: far && y > .42 * d };
      DIR.forEach(k => { if (want[k] && !touch[k]) pulse[k] = true; touch[k] = want[k]; });
      const m = Math.min(1, d) / (d || 1) * 34; knob.style.transform = `translate(${x * m}%, ${y * m}%)`;
    };
    const drop = e => { e.preventDefault(); DIR.forEach(k => { touch[k] = false; }); knob.style.transform = ''; };
    stick.addEventListener('pointerdown', e => { stick.setPointerCapture(e.pointerId); wake(); aim(e); });
    stick.addEventListener('pointermove', e => { if (stick.hasPointerCapture(e.pointerId)) aim(e); });
    ['pointerup', 'pointercancel'].forEach(t => stick.addEventListener(t, drop));
  }
  const cv = document.getElementById('kombat');
  cv.addEventListener('pointerdown', e => {
    wake(); const [x, y] = over(cv, e); tapNext = { x: x * K.W, y: y * K.H };
  });

  // Once per frame. two: both players here; alone, every device drives player 1
  N.read = two => {
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    for (let p = 0; p < 2; p++) {
      const s = {}, sides = two ? [p] : [0, 1];
      BTN.forEach(b => { s[b] = sides.some(i => KEYS[i][b].some(k => held.has(k) || tapped.has(k))) || (p === 0 && (!!touch[b] || !!pulse[b])); });
      const pad = two ? gp[p] : gp[0];
      if (pad) {
        const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0, bt = i => pad.buttons[i] && pad.buttons[i].pressed;
        s.left ||= ax < -.5 || bt(14); s.right ||= ax > .5 || bt(15); s.up ||= ay < -.5 || bt(12); s.down ||= ay > .5 || bt(13);
        s.punch ||= bt(0); s.kick ||= bt(1); s.block ||= bt(2) || bt(4) || bt(6); s.special ||= bt(3); s.power ||= bt(5) || bt(7); s.start ||= bt(9);
      }
      const hit = {}; BTN.forEach(b => { hit[b] = !!s[b] && !prev[p][b]; }); prev[p] = { ...s };
      if (s.power) { s.block = s.special = true; hit.special ||= hit.power; }  // one button for block + special
      N.pads[p] = { ...s, hit };
    }
    BTN.forEach(b => { pulse[b] = false; }); tapped.clear();
    N.tap = tapNext; tapNext = null; N.escape = escNext; escNext = false;
  };
  N.any = k => N.pads[0].hit[k] || N.pads[1].hit[k];
  N.ok = () => N.any('start') || N.any('punch');
  N.tapIn = (x, y, w, h) => !!N.tap && N.tap.x >= x && N.tap.x <= x + w && N.tap.y >= y && N.tap.y <= y + h;
  N.clear = () => { N.tap = null; N.pads.forEach(p => { p.hit = {}; }); };
})();
