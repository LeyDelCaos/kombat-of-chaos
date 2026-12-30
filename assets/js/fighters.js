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

// Kombat of Chaos: who fights. Each member of the band with their looks, their numbers and
// their moves; plus the hidden fighter and the final boss. How they are drawn is in rig.js and
// what the moves do in combat.js.
(() => {
  'use strict';
  const K = window.Kombat;

  // look: the drawing. top: jacket | hoodie | open | vest | tee | caos (see rig.js) · head: the
  //   picture's scale, the neck's place in it (x, y of 230 high) and its tilt
  // solid: the same for the body in three dimensions, with x, y where the skull meets the neck
  // build: how broad they are · print: what the shirt has on it (photo: a picture, placed at)
  // eyes: how far down the portrait they are, for the cut-ins
  // stats: speed, power, guard and reach multiply the shared moves; the select screen shows them
  // aura: the fighter's colour, for their effects, portraits and bars
  // s1, s2: the two special moves (special, down + special) · super: "Caos Total" · final: their Caos Final
  const BAND = [
    { id: 'misael', name: 'MISAEL', eyes: .5, role: 'voice', aura: '#3c8cff', stage: 'un-nuevo-origen',
      stats: { speed: 1.02, power: 1.03, guard: 1.03, reach: 1 },
      look: { top: 'jacket', topc: '#2f4f9e', trim: '#dfe6f5', pants: '#30323d', shoes: '#1d1e26', sole: '#d9d9de', skin: '#dba274', build: 1.04, tool: 'mic', head: { s: .4, x: 92, y: 212, tilt: 4 }, solid: { s: .335, x: 100, y: 142, tilt: 3 } },
      s1: { kind: 'shot', shape: 'wave', speed: 15, dmg: 11, w: 80, h: 130, y: 262, start: 13, recover: 19, pose: 'scream' },
      s2: { kind: 'burst', shape: 'growl', dmg: 13, w: 270, h: 340, x: -50, start: 10, active: 12, recover: 20, launch: true, pose: 'growl' },
      super: 'voice', final: 'scream' },
    { id: 'christian', name: 'CHRISTIAN', eyes: .33, role: 'guitar', aura: '#ff3a30', stage: 'tierra-bendita',
      stats: { speed: 1.04, power: 1.04, guard: .94, reach: 1 },
      look: { top: 'open', topc: '#2c2d37', inner: '#454854', print: 'photo', at: [-13, 26, 34, 46], pants: '#343c50', shoes: '#26222a', sole: '#6d665f', skin: '#dba27c', build: 1, tool: 'guitar', body: 'strat', toolc: '#b3161a', head: { s: .375, x: 90, y: 214, tilt: 2 }, solid: { s: .315, x: 96, y: 134, tilt: 2 }, tail: '#1b1413' },
      s1: { kind: 'shot', shape: 'bolt', speed: 19, dmg: 8, w: 110, h: 40, y: 250, start: 14, recover: 24, pose: 'riff' },
      s2: { kind: 'rush', shape: 'swing', speed: 15, frames: 16, dmg: 12, w: 130, h: 160, y: 130, start: 10, recover: 24, down: true, pose: 'swing' },
      super: 'lightning', final: 'lightning' },
    { id: 'daniel', name: 'DANIEL', eyes: .4, role: 'guitar', aura: '#c9d6ea', stage: 'material-grotesco',
      stats: { speed: .96, power: 1.03, guard: 1.04, reach: 1.04 },
      look: { top: 'hood', topc: '#30333f', trim: '#c9ccd4', pants: '#3b3d42', cargo: true, shoes: '#2a241f', sole: '#55483a', skin: '#cf9870', build: 1.03, tool: 'guitar', body: 'vee', toolc: '#e8e8ec', head: { s: .39, x: 100, y: 206, tilt: 5 }, solid: { s: .335, x: 108, y: 146, tilt: 4 }, curls: '#4a2f20' },
      s1: { kind: 'shot', shape: 'saw', speed: 9, dmg: 9, w: 70, h: 70, y: 235, start: 16, recover: 22, chase: .035, hits: 2, pose: 'riff' },
      s2: { kind: 'burst', shape: 'tremolo', dmg: 3.4, w: 190, h: 220, y: 90, x: 20, start: 11, active: 24, every: 6, recover: 24, pose: 'riff' },
      super: 'feedback', final: 'feedback' },
    { id: 'eduardo', name: 'EDUARDO', eyes: .32, role: 'bass', aura: '#ff8a1e', stage: 'posesion-infernal',
      stats: { speed: .94, power: 1.12, guard: 1.08, reach: 1 },
      look: { top: 'hoodie', topc: '#2b2c36', trim: '#8d93a3', print: 'mark', printc: '#d8dde6', pants: '#2f3547', shoes: '#22222a', sole: '#e4e2dc', skin: '#d9a07a', build: .96, tool: 'guitar', body: 'bass', toolc: '#7a4422', head: { s: .39, x: 112, y: 204, tilt: 3 }, solid: { s: .335, x: 116, y: 142, tilt: 2 } },
      s1: { kind: 'shot', shape: 'quake', speed: 11, dmg: 10, w: 90, h: 70, y: 35, low: true, start: 17, recover: 24, down: true, pose: 'riff' },
      s2: { kind: 'pillar', shape: 'slap', dmg: 12, w: 120, h: 420, start: 24, active: 10, recover: 22, launch: true, pose: 'slap' },
      super: 'quake', final: 'fault' },
    { id: 'nikolas', name: 'NIKOLAS', eyes: .35, role: 'drums', aura: '#ffc83a', stage: 'beffect',
      stats: { speed: 1.08, power: .97, guard: .97, reach: .98 },
      look: { top: 'vest', topc: '#2b2c36', vest: '#25345f', print: 'photo', at: [-15, 16, 38, 98], pants: '#33446a', cargo: true, shoes: '#26262e', sole: '#c9c5bb', skin: '#c98f68', build: 1.05, watch: true, tool: 'sticks', toolc: '#e6cf9a', head: { s: .37, x: 98, y: 214, tilt: 2 }, solid: { s: .315, x: 104, y: 140, tilt: 2 } },
      s1: { kind: 'shot', shape: 'sticks', speed: 15, dmg: 5, w: 70, h: 60, y: 252, start: 12, recover: 20, hits: 2, back: true, pose: 'drum' },
      s2: { kind: 'rush', shape: 'blast', speed: 9, frames: 26, dmg: 2.8, every: 5, w: 120, h: 170, y: 120, start: 8, recover: 20, pose: 'blast' },
      super: 'blast', final: 'hammer' },
  ];
  // The hidden fighter: the band's light technician, his face kept in the dark
  const SECRET = { id: 'deivid', name: 'DEIVID21', eyes: .4, role: 'light', aura: '#3cff8c', stage: 'instintivo', secret: true,
    stats: { speed: 1.1, power: 1.07, guard: 1.01, reach: 1 },
    look: { top: 'tee', topc: '#22302c', trim: '#3cff8c', print: 'd21', printc: '#3cff8c', pants: '#2c2f33', cargo: true, belt: true, shoes: '#1f2422', sole: '#3cff8c', skin: '#d3a07e', build: .99, tool: 'light', head: { s: 1.05, tilt: 0 }, solid: { s: .84, x: 0, y: 30, tilt: 0 } },
    s1: { kind: 'shot', shape: 'beam', speed: 25, dmg: 8, w: 170, h: 26, y: 308, start: 15, recover: 24, pose: 'aim' },
    s2: { kind: 'teleport', shape: 'blackout', start: 12, recover: 5, pose: 'aim' },
    super: 'light', final: 'blackout' };
  // The final boss: the creature on the cover of Un Nuevo Origen
  const BOSS = { id: 'caos', name: 'EL CAOS', eyes: .36, role: 'boss', aura: '#ff4a14', stage: 'origen', boss: true,
    stats: { speed: .92, power: 1.18, guard: 1.25, reach: 1.14 }, size: 1.17,
    look: { top: 'caos', topc: '#5a5440', trim: '#ff6a1e', pants: '#4a4434', shoes: '#2c281f', sole: '#2c281f', skin: '#4a4434', tool: 'claws', head: { s: .26, x: 270, y: 372, tilt: -4 }, solid: { s: .23, x: 262, y: 262, tilt: -4 } },
    s1: { kind: 'shot', shape: 'fire', speed: 12, dmg: 11, w: 90, h: 90, y: 275, start: 18, recover: 24, pose: 'scream' },
    s2: { kind: 'pillar', shape: 'lava', dmg: 13, w: 130, h: 460, start: 30, active: 14, recover: 20, launch: true, pose: 'slap' },
    super: 'chaos', final: 'origin' };

  K.CLOTH = ['cloth-nylon', 'cloth-shell', 'cloth-body', 'cloth-vest', 'cloth-denim'].map(n => 'fighters/' + n);
  K.BAND = BAND; K.SECRET = SECRET; K.BOSS = BOSS;
  K.roster = () => K.unlocked ? [...BAND, SECRET] : BAND;
  K.fighterById = id => [...BAND, SECRET, BOSS].find(f => f.id === id);
})();
