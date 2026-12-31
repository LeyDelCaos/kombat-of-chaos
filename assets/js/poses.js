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

// Kombat of Chaos: how the fighters move. Poses are sets of angles for one skeleton; an
// animation is a list of poses with their frames, and the game glides from each to the next.
(() => {
  'use strict';
  const K = window.Kombat;

  // Angles in degrees: 0 hangs straight down, positive swings toward the rival
  // lean, chest: the spine, lower and upper · head: its tilt · tw: the chest turned, 1 brings the near shoulder forward
  // f…: the far (leading) side, n…: the near side · …a upper arm, …b forearm · …t thigh, …s shin, …f foot
  // x: hips moved · g 1: the hips sit h above the floor instead of standing on the feet · rot: the whole body turned
  const REST = { x: 0, h: 180, g: 0, rot: 0, lean: 5, chest: 5, head: 0, tw: 0, fa: 50, fb: 128, na: 8, nb: 118, ft: 33, fs: -3, ff: 0, nt: -11, ns: -31, nf: -4 };
  const P = {
    idle0: {},
    idle1: { lean: 7, chest: 7, fa: 46, fb: 132, na: 4, nb: 122, ft: 38, fs: -7, nt: -7, ns: -37, nf: -7 },
    walk0: { ft: 34, fs: 14, nt: -26, ns: -40 },
    walk1: { ft: 12, fs: -8, nt: 4, ns: -58, nf: -14 },
    walk2: { ft: -16, fs: -30, nt: 26, ns: -4 },
    walk3: { ft: 10, fs: -52, ff: -14, nt: 4, ns: -14 },
    run0: { lean: 22, chest: 8, tw: .5, fa: -34, fb: 40, na: 62, nb: 140, ft: 66, fs: -8, nt: -34, ns: -66, nf: -30 },
    run1: { lean: 22, chest: 8, tw: -.3, fa: 62, fb: 140, na: -34, nb: 40, ft: -34, fs: -66, ff: -30, nt: 66, ns: -8 },
    hop: { lean: -10, chest: -4, ft: 40, fs: -30, nt: 10, ns: -60, fa: 40, fb: 120, na: 0, nb: 100 },
    crouch: { lean: 18, chest: 10, head: -8, ft: 96, fs: -26, nt: 40, ns: -78, nf: -24, fa: 62, fb: 146, na: 30, nb: 140 },
    jump: { lean: 12, chest: 6, ft: 98, fs: -14, ff: -18, nt: 58, ns: -58, nf: -30, fa: 80, fb: 150, na: 50, nb: 146 },
    fallin: { lean: 4, ft: 46, fs: -22, ff: -20, nt: 4, ns: -48, nf: -30, fa: 96, fb: 140, na: -30, nb: 40 },
    land: { lean: 20, chest: 8, ft: 74, fs: -30, nt: 20, ns: -72, nf: -16 },
    block: { lean: -5, chest: 4, head: 8, tw: .15, fa: 66, fb: 170, na: 52, nb: 164, ft: 26, fs: 0, nt: -22, ns: -34 },
    cblock: { lean: 12, chest: 10, head: 6, ft: 96, fs: -26, nt: 40, ns: -78, nf: -24, fa: 72, fb: 172, na: 58, nb: 166 },

    jab0: { lean: 4, tw: .3, fa: 20, fb: 130 },
    jab1: { x: 8, lean: 13, chest: 6, tw: -.55, fa: 90, fb: 91, na: 6, nb: 128, ft: 38, fs: -2, nt: -22, ns: -36 },
    cross0: { lean: 2, tw: -.4, na: -20, nb: 110, fa: 60, fb: 140 },
    cross1: { x: 14, lean: 17, chest: 10, tw: 1, na: 88, nb: 91, fa: 24, fb: 140, ft: 42, fs: -4, nt: -30, ns: -40, nf: -14 },
    hook0: { lean: -6, chest: -6, tw: -.8, na: -60, nb: 30, fa: 60, fb: 130 },
    hook1: { x: 16, lean: 20, chest: 16, tw: 1.1, na: 104, nb: 70, fa: -10, fb: 80, ft: 48, fs: -4, nt: -34, ns: -46, nf: -20 },
    kick0: { lean: -8, chest: -4, tw: .4, nt: 72, ns: -40, nf: -30, ft: 6, fs: -6, fa: 60, fb: 140, na: 20, nb: 110 },
    kick1: { lean: -26, chest: -8, head: 14, tw: .7, nt: 102, ns: 96, nf: -58, ft: 2, fs: -10, fa: 40, fb: 120, na: -46, nb: -10 },
    axe0: { lean: -16, tw: -.2, ft: 152, fs: 144, ff: -60, nt: -4, ns: -14, fa: 40, fb: 120, na: -40, nb: 20 },
    axe1: { x: 12, lean: 16, chest: 14, tw: -.4, ft: 76, fs: 62, ff: -20, nt: -18, ns: -32, fa: -30, fb: 40, na: 20, nb: 100 },
    sweep0: { lean: 26, chest: 8, ft: 96, fs: -30, nt: 20, ns: -92, nf: -30, tw: -.4 },
    sweep1: { lean: -14, chest: 10, g: 1, h: 62, nt: 92, ns: 86, nf: -60, ft: 104, fs: -48, fa: 60, fb: 140, na: -56, nb: -20 },
    upper0: { lean: 30, chest: 14, head: -14, tw: .6, na: 10, nb: 60, fa: 60, fb: 150, ft: 90, fs: -30, nt: 34, ns: -76, nf: -24 },
    upper1: { x: 12, lean: -8, chest: -10, head: -10, tw: 1.1, na: 158, nb: 172, fa: -10, fb: 70, ft: 22, fs: 6, nt: -18, ns: -14, nf: -34 },
    airkick: { lean: -10, tw: .5, nt: 78, ns: 82, nf: -40, ft: 74, fs: -50, ff: -30, fa: 50, fb: 130, na: -50, nb: 0 },
    airpunch: { lean: 26, chest: 14, tw: 1, na: 66, nb: 52, fa: 30, fb: 130, ft: 70, fs: -60, ff: -30, nt: 30, ns: -70, nf: -30 },
    grab0: { x: 10, lean: 16, fa: 84, fb: 96, na: 74, nb: 92, tw: .3 },
    grab1: { lean: -14, chest: -10, tw: -.9, fa: 120, fb: 160, na: 130, nb: 170, ft: 20, fs: 0, nt: -20, ns: -30 },
    grab2: { x: 6, lean: 34, chest: 18, tw: .6, fa: 60, fb: 40, na: 70, nb: 50, ft: 46, fs: -6, nt: -26, ns: -46 },

    hurt: { x: -6, lean: -20, chest: -16, head: -26, tw: -.3, fa: 6, fb: 66, na: -36, nb: 20, ft: 26, fs: 4, nt: -30, ns: -40 },
    gut: { x: -8, lean: 34, chest: 20, head: 18, fa: 60, fb: 30, na: 40, nb: 20, ft: 20, fs: -14, nt: -22, ns: -46 },
    air: { g: 0, rot: -52, lean: 14, chest: 12, head: -16, fa: 130, fb: 110, na: 110, nb: 90, ft: 60, fs: 20, ff: -30, nt: 30, ns: -10, nf: -30 },
    down: { g: 1, h: 30, rot: -90, lean: 2, chest: -4, head: -4, fa: 40, fb: 14, na: -42, nb: -16, ft: 12, fs: -4, ff: -30, nt: -4, ns: -12, nf: -40 },
    rise: { lean: 40, chest: 16, head: -10, ft: 92, fs: -34, nt: 16, ns: -88, nf: -30, fa: 50, fb: 20, na: 30, nb: 10 },
    dizzy0: { x: -4, lean: -6, chest: 12, head: 14, fa: 10, fb: 18, na: -8, nb: 6, ft: 16, fs: -8, nt: -14, ns: -30 },
    dizzy1: { x: 6, lean: 6, chest: 16, head: 26, fa: 16, fb: 26, na: -2, nb: 14, ft: 20, fs: -12, nt: -10, ns: -34 },
    knees: { g: 1, h: 100, lean: 8, chest: 18, head: 28, fa: 8, fb: 14, na: -6, nb: 8, ft: 14, fs: -84, ff: -50, nt: 2, ns: -90, nf: -50 },
    limp: { g: 1, h: 230, lean: -8, chest: -14, head: -24, fa: -30, fb: -12, na: -44, nb: -26, ft: 10, fs: -20, ff: -40, nt: -8, ns: -34, nf: -40 },

    splat: { g: 1, h: 230, lean: 0, chest: 0, head: 12, fa: 128, fb: 158, na: -132, nb: -160, ft: 34, fs: 14, ff: 30, nt: -34, ns: -14, nf: -30 },

    // With their instruments
    scream: { x: 6, lean: 16, chest: 10, head: 6, tw: .3, na: 62, nb: 152, fa: 104, fb: 122, ft: 42, fs: -8, nt: -28, ns: -40 },
    growl: { lean: -16, chest: -14, head: -16, tw: .2, na: 60, nb: 150, fa: 118, fb: 150, ft: 40, fs: -14, nt: -26, ns: -50 },
    riff: { x: -4, lean: -8, chest: -6, head: 8, tw: -.1, fa: 46, fb: 122, na: -8, nb: 84, ft: 38, fs: -4, nt: -26, ns: -40 },
    riff2: { lean: 14, chest: 12, head: 16, fa: 42, fb: 112, na: 0, nb: 72, ft: 40, fs: -10, nt: -24, ns: -46 },
    swing0: { lean: -8, tw: -1, na: 100, nb: 150, fa: 130, fb: 170, ft: 26, fs: 0, nt: -26, ns: -34 },
    swing: { x: 14, lean: 24, chest: 16, tw: 1, na: 82, nb: 76, fa: 80, fb: 60, ft: 50, fs: -8, nt: -34, ns: -50, nf: -18 },
    slap: { lean: 28, chest: 20, head: 6, tw: .8, na: 44, nb: 18, fa: 70, fb: 110, ft: 60, fs: -20, nt: -6, ns: -62 },
    drum0: { lean: -6, tw: .2, na: 140, nb: 170, fa: 150, fb: 176 },
    drum: { x: 8, lean: 20, chest: 10, tw: .5, na: 80, nb: 70, fa: 84, fb: 74, ft: 42, fs: -6, nt: -26, ns: -40 },
    blastA: { x: 8, lean: 20, chest: 8, tw: .8, na: 86, nb: 84, fa: 110, fb: 160, ft: 46, fs: -6, nt: -28, ns: -44 },
    blastB: { x: 8, lean: 20, chest: 8, tw: -.6, na: 110, nb: 166, fa: 86, fb: 84, ft: 40, fs: -10, nt: -22, ns: -48 },
    aim: { lean: 4, chest: 0, tw: .9, na: 88, nb: 90, fa: 40, fb: 130, ft: 32, fs: -4, nt: -24, ns: -34 },
    charge: { lean: -10, chest: -12, head: -14, fa: -30, fb: 20, na: -46, nb: 4, ft: 40, fs: -16, nt: -26, ns: -52 },

    // Endings
    win: { lean: -4, chest: -8, head: -10, tw: .1, na: 200, nb: 176, fa: 26, fb: 110, ft: 20, fs: 2, nt: -20, ns: -22 },
    winriff: { lean: -14, chest: -10, head: -14, fa: 58, fb: 140, na: -4, nb: 88, ft: 36, fs: 0, nt: -28, ns: -36 },
    winmic: { lean: -14, chest: -12, head: -20, na: 82, nb: 164, fa: 128, fb: 150, ft: 34, fs: -4, nt: -26, ns: -40 },
    windrum: { lean: -6, chest: -6, head: -10, na: 160, nb: 200, fa: 156, fb: 130, ft: 24, fs: 0, nt: -22, ns: -26 },
  };
  Object.keys(P).forEach(k => { P[k] = { ...REST, ...P[k] }; });
  const KEYS = Object.keys(REST);

  // name: [[pose, frames to reach the next], …], loop unless once
  const A = {
    idle: [['idle0', 30], ['idle1', 30]],
    walk: [['walk0', 9], ['walk1', 9], ['walk2', 9], ['walk3', 9]],
    back: [['walk3', 10], ['walk2', 10], ['walk1', 10], ['walk0', 10]],
    run: [['run0', 9], ['run1', 9]],
    dizzy: [['dizzy0', 34], ['dizzy1', 34]],
    riffing: [['riff', 8], ['riff2', 8]],
    blast: [['blastA', 4], ['blastB', 4]],
    drumming: [['drum0', 6], ['drum', 6]],
    rocking: [['winriff', 16], ['riff2', 16]],
  };

  const M = K.motion = { P, A, REST };
  const mixInto = (out, a, b, t) => { for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * t; return out; };
  const spare = {};
  // The pose of an animation, or of a single pose, at a frame
  M.at = (name, t) => {
    const list = A[name];
    if (!list) return P[name] || P.idle0;
    const total = list.reduce((s, [, n]) => s + n, 0);
    t %= total;
    for (let i = 0; i < list.length; i++) {
      const [pose, n] = list[i];
      if (t < n) return mixInto(spare, P[pose], P[list[(i + 1) % list.length][0]], K.ease(t / n));
      t -= n;
    }
    return P[list[0][0]];
  };
  // Glides the pose on show toward the wanted one: quick for blows, soft for the rest
  M.follow = (now, want, speed) => mixInto(now, now, want, speed);
  M.fresh = () => ({ ...REST });
})();
