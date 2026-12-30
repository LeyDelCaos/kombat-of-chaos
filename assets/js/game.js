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

// Kombat of Chaos: the start. The canvas and its size, the loop at sixty steps a second, the
// game as an installed app, and the pop-up that asks to turn the phone.
(() => {
  'use strict';
  const K = window.Kombat, N = K.input, G = K.game, A = K.audio, body = document.body;
  const cv = document.getElementById('kombat'), g = cv.getContext('2d', { alpha: false });

  // ── The picture's size ────────────────────────────────
  // As sharp as the screen allows, up to 1920 across; a slow machine gets a smaller one by itself
  let detail = 1;
  function size() {
    const r = cv.getBoundingClientRect(), want = (r.width || K.W) * Math.min(2, window.devicePixelRatio || 1) * detail, w = Math.round(K.clamp(want, 640, K.options.effects ? 1920 : 1280) / 16) * 16;
    if (cv.width !== w) { cv.width = w; cv.height = w * 9 / 16; }
    K.scale = w / K.W;
  }
  addEventListener('resize', size);
  let slow = 0, watched = 0;
  function watch(dt) {  // two bad seconds in a fight: less detail, then fewer effects
    if (!G.busy()) { watched = slow = 0; return; }
    watched++; if (dt > 26) slow++;
    if (watched < 120) return;
    if (slow > 60) { if (detail > .5) { detail -= .17; size(); } else if (K.options.effects) { K.options.effects = 0; size(); } }
    watched = slow = 0;
  }

  // ── Install as an app ─────────────────────────────────
  // The game is a web app (manifest.webmanifest and sw.js): installed, it opens full screen
  // with its own icon and works offline. Chrome, Edge and Android offer it through
  // beforeinstallprompt; on an iPhone or iPad it is Share › Add to Home Screen.
  let offer = null;
  const alone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; if (K.install.wanted && G.scene === 'menu') K.scenes.menu.enter(); });
  addEventListener('appinstalled', () => { offer = null; });
  K.install.can = () => !alone && (!!offer || apple);
  K.install.ask = () => { if (offer) { offer.prompt(); offer.userChoice.finally(() => { offer = null; }); } else G.go('installhelp'); };
  // Opened with ?install (from the band's site): straight to the menu with Install app picked
  // as soon as the browser offers it, or to the how-to on an iPhone or iPad
  if (new URLSearchParams(location.search).has('install') || location.hash === '#install') {
    history.replaceState(null, '', location.pathname);
    if (!alone) { K.install.wanted = !apple; G.first = apple ? 'installhelp' : 'menu'; }
  }
  if ('serviceWorker' in navigator && body.dataset.sw) navigator.serviceWorker.register(body.dataset.sw).catch(() => {});

  // ── Full screen ───────────────────────────────────────
  // On a phone or tablet, turning it sideways hides the browser's bars; so does the first touch,
  // which also turns the picture sideways, and the next one after leaving. Options turns it off.
  // With a mouse it is the F key or Options. iPhones don't let pages do it: there, the
  // installed app opens full screen.
  const root = document.documentElement, finger = K.touch;
  const open = root.requestFullscreen || root.webkitRequestFullscreen, close = document.exitFullscreen || document.webkitExitFullscreen;
  const filled = () => !!(document.fullscreenElement || document.webkitFullscreenElement), upright = () => body.classList.contains('rotate-dismissed');
  let refused = false, waiting = null;
  const sideways = () => { if (finger && !upright()) screen.orientation?.lock?.('landscape').catch(() => {}); };
  // touched: asked for with a finger or a key. A browser that says no even then never will
  async function fill(touched = true) { try { await open.call(root, { navigationUI: 'hide' }); sideways(); } catch { if (touched) refused = true; } }
  const wanted = () => finger && K.options.full && K.screen.can() && !filled();
  K.screen.can = () => !!open && !alone && !refused;
  K.screen.on = () => finger ? K.options.full : filled();
  K.screen.turn = () => {
    const on = !K.screen.on(); if (finger) { K.options.full = on; K.saveOptions(); }
    const act = () => { if (on && !filled()) fill(); else if (!on && filled()) close.call(document); };
    if (navigator.userActivation?.isActive === false) waiting = act; else act();  // browsers only allow it right after a key or a lifted finger
  };
  addEventListener('pointerup', e => {
    if (waiting) { waiting(); waiting = null; return; }
    if (e.pointerType !== 'mouse' && wanted() && !e.target.closest?.('[data-rotate-ok]')) fill();
  }, true);
  // Browsers let a page fill the screen without a touch in one case: right as the phone is turned
  screen.orientation?.addEventListener?.('change', () => { if (wanted() && screen.orientation.type.startsWith('landscape')) fill(false); });
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && K.screen.can()) K.screen.turn(); });
  document.addEventListener('fullscreenchange', () => { size(); if (!filled() && finger && G.busy()) G.go('pause'); });
  if (finger && K.screen.can()) body.classList.add('can-fill');

  // The turn-your-phone pop-up comes up whenever a phone is upright. "Keep it like this" closes
  // it until the phone is turned. While it is up the game rests: Chrome only lets the page fill
  // the screen within a second of the turn, and a phone busy drawing can miss it
  const portrait = matchMedia('(orientation: portrait)'), asking = () => finger && portrait.matches && !upright();
  document.querySelector('[data-rotate-ok]')?.addEventListener('click', () => body.classList.add('rotate-dismissed'));
  portrait.addEventListener('change', () => { if (!portrait.matches) body.classList.remove('rotate-dismissed'); else if (asking() && G.busy()) G.go('pause'); });

  // ── The loop ──────────────────────────────────────────
  const STEP = 1000 / 60; let last = 0, owed = 0;
  function one() { N.read(G.two && G.mode === 'versus' && ['select', 'fight'].includes(G.scene)); G.step(); }
  function paint() { g.setTransform(K.scale, 0, 0, K.scale, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; G.draw(g); }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = now - (last || now); last = now;
    if (asking() && G.scene !== 'loading' && G.t > 20) return;
    owed = Math.min(100, owed + dt); watch(dt);
    let ran = false; while (owed >= STEP - .5) { owed = Math.max(0, owed - STEP); one(); ran = true; }
    if (ran) paint();
  }
  // A hidden tab stops the music, and a fight goes to its pause
  document.addEventListener('visibilitychange', () => { A.pause(document.hidden); if (document.hidden && G.busy()) G.go('pause'); });
  size(); G.go('loading');
  K.debug = { one, paint, g };          // for the tests: a frame at a time
  requestAnimationFrame(loop);
})();
