// Turns flat shapes into plush: each layer is inflated like a pillow, then strands are grown on it and shaded.
// Runs in a browser: in scripts/plush/render.mjs for the toys, and on the page itself for whatever you draw. Units: a toy is `w` × `h` units, y down.
(() => {
  const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  function edt1(f, n, d, v, z) {
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < n; q++) {
      let s;
      do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1);
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; }
  }
  function edt(mask, W, H) {
    const g = new Float32Array(W * H); const N = Math.max(W, H);
    const f = new Float32Array(N), d = new Float32Array(N), v = new Int32Array(N), z = new Float32Array(N + 1);
    for (let i = 0; i < W * H; i++) g[i] = mask[i] ? 1e12 : 0;
    for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = g[y * W + x]; edt1(f, H, d, v, z); for (let y = 0; y < H; y++) g[y * W + x] = d[y]; }
    for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = g[y * W + x]; edt1(f, W, d, v, z); for (let x = 0; x < W; x++) g[y * W + x] = Math.sqrt(d[x]); }
    return g;
  }
  function blur(a, W, H, r) {
    r = Math.max(1, Math.round(r)); let s = a, t = new Float32Array(a.length);
    for (let p = 0; p < 4; p++) {
      const hor = p % 2 === 0; const n = hor ? W : H, m = hor ? H : W;
      for (let j = 0; j < m; j++) {
        const at = (i) => { i = Math.max(0, Math.min(n - 1, i)); return hor ? j * W + i : i * W + j; };
        let acc = 0; for (let i = -r; i <= r; i++) acc += s[at(i)];
        for (let i = 0; i < n; i++) { t[at(i)] = acc / (2 * r + 1); acc += s[at(i + r + 1)] - s[at(i - r)]; }
      }
      [s, t] = [t, p === 0 ? new Float32Array(a.length) : s];
    }
    return s;
  }

  const VS = `#version 300 es
  precision highp float;
  in vec3 aRoot, aNor, aDir, aCol; in vec4 aMisc; // length, width, shade, seed
  uniform mat3 uR; uniform vec2 uHalf; uniform vec3 uKey; uniform float uSeg;
  out vec3 vC;
  void main(){
    float seg=float(gl_VertexID/2), t=seg/uSeg, side=float(gl_VertexID%2)*2.-1.;
    float L=aMisc.x; vec3 n=aNor, d=aDir;
    vec3 p=aRoot+n*L*(t-.42*t*t)+d*L*t*t*.62;
    vec3 T=normalize(n*(1.-.84*t)+d*1.24*t);
    vec3 q=uR*p, Tq=normalize(uR*T), Nq=normalize(uR*n);
    vec2 s=normalize(vec2(-Tq.y,Tq.x)+1e-5);
    float w=aMisc.y*(1.-pow(t,2.2)*.86);
    q.xy+=s*side*w;
    vec3 K=normalize(uKey), V=vec3(0.,0.,1.), Hh=normalize(K+V);
    float tl=dot(Tq,K), th=dot(Tq,Hh);
    float dif=sqrt(max(0.,1.-tl*tl));
    float wrap=clamp(dot(normalize(Tq*.55+Nq),K)*.62+.46,0.,1.);
    float sp=pow(sqrt(max(0.,1.-th*th)),42.);
    float body=mix(.30,1.,pow(t,.85));
    vec3 c=aCol*(.26+1.32*mix(.72,1.,dif)*wrap)*body*mix(.34,1.,aMisc.z);
    c+=mix(aCol,vec3(1.),.5)*sp*.2*wrap*t*aMisc.z;
    c+=aCol*pow(1.-max(0.,Nq.z),2.5)*.22*t;
    vC=c;
    gl_Position=vec4(q.xy/uHalf,-q.z/120.,1.);
  }`;
  const FS = `#version 300 es
  precision highp float; in vec3 vC; out vec4 o; void main(){ o=vec4(pow(clamp(vC,0.,1.),vec3(1./2.2)),1.); }`;
  const BVS = `#version 300 es
  precision highp float; in vec3 aP, aCol; uniform mat3 uR; uniform vec2 uHalf; out vec3 vC;
  void main(){ vec3 q=uR*aP; vC=aCol*.16; gl_Position=vec4(q.xy/uHalf,-q.z/120.+.002,1.); }`;

  function program(gl, v, f) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); return p;
  }
  const lin = (v) => Math.pow(v / 255, 2.2);

  const M = 1.08; // room for the fur and the shadow
  window.plush = function plush(toy, out, ss) {
    const w = toy.w ?? 100, h = toy.h ?? 100;
    const G = Math.min(toy.grid ?? 8, 900 / Math.max(w, h)); // field samples per unit
    const W = Math.round(w * G), H = Math.round(h * G), n = W * H;
    const Z = new Float32Array(n), all = new Uint8Array(n), col = new Float32Array(n * 3), len = new Float32Array(n), crease = new Float32Array(n);
    const cv = new OffscreenCanvas(W, H); const cx = cv.getContext("2d", { willReadFrequently: true });
    for (const l of toy.layers) {
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, H); cx.setTransform(G, 0, 0, G, 0, 0);
      cx.fillStyle = cx.strokeStyle = l.color; cx.lineCap = cx.lineJoin = "round"; cx.lineWidth = l.stroke ?? 1;
      if (l.draw) l.draw(cx); else { const p = new Path2D(l.path); if (l.stroke) cx.stroke(p); if (!l.stroke || l.fill) cx.fill(p); }
      const px = cx.getImageData(0, 0, W, H).data;
      const m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = px[i * 4 + 3] > 127 ? 1 : 0;
      const d = edt(m, W, H);
      const round = l.round ?? 12, puff = l.puff ?? 10, lift = l.lift ?? 0;
      const under = blur(Z, W, H, 1.2 * G);
      for (let i = 0; i < n; i++) if (m[i]) {
        const k = 1 - Math.min(1, d[i] / G / round);
        Z[i] = (all[i] ? under[i] : 0) + lift + puff * Math.sqrt(Math.max(0, 1 - k * k));
        all[i] = 1; len[i] = l.len ?? 1;
        for (let c = 0; c < 3; c++) col[i * 3 + c] = lin(px[i * 4 + c]);
      }
    }
    if (toy.crease) {
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, H); cx.setTransform(G, 0, 0, G, 0, 0); cx.lineCap = "round"; cx.strokeStyle = "#000";
      for (const [p, sw] of toy.crease) { cx.lineWidth = sw; cx.stroke(new Path2D(p)); }
      const px = cx.getImageData(0, 0, W, H).data; const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = px[i * 4 + 3] / 255;
      const b = blur(a, W, H, 1.1 * G); for (let i = 0; i < n; i++) { crease[i] = b[i]; Z[i] -= b[i] * 5; }
    }
    // smooth the field a touch, inside only
    { const a = new Float32Array(n), b = new Float32Array(n); for (let i = 0; i < n; i++) { a[i] = all[i] ? Z[i] : 0; b[i] = all[i]; } const A = blur(a, W, H, 0.5 * G), B = blur(b, W, H, 0.5 * G); for (let i = 0; i < n; i++) if (all[i]) Z[i] = A[i] / Math.max(B[i], 1e-3) * Math.min(1, B[i] * 1.05); }
    const soft = blur(Float32Array.from(Z, (v, i) => (all[i] ? v : -4)), W, H, 3.2 * G);
    // cast shadow of the relief on itself
    const lit = new Float32Array(n).fill(1);
    const sx = -0.52, sy = -0.62, sz = 0.72;
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const i = y * W + x; if (!all[i]) continue; let k = 0; for (let s = 1; s < 26; s++) { const u = s * 0.75 * G; const X = Math.round(x + sx * u), Y = Math.round(y + sy * u); if (X < 0 || Y < 0 || X >= W || Y >= H) break; const j = Y * W + X; if (all[j]) k = Math.max(k, Z[j] - (Z[i] + 1.1 + sz * s * 0.75)); } lit[i] = 1 / (1 + k * 0.9); }
    const litS = blur(lit, W, H, 0.7 * G);

    const zAt = (x, y) => { const X = Math.max(0, Math.min(W - 1, x)), Y = Math.max(0, Math.min(H - 1, y)); const j = Y * W + X; return all[j] ? Z[j] : -6; };
    const R = rnd(toy.seed ?? 7);
    const N = Math.round((toy.strands ?? 60000));
    const inst = new Float32Array(N * 16);
    const furLen = toy.fur ?? 5.2;
    const wid = toy.width ?? 0.2;
    let k = 0, guard = 0;
    const noise = (x, y) => Math.sin(x * 0.31 + Math.sin(y * 0.27) * 1.7) + Math.sin(y * 0.37 - x * 0.19 + 2) + Math.sin(x * 0.83 + y * 0.71);
    while (k < N && guard++ < N * 60) {
      const fx = R() * W, fy = R() * H, x = fx | 0, y = fy | 0, i = y * W + x;
      if (!all[i]) continue;
      const e = Math.max(1, Math.round(0.45 * G));
      const gx = (zAt(x + e, y) - zAt(x - e, y)) / (2 * e) * G, gy = (zAt(x, y + e) - zAt(x, y - e)) / (2 * e) * G;
      let nl = Math.hypot(gx, gy, 1);
      if (R() > Math.min(1, nl / 3.4)) continue;
      const back = nl > 1.6 && R() < 0.22;
      const nx = -gx / nl, ny = gy / nl, nz = (back ? -0.5 : 1) / nl;
      const ux = fx / G, uy = fy / G;
      const c = noise(ux, uy);
      const a = 0.55 * c + (toy.swirl ?? 0);
      // groomed down and a little outward, in tufts
      let dx = Math.sin(a) * 0.75 + (ux - w / 2) / w * 0.7, dy = -Math.cos(a) * 0.8 - (uy - h / 2) / h * 0.5, dz = 0.05;
      const dn = dx * nx + dy * ny + dz * nz; dx -= nx * dn * 0.8; dy -= ny * dn * 0.8; dz -= nz * dn * 0.8;
      const j = k * 16;
      const occ = Math.max(0, Math.min(1, (soft[i] - Z[i]) / 5));
      const v = 0.78 + 0.44 * R();
      const near = 1 - 0.55 * Math.min(1, crease[i] * 1.6);
      inst.set([ux - w / 2, h / 2 - uy, back ? -Z[i] * 0.3 : Z[i], nx, ny, nz, dx + (R() - .5) * .5, dy + (R() - .5) * .5, dz,
        col[i * 3] * v, col[i * 3 + 1] * v, col[i * 3 + 2] * v,
        furLen * len[i] * near * (0.55 + 0.45 * R()) * (1 + 0.1 * c), wid * (0.75 + 0.5 * R()), (1 - occ * 0.75) * (0.35 + 0.65 * litS[i]) * (1 - 0.6 * Math.min(1, crease[i] * 1.5)), R()], j);
      k++;
    }
    // skin
    const st = Math.max(1, Math.round(G / 3)); const vp = [], idx = []; const id = new Map();
    const vert = (x, y) => { const q = y * 100000 + x; let v = id.get(q); if (v === undefined) { v = vp.length / 6; id.set(q, v); const i = y * W + x; vp.push(x / G - w / 2, h / 2 - y / G, Z[i], col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); } return v; };
    for (let y = 0; y + st < H; y += st) for (let x = 0; x + st < W; x += st) if (all[y * W + x] && all[y * W + x + st] && all[(y + st) * W + x] && all[(y + st) * W + x + st]) { const a = vert(x, y), b = vert(x + st, y), c = vert(x, y + st), d = vert(x + st, y + st); idx.push(a, b, c, b, d, c); }

    const PW = Math.round(out * (w >= h ? 1 : w / h)), PH = Math.round(out * (h >= w ? 1 : h / w));
    const can = new OffscreenCanvas(PW * ss, PH * ss);
    const gl = can.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    gl.viewport(0, 0, can.width, can.height); gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const yaw = toy.yaw ?? 0.2, pitch = toy.pitch ?? 0.16, roll = toy.roll ?? 0;
    const m3 = (() => { const [a, b, c] = [yaw, pitch, roll]; const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
      const Ry = [ca, 0, sa, 0, 1, 0, -sa, 0, ca], Rx = [1, 0, 0, 0, cb, -sb, 0, sb, cb], Rz = [cc, -sc, 0, sc, cc, 0, 0, 0, 1];
      const mul = (A, B) => { const o = []; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) o.push(A[r * 3] * B[q] + A[r * 3 + 1] * B[3 + q] + A[r * 3 + 2] * B[6 + q]); return o; };
      const Q = mul(Rz, mul(Rx, Ry)); return [Q[0], Q[3], Q[6], Q[1], Q[4], Q[7], Q[2], Q[5], Q[8]]; })();
    const set = (p) => { gl.useProgram(p); gl.uniformMatrix3fv(gl.getUniformLocation(p, "uR"), false, m3); gl.uniform2f(gl.getUniformLocation(p, "uHalf"), (w / 2) * M, (h / 2) * M); };
    { const p = program(gl, BVS, FS); set(p); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vp), gl.STATIC_DRAW); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(p, "aP"), b = gl.getAttribLocation(p, "aCol"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(b); gl.vertexAttribPointer(b, 3, gl.FLOAT, false, 24, 12); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0); gl.disableVertexAttribArray(a); gl.disableVertexAttribArray(b); }
    { const p = program(gl, VS, FS); set(p); const SEG = 6; gl.uniform1f(gl.getUniformLocation(p, "uSeg"), SEG); gl.uniform3f(gl.getUniformLocation(p, "uKey"), -0.5, 0.82, 0.62);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, inst.subarray(0, k * 16), gl.STATIC_DRAW);
      for (const [name, size, off] of [["aRoot", 3, 0], ["aNor", 3, 3], ["aDir", 3, 6], ["aCol", 3, 9], ["aMisc", 4, 12]]) { const a = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 64, off * 4); gl.vertexAttribDivisor(a, 1); }
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, k); }
    if (gl.getError()) throw new Error("gl error");

    const fin = new OffscreenCanvas(PW, PH); const f = fin.getContext("2d"); f.imageSmoothingQuality = "high";
    let src = can; for (let s = ss; s > 2; s /= 2) { const t = new OffscreenCanvas(src.width / 2, src.height / 2); const c = t.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(src, 0, 0, t.width, t.height); src = t; }
    const u = PW / w;
    if (toy.shadow !== 0) { // soft, on the wall behind it
      const sh = new OffscreenCanvas(PW, PH); const s = sh.getContext("2d"); s.drawImage(src, 0, 0, PW, PH); s.globalCompositeOperation = "source-in"; s.fillStyle = "#07060c"; s.fillRect(0, 0, PW, PH);
      f.save(); f.filter = `blur(${2.6 * u}px)`; f.globalAlpha = 0.34; f.drawImage(sh, 1.4 * u, 3.6 * u); f.restore();
      f.save(); f.globalCompositeOperation = "destination-in"; // gone before it reaches the edge of the picture
      for (const [x, y, d] of [[1, 0, PW], [0, 1, PH]]) { const e = (5 * u) / d, g = f.createLinearGradient(0, 0, x * d, y * d); g.addColorStop(0, "#0000"); g.addColorStop(e, "#000"); g.addColorStop(1 - e, "#000"); g.addColorStop(1, "#0000"); f.fillStyle = g; f.fillRect(0, 0, PW, PH); }
      f.restore();
    }
    f.drawImage(src, 0, 0, PW, PH);

    // outline of the finished toy, for the sketch
    const q = 140, qw = Math.round(q * w / Math.max(w, h)), qh = Math.round(q * h / Math.max(w, h));
    const mm = new OffscreenCanvas(qw, qh); const mc = mm.getContext("2d"); mc.drawImage(src, 0, 0, qw, qh); const md = mc.getImageData(0, 0, qw, qh).data;
    gl.getExtension("WEBGL_lose_context")?.loseContext(); // browsers only keep a handful alive
    let on = new Float32Array(qw * qh); for (let i = 0; i < on.length; i++) on[i] = md[i * 4 + 3] / 255; on = blur(on, qw, qh, 1);
    return fin.convertToBlob({ type: "image/png" }).then((b) => b.arrayBuffer()).then((b) => ({ png: b, outline: trace(on, qw, qh, w / qw), pw: PW, ph: PH }));
  };

  function trace(a, W, H, unit) {
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : a[y * W + x]);
    const segs = new Map();
    const key = (p) => p[0].toFixed(3) + "," + p[1].toFixed(3);
    for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
      const v = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)], T = 0.5;
      const code = v.reduce((s, q, i) => s | (q > T ? 1 << i : 0), 0); if (code === 0 || code === 15) continue;
      const l = (p, q, A, B) => { const t = (T - A) / (B - A); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
      const c = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]; const e = (i) => l(c[i], c[(i + 1) % 4], v[i], v[(i + 1) % 4]);
      const cuts = [0, 1, 2, 3].filter((i) => (v[i] > T) !== (v[(i + 1) % 4] > T));
      const pairs = cuts.length === 2 ? [cuts] : [[cuts[0], cuts[1]], [cuts[2], cuts[3]]];
      for (const [i, j] of pairs) { const p = e(i), r = e(j); for (const [s, t] of [[p, r], [r, p]]) { const kk = key(s); if (!segs.has(kk)) segs.set(kk, []); segs.get(kk).push(t); } }
    }
    let best = []; const seen = new Set();
    for (const s of segs.keys()) { if (seen.has(s)) continue; const loop = []; let cur = s; while (cur && !seen.has(cur)) { seen.add(cur); const p = cur.split(",").map(Number); loop.push(p); cur = segs.get(cur).map(key).find((q) => !seen.has(q)); } if (loop.length > best.length) best = loop; }
    // even spacing, then smooth curves through the points
    let L = 0; for (let i = 0; i < best.length; i++) L += Math.hypot(best[i][0] - best[(i + 1) % best.length][0], best[i][1] - best[(i + 1) % best.length][1]);
    const K = 44, pts = []; let acc = 0, want = 0; for (let i = 0; i < best.length && pts.length < K; i++) { if (acc >= want) { pts.push(best[i].map((v) => (v + 0.5) * unit)); want += L / K; } const b = best[(i + 1) % best.length]; acc += Math.hypot(best[i][0] - b[0], best[i][1] - b[1]); }
    // start at the top left
    let s0 = 0; pts.forEach((p, i) => { if (p[0] + p[1] < pts[s0][0] + pts[s0][1]) s0 = i; }); const P = [...pts.slice(s0), ...pts.slice(0, s0)];
    const r = (v) => Math.round(v * 10) / 10; const g = (i) => P[(i + P.length) % P.length];
    let d = `M${r(P[0][0])} ${r(P[0][1])}`; for (let i = 0; i < P.length; i++) { const [p0, p1, p2, p3] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; d += `C${r(p1[0] + (p2[0] - p0[0]) / 6)} ${r(p1[1] + (p2[1] - p0[1]) / 6)} ${r(p2[0] - (p3[0] - p1[0]) / 6)} ${r(p2[1] - (p3[1] - p1[1]) / 6)} ${r(p2[0])} ${r(p2[1])}`; }
    return d + "Z";
  }
})();
