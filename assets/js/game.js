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
    const want = (cv.offsetWidth || K.W) * Math.min(2, window.devicePixelRatio || 1) * detail, w = Math.round(K.clamp(want, 640, K.options.effects ? 1920 : 1280) / 16) * 16;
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
  // Opened with ?install (from the band's site): straight to the menu with Install game picked
  // as soon as the browser offers it, or to the how-to on an iPhone or iPad
  if (new URLSearchParams(location.search).has('install') || location.hash === '#install') {
    history.replaceState(null, '', location.pathname);
    if (!alone) { K.install.wanted = !apple; G.first = apple ? 'installhelp' : 'menu'; }
  }
  if ('serviceWorker' in navigator && body.dataset.sw) navigator.serviceWorker.register(body.dataset.sw).then(r => r.update()).catch(() => {});   // looks for a new version each time it opens

  // ── Full screen, and sideways ─────────────────────────
  // On a phone or tablet, turning it sideways hides the browser's bars; so does any touch while
  // they show. Options turns it off. With a mouse it is the F key or Options. iPhones don't let
  // pages do it: there, the installed app opens full screen. Elsewhere the installed app should
  // too, but some phones, and computers, leave their bars on it, so it can ask as well.
  const root = document.documentElement, finger = K.touch, portrait = matchMedia('(orientation: portrait)');
  const open = root.requestFullscreen || root.webkitRequestFullscreen, close = document.exitFullscreen || document.webkitExitFullscreen;
  const filled = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let tried = -1e4, waiting = null;
  // A no is never final: Chrome also says it when the page has just lost the focus. Nor is
  // silence: a phone that is turning may never answer, so it can be asked again soon
  async function fill() {
    if (filled()) return true; if (performance.now() - tried < 1200) return false;
    tried = performance.now();
    try {
      await open.call(root, { navigationUI: 'hide' });
      if (finger && !portrait.matches) screen.orientation?.lock?.('landscape').catch(() => {});  // stays sideways if the phone tilts
      return true;
    } catch { return false; } finally { tried = -1e4; }
  }
  // The installed app has nothing to ask for while its window takes the whole screen
  const bars = () => { const a = [window.innerWidth, window.innerHeight].sort((x, y) => x - y), b = [screen.width, screen.height].sort((x, y) => x - y); return b[0] - a[0] > 8 || b[1] - a[1] > 8; };
  const wanted = () => finger && K.options.full && K.screen.can() && !filled() && (!alone || bars());
  K.screen.can = () => !!open && !(alone && apple) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true);
  K.screen.on = () => finger ? K.options.full : filled();
  K.screen.turn = () => {
    const on = !K.screen.on(); if (finger) { K.options.full = on; K.saveOptions(); }
    const act = () => { if (on) fill(); else if (filled()) close.call(document); };
    if (navigator.userActivation?.isActive === false) waiting = act; else act();  // browsers only allow it right after a key or a lifted finger
  };
  const own = e => e.target.closest?.('.rotate-hint');  // the pop-up's buttons speak for themselves
  addEventListener('pointerup', e => {
    if (waiting) { waiting(); waiting = null; } else if (e.pointerType !== 'mouse' && wanted() && !own(e)) fill();
  }, true);
  addEventListener('click', e => { if (wanted() && !own(e)) fill(); }, true);
  // Browsers let a page fill the screen without a touch in one case: right as the phone is turned
  screen.orientation?.addEventListener?.('change', () => { if (wanted() && screen.orientation.type.startsWith('landscape')) fill(); });
  addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && K.screen.can()) K.screen.turn(); });
  document.addEventListener('fullscreenchange', () => { size(); if (!filled() && finger && G.busy()) G.go('pause'); });

  // The turn-your-phone pop-up comes up whenever a phone is upright. "Play sideways" fills the
  // screen and asks the phone to turn it; where that can't be, the page turns the game itself
  // (.kombat-turned). "Keep it like this" closes the pop-up until the phone is turned. While it
  // is up the game rests: Chrome only lets the page fill the screen within a second of the
  // turn, and a phone busy drawing can miss it
  const asking = () => finger && portrait.matches && !body.classList.contains('rotate-dismissed') && !body.classList.contains('kombat-turned');
  document.querySelector('[data-rotate-ok]')?.addEventListener('click', () => body.classList.add('rotate-dismissed'));
  document.querySelector('[data-rotate-full]')?.addEventListener('click', async () => {
    K.options.full = true; K.saveOptions(); A.wake();
    const lock = K.screen.can() && await fill() && screen.orientation?.lock?.('landscape');
    if (lock) await Promise.race([lock.catch(() => {}), new Promise(done => setTimeout(done, 900))]);
    if (portrait.matches) { body.classList.add('kombat-turned'); size(); }
  });
  portrait.addEventListener('change', () => {
    if (!portrait.matches) body.classList.remove('rotate-dismissed', 'kombat-turned'); else if (asking() && G.busy()) G.go('pause');
    size();
  });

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
