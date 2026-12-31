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

// Kombat of Chaos: the fighters in three dimensions, drawn like a comic. Bodies and clothes come
// from assets/fighters/ (real anatomy, and cloth that fell on it), follow the same poses as the rest
// of the game and are inked on the graphics card: hard light, black shadows and thin lines.
// Where WebGL 2 is missing, or while a model loads, rig.js draws them flat.
(() => {
  'use strict';
  const K = window.Kombat;
  const D = Math.PI / 180, { sin, cos, max, min, sqrt, acos, atan2, hypot } = Math;
  const U = 230;                                        // game units in a metre

  // ── A little algebra: vectors, and 3 by 3 matrices by rows ──
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => sqrt(dot(a, a));
  const by = (a, k) => [a[0] * k, a[1] * k, a[2] * k], unit = a => by(a, 1 / (len(a) || 1));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mul = (A, B) => {
    const o = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
    return o;
  };
  const on = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
  const flip = A => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
  const roll = t => { const c = cos(t * D), s = sin(t * D); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
  // From the model (it faces +z, its left at +x) to the game (front at +x, the viewer at +z), turned toward the viewer
  const yaw = t => { const c = cos(t * D), s = sin(t * D); return [s, 0, c, 0, 1, 0, -c, 0, s]; };
  const frame = (d, h) => {
    d = unit(d); h = unit(sub(h, by(d, dot(h, d)))); const n = cross(h, d); return [h[0], d[0], n[0], h[1], d[1], n[1], h[2], d[2], n[2]];
  };
  const spin = (a, t) => {
    const [x, y, z] = unit(a), c = cos(t), s = sin(t), k = 1 - c;
    return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, x * y * k + z * s, c + y * y * k, y * z * k - x * s, x * z * k - y * s, y * z * k + x * s, c + z * z * k];
  };
  const aim = (a, z) => unit([sin(a * D), -cos(a * D), z]);
  const swing = (from, to) => {
    const c = cross(from, to), l = len(c); return l > 1e-5 ? spin(c, atan2(l, dot(from, to))) : [1, 0, 0, 0, 1, 0, 0, 0, 1];
  };
  const between = (A, B, t) => {
    const R = mul(B, flip(A)), a = acos(max(-1, min(1, (R[0] + R[4] + R[8] - 1) / 2))), x = [R[7] - R[5], R[2] - R[6], R[3] - R[1]];
    return len(x) < 1e-6 ? A : mul(spin(x, a * t), A);
  };
  const ease = v => { v = max(0, min(1, v)); return v * v * (3 - 2 * v); };

  // ── The pose ──────────────────────────────────────────
  // A turn and a place for each bone, around the hips, from the game's angles; J: the model's joints.
  // bend: how much of the cloth's other two shapes each bone takes, [bent, raised]
  const BONES = ['pelvis', 'spine', 'chest', 'neck', ...['R', 'L'].flatMap(s => ['clav', 'arm1', 'arm2', 'fore1', 'fore2', 'hand', 'thigh1', 'thigh2', 'shin', 'foot'].map(b => b + s))];
  function pose(p, J, mood = 0) {
    const T = {}, bend = {}, up = max(p.tw, 0), dn = min(p.tw, 0), yc = 50 - 56 * up - 16 * dn, yp = 34 - 20 * up - 6 * dn;
    const Rp = mul(roll(-p.lean), yaw(yp)), Rc = mul(roll(-p.lean - p.chest), yaw(yc)), Rs = mul(roll(-p.lean - p.chest * .4), yaw((yc + yp) / 2));
    const set = (b, R, o, at) => { T[b] = { R, o, at }; };
    set('pelvis', Rp, J.hip, [0, 0, 0]);
    const sp = on(Rp, sub(J.spine, J.hip)); set('spine', Rs, J.spine, sp);
    const ch = add(sp, on(Rs, sub(J.chest, J.spine))); set('chest', Rc, J.chest, ch);
    const nk = add(ch, on(Rc, sub(J.neck, J.chest))); set('neck', mul(roll(-(p.lean + p.chest) * .55 - p.head), yaw(yc * .36 + 42)), J.neck, nk);
    let raised = 0, kicked = 0;
    for (const [s, a, b, za, zb] of [['R', p.na, p.nb, .34, .12 - .42 * ease((p.nb - 62) / 50)], ['L', p.fa, p.fb, -.1, .1]]) {
      const ua = aim(a, za), fo = aim(b, zb), up0 = sub(J['elbow' + s], J['arm' + s]), fo0 = sub(J['wrist' + s], J['elbow' + s]);
      // The elbow's hinge is square to both bones; with the arm straight, the one it would have
      let c = cross(ua, fo); const k = len(c), t = min(1, k / .35); c = by(c, (c[2] >= 0 ? 1 : -1) / max(k, 1e-6) * t);
      const hinge = unit(add(c, [0, 0, 1 - t])), h0 = unit(cross(up0, fo0)), lift = acos(max(-1, min(1, -ua[1]))) / D;
      const cl = on(Rc, sub(J['arm' + s], J['clav' + s])), ax = cross(cl, ua), m = max(0, lift - 45) * .2;
      const Rk = m > 0 && len(ax) > 1e-3 ? mul(spin(ax, m * D), Rc) : Rc, co = add(ch, on(Rc, sub(J['clav' + s], J.chest)));
      const so = add(co, on(Rk, sub(J['arm' + s], J['clav' + s]))), Ru = mul(frame(ua, hinge), flip(frame(up0, h0))), Rf = mul(frame(fo, hinge), flip(frame(fo0, h0)));
      const Rw = mul(swing(unit(on(Rk, up0)), ua), Rk), el = add(so, on(Ru, up0)), wr = add(el, on(Rf, fo0));
      set('clav' + s, Rk, J['clav' + s], co); set('arm1' + s, between(Rw, Ru, .35), J['arm' + s], so); set('arm2' + s, Ru, J['arm' + s], so);
      set('fore1' + s, Rf, J['elbow' + s], el); set('fore2' + s, Rf, J['elbow' + s], el); set('hand' + s, Rf, J['wrist' + s], wr);
      const hi = ease((lift - 65) / 75), be = ease(acos(max(-1, min(1, dot(ua, fo)))) / D / 95) * (1 - hi); raised = max(raised, hi);
      for (const n of ['arm1', 'arm2', 'fore1', 'fore2', 'hand']) bend[n + s] = [be, hi]; bend['clav' + s] = [be * .6, hi];
    }
    for (const [s, a, b, f, za, zb, out] of [['R', p.nt, p.ns, p.nf, .16, .05, 42], ['L', p.ft, p.fs, p.ff, -.1, -.02, 14]]) {
      const th = aim(a, za), sh = aim(b, zb), t0 = sub(J['knee' + s], J['leg' + s]), s0 = sub(J['ankle' + s], J['knee' + s]), hinge = [sin(out * D), 0, -cos(out * D)];
      const Rt = mul(frame(th, hinge), flip(frame(t0, [1, 0, 0]))), Rh = mul(frame(sh, hinge), flip(frame(s0, [1, 0, 0])));
      const lo = on(Rp, sub(J['leg' + s], J.hip)), Rw = mul(swing(unit(on(Rp, t0)), th), Rp), kn = add(lo, on(Rt, t0)), an = add(kn, on(Rh, s0));
      set('thigh1' + s, between(Rw, Rt, .4), J['leg' + s], lo); set('thigh2' + s, Rt, J['leg' + s], lo);
      set('shin' + s, Rh, J['knee' + s], kn); set('foot' + s, mul(roll(-f), yaw(out)), J['ankle' + s], an);
      const hi = ease((a + p.lean - 55) / 45), be = ease(acos(max(-1, min(1, dot(th, sh)))) / D / 70) * (1 - hi); kicked = max(kicked, hi);
      for (const n of ['thigh1', 'thigh2', 'shin', 'foot']) bend[n + s] = [be, hi];
    }
    bend.chest = [.6 * (1 - raised), raised * .8];
    bend.spine = [.6 * (1 - raised), raised * .5]; bend.neck = [+(mood === 1), +(mood === 2)]; bend.pelvis = [.6 * (1 - kicked), kicked * .6];
    return { T, bend };
  }

  // ── The models ────────────────────────────────────────
  const B = K.body = { U, pose, can: () => start() };
  const EVEN = { 0: 1, 1: 7, 2: 8, 3: 2, 5: 6, 7: 5, 12: 9, 13: 3 };   // passes, by material
  const models = {};
  async function unpack(url) {
    const r = await fetch(url); if (!r.ok) throw new Error(url);
    let z = new Uint8Array(await r.arrayBuffer());
    if (z[0] === 31 && z[1] === 139)
      z = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());  // unless the server already did
    const h = new DataView(z.buffer).getUint32(0, true), M = JSON.parse(new TextDecoder().decode(z.subarray(4, 4 + h))), n = M.n; let at = 4 + h;
    const take = (Type, count) => { const b = z.slice(at, at + count * Type.BYTES_PER_ELEMENT); at += b.length; return new Type(b.buffer); };
    const undo = (a, out, k) => {
      const w = 32 - a.BYTES_PER_ELEMENT * 8;
      for (let c = 0; c < 3; c++) { let v = 0; for (let i = 0; i < n; i++) { v = v + a[c * n + i] << w >> w; out[i * 3 + c] = v * k; } } return out;
    };
    const pos = undo(take(Int16Array, n * 3), new Float32Array(n * 3), 1 / 20000), d = [0, 1].map(() => undo(take(Int8Array, n * 3), new Float32Array(n * 3), 1 / 500));
    const lace = a => {
      const o = new Uint8Array(n * 4); for (let c = 0; c < 4; c++) for (let i = 0; i < n; i++) o[i * 4 + c] = a[c * n + i]; return o;
    };
    M.bones = lace(take(Uint8Array, n * 4)); M.weights = lace(take(Uint8Array, n * 4)); M.mat = take(Uint8Array, n);
    const q = M.f * 4, raw = take(Uint8Array, q * 4), quads = new Uint32Array(q);
    for (let c = 0; c < 4; c++) {
      let v = 0;
      for (let i = 0; i < M.f; i++) {
        const j = c * M.f + i; v += (raw[j] | raw[q + j] << 8 | raw[2 * q + j] << 16 | raw[3 * q + j] << 24); quads[i * 4 + c] = v;
      }
    }
    const tri = M.index = new Uint32Array(M.f * 6);
    for (let i = 0; i < M.f; i++) { const [a, b, c, e] = quads.subarray(i * 4, i * 4 + 4); tri.set([a, b, c, a, c, e], i * 6); }
    // The three shapes: where each point is, which way it looks, and how deep in a fold it lies
    M.shapes = [null, d[0], d[1]].map(e => {
      const v = new Float32Array(n * 3), nor = new Float32Array(n * 3), sum = new Float32Array(n * 3), cnt = new Uint8Array(n), pack = new Int8Array(n * 4);
      for (let i = 0; i < n * 3; i++) v[i] = pos[i] + (e ? e[i] : 0);
      const tie = (a, b) => {
        sum[a] += v[b];
        sum[a + 1] += v[b + 1]; sum[a + 2] += v[b + 2]; sum[b] += v[a]; sum[b + 1] += v[a + 1]; sum[b + 2] += v[a + 2]; cnt[a / 3]++; cnt[b / 3]++;
      };
      for (let i = 0; i < quads.length; i += 4) {
        const a = quads[i] * 3, b = quads[i + 1] * 3, c = quads[i + 2] * 3, o = quads[i + 3] * 3;
        const ax = v[c] - v[a], ay = v[c + 1] - v[a + 1], az = v[c + 2] - v[a + 2], bx = v[o] - v[b], by_ = v[o + 1] - v[b + 1], bz = v[o + 2] - v[b + 2];
        const x = ay * bz - az * by_, y = az * bx - ax * bz, z = ax * by_ - ay * bx;
        nor[a] += x; nor[a + 1] += y; nor[a + 2] += z; nor[b] += x; nor[b + 1] += y; nor[b + 2] += z; nor[c] += x; nor[c + 1] += y; nor[c + 2] += z;
        if (o !== c) { nor[o] += x; nor[o + 1] += y; nor[o + 2] += z; tie(c, o); }
        tie(a, b); tie(b, c); tie(o, a);
      }
      const deep = new Float32Array(n), soft = new Float32Array(n), one = k => {
        const l = hypot(nor[k], nor[k + 1], nor[k + 2]) || 1; nor[k] /= l; nor[k + 1] /= l; nor[k + 2] /= l;
      };
      for (let i = 0; i < n; i++) {
        const k = i * 3, w = cnt[i] || 1; one(k);
        deep[i] = ((sum[k] / w - v[k]) * nor[k] + (sum[k + 1] / w - v[k + 1]) * nor[k + 1] + (sum[k + 2] / w - v[k + 2]) * nor[k + 2]) * 26000;
      }
      for (let i = 0; i < quads.length; i += 4) {
        const a = quads[i], b = quads[i + 1], c = quads[i + 2], o = quads[i + 3], m = (deep[a] + deep[b] + deep[c] + deep[o]) / 4;
        soft[a] += m; soft[b] += m; soft[c] += m; soft[o] += m;
      }
      // The shade has to fall in clean shapes, as if drawn: cloth is evened out a little, and faces a lot
      for (let pass = 0; pass < 9; pass++) {
        sum.fill(0);
        for (let i = 0; i < quads.length; i += 4) {
          if (pass >= (EVEN[M.mat[quads[i]]] || 0)) continue;
          for (let j = 0; j < 3; j++) {
            let m = 0; for (let q = 0; q < 4; q++) m += nor[quads[i + q] * 3 + j]; for (let q = 0; q < 4; q++) sum[quads[i + q] * 3 + j] += m;
          }
        }
        for (let i = 0; i < n; i++)
          if (pass < (EVEN[M.mat[i]] || 0)) { const k = i * 3; nor[k] = sum[k]; nor[k + 1] = sum[k + 1]; nor[k + 2] = sum[k + 2]; one(k); }
      }
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        pack[i * 4] = nor[k] * 127;
        pack[i * 4 + 1] = nor[k + 1] * 127;
        pack[i * 4 + 2] = nor[k + 2] * 127; pack[i * 4 + 3] = max(-127, min(127, soft[i] / (cnt[i] / 2 || 1) * 1.5));
      }
      return { v, pack };
    });
    return M;
  }
  B.load = id => models[id] ||= (() => {
    const m = { ready: false }; if (!start()) return m;
    m.wait = unpack(K.url('fighters/' + id + '.bin')).then(M => { upload(M); Object.assign(m, M, { ready: true }); }).catch(e => {
      m.failed = String(e);
    });
    return m;
  })();
  B.model = id => { const m = B.load(id); return gl && m.ready ? m : null; };

  // ── The graphics card ─────────────────────────────────
  let gl = null, solid, comic, frameBuffer, targets, side = 0, dead = false;
  const TILES = 2;                                      // the whole body, then the arms again, over what they hold
  const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec3 p0; layout(location=1) in vec3 p1; layout(location=2) in vec3 p2;
layout(location=3) in vec4 n0; layout(location=4) in vec4 n1; layout(location=5) in vec4 n2;
layout(location=6) in vec4 bones; layout(location=7) in vec4 weights; layout(location=8) in float mat;
uniform vec4 uBone[72]; uniform vec2 uBend[24]; uniform vec4 uView;
out vec3 vN; out vec3 vRest; out vec3 vRestN; out float vDeep; flat out float vMat; out float vZ;
void main() {
  ivec4 b = ivec4(bones); vec2 k = uBend[b.x] * weights.x + uBend[b.y] * weights.y + uBend[b.z] * weights.z + uBend[b.w] * weights.w; float r = 1. - k.x - k.y;
  vec3 p = p0 * r + p1 * k.x + p2 * k.y; vec4 n = n0 * r + n1 * k.x + n2 * k.y;
  vec4 A = vec4(0.), B = vec4(0.), C = vec4(0.);
  for (int i = 0; i < 4; i++) { int j = b[i] * 3; float w = weights[i]; A += uBone[j] * w; B += uBone[j + 1] * w; C += uBone[j + 2] * w; }
  vec4 q = vec4(p, 1.); vec3 w = vec3(dot(A, q), dot(B, q), dot(C, q));
  vN = vec3(dot(A.xyz, n.xyz), dot(B.xyz, n.xyz), dot(C.xyz, n.xyz)); vRest = p0; vRestN = n0.xyz; vDeep = n.w; vMat = mat; vZ = w.z;
  gl_Position = vec4(w.xy * uView.xy + uView.zw, -(w.z - (mat < .5 ? .014 : 0.)) * .8, 1.);   // bare arms a little behind their sleeves
}`;
  const SOLID = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vRest; in vec3 vRestN; in float vDeep; flat in float vMat; in float vZ;
uniform vec3 uColor[24]; uniform float uPart, uMood, uCamo; uniform sampler2D uPrint, uFace; uniform vec4 uPrintBox, uFaceBox, uCapBox;
layout(location=0) out vec4 oN; layout(location=1) out vec4 oC;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
bool inside(vec2 u) { return u.x > .012 && u.x < .988 && u.y > .01 && u.y < .99; }
vec3 over(vec3 c, vec4 t) { return mix(c, t.rgb / max(t.a, .001), t.a); }
void main() {
  vec3 n = normalize(vN); int m = int(vMat + .5); vec3 c = uColor[m]; float front = vRestN.z; vec2 gx = dFdx(vRest.xy) * vec2(1., -1.), gy = dFdy(vRest.xy) * vec2(1., -1.);
  if (!gl_FrontFacing) { n = normalize(vec3(0., -.8, .6)); c *= .42; front = -1.; }   // the inside of a sleeve, a hem or a hood
  if (m == 1 || m == 5 || m == 14) {                    // what is printed, sewn or zipped in front: the coat's page, the shirt's and the cap's
    vec4 b = m == 14 ? uCapBox : uPrintBox; vec2 uv = (vRest.xy - b.xy) / b.zw; uv.y = 1. - uv.y;
    if (front > .05 && inside(uv)) c = over(c, textureGrad(uPrint, vec2((uv.x + (m == 5 ? 1. : m == 14 ? 2. : 0.)) / 3., uv.y), gx / b.zw / vec2(3., 1.), gy / b.zw / vec2(3., 1.)));
  }
  if (m == 12) {                                        // the face, with the mood it is in
    vec2 uv = (vRest.xy - uFaceBox.xy) / uFaceBox.zw; uv.y = 1. - uv.y;
    if (vRest.z > .02 && inside(uv)) c = over(c, textureGrad(uFace, vec2((uv.x + uMood) / 3., uv.y), gx / uFaceBox.zw / vec2(3., 1.), gy / uFaceBox.zw / vec2(3., 1.)));
  }
  if (uCamo > .5 && (m == 14 || m == 15)) { vec2 q = vec2(vRest.x + vRest.z * .4, vRest.y + vRest.z * .9) * vec2(34., 46.); float a = noise(q), b = noise(q * 1.2 + 9.); c *= a > .60 ? vec3(.42, .44, .36) : b > .56 ? vec3(.68, .70, .58) : vec3(1.); }
  if (m == 8) {                                         // the creature's hide, from the band's cover, and the lava behind its ribs
    vec3 w = pow(abs(normalize(vRestN)), vec3(3.)); w /= w.x + w.y + w.z; vec3 q = vRest * 1.9;
    float t = dot(vec3(texture(uPrint, q.zy).g, texture(uPrint, q.xz).g, texture(uPrint, q.xy).g), w);
    c *= .35 + t * 1.9; n = normalize(n + (t - .45) * .5 * vec3(-.4, .6, 0.));
    vec2 b = vec2(abs(vRest.x), vRest.y - .43); float rib = 1.;
    for (int i = 0; i < 4; i++) { float y = -float(i) * .062, x = b.x; rib = min(rib, abs(b.y - y - .02 + x * .55 - x * x * 1.6) + max(0., x - .115 + float(i) * .012) * .5); }
    rib = min(rib, b.x + max(0., b.y - .03) + max(0., -.27 - b.y)); float hot = rib + (t - .5) * .016;
    if (front > .1 && hot < .0085) { m = 11; c = mix(uColor[11], vec3(1., .86, .5), smoothstep(.006, .001, hot)); }
  }
  oN = vec4(n * .5 + .5, (float(m) * 4. + uPart + 1.) / 255.);
  oC = vec4(c, clamp(vDeep * .5 + .5, 0., 1.));
}`;
  const FLAT = `#version 300 es
in vec2 p; out vec2 vUv; void main() { vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const COMIC = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform highp sampler2D uN, uC, uZ; uniform vec2 uSize; uniform float uUnit, uTile, uHold; uniform vec3 uKey, uRim;
const vec3 INK = vec3(.035, .022, .04);
float depth(vec2 u) { return texture(uZ, u).r * ${(U / .4).toFixed(1)}; }   // in game units, away from the viewer
void main() {
  vec2 px = 1. / uSize; vec4 a = texture(uN, vUv); float id = floor(a.a * 255. + .5), u = uUnit;
  // Around them: the ink, thicker away from the light, and a thin line of the stage's light outside it
  if (id < .5) {
    if (uTile > .5) discard;
    float line = 0., glow = 0.;
    for (int i = 0; i < 14; i++) {
      float t = float(i) * .4488; vec2 d = vec2(cos(t), sin(t)); float w = 1.5 + .8 * max(0., -dot(d, uKey.xy) * -1.);
      line = max(line, step(.002, texture(uN, vUv + d * px * w * u).a)); glow = max(glow, step(.002, texture(uN, vUv + d * px * (w + 1.2) * u).a));
    }
    if (glow < .5) discard;
    o = line > .5 ? vec4(INK, 1.) : vec4(uRim, 1.) * .8; return;
  }
  float part = mod(id - 1., 4.), m = floor((id - 1.) / 4.);
  if (uTile > .5 && !(part > .5 && part < 1.5) && !(uHold > .5 && part > 2.5)) discard;
  if (m > 10.5 && m < 11.5) { o = vec4(texture(uC, vUv).rgb, 1.); return; }   // light of its own
  vec3 n = normalize(a.xyz * 2. - 1.); vec4 col = texture(uC, vUv); vec3 base = col.rgb; float z = depth(vUv), deep = col.a * 2. - 1.; bool head = m > 11.5, skin = m < .5 || (m > 11.5 && m < 12.5);
  // Lines inside: where something passes in front of something else, finer on the head. Each direction is weighed
  // against the opposite one, so a slope alone draws nothing
  float ink = 0., far[8], other[8];
  for (int i = 0; i < 8; i++) {
    float t = float(i) * .7854; vec2 q = vUv + vec2(cos(t), sin(t)) * px * u * (head ? 1. : 1.2); float bi = floor(texture(uN, q).a * 255. + .5);
    far[i] = bi < .5 ? z : depth(q); other[i] = bi < .5 ? m : floor((bi - 1.) / 4.);
  }
  for (int i = 0; i < 8; i++) {
    float dz = z - far[i], jump = dz - max(0., far[(i + 4) % 8] - z); ink = max(ink, head && other[i] > 11.5 ? smoothstep(1.3, 2.4, jump) : smoothstep(2.4, 4., jump));
    if (other[i] != m) ink = max(ink, step(-.4, dz));
  }
  // Shade: what the light sees, what is tucked away, and what an arm or a visor covers
  float hide = 0., cover = 0.;
  for (int i = 0; i < 10; i++) { float t = float(i) * 2.4, r = (3. + float(i) * 1.7) * u; vec2 q = vUv + vec2(cos(t), sin(t)) * px * r; float dz = z - depth(q); hide += texture(uN, q).a > .002 ? smoothstep(3., 10., dz) * (1. - smoothstep(26., 60., dz)) : 0.; }
  hide /= 10.;
  for (int i = 1; i <= 16; i++) { float s = float(i) * 2.1; vec2 q = vUv + uKey.xy * px * s * u; float dz = z - uKey.z * s - depth(q); cover += texture(uN, q).a > .002 && (m < 11.5 || m > 12.5 || i < 7) ? smoothstep(2.5, 4.5, dz) * (1. - smoothstep(40., 50., dz)) : 0.; }
  float lit = dot(n, uKey) - hide * .55 + deep * .12; lit = min(lit, mix(1., .1, smoothstep(.2, .9, cover))); if (m == 4. || m == 18.) lit = max(lit, .32);
  float w = fwidth(dot(n, uKey)) * .8 + .02, day = smoothstep(.27 - w, .27 + w, lit), dim = smoothstep(-.20 - w, -.20 + w, lit);
  vec3 hot = base * mix(.94, 1.10, clamp(lit * .8 + .2, 0., 1.)), mid = base * (skin ? vec3(.86, .69, .66) : vec3(.60, .58, .70)), low = base * (skin ? vec3(.66, .46, .48) : vec3(.36, .34, .46));
  vec3 c = mix(low, mix(mid, hot, day), dim);
  if (m > .5 && m < 6.5) { c = mix(c, min(c, mid), smoothstep(-.30, -.38, deep)); c = mix(c, low, smoothstep(-.44, -.56, deep) * .85); }   // folds, as strokes
  float shine = pow(max(dot(n, normalize(uKey + vec3(0., 0., 1.))), 0.), m > 13.5 || m == 3. ? 22. : 60.);
  if (!skin && m != 5. && m != 2.) c = mix(c, base * 1.25 + .07 * (1. - base), smoothstep(.70, .74, shine) * day * (m < 1.5 ? .28 : .5));
  o = vec4(mix(c, INK, ink), 1.);
}`;
  function program(v, f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a);
    }
    return { p, u };
  }
  let quad;
  function start() {
    if (gl || dead) return !!gl;
    try {
      if (typeof DecompressionStream === 'undefined') throw new Error('no DecompressionStream');
      const cv = document.createElement('canvas');
      gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('no WebGL 2');
      cv.addEventListener('webglcontextlost', () => { dead = true; gl = null; });
      solid = program(VERT, SOLID); comic = program(FLAT, COMIC);
      quad = gl.createVertexArray(); gl.bindVertexArray(quad); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const l = gl.getAttribLocation(comic.p, 'p');
      gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    } catch (e) { dead = true; gl = null; B.why = String(e); }
    return !!gl;
  }
  function upload(M) {
    M.vao = gl.createVertexArray(); gl.bindVertexArray(M.vao);
    const put = (at, data, size, type, norm) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, type, norm, 0, 0);
    };
    M.shapes.forEach((s, i) => { put(i, s.v, 3, gl.FLOAT, false); put(3 + i, s.pack, 4, gl.BYTE, true); });
    put(6, M.bones, 4, gl.UNSIGNED_BYTE, false); put(7, M.weights, 4, gl.UNSIGNED_BYTE, true); put(8, M.mat, 1, gl.UNSIGNED_BYTE, false);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, M.index, gl.STATIC_DRAW); gl.bindVertexArray(null); M.shapes = M.index = null;
  }
  function room(px) {
    if (side === px) return;
    side = px; targets?.forEach(t => gl.deleteTexture(t));
    const make = (inner, format, type) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, px, px, 0, format, type, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    targets = [make(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), make(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), make(gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT)];
    frameBuffer ||= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, targets[0], 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, targets[1], 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, targets[2], 0);
    gl.canvas.width = px * TILES; gl.canvas.height = px;
  }
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  // Draws a posed fighter. px: the side of the square · view: [units to clip x, y, offset x, y] · hands: which shape each takes.
  // part: the corner and sides of what the pose fills, so nothing else is worked out.
  // face: the drawn face, and mood, which of its three. Returns the canvas with two squares: all of it, and the arms
  // that go over what they hold
  B.draw = (M, solved, { px, view, colors, print, hands, hold, rim, rot = 0, unit: u, tiled, part, face, mood = 0, camo }) => {
    room(px);
    const { T, bend } = solved, m = new Float32Array(288), k = new Float32Array(48), R0 = roll(-rot);
    BONES.forEach((b, i) => {
      const t = T[b], R = mul(R0, t.R), at = on(R0, t.at), q = sub(at, on(R, t.o));
      for (let r = 0; r < 3; r++) m.set([R[r * 3], R[r * 3 + 1], R[r * 3 + 2], q[r]], i * 12 + r * 4);
      k.set(bend[b], i * 2);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, frameBuffer); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, px, px);
    const [x, y, w, h] = part, only = (i = 0) => gl.scissor(px * i + x, px - y - h, w, h);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); only();
    gl.useProgram(solid.p);
    gl.uniform4fv(solid.u.uBone, m);
    gl.uniform2fv(solid.u.uBend, k); gl.uniform4fv(solid.u.uView, view); gl.uniform3fv(solid.u.uColor, colors.flatMap(rgb));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, print.tex ||= picture(print.cv, tiled));
    gl.uniform1i(solid.u.uPrint, 0); gl.uniform4fv(solid.u.uPrintBox, print.box); gl.uniform4fv(solid.u.uCapBox, print.cap || [0, 0, 1, 1]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, face ? face.tex ||= picture(face.cv) : print.tex);
    gl.uniform1i(solid.u.uFace, 1); gl.uniform4fv(solid.u.uFaceBox, face?.box || [0, 0, 1, 1]);
    gl.uniform1f(solid.u.uMood, mood); gl.uniform1f(solid.u.uCamo, camo ? 1 : 0);
    gl.bindVertexArray(M.vao); let at = 0;
    for (const [part, hand, n] of M.groups) {
      if (!hand || hand === hands[part === 1 ? 0 : 1]) {
        gl.uniform1f(solid.u.uPart, part); gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, at * 24);
      }
      at += n;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); gl.useProgram(comic.p); gl.bindVertexArray(quad);
    targets.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i([comic.u.uN, comic.u.uC, comic.u.uZ][i], i);
    });
    gl.uniform2f(comic.u.uSize, px, px);
    gl.uniform1f(comic.u.uUnit, u);
    gl.uniform3fv(comic.u.uKey, unit([.55, .62, .56])); gl.uniform3fv(comic.u.uRim, rgb(rim)); gl.uniform1f(comic.u.uHold, hold ? 1 : 0);
    for (let i = 0; i < TILES; i++) { gl.viewport(px * i, 0, px, px); only(i); gl.uniform1f(comic.u.uTile, i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.bindVertexArray(null);
    return gl.canvas;
  };
  function picture(cv, tiled) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const w = tiled ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); return t;
  }
})();
