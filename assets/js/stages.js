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

// Kombat of Chaos: the stages, one for each record of the band. The covers themselves are the
// backdrops, carried on to a wide picture (assets/img/stages/<stage>.webp), and a WebGL shader
// brings them to life with a second picture (<stage>-map.webp): red is how near each part is,
// so it slides with the camera; green is smoke, cloud and fire, which flows; blue is what
// glows. The same shader lays the floor in perspective, wet enough to mirror the cover. Over
// it go what only one stage has: a moth, a portal, the band's emblem, a concert. Without
// WebGL the covers still show, only still.
(() => {
  'use strict';
  const K = window.Kombat, I = K.ink, { W, H } = K;

  // rim, shade: how the fighters are lit · fog: at the horizon · glow: the colour of what shines
  // floor: its texture (0 slabs, 1 earth, 2 boards), its colour, and its cracks' · wet: how much it mirrors
  // flow: how fast smoke and fire run · tone: brightness, contrast, colour · air: what floats
  const STAGES = K.STAGES = [
    { id: 'un-nuevo-origen', year: 'LP · 2023', rim: '#ff8a3c', shade: 'rgba(26,8,12,.5)', fog: [.34, .15, .1], glow: [1.5, .62, .2], floor: 0, ground: [.25, .2, .19], crack: [1.2, .34, .06], wet: .35, flow: .1, tone: [1.12, 1.18, 1.35], air: 'embers', theme: 0 },
    { id: 'instintivo', year: 'SINGLE · 2023', rim: '#35e0c8', shade: 'rgba(10,4,26,.5)', fog: [.13, .07, .22], glow: [.5, 1.3, 1.2], floor: 2, ground: [.2, .15, .22], crack: [.02, .01, .03], wet: .75, flow: .04, tone: [.62, 1.15, 1.25], air: 'dust', theme: 1 },
    { id: 'posesion-infernal', year: 'SINGLE · 2022', rim: '#ff4a52', shade: 'rgba(14,6,14,.5)', fog: [.42, .1, .11], glow: [1.4, .42, .3], floor: 0, ground: [.21, .2, .24], crack: [1.1, .16, .1], wet: .5, flow: .13, tone: [.74, 1.22, 1.2], air: 'sparks', theme: 2 },
    { id: 'tierra-bendita', year: 'SINGLE · 2021', rim: '#ff6a2a', shade: 'rgba(10,4,6,.5)', fog: [.36, .1, .03], glow: [1.6, .6, .2], floor: 1, ground: [.23, .15, .13], crack: [.9, .2, .04], wet: .22, flow: .09, tone: [1.05, 1.12, 1.15], air: 'embers', theme: 3 },
    { id: 'origen', year: 'SINGLE · 2021', rim: '#ff3a1a', shade: 'rgba(20,2,2,.55)', fog: [.5, .1, .02], glow: [2.2, .4, .12], floor: 0, ground: [.18, .13, .12], crack: [2, .5, .08], wet: .4, flow: .07, tone: [.92, 1.25, 1.1], under: [.95, .2, .04], air: 'embers', theme: 4 },
    { id: 'material-grotesco', year: 'SINGLE · 2014', rim: '#b9cdf2', shade: 'rgba(4,6,14,.55)', fog: [.26, .29, .36], glow: [.5, .62, 1.1], floor: 1, ground: [.2, .21, .25], crack: [.02, .02, .03], wet: .3, flow: .07, tone: [.98, 1.12, 1], air: 'ash', theme: 5, portal: 1 },
    { id: 'beffect', year: 'EP · 2008', rim: '#ffb14a', shade: 'rgba(24,2,10,.55)', fog: [.5, .22, .16], glow: [1.1, .72, .45], floor: 1, ground: [.24, .12, .13], crack: [.5, .08, .04], wet: .45, flow: .1, tone: [.86, 1.1, 1.2], air: 'dust', theme: 6 },
  ];
  K.stageById = id => STAGES.find(s => s.id === id) || STAGES[0];
  const NAMES = { 'un-nuevo-origen': 'Un Nuevo Origen', instintivo: 'Instintivo', 'posesion-infernal': 'Posesión Infernal', 'tierra-bendita': 'Tierra Bendita', origen: 'Origen', 'material-grotesco': 'Material Grotesco', beffect: 'Beffect' };
  STAGES.forEach(s => { s.name = NAMES[s.id]; });
  const FLOORS = ['stages/floor-stone', 'stages/floor-earth', 'stages/floor-boards'];
  K.stageFiles = s => [`stages/${s.id}`, `stages/${s.id}-map`, FLOORS[s.floor], ...(s.id === 'beffect' ? ['stages/beffect-wing'] : []), ...(s.id === 'tierra-bendita' ? ['stages/isologo'] : [])];

  // ── The shader ────────────────────────────────────────
  const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }';
  const FRAG = `precision mediump float;
varying vec2 v;
uniform sampler2D art, map, tile;
uniform float time, cam, wet, flow, portal, flash;
uniform vec3 fog, glow, ground, crack, tone, under;
const float HZ = ${K.HORIZON}.0, VAN = 430.0, FEET = ${K.FLOOR}.0;
float hash(vec2 p){ p = fract(p*vec2(123.34, 345.45)); p += dot(p, p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float cloud(vec2 p){ return noise(p)*.55 + noise(p*2.1+7.)*.3 + noise(p*4.3+3.)*.15; }
vec3 cover(vec2 s){                      // s: a point of the screen, in game units, above the horizon
  vec2 uv = vec2((s.x - ${W / 2}.0 + cam*.2)/1490. + .5, (s.y + 26.)/566.);
  vec3 m = texture2D(map, uv).rgb;
  uv.x += (m.r - .35)*cam*.00017;        // near parts slide further
  m = texture2D(map, uv).rgb;
  vec2 q = uv*vec2(9., 4.);
  vec2 dir = vec2(noise(q + time*.05) - .5, -.75 + noise(q.yx + 4.)*.4)*m.g*.055;
  float a = fract(time*flow), b = fract(time*flow + .5);
  vec3 c = mix(texture2D(art, uv - dir*a).rgb, texture2D(art, uv - dir*b).rgb, abs(a*2. - 1.));
  float lum = dot(c, vec3(.3, .59, .11));
  c = mix(vec3(lum), c, tone.z);
  c = (c - .32)*tone.y + .32*tone.x + c*(tone.x - 1.)*.5;
  float beat = .72 + .28*noise(vec2(time*3.1, uv.x*6.));
  if (portal > .5) {                     // Material Grotesco: the doorway turns
    vec2 d = (uv - vec2(.5028, .372))*vec2(1490., 566.); float r = length(d*vec2(1., .82)), an = atan(d.y, d.x);
    float sp = cloud(vec2(an*1.6 + r*.035 - time*.7, r*.02 + time*.55));
    vec3 pc = mix(vec3(.02, .03, .08), vec3(.5, .66, 1.25), smoothstep(.42, .85, sp))*smoothstep(150., 40., r) + vec3(.5, .62, 1.)*exp(-abs(r - 72. + sp*26.)*.09)*.35;
    c = mix(c, c*1.5 + pc*smoothstep(28., 62., r), m.b);
  } else c += c*glow*m.b*beat*1.7 + glow*m.b*m.b*beat*.16;
  c += under*smoothstep(330., HZ, s.y)*(.25 + lum*1.5)*(.8 + .2*beat);   // light from the floor
  return max(c, 0.);
}
void main(){
  vec2 s = v*vec2(${W}.0, ${H}.0); vec3 c;
  if (s.y < HZ) {
    c = cover(s);
    c += flash*vec3(.55, .6, .8)*smoothstep(HZ, 0., s.y)*(.25 + dot(c, vec3(.6)));
  } else {
    float k = (s.y - VAN)/(FEET - VAN), z = (s.y - HZ)/(${H}.0 - HZ);
    vec2 w = vec2((s.x - ${W / 2}.0)/k + cam, 210./k);
    vec3 t = texture2D(tile, vec2(w.x/430., w.y/1.3/90.)).rgb;
    float grime = cloud(w*vec2(.006, .02));
    c = ground*(t.r*1.5 + .12)*(.55 + grime*.8);
    c += crack*t.g*(.55 + .45*noise(vec2(w.x*.02 + time*.5, w.y*.05)));
    float up = HZ - (s.y - HZ)*1.55, rip = (noise(vec2(w.x*.05, w.y*.4 + time*.6)) - .5)*14.;
    vec3 r = cover(vec2(s.x + rip, up)) + cover(vec2(s.x - 7. + rip, up - 9.)) + cover(vec2(s.x + 8., up - 18. + rip));
    c += r*.333*wet*(.25 + t.b*.95)*(1. - t.g)*mix(1., .45, z);
    c += fog*exp(-z*5.)*.6;
    c *= mix(1.05, .62, z*z);
  }
  float near = exp(-abs(s.y - HZ + 6.)*.017), f = cloud(vec2(s.x*.0042 + cam*.002 + time*.05, s.y*.012 - time*.03));
  c = mix(c, fog*(.55 + f*1.1), near*smoothstep(.2, .85, f + .22)*.75);
  vec2 e = (v - .5)*vec2(1.05, 1.); c *= 1. - dot(e, e)*.95;
  gl_FragColor = vec4(c, 1.);
}`;
  let gl = null, cv = null, prog = null, U = {}, textures = {}, broken = false;
  function start() {
    cv = K.canvas(960, 540);
    try { gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true }); } catch {}
    if (!gl) { broken = true; return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { broken = true; K.shaderLog = gl.getProgramInfoLog(prog); return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    U = new Proxy({}, { get: (o, k) => k in o ? o[k] : (o[k] = gl.getUniformLocation(prog, k)) });
    ['art', 'map', 'tile'].forEach((n, i) => gl.uniform1i(U[n], i));
    textures = {};
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; }, { once: true });
  }
  function texture(path, repeat) {
    if (textures[path]) return textures[path];
    const im = K.img(path); if (!K.ready(im)) return null;
    const t = textures[path] = gl.createTexture(), wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? wrap : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (repeat) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, repeat ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return t;
  }
  function shade(s, cam, t, flash) {
    if (!gl && !broken) start();
    if (!gl) return false;
    const files = K.stageFiles(s), T = [texture(files[0]), texture(files[1]), texture(files[2], true)];
    if (T.some(x => !x)) return false;
    const w = K.options.effects ? 960 : 640, h = w * 9 / 16;
    if (cv.width !== w) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    T.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
    gl.uniform1f(U.time, t / 60 % 3600); gl.uniform1f(U.cam, cam); gl.uniform1f(U.flash, flash); gl.uniform1f(U.portal, s.portal || 0);
    ['wet', 'flow'].forEach(k => gl.uniform1f(U[k], s[k]));
    ['fog', 'glow', 'ground', 'crack', 'tone'].forEach(k => gl.uniform3fv(U[k], s[k])); gl.uniform3fv(U.under, s.under || [0, 0, 0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  // ── What floats in the air ────────────────────────────
  const AIR = {
    embers: { n: 60, colors: ['#ffb040', '#ff6a1a', '#ff3a10'], up: [.5, 2.2], size: [1.2, 3.4], light: true },
    sparks: { n: 90, colors: ['#ffd0b0', '#ff6a5a', '#ff3a4a'], up: [.8, 3.4], size: [1, 3.6], light: true },
    ash: { n: 46, colors: ['#c8d0e0', '#8f98ab'], up: [-1, -.3], size: [1.2, 3], light: false },
    dust: { n: 40, colors: ['#ffe0b0', '#a8fff0'], up: [-.15, .35], size: [1, 2.4], light: true },
  };
  let air = [], airOf = null;
  function floating(g, s, cam, t) {
    const a = AIR[s.air];
    if (airOf !== s) {
      airOf = s;
      air = Array.from({ length: a.n }, () => ({ x: K.rand(W), y: K.rand(H), z: K.rand(.3, 1.3), v: K.rand(...a.up), r: K.rand(...a.size), c: K.pick(a.colors), q: K.rand(6) }));
    }
    const count = K.options.effects ? a.n : a.n / 2;
    if (a.light) I.lightOn(g); else g.save();
    for (let i = 0; i < count; i++) {
      const p = air[i]; p.y -= p.v * p.z; p.x += Math.sin(t / 40 + p.q) * .6 + (a.light ? .3 : -.5);
      if (p.y < -10) p.y = H; if (p.y > H + 10) p.y = -5;
      const x = (((p.x - cam * p.z * .8) % W) + W) % W, k = .5 + .5 * Math.sin(t / 9 + p.q);
      if (a.light) I.glow(g, x, p.y, p.r * p.z * 4.2, p.c, .35 + .5 * k);
      else { g.globalAlpha = .5; g.fillStyle = p.c; g.fillRect(x, p.y, p.r * p.z, p.r * p.z * .7); }
    }
    g.restore();
  }

  // ── What only one stage has ───────────────────────────
  // back: between the cover and the fighters · front: before them, sliding faster than the floor
  const crowd = K.canvas(1700, 190);
  function drawCrowd() {  // Instintivo: the front rows, hands up
    const g = crowd.getContext('2d'); g.fillStyle = '#050308';
    for (let r = 0; r < 2; r++) for (let x = -20; x < 1720; x += 46) {
      const y = 96 + r * 34 + Math.sin(x * 1.7 + r) * 12, s = 15 + (Math.sin(x * 3.1) + 1) * 2.5;
      g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + 52, s * 2.1, 44, 0, 0, 7); g.fill();
      if (Math.sin(x * 5.3 + r * 2) > .15) {  // an arm with the horns
        const h = y - 58 - Math.abs(Math.sin(x)) * 18, a = x + 20;
        g.lineCap = 'round'; g.strokeStyle = '#050308'; g.lineWidth = 11; g.beginPath(); g.moveTo(x + 14, y + 26); g.lineTo(a, h + 14); g.stroke();
        g.beginPath();
        g.arc(a, h + 8, 8.5, 0, 7);
        g.fill();
        g.lineWidth = 4.4;
        g.beginPath(); g.moveTo(a - 6, h + 6); g.lineTo(a - 9, h - 15); g.moveTo(a + 6, h + 6); g.lineTo(a + 9, h - 13); g.stroke();
      }
    }
  }
  function amps(g, x, y, n) {
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const ax = x + i * 118, ay = y - j * 104;
      I.paint(g, I.poly([[ax, ay], [ax + 110, ay], [ax + 110, ay + 100], [ax, ay + 100]]), '#1a1822', { line: 4, soft: .4 });
      g.fillStyle = '#0b0a10'; g.fillRect(ax + 8, ay + 10, 94, 82);
      g.strokeStyle = 'rgba(120,110,150,.28)';
      g.lineWidth = 2; [[32, 32], [78, 32], [32, 71], [78, 71]].forEach(([a, b]) => { g.beginPath(); g.arc(ax + a, ay + b, 17, 0, 7); g.stroke(); });
    }
    for (let i = 0; i < n; i++) {
      const ax = x + i * 118, ay = y - 146;
      I.paint(g, I.poly([[ax + 2, ay], [ax + 108, ay], [ax + 108, ay + 40], [ax + 2, ay + 40]]), '#24202e', { line: 4, soft: .4 });
      g.fillStyle = '#c9b88a';
      for (let k = 0; k < 6; k++) g.fillRect(ax + 14 + k * 13, ay + 22, 6, 6); g.fillStyle = '#ff3a3a'; g.fillRect(ax + 95, ay + 22, 5, 6);
    }
  }
  let stack = null;
  const EXTRA = {
    instintivo: {
      back(g, cam, t, beat) {
        if (!stack) { stack = K.canvas(1500, 300); const q = stack.getContext('2d'); amps(q, 30, 182, 3); amps(q, 1080, 182, 3); }
        g.drawImage(stack, -110 - cam * .33, 250);
        I.lightOn(g);  // the light rig, sweeping
        const cols = ['#35e0c8', '#a03cff', '#ff2a6a', '#35e0c8', '#4a6aff', '#a03cff'];
        cols.forEach((c, i) => {
          const x = 120 + i * 210 - cam * .25, a = Math.sin(t / 70 + i * 1.3) * .5, L = 720, w = 70;
          const ex = x + Math.sin(a) * L, ey = Math.cos(a) * L, gr = g.createLinearGradient(x, 0, ex, ey);
          gr.addColorStop(0, K.alpha(c, .42 + .25 * beat)); gr.addColorStop(1, K.alpha(c, 0)); g.fillStyle = gr;
          g.beginPath(); g.moveTo(x - 7, 26); g.lineTo(x + 7, 26); g.lineTo(ex + w, ey); g.lineTo(ex - w, ey); g.fill();
          I.glow(g, x, 30, 60 + 30 * beat, c, .9);
        });
        I.lightOff(g);
        g.fillStyle = '#0c0a12'; g.fillRect(0, 0, W, 14); g.fillRect(0, 34, W, 8);
        g.strokeStyle = '#0c0a12';
        g.lineWidth = 5;
        g.beginPath();
        for (let x = -40 - (cam * .25) % 44; x < W + 40; x += 44) { g.moveTo(x, 12); g.lineTo(x + 22, 36); g.lineTo(x + 44, 12); } g.stroke();
      },
      front(g, cam, t, beat) {
        if (!crowd.done) { drawCrowd(); crowd.done = true; }
        g.drawImage(crowd, -210 - cam * .34, 628 - beat * 12 + Math.sin(t / 30) * 3);
      },
    },
    'tierra-bendita': {
      back(g, cam, t, beat) {  // the band's emblem, burning over the blasted earth
        const im = K.img('stages/isologo'); if (!K.ready(im)) return;
        const h = 330, w = h * im.naturalWidth / im.naturalHeight, x = 640 - cam * .13, y = 40 + Math.sin(t / 60) * 8;
        I.lightOn(g); I.glow(g, x, y + 130, 330, '#ff5a1a', .4 + .25 * beat, 260);
        g.globalAlpha = .5 + .3 * beat;
        g.drawImage(im, x - w / 2, y, w, h); g.globalAlpha = .16; g.drawImage(im, x - w / 2 - 6, y - 5, w + 12, h + 10); I.lightOff(g);
        [[150, 210, 34, 1], [1130, 160, 46, -1], [330, 90, 20, -1], [960, 320, 26, 1]].forEach(([rx, ry, r, d], i) => {  // rocks adrift
          const a = t / 260 * d + i, px = rx - cam * (.3 + i * .05), py = ry + Math.sin(t / 80 + i) * 14;
          I.paint(g, I.poly(Array.from({ length: 8 }, (_, k) => {
            const q = a + k / 8 * 6.283, m = r * (.72 + .28 * Math.sin(k * 2.7 + i * 5)); return [px + Math.cos(q) * m, py + Math.sin(q) * m];
          })), '#5a3a34', { line: 3 });
        });
      },
    },
    beffect: {
      back(g, cam, t) {  // the moth of the cover, over the skyline
        const im = K.img('stages/beffect-wing'); if (!K.ready(im)) return;
        const x = 640 - cam * .16, y = 250 + Math.sin(t / 46) * 14, f = .62 + .38 * Math.cos(t / 23), h = 400, w = h * im.naturalWidth / im.naturalHeight;
        I.lightOn(g); I.glow(g, x, y - 20, 380, '#ff8a2a', .34, 260); I.lightOff(g);
        [-1, 1].forEach(d => {
          g.save(); g.translate(x + d * 4, y); g.transform(d * f, (1 - f) * -.35, 0, 1, 0, 0); g.drawImage(im, 0, -h * .47, w, h); g.restore();
        });
        I.paint(g, I.blob([[x - 11, y - 34], [x + 11, y - 34], [x + 15, y + 20], [x + 8, y + 110], [x, y + 136], [x - 8, y + 110], [x - 15, y + 20]]), '#4a1a14');
        I.paint(g, I.blob([[x - 13, y - 62], [x + 13, y - 62], [x + 12, y - 36], [x - 12, y - 36]]), '#3a120e');
        I.lines(g, null, [[x - 6, y - 60, x - 26, y - 96, x - 58, y - 108], [x + 6, y - 60, x + 26, y - 96, x + 58, y - 108]], '#2a0c0a', 4);
        I.lines(g, null, Array.from({ length: 5 }, (_, i) => [x - 11, y + 22 + i * 19, x, y + 29 + i * 19, x + 11, y + 22 + i * 19]), '#c4581e', 2.4);
      },
    },
    'material-grotesco': {
      back(g, cam, t) {  // eyes in the doorway
        const x = 644 - cam * .214, k = .45 + .4 * Math.sin(t / 50) * Math.sin(t / 17);
        I.lightOn(g);
        [-7, 9].forEach(d => I.glow(g, x + d, 176, 13, '#ff2a1a', .5 + k));
        I.glow(g, x, 200, 190, '#5a7cff', .22 + .1 * Math.sin(t / 40)); I.lightOff(g);
      },
    },
    origen: { back(g, cam, t, beat) {
      I.lightOn(g);
      [[410, 220], [840, 243]].forEach(([x, y]) => I.glow(g, x - cam * .22, y, 90 + 40 * beat, '#ff2a10', .55 + .3 * beat)); I.lightOff(g);
    } },
  };

  // ── The whole stage ───────────────────────────────────
  // cam: the camera's distance from the middle · t: frames · beat: 1 on the drum, falling to 0
  let storm = 0;
  K.drawStage = (g, s, cam, t, beat = 0) => {
    if (s.id === 'un-nuevo-origen' && K.options.effects) storm = Math.random() < .004 ? 1 : storm * .88; else storm = 0;
    if (shade(s, cam, t, storm)) g.drawImage(cv, 0, 0, W, H);
    else {
      g.fillStyle = '#0a0608'; g.fillRect(0, 0, W, H);
      const im = K.img('stages/' + s.id); if (K.ready(im)) g.drawImage(im, -105 - cam * .2, -26, 1490, 566);
      const d = g.createLinearGradient(0, K.HORIZON, 0, H), [r, q, b] = s.ground.map(v => v * 255 | 0);
      d.addColorStop(0, `rgb(${r},${q},${b})`); d.addColorStop(1, '#060406'); g.fillStyle = d; g.fillRect(0, K.HORIZON, W, H);
      const [fr, fg, fb] = s.fog.map(v => v * 255 | 0), m = g.createLinearGradient(0, K.HORIZON - 90, 0, K.HORIZON + 90);  // mist where they meet
      m.addColorStop(0, `rgba(${fr},${fg},${fb},0)`); m.addColorStop(.5, `rgba(${fr},${fg},${fb},.8)`); m.addColorStop(1, `rgba(${fr},${fg},${fb},0)`); g.fillStyle = m; g.fillRect(0, K.HORIZON - 90, W, 180);
    }
    EXTRA[s.id]?.back?.(g, cam, t, beat);
  };
  K.drawAir = (g, s, cam, t, beat = 0) => { floating(g, s, cam, t); EXTRA[s.id]?.front?.(g, cam, t, beat); };
})();
