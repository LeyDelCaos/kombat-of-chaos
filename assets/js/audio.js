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

// Kombat of Chaos: every sound is made in the browser with the Web Audio API, with no files.
// Two down-tuned guitars through a distortion and a cabinet, a bass and a double-kick drum
// kit play one original theme per stage, until the band records its own; blows, screams and
// thunder are built from noise and falling tones. Browsers only allow sound after the first
// key or tap, so wake() is called on input.
(() => {
  'use strict';
  const K = window.Kombat, A = K.audio = {};
  let ctx = null, master, music, sound, amp, bassBus, muted = false, ducked = false;
  const now = () => ctx.currentTime;

  A.wake = () => {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); A.build(ctx); }
    if (ctx.state === 'suspended') ctx.resume();
  };
  const curve = k => {
    const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * k) * .9; } return c;
  };
  // The mixing desk. Also used by the tests, with an offline context
  A.build = c => {
    ctx = c;
    const gain = v => {
      const n = ctx.createGain(); n.gain.value = v; return n;
    }, filter = (type, f, q = .7, db = 0) => {
        const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = db; return n;
      };
    const chain = (...n) => { n.reduce((p, q) => (p.connect(q), q)); return n[0]; };
    master = gain(.8);
    const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 5; chain(master, squash, ctx.destination);
    [music, sound] = loud().map(gain); music.connect(master); sound.connect(master);
    // The guitars: tight lows in, distortion, then the speaker's mids and no fizz
    const drive = ctx.createWaveShaper(); drive.curve = curve(9); drive.oversample = '2x';
    amp = gain(.5);
    chain(amp, filter('highpass', 190), drive, filter('highpass', 95), filter('peaking', 230, .8, -9), filter('peaking', 1700, .7, 9), filter('highshelf', 2600, .7, 7), filter('lowpass', 6200, .8), gain(.15), music);
    const grit = ctx.createWaveShaper();
    grit.curve = curve(3); bassBus = gain(.6); chain(bassBus, grit, filter('lowpass', 1100), filter('peaking', 210, .9, -5), gain(.3), music);
  };
  const loud = () => [muted ? 0 : K.options.music / 10 * .66 * (ducked ? .35 : 1), muted ? 0 : K.options.sound / 10 * 2];
  A.volume = () => { if (!ctx) return; const [m, v] = loud(); music.gain.setTargetAtTime(m, now(), .05); sound.gain.setTargetAtTime(v, now(), .02); };
  A.duck = on => { ducked = on; A.volume(); };
  A.mute = () => { muted = !muted; A.volume(); return muted; };
  A.muted = () => muted;

  // ── Building blocks ───────────────────────────────────
  let noiseBuf = null;
  function noise(t, dur, vol, freq = 1200, type = 'bandpass', { out = sound, to = freq, q = .8, attack = 0 } = {}) {
    if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    src.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    if (attack) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    src.connect(f); f.connect(g); g.connect(out); src.start(t, Math.random() * .5); src.stop(t + dur + .02);
  }
  function tone(t, dur, f0, f1, vol, type = 'sine', { out = sound, attack = 0, detune = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.detune.value = detune; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + dur);
    if (attack) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02);
  }
  // A guttural voice: a rough low tone and breath, shaped by the mouth's resonances
  function growl(t, dur, pitch, vol, mouth = [420, 900, 2300], to = pitch * .8) {
    const mix = ctx.createGain(), rough = ctx.createWaveShaper(), g = ctx.createGain();
    rough.curve = curve(6); mix.gain.value = .5; vol *= .5; mix.connect(rough);
    [0, 9, -13].forEach(d => {
      const o = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(pitch, t);
      o.frequency.exponentialRampToValueAtTime(to, t + dur);
      o.detune.value = d * 3;
      w.frequency.value = 27 + d;
      wg.gain.value = pitch * .16; w.connect(wg); wg.connect(o.frequency); o.connect(mix); o.start(t); w.start(t); o.stop(t + dur); w.stop(t + dur);
    });
    noise(t, dur, .5, 900, 'bandpass', { out: mix, q: .4 });
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .05); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    mouth.forEach((f, i) => {
      const b = ctx.createBiquadFilter(), bg = ctx.createGain();
      b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 3.4; bg.gain.value = [1, .8, .5][i]; rough.connect(b); b.connect(bg); bg.connect(g);
    });
    g.connect(sound);
  }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function chord(t, dur, n, vol, mutedPick, out = amp) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.setValueAtTime(mutedPick ? 1500 : 5200, t); if (mutedPick) f.frequency.exponentialRampToValueAtTime(320, t + .07);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .004);
    if (mutedPick) g.gain.exponentialRampToValueAtTime(.001, t + Math.min(dur, .13));
    else { g.gain.setValueAtTime(vol, t + dur * .8); g.gain.exponentialRampToValueAtTime(.001, t + dur); }
    [[0, -7], [0, 8], [7, -5], [12, 6]].forEach(([s, d]) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = hz(n + s); o.detune.value = d; o.connect(f); o.start(t); o.stop(t + dur + .02);
    });
    f.connect(g); g.connect(out);
  }

  // ── Sounds ────────────────────────────────────────────
  const hitBody = (t, v = 1) => {
    noise(t, .1, 1.7 * v, 1900, 'bandpass', { to: 500 }); tone(t, .13, 190, 52, 1.1 * v); noise(t, .03, .8 * v, 4200, 'highpass');
  };
  const S = {
    whoosh: t => noise(t, .16, .7, 700, 'bandpass', { to: 2600, attack: .04 }),
    hit: t => hitBody(t), heavy: t => { hitBody(t, 1.1); tone(t, .3, 120, 34, .9); noise(t, .22, .6, 320, 'lowpass'); },
    block: t => { noise(t, .07, .7, 3400, 'highpass'); tone(t, .09, 620, 420, .5, 'triangle'); tone(t, .09, 150, 70, .8); },
    grab: t => { noise(t, .09, .8, 700); tone(t, .12, 150, 80, .9); }, thud: t => { tone(t, .34, 100, 30, .9); noise(t, .24, .6, 260, 'lowpass'); },
    jump: t => noise(t, .14, .6, 500, 'bandpass', { to: 1500 }), step: t => { noise(t, .07, .6, 380, 'lowpass'); tone(t, .07, 95, 50, .5); },
    charge: t => tone(t, .24, 160, 620, .3, 'sawtooth'), break: t => {
      noise(t, .5, .7, 5200, 'bandpass', { to: 500 }); tone(t, .5, 90, 260, .4, 'sawtooth');
    },
    super: t => { tone(t, .9, 48, 190, .5, 'sawtooth'); noise(t, .9, .5, 300, 'bandpass', { to: 5200, attack: .6 }); growl(t + .1, .8, 74, .55); },
    ko: t => {
      tone(t, 1.3, 130, 24, 1); noise(t, 1.1, .7, 900, 'lowpass', { to: 90 }); chord(t, 1.1, 33, .7, false, amp);
    }, finish: t => {
        [0, .22, .44].forEach(d => { tone(t + d, .3, 74, 60, .7); noise(t + d, .16, .4, 300, 'lowpass'); });
        growl(t + .1, .9, 62, .6, [330, 760, 2100]);
      },
    finisher: t => {
      tone(t, 1.6, 38, 62, .8, 'sawtooth'); noise(t, 1.6, .5, 160, 'lowpass', { attack: .8 }); growl(t, 1.3, 55, .7, [300, 700, 1900]);
    },
    round: t => {
      tone(t, .5, 82, 78, .4, 'sawtooth'); noise(t, .5, .3, 5200, 'highpass'); tone(t, .4, 110, 36, .8);
    }, fight: t => {
        hitBody(t); tone(t, .7, 110, 30, 1); noise(t, .9, .45, 6200, 'highpass'); growl(t, .55, 96, .6, [560, 1150, 2500], 70);
      },
    tick: t => tone(t, .08, 1200, 1200, .3, 'square'), cheer: t => {
      for (let i = 0; i < 5; i++) noise(t + i * .05, 1.6, .16, 700 + i * 420, 'bandpass', { attack: .4, q: 1.4 });
    },
    sp_wave: t => growl(t, .42, 125, .8, [650, 1250, 2600], 88), sp_growl: t => growl(t, .7, 70, .95, [360, 820, 2200], 52),
    sp_bolt: t => {
      noise(t, .3, .6, 5200, 'bandpass', { to: 900 }); tone(t, .24, 1400, 120, .3, 'sawtooth'); chord(t, .25, 45, .5, false);
    }, sp_swing: t => {
        noise(t, .3, .5, 400, 'bandpass', { to: 2800 }); chord(t, .3, 38, .5, false);
      },
    sp_saw: t => {
      tone(t, .5, 880, 932, .16, 'sawtooth'); tone(t, .5, 932, 880, .16, 'sawtooth'); chord(t, .4, 46, .45, false);
    }, sp_tremolo: t => {
        for (let i = 0; i < 8; i++) chord(t + i * .05, .05, 45 + (i % 2) * 3, .5, false);
      },
    sp_quake: t => {
      tone(t, .7, 58, 26, 1, 'sawtooth'); noise(t, .6, .7, 180, 'lowpass');
    }, sp_slap: t => {
        tone(t, .5, 66, 40, .9, 'sawtooth'); noise(t, .08, .5, 2600);
      },
    sp_sticks: t => [0, .06, .12].forEach(d => {
      noise(t + d, .05, 1.6, 2800, 'bandpass', { q: 3 }); tone(t + d, .05, 900, 620, .3, 'triangle');
    }), sp_blast: t => {
      for (let i = 0; i < 9; i++) { tone(t + i * .048, .06, 130, 48, .6); noise(t + i * .048 + .024, .05, .4, 2100); }
    },
    sp_beam: t => {
      tone(t, .32, 2400, 500, .2, 'sawtooth'); tone(t, .32, 1210, 260, .2, 'square'); noise(t, .2, .3, 6000, 'highpass');
    }, sp_blackout: t => {
        tone(t, .4, 900, 40, .5, 'square'); noise(t, .08, .9, 1200);
      },
    sp_fire: t => {
      noise(t, .6, .8, 700, 'bandpass', { to: 260 }); tone(t, .5, 120, 50, .4, 'sawtooth');
    }, sp_lava: t => {
        noise(t, .8, .9, 260, 'lowpass'); tone(t, .8, 70, 28, .9, 'sawtooth');
      },
    thunder: t => {
      noise(t, .12, 1, 5200, 'bandpass'); noise(t + .04, 1.3, .9, 420, 'lowpass', { to: 70 }); tone(t, .9, 80, 24, .8);
    }, feedback: t => {
        tone(t, 1, 660, 1320, .16, 'sawtooth', { attack: .7 }); tone(t, 1, 995, 1990, .1, 'square', { attack: .8 });
      },
    glass: t => {
      for (let i = 0; i < 9; i++) tone(t + i * .018, .3, 2200 + Math.random() * 4200, 2000 + Math.random() * 3000, .1, 'triangle');
      noise(t, .35, .8, 4800, 'highpass'); tone(t, .3, 120, 40, .8);
    },
    drum: t => {
      tone(t, .28, 170, 48, 1); noise(t, .14, .7, 1500);
    }, switch: t => {
        noise(t, .04, 1, 1600); tone(t, .16, 90, 50, 1); tone(t, .4, 120, 120, .06, 'sawtooth');
      },
    move: t => {
      noise(t, .04, .7, 2600, 'bandpass', { q: 3 }); tone(t, .06, 240, 190, .5, 'triangle');
    }, select: t => {
        hitBody(t, .6); chord(t, .35, 40, .5, false);
      }, back: t => tone(t, .12, 260, 130, .6, 'triangle'),
    start: t => { noise(t, 1.1, .4, 5600, 'highpass'); chord(t, .9, 33, .7, false); tone(t, .5, 120, 34, 1); },
  };
  const last = {};
  A.play = name => {
    if (!ctx || muted || !S[name]) return; const t = now(); if (last[name] && t - last[name] < .035) return; last[name] = t; S[name](t + .004);
  };
  A.sounds = Object.keys(S);

  // ── The themes ────────────────────────────────────────
  // Riffs in sixteenths, sixteen to a bar: a number is an open chord that many semitones over the
  // root, m a palm mute, - holds, . rests. Drums: K kick, S snare, H hat, R ride, C crash. a and b
  // are the two parts of each theme; lead is a melody over b
  const THEMES = [
    { bpm: 172, root: 33, a: 'm0 m0 m0 3 - m0 m0 1 - m0 m0 6 - 5 3 1|m0 m0 m0 3 - m0 m0 1 - m0 m0 8 - 6 5 3', b: '0 - - - m0 m0 6 - - - 5 - m0 m0 3 -|1 - - - m0 m0 8 - - - 6 - 5 - 3 -', lead: '24 - - 27 - - 25 - 24 - 20 - 18 - 20 -|24 - - 30 - - 29 - 27 - 25 - 24 - - -', k: 'KK.KK.KKKK.KK.KK', s: '....S.......S...', h: 'H.H.H.H.H.H.H.H.' },
    { bpm: 146, root: 35, a: 'm0 . m0 m0 . m0 1 - m0 . m0 m0 . 3 1 -|m0 . m0 m0 . m0 1 - 6 - 5 - 3 - 1 -', b: 'm0 m0 3 - m0 m0 5 - m0 m0 6 - 5 - 3 -|m0 m0 3 - m0 m0 5 - 8 - 6 - 5 - 1 -', lead: '19 - 22 - 24 - - - 22 - 19 - 18 - - -|19 - 22 - 27 - - - 26 - 24 - 22 - 18 -', k: 'K.KK..K.K.KK..K.', s: '....S.......S...', h: 'H.H.H.H.H.H.H.HH' },
    { bpm: 184, root: 33, a: '0 0 0 0 1 1 1 1 0 0 0 0 6 6 5 5|0 0 0 0 1 1 1 1 3 3 3 3 8 8 6 6', b: 'm0 m0 m0 m0 8 - 6 - m0 m0 m0 m0 5 - 1 -|m0 m0 m0 m0 8 - 6 - 11 - 10 - 8 - 6 -', lead: '24 25 24 20 24 25 24 20 27 25 24 20 18 - - -|24 25 24 20 24 25 24 20 30 29 27 25 24 - - -', k: 'KKKKKKKKKKKKKKKK', s: '..S...S...S...S.', h: 'H...H...H...H...' },
    { bpm: 120, root: 31, a: '0 - - - - - m0 m0 1 - - - - - 3 -|0 - - - - - m0 m0 6 - - - 5 - 1 -', b: 'm0 m0 . m0 m0 . m0 m0 3 - - - 1 - - -|m0 m0 . m0 m0 . m0 m0 6 - - - 8 - - -', lead: '24 - - - - - 27 - 25 - - - 24 - - -|24 - - - - - 31 - 30 - - - 27 - - -', k: 'K...K.K.K...K.KK', s: '........S.......', h: 'R...R...R...R...' },
    { bpm: 178, root: 31, a: 'm0 m0 6 m0 m0 5 m0 m0 3 m0 m0 1 m0 m0 1 3|m0 m0 6 m0 m0 5 m0 m0 8 m0 m0 9 m0 m0 8 6', b: '0 - - 1 - - 0 - - 6 - - 5 - 3 -|0 - - 1 - - 0 - - 8 - - 9 - 8 -', lead: '24 - 25 24 - 30 - - 29 - 25 - 24 - - -|24 - 25 24 - 32 - - 33 - 30 - 25 - - -', k: 'KKKKK.KKKKK.KKKK', s: '....S.......S..S', h: 'H.H.H.H.H.H.H.H.' },
    { bpm: 108, root: 33, a: '0 - - - 1 - - - 0 - - - 3 - 1 -|0 - - - 6 - - - 5 - - - 1 - - -', b: 'm0 . . m0 . . 1 - - - m0 . 3 - 1 -|m0 . . m0 . . 6 - - - m0 . 5 - 3 -', lead: '27 - - - 24 - - - 25 - - - 20 - - -|27 - - - 30 - - - 29 - - - 25 - 24 -', k: 'K.....K.K.....KK', s: '....S.......S...', h: 'R.R.R.R.R.R.R.R.' },
    { bpm: 196, root: 35, a: 'm0 m0 3 m0 m0 1 m0 m0 0 - 6 - 5 - 3 -|m0 m0 3 m0 m0 1 m0 m0 8 - 6 - 5 - 1 -', b: '0 0 0 0 0 0 0 0 5 5 5 5 6 6 3 3|0 0 0 0 0 0 0 0 8 8 8 8 6 6 1 1', lead: '24 - 27 - 24 - 29 - 27 - 24 - 22 - 19 -|24 - 27 - 24 - 32 - 30 - 29 - 27 - 22 -', k: 'K.K.K.K.K.K.K.KK', s: '.S.S.S.S.S.S.S.S', h: 'H...H...H...H...' },
    { bpm: 132, root: 33, a: '0 - - - m0 m0 3 - - - 1 - m0 m0 6 -|5 - - - m0 m0 3 - - - 1 - - - - -', b: 'm0 m0 m0 3 m0 m0 m0 6 m0 m0 m0 5 m0 3 1 -|m0 m0 m0 3 m0 m0 m0 8 m0 m0 m0 6 m0 5 3 -', lead: '24 - - - 27 - - - 30 - 29 - 27 - 25 -|24 - - - 27 - - - 32 - 30 - 29 - 27 -', k: 'K..KK...K..KK.K.', s: '....S.......S...', h: 'R...R...R...R...' },
  ];
  A.MENU = 7;
  const read = part => part.split('|').join(' ').split(' ').map((v, i, all) => {
    if (v === '.' || v === '-') return null; let n = 1; while (all[i + n] === '-') n++; return { m: v[0] === 'm', n: +v.replace('m', ''), len: n };
  });
  THEMES.forEach(t => { t.A = read(t.a); t.B = read(t.b); t.L = read(t.lead); });
  let theme = null, timer = 0, step = 0, next = 0, beats = [];
  // One sixteenth of a theme at a time. Six sections: a a b b a b+lead
  function sixteenth(th, i, t) {
    const len = 60 / th.bpm / 4, sec = Math.floor(i / 32) % 6, at = i % 32, solo = sec === 3 || sec === 5, part = sec === 2 || solo ? th.B : th.A, n = part[at];
    if (n) {
      chord(t, len * n.len * (n.m ? 1 : .96), th.root + n.n + 12, n.m ? .8 : .62, n.m);
      tone(t, len * n.len, hz(th.root + n.n), hz(th.root + n.n), .5, 'sawtooth', { out: bassBus });
    }
    const l = solo && th.L[at];
    if (l) { tone(t, len * l.len * 1.1, hz(th.root + 12 + l.n), hz(th.root + 12 + l.n), .16, 'sawtooth', { out: amp, attack: .012 }); }
    const b = at % 16, fill = at >= 28 && sec % 2;
    if (th.k[b] === 'K') {
      tone(t, .16, 150, 44, .8, 'sine', { out: music }); noise(t, .012, .4, 3600, 'highpass', { out: music }); if (b % 4 === 0) beats.push(t);
    }
    if (beats.length > 40) beats.shift();
    if (th.s[b] === 'S' || fill) {
      noise(t, .16, .42, 1900, 'bandpass', { out: music, q: .5 }); tone(t, .1, 230, 150, .34, 'triangle', { out: music }); beats.push(t);
    }
    if (th.h[b] === 'H') noise(t, .035, .1, 8200, 'highpass', { out: music });
    else if (th.h[b] === 'R') noise(t, .22, .09, 6400, 'bandpass', { out: music, q: 2 });
    if (at === 0) noise(t, 1.1, .2, 5200, 'highpass', { out: music });
    return len;
  }
  A.sixteenth = (index, i, t) => sixteenth(THEMES[index], i, t);
  function schedule() { while (next < now() + .16) { next += sixteenth(THEMES[theme], step++, next); } }
  A.music = index => {
    if (!ctx || index === theme) return;
    clearInterval(timer); timer = 0; theme = index; beats = [];
    if (index !== null) { step = 0; next = now() + .08; timer = setInterval(schedule, 40); }
  };
  A.pause = on => {
    if (!ctx) return;
    if (on) {
      clearInterval(timer); timer = 0; ctx.suspend();
    } else { ctx.resume(); if (theme !== null && !timer) timer = setInterval(schedule, 40); }
  };
  // How close the last kick or snare is: 1 on it, 0 a moment after
  A.beat = () => {
    if (!ctx || theme === null) return .25;
    const t = now();
    while (beats.length > 1 && beats[1] <= t) beats.shift(); return beats.length && beats[0] <= t ? Math.max(0, 1 - (t - beats[0]) * 4.5) : 0;
  };
  A.stop = () => { clearInterval(timer); timer = 0; theme = null; if (ctx) { ctx.close(); ctx = null; } };
})();
