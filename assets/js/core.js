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

// Kombat of Chaos: what every other script shares. The game's measures, maths, colours, the
// page's text, the saved options and the pictures. Each script adds its part to window.Kombat.
(() => {
  'use strict';
  const K = window.Kombat = {
    VERSION: '2.0',            // shown on the title screen
    W: 1280, H: 720,           // the picture, in game units (the canvas scales it to the screen)
    FLOOR: 636,                // where the fighters stand
    HORIZON: 520,              // where the floor meets the backdrop
    STAGE: 2100,               // width of a stage
  };

  // ── Maths and colours ─────────────────────────────────
  K.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  K.lerp = (a, b, t) => a + (b - a) * t;
  K.ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  K.out = t => 1 - (1 - K.clamp(t, 0, 1)) ** 3;
  K.rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  K.pick = list => list[Math.floor(Math.random() * list.length)];
  K.rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mixes = {};
  K.mix = (a, b, t) => {  // two #rrggbb colours blended, kept because the same few are asked for every frame
    const key = a + b + t;
    if (!mixes[key]) {
      const p = K.rgb(a), q = K.rgb(b); mixes[key] = '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
    }
    return mixes[key];
  };
  K.alpha = (hex, a) => { const [r, g, b] = K.rgb(hex); return `rgba(${r},${g},${b},${a})`; };
  K.canvas = (w, h) => {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c;
  };

  // ── The page's text, in its language (#kombat-text) ───
  let words = {};
  try { words = JSON.parse(document.getElementById('kombat-text').textContent) || {}; } catch {}
  K.tx = key => key.split('.').reduce((o, k) => (o == null ? o : o[k]), words) ?? key;

  K.touch = matchMedia('(pointer: coarse)').matches;  // played with the fingers

  // ── What the browser remembers ────────────────────────
  // Storage can be closed (private windows, embedded pages): the game then plays with the defaults
  const read = (key, fallback) => {
    try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
  };
  K.save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  // fill: full screen on phones. It was saved as `full`, which a double tap on Options could turn off unseen: it starts afresh
  K.options = Object.assign({ level: 1, music: 7, sound: 8, effects: 1, fill: true, shake: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1 }, read('kombat-options', {}));
  K.saveOptions = () => K.save('kombat-options', K.options);
  K.unlocked = read('kombat-secret', 0) === 1;  // Deivid21, the hidden fighter (1.x saved the same key)
  K.unlock = () => { K.unlocked = true; K.save('kombat-secret', 1); };

  // ── Pictures ──────────────────────────────────────────
  const base = document.body.dataset.img || '', images = {};
  // Asked for by path, without the extension; loads on the first ask and draws once it is ready
  K.img = path => {
    if (!images[path]) { const im = images[path] = new Image(); im.decoding = 'async'; im.src = base + path + '.webp'; }
    return images[path];
  };
  K.url = path => base + '../' + path;
  K.ready = im => !!im && im.complete && im.naturalWidth > 0;
  K.load = paths => Promise.all(paths.map(p => { const im = K.img(p); return im.decode ? im.decode().catch(() => {}) : null; }));
})();
