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

  // look: what they hold (tool; for guitars, the shape of the body and its colour) and what burns around
  //   their fists (power: bolt | flame | smoke). Their drawings are in assets/fighters/ (see puppet.js)
  // stats: speed, power, guard and reach multiply the shared moves; the select screen shows them
  // aura: the fighter's colour, for their effects, portraits and bars
  // s1, s2: the two special moves (special, down + special) · super: "Caos Total" · final: their Caos Final
  const BAND = [
    { id: 'misael', name: 'MISAEL', role: 'voice', aura: '#3c8cff', stage: 'un-nuevo-origen',
      stats: { speed: 1.02, power: 1.03, guard: 1.03, reach: 1 },
      look: { tool: 'mic', power: 'bolt' },
      s1: { kind: 'shot', shape: 'wave', speed: 15, dmg: 11, w: 80, h: 130, y: 250, start: 13, recover: 19, pose: 'scream' },
      s2: { kind: 'burst', shape: 'growl', dmg: 13, w: 270, h: 340, x: -50, start: 10, active: 12, recover: 20, launch: true, pose: 'growl' },
      super: 'voice', final: 'scream' },
    { id: 'christian', name: 'CHRISTIAN', role: 'guitar', aura: '#ff3a30', stage: 'tierra-bendita',
      stats: { speed: 1.04, power: 1.04, guard: .94, reach: 1 },
      look: { tool: 'guitar', body: 'strat', toolc: '#b3161a', power: 'flame' },
      s1: { kind: 'shot', shape: 'bolt', speed: 19, dmg: 8, w: 110, h: 40, y: 250, start: 14, recover: 24, pose: 'riff' },
      s2: { kind: 'rush', shape: 'swing', speed: 15, frames: 16, dmg: 12, w: 130, h: 160, y: 130, start: 10, recover: 24, down: true, pose: 'swing' },
      super: 'lightning', final: 'lightning' },
    { id: 'daniel', name: 'DANIEL', role: 'guitar', aura: '#c9d6ea', stage: 'material-grotesco',
      stats: { speed: .96, power: 1.03, guard: 1.04, reach: 1.04 },
      look: { tool: 'guitar', body: 'vee', toolc: '#e8e8ec', power: 'smoke' },
      s1: { kind: 'shot', shape: 'saw', speed: 9, dmg: 9, w: 70, h: 70, y: 235, start: 16, recover: 22, chase: .035, hits: 2, pose: 'riff' },
      s2: { kind: 'burst', shape: 'tremolo', dmg: 3.4, w: 190, h: 220, y: 90, x: 20, start: 11, active: 24, every: 6, recover: 24, pose: 'riff' },
      super: 'feedback', final: 'feedback' },
    { id: 'eduardo', name: 'EDUARDO', role: 'bass', aura: '#a864ff', stage: 'posesion-infernal',
      stats: { speed: .94, power: 1.12, guard: 1.08, reach: 1 },
      look: { tool: 'guitar', body: 'bass', toolc: '#7a4422', power: 'smoke' },
      s1: { kind: 'shot', shape: 'quake', speed: 11, dmg: 10, w: 90, h: 70, y: 35, low: true, start: 17, recover: 24, down: true, pose: 'riff' },
      s2: { kind: 'pillar', shape: 'slap', dmg: 12, w: 120, h: 420, start: 24, active: 10, recover: 22, launch: true, pose: 'slap' },
      super: 'quake', final: 'fault' },
    { id: 'nikolas', name: 'NIKOLAS', role: 'drums', aura: '#ffc83a', stage: 'beffect',
      stats: { speed: 1.08, power: .97, guard: .97, reach: .98 },
      look: { tool: 'sticks', power: 'flame' },
      s1: { kind: 'shot', shape: 'sticks', speed: 15, dmg: 5, w: 70, h: 60, y: 240, start: 12, recover: 20, hits: 2, back: true, pose: 'drum' },
      s2: { kind: 'rush', shape: 'blast', speed: 9, frames: 26, dmg: 2.8, every: 5, w: 120, h: 170, y: 120, start: 8, recover: 20, pose: 'blast' },
      super: 'blast', final: 'hammer' },
  ];
  // The hidden fighter: the band's light technician, and who made the game
  const SECRET = { id: 'deivid', name: 'DEIVID21', role: 'light', aura: '#3cff8c', stage: 'instintivo', secret: true,
    stats: { speed: 1.1, power: 1.07, guard: 1.01, reach: 1 },
    look: { tool: 'light', power: 'flame' },
    s1: { kind: 'shot', shape: 'beam', speed: 25, dmg: 8, w: 170, h: 26, y: 300, start: 15, recover: 24, pose: 'aim' },
    s2: { kind: 'teleport', shape: 'blackout', start: 12, recover: 5, pose: 'aim' },
    super: 'light', final: 'blackout' };
  // The final boss: the creature on the cover of Un Nuevo Origen
  const BOSS = { id: 'caos', name: 'EL CAOS', role: 'boss', aura: '#ff4a14', stage: 'origen', boss: true,
    stats: { speed: .92, power: 1.18, guard: 1.25, reach: 1.14 }, size: 1.17,
    look: { tool: 'claws', power: 'flame' },
    s1: { kind: 'shot', shape: 'fire', speed: 12, dmg: 11, w: 90, h: 90, y: 262, start: 18, recover: 24, pose: 'scream' },
    s2: { kind: 'pillar', shape: 'lava', dmg: 13, w: 130, h: 460, start: 30, active: 14, recover: 20, launch: true, pose: 'slap' },
    super: 'chaos', final: 'origin' };

  K.BAND = BAND; K.SECRET = SECRET; K.BOSS = BOSS;
  K.roster = () => K.unlocked ? [...BAND, SECRET] : BAND;
  K.fighterById = id => [...BAND, SECRET, BOSS].find(f => f.id === id);
})();
