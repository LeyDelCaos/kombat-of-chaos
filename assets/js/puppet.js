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

// Kombat of Chaos: the drawings that move. Each fighter is an illustration cut in pieces (head, torso,
// hips, arms, legs, boots) kept in assets/fighters/<id>.webp; <id>.json says where each one is and where
// its joints are. Here the pieces are hung from the game's skeleton: arms and legs bend whole, at the elbow
// and the knee, and the boots only turn. On the graphics card where there is one.
(() => {
  'use strict';
  const K = window.Kombat, I = K.ink, { along } = I;
  const P = K.puppet = {};
  // Lengths in game units: the hips to the neck (low + high) give the size of all the rest
  const BONE = { low: 54, high: 70, arm: 62, fore: 50, thigh: 76, shin: 74, sole: 18, hips: 21 };

  // ── The pictures ──────────────────────────────────────
  const models = {};
  P.load = id => models[id] ||= (() => {
    const m = { id, ready: false }, im = m.im = new Image(); im.src = K.url('fighters/' + id + '.webp');
    m.wait = Promise.all([fetch(K.url('fighters/' + id + '.json')).then(r => r.json()), im.decode()]).then(([d]) => {
      Object.assign(m, d); prepare(m); m.ready = true;
    }).catch(e => {
      m.failed = String(e); delete models[id];
    });   // asked for again next time
    return m;
  })();
  P.model = id => { const m = P.load(id); return m.ready ? m : null; };
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  // Each piece becomes a net of points; each point knows how far along its bones it lies, how far aside, and which it follows
  function prepare(M) {
    const T = M.parts.torso.j, R = M.rig, neck = T[2]; const size = { ...BONE, ...R.bone }; M.unit = (size.low + size.high) / len(T[0], neck);
    M.bone = size;
    M.at = { lead: [(R.lead[0] - neck[0]) * M.unit, (R.lead[1] - neck[1]) * M.unit], rear: [(R.rear[0] - neck[0]) * M.unit, (R.rear[1] - neck[1]) * M.unit] };
    for (const q of Object.values(M.parts)) {
      const seg = q.j.slice(1).map((b, i) => { const a = q.j[i], l = len(a, b); return { a, l, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; });
      q.seg = seg; q.len = seg.map(s => s.l); if (q.limb) { slices(M, q); continue; }
      const [x, y, w, h] = q.o, cell = 13 / (q.unit || M.unit), nx = Math.max(2, Math.round(w / cell)), ny = Math.max(2, Math.round(h / cell)), pts = q.pts = [], tri = q.tri = [];
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const px = x + w * i / nx, py = y + h * j / ny, on = seg.map(s => {
          const dx = px - s.a[0], dy = py - s.a[1]; return [dx * s.d[0] + dy * s.d[1], dy * s.d[0] - dx * s.d[1]];
        });
        let k = 0;                                      // how much of the second bone
        if (seg.length > 1) {
          const s0 = seg[0], s1 = seg[1], b = [s0.d[0] + s1.d[0], s0.d[1] + s1.d[1]], t = ((px - s1.a[0]) * b[0] + (py - s1.a[1]) * b[1]) / Math.hypot(...b) / (q.soft || 70);
          k = K.ease(K.clamp(t * .5 + .5, 0, 1));
        }
        pts.push({ u: (q.at[0] + q.at[2] * i / nx) / M.size[0], v: (q.at[1] + q.at[3] * j / ny) / M.size[1], on, k, x: px, y: py });
      }
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; tri.push(a, a + 1, b, a + 1, b + 1, b); }
    }
  }

  // An arm or a leg is one strip, from the shoulder to the fist or from the hip to the ankle, cut across in slices: more of
  // them, and closer, at the elbow or the knee, where it bends
  const ACROSS = [-1, -.55, 0, .55, 1], JOINT = 7;
  function slices(M, q) {
    const [x, y, w, h] = q.o, at = q.j[1][1], end = y + h, rows = [];
    const add = (a, b, step) => { const n = Math.max(1, Math.round((b - a) / step)); for (let i = 0; i < n; i++) rows.push(a + (b - a) * i / n); };
    add(y, at - 24, 12);
    add(at - 24, at - JOINT, 5); add(at - JOINT, at + JOINT, 1.8); add(at + JOINT, at + 24, 5); add(at + 24, end, 12); rows.push(end);
    q.unit = 1;
    q.half = w / 2;
    q.mid = x + w / 2;
    q.rows = rows.map(t => ({ t, v: (q.at[1] + q.at[3] * (t - y) / h) / M.size[1] }));
    q.us = ACROSS.map(c => (q.at[0] + q.at[2] * (c + 1) / 2) / M.size[0]);
  }

  // ── The skeleton ──────────────────────────────────────
  // The joints of a pose, in the fighter's own space: feet at 0,0, y down, facing right
  const PLAIN = { bone: BONE, at: { lead: [34, 6], rear: [-52, 6] } };
  P.solve = (p, M) => {
    M ||= PLAIN; const B = M.bone, turn = 1 - .1 * Math.abs(p.tw), fwd = Math.max(0, p.tw);
    const nb = p.nb - (M.rig?.low || 0) * Math.sin(Math.PI * K.clamp((p.nb - 70) / 95, 0, 1)) * (1 - Math.min(1, fwd));   // a big hand, kept below the face
    const leg = (a, b) => { const k = along([0, 0], a, B.thigh); return [k, along(k, b, B.shin)]; }, F = leg(p.ft, p.fs), N = leg(p.nt, p.ns);
    const hip = [p.x, -K.lerp(Math.max(F[1][1], N[1][1]) + B.sole, p.h, p.g)], put = (q, dx) => [hip[0] + q[0] + dx, hip[1] + q[1]];
    const up = 180 - p.lean, up2 = up - p.chest, waist = along(hip, up, B.low), neck = along(waist, up2, B.high), side = up2 - 90;
    const from = ([x, y], dx) => along(along(neck, up2 + 180, y), side, x * turn + dx), arm = (s, a, b) => {
      const e = along(s, a, B.arm); return [s, e, along(e, b, B.fore)];
    };
    return { hip, waist, neck, chestAng: -(p.lean + p.chest), lowAng: -p.lean, headAng: -(p.lean + p.chest) * .55 - p.head, p, turn,
      farArm: arm(from(M.at.lead, -5 * fwd), p.fa, p.fb), nearArm: arm(from(M.at.rear, 12 * fwd), p.na, nb),
      farLeg: [put([0, 0], B.hips), put(F[0], B.hips), put(F[1], B.hips)], nearLeg: [put([0, 0], -B.hips), put(N[0], -B.hips), put(N[1], -B.hips)] };
  };

  // ── Hanging the pieces ────────────────────────────────
  // [piece, where it hangs, shade, turned over, which half of a limb]
  const BODY = [
    ['seat', 'hips', 1], ['foot', 'farLeg', .82], ['leg', 'farLeg', .82, 1], ['foot', 'nearLeg', 1], ['leg', 'nearLeg', 1], ['hips', 'hips', 1],
    ['torso', 'torso', 1], ['arm2', 'farArm', 1, 0, 1], ['arm', 'farArm', 1, 1, 1], ['guard', 'farArm', 1, 1], ['arm', 'nearArm', 1, 0, 1], ['guard', 'nearArm', 1], ['head', 'head', 1]
  ];
  const ARMS = [['arm2', 'farArm', 1, 0, 2], ['arm', 'farArm', 1, 1, 2], ['arm', 'nearArm', 1, 0, 2]];
  function bones(M, J, where, name) {
    const u = M.unit;
    if (name === 'foot') {                              // an ankle only gives so much, and toes stay over the floor
      const [shin, foot] = where === 'farLeg' ? [J.p.fs, J.p.ff] : [J.p.ns, J.p.nf], heel = J[where][2], sole = M.bone.sole, room = (2 - heel[1]) / Math.hypot(40, sole);
      const flat = J.p.rot || J.p.air || room >= 1 ? 0 : (Math.atan2(sole, 40) + Math.acos(Math.max(room, 0))) * 180 / Math.PI;
      return [heel, along(heel, Math.max(shin + K.clamp(90 + foot - shin, 62, 146), Math.min(flat, 92)), 40)];
    }
    if (name === 'guard') {
      const s = J[where][0], j = M.parts.guard.j, a = Math.atan2(J[where][1][0] - s[0], J[where][1][1] - s[1]) * 180 / Math.PI, c = J.chestAng;
      return [s, along(s, c + K.clamp(a - c, -60, 100) * .4, len(...j) * u)];
    }   // it rides on the shoulder
    if (where === 'torso') return [J.hip, J.waist, J.neck];
    if (where === 'hips') return [J.hip, along(J.hip, 180 + J.lowAng, 54)];
    if (where === 'head') {
      const j = M.parts.head.j, t = Math.atan2(j[1][0] - j[0][0], j[0][1] - j[1][1]) * 180 / Math.PI;
      return [J.neck, along(J.neck, 180 + J.headAng - t, len(...j) * (M.parts.head.unit || u * (M.rig.head || 1)))];
    }
    return J[where];
  }
  // An arm raised over the shoulders goes behind the head; the near one, when it crosses in front of the chest, over the chin
  const crossed = J => J.p.na > 44 && J.p.na < 128;
  const lifted = (J, where) => J[where][1][1] < J.neck[1] - 6 && !(where === 'nearArm' && crossed(J));
  // Which pieces go under what they hold, and which over it
  function order(M, J) {
    const up = ARMS.filter(l => lifted(J, l[1])), head = BODY[BODY.length - 1], under = M.rig.under ? BODY.filter(l => l[1].endsWith('Arm')) : [];
    const over = crossed(J) && !M.rig.under ? BODY.filter(l => l[1] === 'nearArm') : [];
    const rest = BODY.slice(0, -1).filter(l => !under.includes(l) && !over.includes(l));
    rest.splice(rest.findIndex(l => l[0] === 'torso'), 0, ...under);
    return [[...rest, ...up, head, ...over], ARMS.filter(l => !up.includes(l))];
  }
  // A piece's bones where the pose puts them
  function hung(M, J, name, where) {
    const q = M.parts[name], T = bones(M, J, where, name);
    return q.len.map((l, i) => { const a = T[i], b = T[i + 1], m = len(a, b) || 1; return { a, m, l, d: [(b[0] - a[0]) / m, (b[1] - a[1]) / m] }; });
  }
  // A limb along its two bones. Outside the joint the slices open like a fan, so it stays round; inside, the cloth of both
  // sides meets at the crease, unless it bends so much that the forearm goes over the arm
  function bend(q, [A, B, C], turned) {
    const u1 = Math.atan2(B[1] - A[1], B[0] - A[0]), u2 = Math.atan2(C[1] - B[1], C[0] - B[0]) - u1, turn = Math.atan2(Math.sin(u2), Math.cos(u2)), at = q.j[1][1];
    const sharp = Math.abs(turn), tan = Math.tan(Math.min(sharp, 2.6) / 2), over = K.clamp((sharp - 1.15) / .75, 0, 1), inner = Math.sign(turn);
    return q.rows.map(({ t, v }) => {
      const s = t - at, side = s < 0 ? -1 : 1, d = s < 0 ? u1 : u1 + turn, fan = u1 + turn * K.ease(K.clamp(s / JOINT * .5 + .5, 0, 1));
      return { t, v, p: ACROSS.map(c => {
        const n = -(q.mid + c * q.half) * turned, within = n * inner > 0, a = within ? d + (fan - d) * over : fan;   // n: aside, to the right of the way it goes
        const r = within ? side * K.lerp(Math.max(Math.abs(s), Math.abs(n) * tan), Math.abs(s), over) : s;
        return [B[0] + Math.cos(d) * r - Math.sin(a) * n, B[1] + Math.sin(d) * r + Math.cos(a) * n];
      }) };
    });
  }
  // The head may come with patches: another mood, or what its cap says the right way round when facing left
  const pieces = (M, name, mood, left) => name === 'head' ? [M.parts.head, M.parts['head.' + mood], left && M.parts['head.left']].filter(Boolean) : [M.parts[name]];
  const thick = (M, J, name, q, turned) => (q.unit || M.unit * (name === 'head' ? M.rig.head || 1 : 1)) * (turned ? -1 : 1) * (name === 'torso' ? J.turn : 1);
  const has = (M, name, where) => M.parts[name] && !(name === 'arm' && where === 'farArm' && M.parts.arm2);   // some have a different arm on the far side
  // Writes the triangles of a list of pieces: x, y, u, v and shade for each corner
  const net = new Float32Array(90000); let used = 0;
  function hang(M, J, list, mood, sway, left) {
    const a0 = I.rad(J.p.rot), c0 = Math.cos(a0), s0 = Math.sin(a0);
    const corner = ([x, y], u, v, shade) => {
      x -= J.hip[0];
      y -= J.hip[1];
      net[used++] = J.hip[0] + x * c0 - y * s0; net[used++] = J.hip[1] + x * s0 + y * c0; net[used++] = u; net[used++] = v; net[used++] = shade;
    };
    for (const [name, where, shade, turned, part] of list) {
      if (!has(M, name, where)) continue;
      if (M.parts[name].limb) {
        const q = M.parts[name], row = bend(q, J[where], turned ? -1 : 1), at = q.j[1][1], from = part === 2 ? at - JOINT : -1e3, to = part === 1 ? at + JOINT : 1e3;
        for (let j = 0; j < row.length - 1; j++) {
          const a = row[j], b = row[j + 1]; if (a.t < from - .01 || b.t > to + .01) continue;
          for (let i = 0; i < ACROSS.length - 1; i++)
            for (const [r, k] of [[a, i], [a, i + 1], [b, i], [a, i + 1], [b, i + 1], [b, i]]) corner(r.p[k], q.us[k], r.v, shade);
        }
        continue;
      }
      const S = hung(M, J, name, where), z = Math.abs(thick(M, { turn: 1 }, name, M.parts[name]));
      for (const q of pieces(M, name, mood, left)) {
        const aside = thick(M, J, name, q, turned);
        const xy = q.pts.map(v => {
          let x = 0, y = 0;
          S.forEach((s, i) => {
            const w = S.length < 2 ? 1 : i ? v.k : 1 - v.k; if (!w) return;
            const [t, c] = v.on[i], n = c * aside, r = t < 0 ? t * z : t > s.l ? s.m + (t - s.l) * z : t * s.m / s.l;
            x += w * (s.a[0] + s.d[0] * r - s.d[1] * n); y += w * (s.a[1] + s.d[1] * r + s.d[0] * n);
          });
          if (name === 'head') { const low = Math.max(0, v.y - M.rig.hair) * z / 40; x += sway[0] * low ** 1.4; y += sway[1] * low ** 1.4; }
          x -= J.hip[0]; y -= J.hip[1]; return [J.hip[0] + x * c0 - y * s0, J.hip[1] + x * s0 + y * c0];
        });
        for (const i of q.tri) {
          net[used++] = xy[i][0]; net[used++] = xy[i][1]; net[used++] = q.pts[i].u; net[used++] = q.pts[i].v; net[used++] = shade;
        }
      }
    }
  }

  // ── The graphics card ─────────────────────────────────
  const FINE = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  let gl = null, dead = false, lost = 0, paint, edge, room, buffer, quad;
  function program(v, f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, u: n => gl.getUniformLocation(p, n), a: n => gl.getAttribLocation(p, n) };
  }
  function start() {
    if (gl || dead) return !!gl;
    try {
      const cv = document.createElement('canvas');
      gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('no WebGL');
      cv.addEventListener('webglcontextlost', () => {
        gl = null; dead = ++lost > 4; Object.values(models).forEach(m => { m.tex = null; });
      });   // phones take it away at times: it starts again
      paint = program('attribute vec2 p; attribute vec3 t; uniform vec4 view; varying vec3 v; void main() { v = t; gl_Position = vec4(p * view.xy + view.zw, 0., 1.); }',
        FINE + 'varying vec3 v; uniform sampler2D art; void main() { vec4 c = texture2D(art, v.xy); gl_FragColor = vec4(c.rgb * v.z, c.a); }');
      // The light behind them, as a thin line around
      edge = program('attribute vec2 p; varying vec2 v; void main() { v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }',
        FINE + 'varying vec2 v; uniform sampler2D art; uniform vec2 far; uniform vec3 rim; void main() { float a = 0.; for (int i = 0; i < 12; i++) { float t = float(i) * .5236; a = max(a, texture2D(art, v + vec2(cos(t), sin(t)) * far).a); } a = smoothstep(.3, .85, a); gl_FragColor = vec4(rim, 1.) * a * .85; }');
      buffer = gl.createBuffer();
      quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      room = { side: 0, fb: gl.createFramebuffer() };
    } catch (e) { dead = true; gl = null; P.why = String(e); }
    return !!gl;
  }
  function picture(im) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  // Draws a posed fighter. px: the side of the square · view: how many pixels a unit takes, and where 0,0 falls · rim: the
  // light behind · mood: 0 calm, 1 shouting, 2 in pain · sway: the hair · left: they will be shown facing left. Returns the canvas with two squares: the body, and
  // the forearms, which go over what they hold
  P.draw = (M, J, { px, view: [k, ox, oy], rim, mood = 0, sway = [0, 0], left = false, thin = 1.4 }) => {
    const [below, above] = order(M, J); if (!start()) return flat(M, J, below, above, px, k, ox, oy, mood, left);
    used = 0; hang(M, J, below, mood, sway, left); const mid = used / 5; hang(M, J, above, mood, sway, left); const all = used / 5;
    if (room.side !== px) {
      room.side = px;
      gl.canvas.width = px * 2;
      gl.canvas.height = px; if (room.t) gl.deleteTexture(room.t); room.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, room.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, px, px, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, q, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, room.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, room.t, 0);
    }
    M.tex ||= picture(M.im);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); gl.activeTexture(gl.TEXTURE0);
    const body = (from, to) => {
      gl.useProgram(paint.p); gl.bindTexture(gl.TEXTURE_2D, M.tex); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); const t = paint.a('t');
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(t); gl.vertexAttribPointer(t, 3, gl.FLOAT, false, 20, 8);
      gl.uniform4f(paint.u('view'), 2 * k / px, -2 * k / px, 2 * ox / px - 1, 1 - 2 * oy / px);
      gl.drawArrays(gl.TRIANGLES, from, to - from); gl.disableVertexAttribArray(t);
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, net.subarray(0, used), gl.STREAM_DRAW);
    gl.bindFramebuffer(gl.FRAMEBUFFER, room.fb); gl.viewport(0, 0, px, px); gl.clear(gl.COLOR_BUFFER_BIT); body(0, all);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clear(gl.COLOR_BUFFER_BIT);
    if (rim) {
      gl.useProgram(edge.p);
      gl.bindTexture(gl.TEXTURE_2D, room.t);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(edge.u('far'), thin * k / px, thin * k / px); gl.uniform3fv(edge.u('rim'), rgb(rim)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    body(0, mid); gl.viewport(px, 0, px, px); body(mid, all);
    return gl.canvas;
  };
  // Without the graphics card: each piece whole, or in two at its joint
  let page = null;
  function flat(M, J, below, above, px, k, ox, oy, mood, left) {
    page ||= K.canvas(px * 2, px); if (page.height !== px) { page.width = px * 2; page.height = px; }
    const g = page.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px * 2, px);
    // The rows y0 to y1 of a piece: its point a goes to b, and its way d to the way e, t times as long and c as wide
    const lay = (q, n, [a, d], [b, e], t, c, y0, y1) => {
      const [x, y, w, h] = q.o, v = q.at[3] / h, m = [e[0] * d[0] * t + e[1] * d[1] * c, e[1] * d[0] * t - e[0] * d[1] * c, e[0] * d[1] * t - e[1] * d[0] * c, e[1] * d[1] * t + e[0] * d[0] * c];
      g.setTransform(k, 0, 0, k, ox + px * n, oy); g.translate(...J.hip); g.rotate(I.rad(J.p.rot)); g.translate(-J.hip[0], -J.hip[1]);
      g.transform(...m, b[0] - m[0] * a[0] - m[2] * a[1], b[1] - m[1] * a[0] - m[3] * a[1]);
      if (y1 > y0) g.drawImage(M.im, q.at[0], q.at[1] + (y0 - y) * v, q.at[2], (y1 - y0) * v, x, y0, w, y1 - y0);
    };
    [below, above].forEach((list, n) => {
      for (const [name, where, , turned, part] of list) {
        if (!has(M, name, where)) continue;
        const S = hung(M, J, name, where);
        for (const q of pieces(M, name, mood, left)) {
          const c = thick(M, J, name, q, turned), [, y, , h] = q.o, at = K.clamp(q.j[1][1], y, y + h), down = q.j[1][1] > q.j[0][1];
          if (q.limb && part !== 2) {                    // the elbow or the knee: a few turns between one half and the other
            const [u, v] = S.map(s => Math.atan2(s.d[1], s.d[0])), turn = Math.atan2(Math.sin(v - u), Math.cos(v - u));
            for (let i = 1; i < 6; i++)
              lay(q, n, [q.j[1], q.seg[0].d], [S[1].a, [Math.cos(u + turn * i / 6), Math.sin(u + turn * i / 6)]], 1, c, at - 4, at + 4);
          }
          S.forEach((s, i) => {
            if (part && part !== i + 1) return;
            const all = S.length < 2, over = q.limb ? 1 : 10 / Math.abs(c);
            lay(q, n, [q.seg[i].a, q.seg[i].d], [s.a, s.d], s.m / s.l, c, all || !i === down ? y : at - over, all || !i !== down ? y + h : at + over);
          });
        }
      }
    });
    return page;
  }
})();
