---
#
# Copyright (C) 2006 - 2026 Ley del Caos
# Copyright (C) 2017 - 2026 Deivid Ignacio Parra (Deivid21)
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#      http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#

# The service worker, rendered by Jekyll so its cache name changes with every build
layout: null
permalink: /sw.js
---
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

// Kombat of Chaos offline: the game's pages, scripts, styles and pictures are kept in a cache
// named after this build, so an installed game opens without a connection. Pages, scripts,
// styles and manifests are asked from the network first, so a new version runs as soon as
// there is one (the cache is only the fallback offline); pictures come from the cache first.
// A new build drops the old cache.
const CACHE = 'kombat-{{ site.time | date: "%s" }}';
const BASE = '{{ "/" | relative_url }}';
const FILES = [
  '', 'es/', 'pt/', 'manifest.webmanifest', 'es/manifest.webmanifest', 'pt/manifest.webmanifest',
  'assets/js/sprites.js', 'assets/js/audio.js', 'assets/js/game.js', 'assets/css/kombat.css',
  'assets/img/logo.webp', 'assets/img/favicon.png', 'assets/img/apple-touch-icon.png',
  'assets/img/icons/icon-192.png', 'assets/img/icons/icon-512.png', 'assets/img/icons/icon-maskable-512.png',
  'assets/img/portraits/misael.webp', 'assets/img/portraits/christian.webp', 'assets/img/portraits/daniel.webp',
  'assets/img/portraits/eduardo.webp', 'assets/img/portraits/nikolas.webp',
].map(f => BASE + f);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('kombat-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const save = res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(save)
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match(BASE))));
    return;
  }
  if (/\.(js|css|webmanifest)$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(save).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(save)));
});
