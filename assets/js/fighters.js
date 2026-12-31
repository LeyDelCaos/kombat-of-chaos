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
      look: { top: 'jacket', topc: '#2f63cc', trim: '#dfe6f5', pants: '#3d3f4c', shoes: '#e6e4de', sole: '#2f63cc', skin: '#e0a87c', build: 1.04, tool: 'mic', hair: '#1d1513', cap: '#232631', head: { s: .4, x: 92, y: 212, tilt: 4 }, solid: { s: .335, x: 100, y: 142, tilt: 3 } },
      s1: { kind: 'shot', shape: 'wave', speed: 15, dmg: 11, w: 80, h: 130, y: 250, start: 13, recover: 19, pose: 'scream' },
      s2: { kind: 'burst', shape: 'growl', dmg: 13, w: 270, h: 340, x: -50, start: 10, active: 12, recover: 20, launch: true, pose: 'growl' },
      super: 'voice', final: 'scream' },
    { id: 'christian', name: 'CHRISTIAN', eyes: .33, role: 'guitar', aura: '#ff3a30', stage: 'tierra-bendita',
      stats: { speed: 1.04, power: 1.04, guard: .94, reach: 1 },
      look: { top: 'open', topc: '#40342f', inner: '#7f8594', print: 'photo', at: [-13, 26, 34, 46], pants: '#475a84', shoes: '#2a2a33', sole: '#f1efe8', skin: '#e3ab86', build: 1, tool: 'guitar', body: 'strat', toolc: '#b3161a', hair: '#1c1312', head: { s: .375, x: 90, y: 214, tilt: 2 }, solid: { s: .315, x: 96, y: 134, tilt: 2 }, tail: '#1b1413' },
      s1: { kind: 'shot', shape: 'bolt', speed: 19, dmg: 8, w: 110, h: 40, y: 250, start: 14, recover: 24, pose: 'riff' },
      s2: { kind: 'rush', shape: 'swing', speed: 15, frames: 16, dmg: 12, w: 130, h: 160, y: 130, start: 10, recover: 24, down: true, pose: 'swing' },
      super: 'lightning', final: 'lightning' },
    { id: 'daniel', name: 'DANIEL', eyes: .4, role: 'guitar', aura: '#c9d6ea', stage: 'material-grotesco',
      stats: { speed: .96, power: 1.03, guard: 1.04, reach: 1.04 },
      look: { top: 'hood', topc: '#4a5a72', trim: '#c9ccd4', pants: '#5f5d4a', cargo: true, shoes: '#70502f', sole: '#2b211a', skin: '#dca47e', build: 1.03, tool: 'guitar', body: 'vee', toolc: '#e8e8ec', hair: '#4d2f1e', cap: '#cfcbb9', visor: '#d6d2c0', camo: true, lace: '#c9b38a', head: { s: .39, x: 100, y: 206, tilt: 5 }, solid: { s: .335, x: 108, y: 146, tilt: 4 }, curls: '#4a2f20' },
      s1: { kind: 'shot', shape: 'saw', speed: 9, dmg: 9, w: 70, h: 70, y: 235, start: 16, recover: 22, chase: .035, hits: 2, pose: 'riff' },
      s2: { kind: 'burst', shape: 'tremolo', dmg: 3.4, w: 190, h: 220, y: 90, x: 20, start: 11, active: 24, every: 6, recover: 24, pose: 'riff' },
      super: 'feedback', final: 'feedback' },
    { id: 'eduardo', name: 'EDUARDO', eyes: .32, role: 'bass', aura: '#ff8a1e', stage: 'posesion-infernal',
      stats: { speed: .94, power: 1.12, guard: 1.08, reach: 1 },
      look: { top: 'hoodie', topc: '#3a3341', trim: '#8d93a3', print: 'mark', printc: '#d8dde6', pants: '#3f5c92', shoes: '#2b2c36', sole: '#f4f2ec', skin: '#e2a985', build: .96, tool: 'guitar', body: 'bass', toolc: '#7a4422', hair: '#191112', lace: '#f4f2ec', head: { s: .39, x: 112, y: 204, tilt: 3 }, solid: { s: .335, x: 116, y: 142, tilt: 2 } },
      s1: { kind: 'shot', shape: 'quake', speed: 11, dmg: 10, w: 90, h: 70, y: 35, low: true, start: 17, recover: 24, down: true, pose: 'riff' },
      s2: { kind: 'pillar', shape: 'slap', dmg: 12, w: 120, h: 420, start: 24, active: 10, recover: 22, launch: true, pose: 'slap' },
      super: 'quake', final: 'fault' },
    { id: 'nikolas', name: 'NIKOLAS', eyes: .35, role: 'drums', aura: '#ffc83a', stage: 'beffect',
      stats: { speed: 1.08, power: .97, guard: .97, reach: .98 },
      look: { top: 'vest', topc: '#2d2f3a', vest: '#2f56ab', print: 'photo', at: [-15, 16, 38, 98], pants: '#435a8e', cargo: true, shoes: '#4c4148', sole: '#2b211a', skin: '#d79c74', build: 1.05, watch: true, tool: 'sticks', toolc: '#e6cf9a', hair: '#1d1514', lace: '#d8c39a', head: { s: .37, x: 98, y: 214, tilt: 2 }, solid: { s: .315, x: 104, y: 140, tilt: 2 } },
      s1: { kind: 'shot', shape: 'sticks', speed: 15, dmg: 5, w: 70, h: 60, y: 240, start: 12, recover: 20, hits: 2, back: true, pose: 'drum' },
      s2: { kind: 'rush', shape: 'blast', speed: 9, frames: 26, dmg: 2.8, every: 5, w: 120, h: 170, y: 120, start: 8, recover: 20, pose: 'blast' },
      super: 'blast', final: 'hammer' },
  ];
  // The hidden fighter: the band's light technician, and who made the game
  const SECRET = { id: 'deivid', name: 'DEIVID21', eyes: .4, role: 'light', aura: '#3cff8c', stage: 'instintivo', secret: true,
    stats: { speed: 1.1, power: 1.07, guard: 1.01, reach: 1 },
    look: { top: 'tee', topc: '#262830', trim: '#3cff8c', print: 'd21', printc: '#3cff8c', pants: '#46524c', cargo: true, belt: true, shoes: '#2b2e33', sole: '#3c4146', skin: '#eec0a0', build: .99, tool: 'light', hair: '#3b2419', cap: '#1e2027', band: '#b9bbc3', capText: 'Caos', lace: '#3cff8c', head: { s: 1.05, tilt: 0 }, solid: { s: .84, x: 0, y: 30, tilt: 0 } },
    s1: { kind: 'shot', shape: 'beam', speed: 25, dmg: 8, w: 170, h: 26, y: 300, start: 15, recover: 24, pose: 'aim' },
    s2: { kind: 'teleport', shape: 'blackout', start: 12, recover: 5, pose: 'aim' },
    super: 'light', final: 'blackout' };
  // The final boss: the creature on the cover of Un Nuevo Origen
  const BOSS = { id: 'caos', name: 'EL CAOS', eyes: .36, role: 'boss', aura: '#ff4a14', stage: 'origen', boss: true,
    stats: { speed: .92, power: 1.18, guard: 1.25, reach: 1.14 }, size: 1.17,
    look: { top: 'caos', topc: '#5a5440', trim: '#ff6a1e', pants: '#4a4434', shoes: '#2c281f', sole: '#2c281f', skin: '#4a4434', tool: 'claws', head: { s: .26, x: 270, y: 372, tilt: -4 }, solid: { s: .23, x: 262, y: 262, tilt: -4 } },
    s1: { kind: 'shot', shape: 'fire', speed: 12, dmg: 11, w: 90, h: 90, y: 262, start: 18, recover: 24, pose: 'scream' },
    s2: { kind: 'pillar', shape: 'lava', dmg: 13, w: 130, h: 460, start: 30, active: 14, recover: 20, launch: true, pose: 'slap' },
    super: 'chaos', final: 'origin' };

  K.CLOTH = ['cloth-nylon', 'cloth-shell', 'cloth-body', 'cloth-vest', 'cloth-denim'].map(n => 'fighters/' + n);
  K.BAND = BAND; K.SECRET = SECRET; K.BOSS = BOSS;
  K.roster = () => K.unlocked ? [...BAND, SECRET] : BAND;
  K.fighterById = id => [...BAND, SECRET, BOSS].find(f => f.id === id);
})();
