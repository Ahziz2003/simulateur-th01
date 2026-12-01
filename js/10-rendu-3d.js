/*
 * TH-01 · 10-rendu-3d.js
 * Rendu 3D de la mine avec Three.js : parois, éclairage, services, installations, camion et caméras.
 */
/* ---------- Rendu 3D (WebGL, Three.js r149) — repli automatique sur le rendu 2D ---------- */
const RAMP_E = [560, 90],
  RAMP_B = [595, 55],
  RAMP_L = Math.hypot(RAMP_B[0] - RAMP_E[0], RAMP_B[1] - RAMP_E[1]),
  RAMP_U = [(RAMP_B[0] - RAMP_E[0]) / RAMP_L, (RAMP_B[1] - RAMP_E[1]) / RAMP_L];
const hSol = (x, y) =>
  (-P.rampe_pct / 100) * clamp((x - RAMP_E[0]) * RAMP_U[0] + (y - RAMP_E[1]) * RAMP_U[1], 0, RAMP_L);
let G3 = null,
  G3err = false,
  G3frame = -1,
  G3ms = 0;
function g3() {
  if (!G3 && !G3err && typeof THREE !== 'undefined') {
    try {
      const t0 = performance.now();
      G3 = construire3D();
      G3ms = Math.round(performance.now() - t0);
    } catch (e) {
      console.error('Vue 3D indisponible', e);
      G3err = true;
      G3 = null;
    }
  }
  return G3;
}
function construire3D() {
  const T3 = THREE,
    glc = document.createElement('canvas');
  const R = new T3.WebGLRenderer({
    canvas: glc,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!R.getContext()) throw new Error('WebGL indisponible');
  R.setPixelRatio(1);
  let GW3 = 1280,
    GH3 = 720;
  R.setSize(GW3, GH3, false);
  R.outputEncoding = T3.sRGBEncoding;
  R.toneMapping = T3.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.25;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T3.PCFSoftShadowMap;
  R.shadowMap.autoUpdate = false;
  const SC = new T3.Scene();
  SC.background = new T3.Color(0x020303);
  const FOG0 = new T3.FogExp2(0x040506, 0.0105),
    FOGD = new T3.FogExp2(0x2e2b26, 0.1);
  SC.fog = FOG0;
  const cam = new T3.PerspectiveCamera(60, 16 / 9, 0.08, 230);
  const aniso = Math.min(8, R.capabilities.getMaxAnisotropy());
  const mkTex = (c, rep, lin) => {
    const t = new T3.CanvasTexture(c);
    if (rep) t.wrapS = t.wrapT = T3.RepeatWrapping;
    t.anisotropy = aniso;
    t.encoding = lin ? T3.LinearEncoding : T3.sRGBEncoding;
    return t;
  };
  const canv = (w, h, fn) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    fn(c.getContext('2d'), w, h);
    return c;
  };
  const tn = (nx, ny) => {
    const g = new Float32Array(nx * ny);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    return (x, y) => {
      const x0 = Math.floor(x),
        y0 = Math.floor(y),
        fx = x - x0,
        fy = y - y0,
        sx = fx * fx * (3 - 2 * fx),
        sy = fy * fy * (3 - 2 * fy);
      const v = (a, b) => g[(((b % ny) + ny) % ny) * nx + (((a % nx) + nx) % nx)];
      return (
        (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) +
        (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy
      );
    };
  };
  const pix = (w, h, f) =>
    canv(w, h, c => {
      const im = c.createImageData(w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const v = f(x, y),
            o = (y * w + x) * 4;
          im.data[o] = v[0];
          im.data[o + 1] = v[1];
          im.data[o + 2] = v[2];
          im.data[o + 3] = 255;
        }
      c.putImageData(im, 0, 0);
    });
  /* champ de distance aux galeries, aux sommets de la grille (positif dans la galerie) */
  const NX = GW + 1,
    NY = GH + 1,
    FN = new Float32Array(NX * NY).fill(-3);
  for (const sg of SEGS) {
    const r = sg.w / 2;
    const x0 = Math.max(0, Math.floor((Math.min(sg.a[0], sg.b[0]) - r - 1) / CELL)),
      x1 = Math.min(NX - 1, Math.ceil((Math.max(sg.a[0], sg.b[0]) + r + 1) / CELL)),
      y0 = Math.max(0, Math.floor((Math.min(sg.a[1], sg.b[1]) - r - 1) / CELL)),
      y1 = Math.min(NY - 1, Math.ceil((Math.max(sg.a[1], sg.b[1]) + r + 1) / CELL));
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const px = i * CELL,
          py = j * CELL;
        const t = clamp((px - sg.a[0]) * sg.ux + (py - sg.a[1]) * sg.uy, 0, sg.L);
        const v = r - Math.hypot(px - (sg.a[0] + sg.ux * t), py - (sg.a[1] + sg.uy * t));
        const k = j * NX + i;
        if (v > FN[k]) FN[k] = v;
      }
  }
  const fs = (x, y) => {
    const gx = x / CELL,
      gy = y / CELL,
      i = Math.floor(gx),
      j = Math.floor(gy);
    if (i < 0 || j < 0 || i >= GW || j >= GH) return -3;
    const fx = gx - i,
      fy = gy - j,
      k = j * NX + i;
    return (
      (FN[k] * (1 - fx) + FN[k + 1] * fx) * (1 - fy) + (FN[k + NX] * (1 - fx) + FN[k + NX + 1] * fx) * fy
    );
  };
  const grad = (x, y) => {
    const gx = fs(x + 0.35, y) - fs(x - 0.35, y),
      gy = fs(x, y + 0.35) - fs(x, y - 0.35),
      l = Math.hypot(gx, gy) || 1;
    return [gx / l, gy / l];
  };
  const mur = (x, y) => {
    const sg = segAt(x, y);
    if (!sg) return null;
    const t = clamp((x - sg.a[0]) * sg.ux + (y - sg.a[1]) * sg.uy, 0, sg.L),
      cx = sg.a[0] + sg.ux * t,
      cy = sg.a[1] + sg.uy * t,
      nx = -sg.uy,
      ny = sg.ux;
    const sd0 = (x - cx) * nx + (y - cy) * ny >= 0 ? 1 : -1;
    for (const sd of [sd0, -sd0]) {
      const r = castRay(cx, cy, Math.atan2(ny * sd, nx * sd), 8);
      if (!r.none)
        return {
          x: cx + nx * sd * r.d,
          y: cy + ny * sd * r.d,
          nx: -nx * sd,
          ny: -ny * sd,
          ang: Math.atan2(-nx * sd, -ny * sd),
        };
    }
    return null;
  };
  /* textures */
  const tParoi = mkTex(TEX, true),
    bParoi = mkTex(TEX, true, true);
  const r1 = tn(8, 8),
    r2 = tn(32, 32),
    r3 = tn(96, 96);
  const tPlaf = mkTex(
    pix(256, 256, (x, y) => {
      const t = 0.5 * r1(x / 32, y / 32) + 0.3 * r2(x / 8, y / 8) + 0.2 * r3(x / 2.67, y / 2.67),
        k = 0.62 + 0.62 * t;
      const bx = (x + (((y / 85) | 0) % 2) * 42) % 85,
        by = y % 85,
        d = Math.hypot(bx - 42, by - 42);
      const b = d < 7 ? (d < 2.2 ? 1.3 : d > 5.5 ? 0.7 : 0.92) : 1;
      return [118 * k * b, 115 * k * b, 108 * k * b];
    }),
    true,
  );
  const g1 = tn(64, 64),
    g2 = tn(256, 256);
  const tDet = mkTex(
    pix(256, 256, (x, y) => {
      const v = clamp(150 + 200 * (0.6 * g1(x / 4, y / 4) + 0.4 * g2(x, y) - 0.5), 0, 255);
      return [v, v, v];
    }),
    true,
    true,
  );
  const PUD = [],
    FS = 3;
  const solC = canv(WM * FS, HM * FS, (c, w, h) => {
    c.fillStyle = '#4f483d';
    c.fillRect(0, 0, w, h);
    const nz = canv(220, 140, nc => {
      const im = nc.createImageData(220, 140);
      for (let i = 0; i < 220 * 140; i++) {
        const v = rnd();
        im.data[i * 4] = 58 + v * 44;
        im.data[i * 4 + 1] = 52 + v * 38;
        im.data[i * 4 + 2] = 42 + v * 30;
        im.data[i * 4 + 3] = 120;
      }
      nc.putImageData(im, 0, 0);
    });
    c.imageSmoothingEnabled = true;
    c.drawImage(nz, 0, 0, w, h);
    for (let k = 0; k < 9000; k++) {
      const x = rnd() * WM,
        y = rnd() * HM;
      if (!free(x, y)) continue;
      c.fillStyle = rnd() < 0.5 ? 'rgba(120,112,98,.35)' : 'rgba(30,27,22,.35)';
      c.beginPath();
      c.arc(x * FS, y * FS, (0.08 + rnd() * 0.25) * FS, 0, 7);
      c.fill();
    }
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const pr = ALLR.map(r => resample(smooth(routePts(r), 20), 2));
    for (const t in TERM) pr.push(balloon(N[t], termU(t)).pts);
    for (const pts of pr)
      for (const off of [-1.25, 1.25]) {
        for (const [lw, col] of [
          [1.1, 'rgba(40,35,28,.28)'],
          [0.55, 'rgba(22,19,15,.45)'],
        ]) {
          c.strokeStyle = col;
          c.lineWidth = lw * FS;
          c.beginPath();
          for (let i = 0; i < pts.length; i++) {
            const a = pts[Math.max(0, i - 1)],
              b = pts[Math.min(pts.length - 1, i + 1)],
              dx = b[0] - a[0],
              dy = b[1] - a[1],
              l = Math.hypot(dx, dy) || 1,
              x = (pts[i][0] - (dy / l) * off) * FS,
              y = (pts[i][1] + (dx / l) * off) * FS;
            i ? c.lineTo(x, y) : c.moveTo(x, y);
          }
          c.stroke();
        }
      }
    for (let k = 0; k < 260; k++) {
      const x = rnd() * WM,
        y = rnd() * HM;
      if (!free(x, y)) continue;
      const rx = 0.5 + rnd() * 1.8,
        ry = rx * (0.35 + rnd() * 0.45),
        a = rnd() * 3;
      c.fillStyle = 'rgba(44,40,34,.9)';
      c.beginPath();
      c.ellipse(x * FS, y * FS, (rx + 0.3) * FS, (ry + 0.3) * FS, a, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(26,29,32,.95)';
      c.beginPath();
      c.ellipse(x * FS, y * FS, rx * FS, ry * FS, a, 0, 7);
      c.fill();
      PUD.push([x, y, rx, ry, a]);
    }
  });
  const tSol = mkTex(solC, false);
  const tRough = mkTex(
    canv(WM * 2, HM * 2, (c, w, h) => {
      c.fillStyle = '#ececec';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#1c1c1c';
      for (const [x, y, rx, ry, a] of PUD) {
        c.beginPath();
        c.ellipse(x * 2, y * 2, rx * 2, ry * 2, a, 0, 7);
        c.fill();
      }
    }),
    false,
    true,
  );
  const lmData = new Uint8Array(GW * GH * 4);
  for (let i = 0; i < GW * GH; i++) {
    const v = Math.min(255, (LM[i] / 1.1) * 255);
    lmData[i * 4] = v;
    lmData[i * 4 + 1] = v;
    lmData[i * 4 + 2] = v;
    lmData[i * 4 + 3] = 255;
  }
  const tLM = new T3.DataTexture(lmData, GW, GH, T3.RGBAFormat);
  tLM.magFilter = T3.LinearFilter;
  tLM.minFilter = T3.LinearFilter;
  tLM.needsUpdate = true;
  /* éclairage des lampes « cuit » dans les matériaux (carte de lumière en coordonnées du monde) */
  const lmMat = (mat, k, det, key) => {
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = sh => {
      sh.uniforms.uLM = { value: tLM };
      sh.uniforms.uLMk = { value: k };
      if (det) sh.uniforms.uDet = { value: tDet };
      sh.vertexShader =
        'varying vec3 vWP;\n' +
        sh.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;',
        );
      sh.fragmentShader =
        'varying vec3 vWP;\nuniform sampler2D uLM;\nuniform float uLMk;\n' +
        (det ? 'uniform sampler2D uDet;\n' : '') +
        sh.fragmentShader
          .replace(
            '#include <map_fragment>',
            '#include <map_fragment>\n' +
              (det ? 'diffuseColor.rgb*=0.55+0.9*texture2D(uDet,vWP.xz*0.55).r;' : ''),
          )
          .replace(
            '#include <lights_fragment_end>',
            '#include <lights_fragment_end>\nfloat lmv=texture2D(uLM,vec2(vWP.x/' +
              WM.toFixed(1) +
              ',vWP.z/' +
              HM.toFixed(1) +
              ')).r;\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.0,0.93,0.82)*lmv*lmv*uLMk;',
          );
    };
    return mat;
  };
  const mParoi = lmMat(
    new T3.MeshStandardMaterial({
      map: tParoi,
      bumpMap: bParoi,
      bumpScale: 0.05,
      roughness: 0.92,
      metalness: 0,
      side: T3.DoubleSide,
    }),
    1.85,
    false,
    'paroi',
  );
  const mSol = lmMat(
    new T3.MeshStandardMaterial({ map: tSol, roughnessMap: tRough, roughness: 1, metalness: 0.04 }),
    1.8,
    true,
    'sol',
  );
  const mPlaf = lmMat(
    new T3.MeshStandardMaterial({ map: tPlaf, roughness: 0.96, side: T3.DoubleSide }),
    1.1,
    false,
    'plafond',
  );
  /* sol et plafond, en tuiles de 60 m (élimination hors champ) */
  const TILE = 60;
  const nappe = (z0, down, uvf, ti, tj) => {
    const pos = [],
      uv = [],
      ind = [],
      vid = new Map();
    const V = (i, j) => {
      const k = j * (WM + 1) + i;
      let v = vid.get(k);
      if (v == null) {
        v = pos.length / 3;
        vid.set(k, v);
        pos.push(i, hSol(i, j) + z0, j);
        const q = uvf(i, j);
        uv.push(q[0], q[1]);
      }
      return v;
    };
    for (let j = tj * TILE; j < Math.min(HM, (tj + 1) * TILE); j++)
      for (let i = ti * TILE; i < Math.min(WM, (ti + 1) * TILE); i++) {
        if (fs(i + 0.5, j + 0.5) < -1.8) continue;
        const a = V(i, j),
          b = V(i + 1, j),
          c = V(i + 1, j + 1),
          d = V(i, j + 1);
        if (down) ind.push(a, b, c, a, c, d);
        else ind.push(a, c, b, a, d, c);
      }
    if (!ind.length) return null;
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    g.setIndex(ind);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };
  for (let tj = 0; tj * TILE < HM; tj++)
    for (let ti = 0; ti * TILE < WM; ti++) {
      const gs = nappe(0, false, (i, j) => [i / WM, 1 - j / HM], ti, tj);
      if (gs) {
        const m = new T3.Mesh(gs, mSol);
        m.receiveShadow = true;
        SC.add(m);
      }
      const gc = nappe(4.62, true, (i, j) => [i / 4, j / 4], ti, tj);
      if (gc) SC.add(new T3.Mesh(gc, mPlaf));
    }
  /* parois : contour lissé du champ (marching squares), chaîné pour une texture continue, profil voûté */
  const segs = [];
  const ip = (x1, y1, v1, x2, y2, v2) => {
    const t = v1 / (v1 - v2);
    return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  };
  for (let j = 0; j < GH; j++)
    for (let i = 0; i < GW; i++) {
      const a = FN[j * NX + i],
        b = FN[j * NX + i + 1],
        c = FN[(j + 1) * NX + i + 1],
        d = FN[(j + 1) * NX + i];
      const id = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
      if (id === 0 || id === 15) continue;
      const X0 = i * CELL,
        Y0 = j * CELL,
        X1 = X0 + CELL,
        Y1 = Y0 + CELL;
      const Tq = () => ip(X0, Y0, a, X1, Y0, b),
        Rq = () => ip(X1, Y0, b, X1, Y1, c),
        Bq = () => ip(X0, Y1, d, X1, Y1, c),
        Lq = () => ip(X0, Y0, a, X0, Y1, d);
      const S2 = (p, q) => segs.push([p, q]);
      const ctr = (a + b + c + d) / 4 > 0;
      switch (id) {
        case 1:
          S2(Lq(), Bq());
          break;
        case 2:
          S2(Bq(), Rq());
          break;
        case 3:
          S2(Lq(), Rq());
          break;
        case 4:
          S2(Tq(), Rq());
          break;
        case 5:
          if (ctr) {
            S2(Lq(), Tq());
            S2(Rq(), Bq());
          } else {
            S2(Tq(), Rq());
            S2(Lq(), Bq());
          }
          break;
        case 6:
          S2(Tq(), Bq());
          break;
        case 7:
          S2(Tq(), Lq());
          break;
        case 8:
          S2(Lq(), Tq());
          break;
        case 9:
          S2(Tq(), Bq());
          break;
        case 10:
          if (ctr) {
            S2(Tq(), Rq());
            S2(Lq(), Bq());
          } else {
            S2(Lq(), Tq());
            S2(Rq(), Bq());
          }
          break;
        case 11:
          S2(Tq(), Rq());
          break;
        case 12:
          S2(Lq(), Rq());
          break;
        case 13:
          S2(Rq(), Bq());
          break;
        case 14:
          S2(Lq(), Bq());
          break;
      }
    }
  const kf = p => Math.round(p[0] * 256) + '|' + Math.round(p[1] * 256);
  const EP = new Map();
  segs.forEach((s, i) => {
    for (let e = 0; e < 2; e++) {
      const k = kf(s[e]);
      let l = EP.get(k);
      if (!l) EP.set(k, (l = []));
      l.push(i);
    }
  });
  const uS = new Float32Array(segs.length * 2).fill(NaN),
    vis = new Uint8Array(segs.length);
  const UREP = 6;
  const marche = (i, from) => {
    const out = [];
    let cur = i,
      fe = from;
    for (;;) {
      const pt = segs[cur][1 - fe];
      let nx = -1;
      for (const j of EP.get(kf(pt)) || [])
        if (!vis[j]) {
          nx = j;
          break;
        }
      if (nx < 0) break;
      vis[nx] = 1;
      const ne = kf(segs[nx][0]) === kf(pt) ? 0 : 1;
      out.push([nx, ne]);
      cur = nx;
      fe = ne;
    }
    return out;
  };
  const CHAINES = [];
  for (let i0 = 0; i0 < segs.length; i0++) {
    if (vis[i0]) continue;
    vis[i0] = 1;
    const fw = marche(i0, 0),
      bw = marche(i0, 1);
    const seq = [];
    CHAINES.push(seq);
    for (let k = bw.length - 1; k >= 0; k--) seq.push([bw[k][0], 1 - bw[k][1]]);
    seq.push([i0, 0]);
    for (const x of fw) seq.push(x);
    let tot = 0;
    for (const [j] of seq) tot += Math.hypot(segs[j][1][0] - segs[j][0][0], segs[j][1][1] - segs[j][0][1]);
    const ks = tot > 0 ? (Math.max(1, Math.round(tot / UREP)) * UREP) / tot : 1;
    let u = 0;
    for (const [j, e] of seq) {
      uS[j * 2 + e] = u;
      u += Math.hypot(segs[j][1][0] - segs[j][0][0], segs[j][1][1] - segs[j][0][1]) * ks;
      uS[j * 2 + 1 - e] = u;
    }
  }
  const PROF = [
    [0, 0, 0],
    [0.25, 0.02, 0],
    [1.3, 0, 0],
    [3.0, 0, 0],
    [3.8, 0.17, 0.35],
    [4.3, 0.46, 0.75],
    [4.66, 0.95, 1.2],
  ];
  const PL = [0];
  for (let k = 1; k < PROF.length; k++)
    PL.push(PL[k - 1] + Math.hypot(PROF[k][0] - PROF[k - 1][0], PROF[k][1] - PROF[k - 1][1]));
  const PLT = PL[PL.length - 1];
  {
    const tiles = new Map();
    segs.forEach((s, i) => {
      const k = Math.floor((s[0][0] + s[1][0]) / 2 / TILE) + '|' + Math.floor((s[0][1] + s[1][1]) / 2 / TILE);
      let l = tiles.get(k);
      if (!l) tiles.set(k, (l = []));
      l.push(i);
    });
    const n = PROF.length;
    for (const [, list] of tiles) {
      const pos = new Float32Array(list.length * 2 * n * 3),
        nor = new Float32Array(pos.length),
        uv = new Float32Array(list.length * 2 * n * 2),
        ind = [];
      let vi = 0;
      for (const si of list) {
        const [p, q] = segs[si];
        const tx = q[0] - p[0],
          ty = q[1] - p[1],
          l = Math.hypot(tx, ty);
        if (l < 1e-5) continue;
        const base = vi;
        for (let e = 0; e < 2; e++) {
          const P0 = e ? q : p,
            h0 = hSol(P0[0], P0[1]),
            g = grad(P0[0], P0[1]),
            uu = uS[si * 2 + e] / UREP;
          let ring = 0;
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            ring += fs(P0[0] + Math.cos(a) * 1.6, P0[1] + Math.sin(a) * 1.6);
          }
          const ks = clamp(1 - (ring / 8) * 2.4, 0.12, 1);
          for (let k = 0; k < n; k++) {
            const r = PROF[k],
              o = vi * 3;
            const jit = k > 0 && k < n - 1 ? (r1(P0[0] * 0.9 + k, P0[1] * 0.9) - 0.5) * 0.22 : 0;
            const ins = r[1] * ks + jit,
              tl = r[2] * ks;
            pos[o] = P0[0] + g[0] * ins;
            pos[o + 1] = h0 + r[0];
            pos[o + 2] = P0[1] + g[1] * ins;
            nor[o] = g[0] * Math.cos(tl);
            nor[o + 1] = -Math.sin(tl);
            nor[o + 2] = g[1] * Math.cos(tl);
            uv[vi * 2] = uu;
            uv[vi * 2 + 1] = PL[k] / PLT;
            vi++;
          }
        }
        const mx = (p[0] + q[0]) / 2,
          my = (p[1] + q[1]) / 2,
          gm = grad(mx, my),
          front = gm[0] * -ty + gm[1] * tx > 0;
        for (let k = 0; k < n - 1; k++) {
          const a = base + k,
            b = base + n + k,
            c = base + n + k + 1,
            d = base + k + 1;
          if (front) ind.push(a, b, c, a, c, d);
          else ind.push(a, c, b, a, d, c);
        }
      }
      const g = new T3.BufferGeometry();
      g.setAttribute('position', new T3.BufferAttribute(pos.slice(0, vi * 3), 3));
      g.setAttribute('normal', new T3.BufferAttribute(nor.slice(0, vi * 3), 3));
      g.setAttribute('uv', new T3.BufferAttribute(uv.slice(0, vi * 2), 2));
      g.setIndex(ind);
      g.computeBoundingSphere();
      const m = new T3.Mesh(g, mParoi);
      m.receiveShadow = true;
      SC.add(m);
    }
  }
  /* matériaux d'équipement */
  const M = (c, o = {}) =>
    new T3.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.15 }, o));
  const mJaune = M(0xd9a400, { roughness: 0.5, metalness: 0.3 }),
    mGris = M(0x6b7178, { metalness: 0.55, roughness: 0.45 }),
    mSombre = M(0x24272b, { roughness: 0.8 }),
    mBeton = M(0x8c8981, { roughness: 0.95 }),
    mRouge = M(0xb3261e, { roughness: 0.5 }),
    mVert = M(0x2e7d4f),
    mNoir = M(0x121314, { roughness: 0.9 }),
    mPneu = M(0x161616, { roughness: 0.95, metalness: 0 }),
    mJante = M(0xb8b8b0, { metalness: 0.7, roughness: 0.35 }),
    mVerre = M(0x9fc3d6, { emissive: 0x0d161b, roughness: 0.12, metalness: 0.7 }),
    mFeu = new T3.MeshBasicMaterial({ color: 0xfff4d8 }),
    mFeuR = new T3.MeshBasicMaterial({ color: 0xff2a1a }),
    mFeuV = new T3.MeshBasicMaterial({ color: 0x37ff7a }),
    mGyro = new T3.MeshBasicMaterial({ color: 0xff9a1a }),
    mLed = new T3.MeshBasicMaterial({ color: 0x3dff7a });
  const hazC = canv(128, 32, c => {
    for (let i = -2; i < 10; i++) {
      c.fillStyle = i % 2 ? '#111' : '#e8b400';
      c.beginPath();
      c.moveTo(i * 16, 32);
      c.lineTo(i * 16 + 16, 0);
      c.lineTo(i * 16 + 32, 0);
      c.lineTo(i * 16 + 16, 32);
      c.fill();
    }
  });
  const mHaz = M(0xffffff, { map: mkTex(hazC, true) });
  const add = (par, geo, mat, x, y, z, ry = 0, rx = 0, rz = 0, shadow = true) => {
    const m = new T3.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    if (shadow) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    par.add(m);
    return m;
  };
  const B = (w, h, d) => new T3.BoxGeometry(w, h, d),
    CY = (r, h, s = 16) => new T3.CylinderGeometry(r, r, h, s);
  const groupe = (x, y, ang) => {
    const g = new T3.Group();
    g.position.set(x, hSol(x, y), y);
    g.rotation.y = -ang;
    SC.add(g);
    return g;
  };
  const txt = (t, bg, fg, w, h, font) => {
    const c = canv(w, h, c => {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
      c.fillStyle = fg;
      c.font = font || '700 ' + Math.round(h * 0.5) + 'px Inter,sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(t, w / 2, h / 2 + 2, w * 0.92);
    });
    const tx = mkTex(c, false);
    return new T3.MeshStandardMaterial({
      map: tx,
      emissive: 0xffffff,
      emissiveMap: tx,
      emissiveIntensity: 0.25,
      roughness: 0.5,
    });
  };
  /* lampes du plafond, halos, lampes dynamiques proches */
  const lampes = new T3.InstancedMesh(
      B(0.9, 0.09, 0.24),
      new T3.MeshBasicMaterial({ color: 0xfff6e6 }),
      LUM.length,
    ),
    boit = new T3.InstancedMesh(B(1.0, 0.12, 0.32), mSombre, LUM.length);
  const dum = new T3.Object3D();
  LUM.forEach((l, i) => {
    const sg = segAt(l.x, l.y),
      a = sg ? Math.atan2(sg.uy, sg.ux) : 0;
    dum.position.set(l.x, hSol(l.x, l.y) + 4.5, l.y);
    dum.rotation.set(0, -a, 0);
    dum.updateMatrix();
    lampes.setMatrixAt(i, dum.matrix);
    dum.position.y += 0.08;
    dum.updateMatrix();
    boit.setMatrixAt(i, dum.matrix);
  });
  SC.add(lampes);
  SC.add(boit);
  const glowC = canv(64, 64, c => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,242,210,1)');
    g.addColorStop(0.2, 'rgba(255,226,175,.45)');
    g.addColorStop(1, 'rgba(255,220,160,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const tGlow = mkTex(glowC, false);
  const gpos = new Float32Array(LUM.length * 3);
  LUM.forEach((l, i) => {
    gpos[i * 3] = l.x;
    gpos[i * 3 + 1] = hSol(l.x, l.y) + 4.38;
    gpos[i * 3 + 2] = l.y;
  });
  const gg = new T3.BufferGeometry();
  gg.setAttribute('position', new T3.BufferAttribute(gpos, 3));
  const mHalo = new T3.PointsMaterial({
    map: tGlow,
    size: 2.6,
    sizeAttenuation: true,
    transparent: true,
    depthWrite: false,
    blending: T3.AdditiveBlending,
    color: 0xffe0b0,
  });
  SC.add(new T3.Points(gg, mHalo));
  SC.add(new T3.HemisphereLight(0x8a96a6, 0x2a241e, 0.16));
  const proches = [0, 1, 2, 3, 4].map(() => {
    const l = new T3.PointLight(0xfff0dc, 0.85, 15, 2);
    SC.add(l);
    return l;
  });
  /* balises réfléchissantes */
  const bal = new T3.InstancedMesh(
    B(0.1, 0.34, 0.02),
    M(0xffa31a, { emissive: 0x3a1c00, metalness: 0.7, roughness: 0.25 }),
    DELI.length,
  );
  DELI.forEach((d, i) => {
    const gr = grad(d.x, d.y);
    dum.position.set(d.x + gr[0] * 0.03, hSol(d.x, d.y) + 1.05, d.y + gr[1] * 0.03);
    dum.rotation.set(0, Math.atan2(gr[0], gr[1]), 0);
    dum.updateMatrix();
    bal.setMatrixAt(i, dum.matrix);
  });
  SC.add(bal);
  /* roches et débris au pied des parois */
  {
    const rg = new T3.DodecahedronGeometry(1, 0);
    const ra = rg.attributes.position;
    for (let i = 0; i < ra.count; i++)
      ra.setXYZ(
        i,
        ra.getX(i) * (0.8 + rnd() * 0.4),
        ra.getY(i) * (0.6 + rnd() * 0.4),
        ra.getZ(i) * (0.8 + rnd() * 0.4),
      );
    rg.computeVertexNormals();
    const NR = 1400,
      roc = new T3.InstancedMesh(rg, M(0xffffff, { roughness: 1, metalness: 0 }), NR);
    const col = new T3.Color();
    let n = 0;
    for (let k = 0; k < 300000 && n < NR; k++) {
      const x = rnd() * WM,
        y = rnd() * HM,
        f = fs(x, y);
      if (f < 0.05 || f > (rnd() < 0.9 ? 0.6 : 0.95)) continue;
      const s = 0.06 + Math.pow(rnd(), 2.2) * 0.38;
      dum.position.set(x, hSol(x, y) + s * 0.35, y);
      dum.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      dum.scale.set(s, s, s);
      dum.updateMatrix();
      roc.setMatrixAt(n, dum.matrix);
      const v = 0.03 + rnd() * 0.06;
      col.setRGB(v, v * 0.93, v * 0.84);
      roc.setColorAt(n, col);
      n++;
    }
    roc.count = n;
    roc.receiveShadow = true;
    SC.add(roc);
    dum.scale.set(1, 1, 1);
  }
  /* gaine de ventilation (annelée, avec suspentes), câbles, conduite d'eau */
  const ribC = canv(64, 64, c => {
    c.fillStyle = '#e0aa1e';
    c.fillRect(0, 0, 64, 64);
    const g = c.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, 'rgba(0,0,0,.35)');
    g.addColorStop(0.5, 'rgba(255,255,255,.14)');
    g.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = 'rgba(0,0,0,.18)';
    c.fillRect(0, 30, 64, 4);
  });
  const tRib = mkTex(ribC, true);
  const mCable = M(0x101010, { roughness: 0.55 }),
    mTuyau = M(0x4c6a80, { metalness: 0.6, roughness: 0.4 }),
    mAir = M(0x2a6fb0, { metalness: 0.5, roughness: 0.45 });
  const fusion = gs => {
    let nv = 0,
      ni = 0;
    for (const g of gs) {
      nv += g.attributes.position.count;
      ni += g.index.count;
    }
    const pos = new Float32Array(nv * 3),
      nor = new Float32Array(nv * 3),
      uv = new Float32Array(nv * 2),
      ind = new Uint32Array(ni);
    let ov = 0,
      oi = 0;
    for (const g of gs) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, ov * 3);
      nor.set(g.attributes.normal.array, ov * 3);
      uv.set(g.attributes.uv.array, ov * 2);
      const I = g.index.array;
      for (let k = 0; k < I.length; k++) ind[oi + k] = I[k] + ov;
      ov += n;
      oi += I.length;
      g.dispose();
    }
    const m = new T3.BufferGeometry();
    m.setAttribute('position', new T3.BufferAttribute(pos, 3));
    m.setAttribute('normal', new T3.BufferAttribute(nor, 3));
    m.setAttribute('uv', new T3.BufferAttribute(uv, 2));
    m.setIndex(new T3.BufferAttribute(ind, 1));
    m.computeBoundingSphere();
    return m;
  };
  const SEAU = new Map();
  const seau = (mat, x, y, g) => {
    const k = mat.uuid + '|' + Math.floor(x / TILE) + '|' + Math.floor(y / TILE);
    let b = SEAU.get(k);
    if (!b) SEAU.set(k, (b = { mat, gs: [] }));
    b.gs.push(g);
  };
  const tube = (v, r, rad, mat, ulen) => {
    if (v.length < 2) return;
    const cu = new T3.CatmullRomCurve3(v);
    const g = new T3.TubeGeometry(cu, Math.max(2, Math.round(v.length * 1.3)), r, rad, false);
    if (ulen) {
      const uv = g.attributes.uv,
        k = cu.getLength() / ulen;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * k);
    }
    const m = v[v.length >> 1];
    seau(mat, m.x, m.z, g);
  };
  const lisser = (a, n, dim) => {
    for (let it = 0; it < n; it++) {
      const b = a.map(q => q.slice());
      for (let i = 1; i < a.length - 1; i++)
        for (let d = 0; d < dim; d++) b[i][d] = (a[i - 1][d] + 2 * a[i][d] + a[i + 1][d]) / 4;
      a = b;
    }
    return a;
  };
  const mGaine = M(0xffffff, { map: tRib, roughness: 0.75 });
  const susp = [],
    brides = [],
    crochets = [];
  // gaine de ventilation : suspendue à la voûte, gardée dans la galerie
  const lignes = [];
  for (const k in EDGES) lignes.push(smooth(EDGES[k], 20));
  for (const x of XC) if (x.w >= 4.5) lignes.push(x.pts);
  for (const pts of lignes) {
    const Q = resample(pts, 1);
    let vd = [];
    for (let i = 0; i < Q.length; i++) {
      const a = Q[Math.max(0, i - 1)],
        b = Q[Math.min(Q.length - 1, i + 1)],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy) || 1;
      let x = Q[i][0] + (dy / l) * 1.3,
        y = Q[i][1] - (dx / l) * 1.3;
      for (let k = 0; k < 14 && fs(x, y) < 1.5; k++) {
        const g = grad(x, y);
        x += g[0] * 0.15;
        y += g[1] * 0.15;
      }
      vd.push([x, y]);
    }
    vd = lisser(vd, 3, 2).map(q => new T3.Vector3(q[0], hSol(q[0], q[1]) + 3.95, q[1]));
    tube(vd, 0.34, 14, mGaine, 0.45);
    for (let i = 0; i < vd.length; i += 3) susp.push(vd[i]);
  }
  // services fixés aux parois : câbles électriques d'un côté, conduites d'eau et d'air comprimé de l'autre
  const CL = new Map(),
    CLc = 6;
  const clAdd = pts => {
    const Q = resample(pts, 1);
    for (let i = 0; i < Q.length; i++) {
      const a = Q[Math.max(0, i - 1)],
        b = Q[Math.min(Q.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const k = Math.floor(Q[i][0] / CLc) + '|' + Math.floor(Q[i][1] / CLc);
      let c = CL.get(k);
      if (!c) CL.set(k, (c = []));
      c.push([Q[i][0], Q[i][1], (b[0] - a[0]) / l, (b[1] - a[1]) / l]);
    }
  };
  for (const k in EDGES) clAdd(smooth(EDGES[k], 20));
  for (const x of XC) clAdd(x.pts);
  for (const t in TERM) clAdd(balloon(N[t], termU(t)).pts);
  const proche = (x, y) => {
    let best = null,
      bd = 49;
    const i0 = Math.floor(x / CLc),
      j0 = Math.floor(y / CLc);
    for (let j = j0 - 1; j <= j0 + 1; j++)
      for (let i = i0 - 1; i <= i0 + 1; i++) {
        const c = CL.get(i + '|' + j);
        if (!c) continue;
        for (const q of c) {
          const d = (q[0] - x) ** 2 + (q[1] - y) ** 2;
          if (d < bd) {
            bd = d;
            best = q;
          }
        }
      }
    return best;
  };
  const inset = h => {
    for (let k = 1; k < PROF.length; k++)
      if (h <= PROF[k][0]) {
        const a = PROF[k - 1],
          b = PROF[k],
          t = (h - a[0]) / (b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * t;
      }
    return PROF[PROF.length - 1][1];
  };
  const runs = [];
  for (const seq of CHAINES) {
    if (seq.length < 16) continue;
    const pts = [segs[seq[0][0]][seq[0][1]]];
    for (const [j, e] of seq) pts.push(segs[j][1 - e]);
    let cur = null,
      gp = null;
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i],
        g = grad(p[0], p[1]),
        c = proche(p[0] + g[0] * 2, p[1] + g[1] * 2);
      let ty = c ? (c[2] * g[1] - c[3] * g[0] > 0 ? 1 : -1) : 0;
      const vire = gp && g[0] * gp[0] + g[1] * gp[1] < 0.88;
      gp = g;
      if (cur && cur.ty === ty && !vire) cur.p.push([p[0], p[1], g[0], g[1]]);
      else {
        if (cur && cur.ty) runs.push(cur);
        cur = { ty, p: [[p[0], p[1], g[0], g[1]]] };
      }
    }
    if (cur && cur.ty) runs.push(cur);
  }
  const decal = (run, h, r) => {
    const o = inset(h) + r + 0.17;
    return run.map(q => [q[0] + q[2] * o, q[1] + q[3] * o]);
  };
  for (const rn of runs) {
    let p = lisser(rn.p, 3, 4);
    let len = 0;
    for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (len < 6) continue;
    p = p.map(q => {
      const l = Math.hypot(q[2], q[3]) || 1;
      return [q[0], q[1], q[2] / l, q[3] / l];
    });
    const fin = [];
    let s = 0;
    fin.push([...p[0], 0]);
    for (let i = 1; i < p.length; i++) {
      s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      fin.push([...p[i], s]);
    }
    const pas = 0.5,
      RS = [];
    for (let i = 0, k = 0; k <= s; k += pas) {
      while (i < fin.length - 2 && fin[i + 1][4] < k) i++;
      const a = fin[i],
        b = fin[i + 1] || a,
        t = b[4] > a[4] ? clamp((k - a[4]) / (b[4] - a[4]), 0, 1) : 0;
      RS.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
        a[3] + (b[3] - a[3]) * t,
        k,
      ]);
    }
    const V = (h, r, sag) =>
      decal(RS, h, r).map((q, i) => {
        const hh = sag ? h - sag * Math.sin(Math.PI * ((RS[i][4] % 2) / 2)) : h;
        return new T3.Vector3(q[0], hSol(q[0], q[1]) + hh, q[1]);
      });
    if (rn.ty > 0) {
      tube(V(3.45, 0.04, 0.14), 0.04, 6, mCable);
      tube(V(3.2, 0.032, 0.12), 0.032, 6, mCable);
      tube(V(2.95, 0.028, 0.1), 0.028, 5, M(0x7a2a10, { roughness: 0.6 }));
      for (let i = 0; i < RS.length; i += 4) crochets.push(RS[i]);
    } else {
      tube(V(2.25, 0.08, 0), 0.08, 10, mTuyau);
      tube(V(2.62, 0.06, 0), 0.06, 8, mAir);
      for (let i = 4; i < RS.length; i += 8) brides.push(RS[i]);
    }
  }
  for (const [, b] of SEAU) {
    const m = new T3.Mesh(fusion(b.gs), b.mat);
    m.receiveShadow = true;
    SC.add(m);
  }
  {
    const sm = new T3.InstancedMesh(CY(0.012, 0.62, 4), mGris, susp.length);
    susp.forEach((p, i) => {
      dum.position.set(p.x, p.y + 0.6, p.z);
      dum.rotation.set(0, 0, 0);
      dum.updateMatrix();
      sm.setMatrixAt(i, dum.matrix);
    });
    SC.add(sm);
    const mFix = M(0x4d5257, { metalness: 0.5, roughness: 0.55 });
    const pose = (list, h, len, geo) => {
      const im = new T3.InstancedMesh(geo, mFix, list.length);
      list.forEach((q, i) => {
        const o = inset(h) + len / 2;
        dum.position.set(q[0] + q[2] * o, hSol(q[0], q[1]) + h, q[1] + q[3] * o);
        dum.rotation.set(0, Math.atan2(q[2], q[3]), 0);
        dum.updateMatrix();
        im.setMatrixAt(i, dum.matrix);
      });
      SC.add(im);
    };
    pose(brides, 2.25, 0.25, B(0.05, 0.05, 0.25));
    pose(brides, 2.62, 0.23, B(0.05, 0.05, 0.23));
    pose(crochets, 3.43, 0.26, B(0.025, 0.05, 0.26));
    pose(crochets, 3.19, 0.23, B(0.025, 0.05, 0.23));
    pose(crochets, 2.94, 0.22, B(0.025, 0.05, 0.22));
    dum.rotation.set(0, 0, 0);
  }
  /* panneaux */
  for (const g of SIGNS) {
    const gr = grad(g.x, g.y),
      ang = Math.atan2(gr[0], gr[1]),
      z = hSol(g.x, g.y);
    if (g.spd) {
      const c = canv(128, 128, c => {
        c.fillStyle = '#f2f2ee';
        c.beginPath();
        c.arc(64, 64, 62, 0, 7);
        c.fill();
        c.lineWidth = 16;
        c.strokeStyle = '#c8281e';
        c.beginPath();
        c.arc(64, 64, 54, 0, 7);
        c.stroke();
        c.fillStyle = '#111';
        c.font = '700 58px Inter,sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(g.t, 64, 68);
      });
      const t = mkTex(c, false);
      const m = new T3.Mesh(
        new T3.CircleGeometry(0.42, 32),
        new T3.MeshStandardMaterial({
          map: t,
          emissive: 0xffffff,
          emissiveMap: t,
          emissiveIntensity: 0.16,
          roughness: 0.4,
        }),
      );
      m.position.set(g.x + gr[0] * 0.03, z + 2.75, g.y + gr[1] * 0.03);
      m.rotation.y = ang;
      SC.add(m);
      continue;
    }
    const c = canv(512, 128, c => {
      c.fillStyle = g.c;
      c.fillRect(0, 0, 512, 128);
      c.lineWidth = 8;
      c.strokeStyle = '#eceee8';
      c.strokeRect(6, 6, 500, 116);
      c.fillStyle = '#f6f6f2';
      c.font = '700 50px Inter,sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(g.t, 256, 68, 480);
    });
    const t = mkTex(c, false);
    const m = new T3.Mesh(
      new T3.PlaneGeometry(2.3, 0.58),
      new T3.MeshStandardMaterial({
        map: t,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.2,
        roughness: 0.45,
      }),
    );
    m.position.set(g.x + gr[0] * 0.04, z + 3.15, g.y + gr[1] * 0.04);
    m.rotation.y = ang;
    SC.add(m);
  }
  /* antennes Wi-Fi (points d'accès du réseau de la mine) */
  for (const a of POI.antennes) {
    const w = mur(a.x, a.y);
    if (!w) continue;
    const g = new T3.Group();
    g.position.set(w.x + w.nx * 0.12, hSol(w.x, w.y) + 3.1, w.y + w.ny * 0.12);
    g.rotation.y = w.ang;
    SC.add(g);
    add(g, B(0.42, 0.5, 0.16), M(0xd8dadc, { metalness: 0.4, roughness: 0.4 }), 0, 0, 0);
    add(g, CY(0.02, 0.55, 6), mNoir, -0.13, 0.5, 0.02);
    add(g, CY(0.02, 0.55, 6), mNoir, 0.13, 0.5, 0.02);
    add(g, B(0.05, 0.05, 0.02), mLed, 0.12, -0.14, 0.09, 0, 0, 0, false);
    const pl = new T3.Mesh(new T3.PlaneGeometry(0.5, 0.16), txt(a.n, '#1F4F8F', '#fff', 160, 52));
    pl.position.set(0, -0.38, 0.09);
    g.add(pl);
  }
  /* installations */
  const fond = t => {
    const bl = balloon(N[t], termU(t)),
      F = bl.pts[bl.far],
      u = termU(t);
    const r = castRay(F[0], F[1], Math.atan2(u[1], u[0]), 20);
    return { F, u, d: r.none ? 6 : r.d, ang: Math.atan2(u[1], u[0]) + Math.PI / 2 };
  };
  const bout = pts => {
    const a = pts[pts.length - 2],
      b = pts[pts.length - 1],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return {
      x: b[0],
      y: b[1],
      ang: Math.atan2(b[1] - a[1], b[0] - a[0]),
      ux: (b[0] - a[0]) / l,
      uy: (b[1] - a[1]) / l,
    };
  };
  {
    // concasseur : bordure de vidage, grille (grizzly), garde-corps, poste de commande
    const f = fond('PVA'),
      dd = f.d - 1.7,
      g = groupe(f.F[0] + f.u[0] * dd, f.F[1] + f.u[1] * dd, f.ang);
    add(g, B(7.5, 0.9, 0.6), mBeton, 0, 0.45, 0.9);
    add(g, B(7.6, 0.1, 0.7), mHaz, 0, 0.92, 0.9);
    add(g, new T3.PlaneGeometry(7.4, 1.6), mNoir, 0, 0.015, -0.15, 0, -Math.PI / 2, 0, false);
    for (let i = -7; i <= 7; i++) add(g, B(0.09, 0.12, 1.6), mGris, i * 0.5, 0.06, -0.15);
    for (const z of [-0.6, 0.3]) add(g, B(7.4, 0.12, 0.09), mGris, 0, 0.07, z);
    for (let i = -3; i <= 3; i++) add(g, CY(0.045, 1.15, 6), mJaune, i * 1.2, 0.6, -1.15);
    for (const y of [0.75, 1.15]) add(g, B(7.3, 0.06, 0.06), mJaune, 0, y, -1.15);
    add(g, B(1.3, 2.4, 1.2), mGris, 4.7, 1.2, -0.4);
    add(g, B(0.9, 0.6, 0.05), mVerre, 4.7, 1.7, 0.21);
    add(g, B(0.4, 0.25, 0.1), mFeuR, 4.7, 2.55, 0.1, 0, 0, 0, false);
    const pl = new T3.Mesh(
      new T3.PlaneGeometry(2.6, 0.5),
      txt('VIDAGE · RECULER', '#B3261E', '#fff', 520, 100),
    );
    pl.position.set(-2.2, 2.6, -1.25);
    g.add(pl);
  }
  {
    // station de carburant : citerne sur berceaux, pompe, enrouleur, extincteurs, bac de rétention
    const f = fond('STA'),
      dd = f.d - 2.0,
      g = groupe(f.F[0] + f.u[0] * dd, f.F[1] + f.u[1] * dd, f.ang);
    add(g, B(6.2, 0.25, 2.6), mGris, 0, 0.12, -0.6);
    add(
      g,
      CY(0.95, 4.8, 28),
      M(0x8d939a, { metalness: 0.6, roughness: 0.4 }),
      0,
      1.4,
      -0.6,
      0,
      0,
      Math.PI / 2,
    );
    for (const x of [-1.6, 1.6]) add(g, B(0.35, 0.7, 1.7), mSombre, x, 0.6, -0.6);
    for (const x of [-2.45, 2.45]) add(g, CY(0.98, 0.08, 28), mGris, x, 1.4, -0.6, 0, 0, Math.PI / 2);
    const pl = new T3.Mesh(
      new T3.PlaneGeometry(2.2, 0.45),
      txt('DIESEL · 50 000 L', '#1F4F8F', '#fff', 440, 90),
    );
    pl.position.set(0, 1.4, 0.36);
    g.add(pl);
    add(g, B(0.8, 1.7, 0.6), mRouge, 3.5, 0.85, 0.2);
    add(g, B(0.55, 0.35, 0.05), mVerre, 3.5, 1.35, 0.51);
    add(g, new T3.TorusGeometry(0.32, 0.05, 8, 20), mNoir, 3.5, 0.75, 0.55);
    add(g, CY(0.03, 1.4, 6), mNoir, 3.9, 0.7, 0.6, 0, 0, 0.5);
    for (const x of [-3.4, -3.1]) add(g, CY(0.11, 0.6, 12), mRouge, x, 0.3, 0.4);
    const ex = new T3.Mesh(new T3.PlaneGeometry(0.6, 0.3), txt('EXTINCTEUR', '#B3261E', '#fff', 200, 100));
    ex.position.set(-3.25, 0.95, 0.42);
    g.add(ex);
  }
  {
    // puits : chevalement, cage de service, barrière à rayures, feux
    const f = fond('PUA'),
      dd = f.d - 1.6,
      g = groupe(f.F[0] + f.u[0] * dd, f.F[1] + f.u[1] * dd, f.ang);
    for (const x of [-2, 2]) add(g, B(0.35, 4.3, 0.35), mJaune, x, 2.15, -0.5);
    add(g, B(4.4, 0.4, 0.4), mHaz, 0, 4.1, -0.5);
    add(
      g,
      B(3, 3.3, 2.2),
      new T3.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.35, wireframe: true }),
      0,
      1.65,
      -1.7,
      0,
      0,
      0,
      false,
    );
    add(g, B(3.1, 0.1, 2.3), mGris, 0, 3.35, -1.7);
    add(g, B(3.6, 0.12, 0.08), mHaz, 0, 1.05, 0.5);
    for (const x of [-1.8, 1.8]) add(g, CY(0.06, 1.1, 8), mGris, x, 0.55, 0.5);
    add(g, B(0.3, 0.2, 0.1), mFeuR, -1.4, 3.6, -0.25, 0, 0, 0, false);
    add(g, B(0.3, 0.2, 0.1), mFeuV, 1.4, 3.6, -0.25, 0, 0, 0, false);
    const pl = new T3.Mesh(
      new T3.PlaneGeometry(2.4, 0.5),
      txt('PUITS · CAGE 1', '#8A5A00', '#fff', 480, 100),
    );
    pl.position.set(0, 3.65, -0.28);
    g.add(pl);
  }
  {
    // point de chargement C3 : soutirage (chute), tas de minerai
    const f = fond('C3A'),
      dd = f.d - 2.2,
      g = groupe(f.F[0] + f.u[0] * dd, f.F[1] + f.u[1] * dd, f.ang);
    const pile = new T3.ConeGeometry(3.2, 2.2, 14, 4);
    const pa = pile.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      if (pa.getY(i) < 1.0)
        pa.setXYZ(
          i,
          pa.getX(i) * (0.8 + rnd() * 0.4),
          pa.getY(i) + (rnd() - 0.5) * 0.3,
          pa.getZ(i) * (0.8 + rnd() * 0.4),
        );
    }
    pile.computeVertexNormals();
    add(g, pile, M(0x5d564c, { roughness: 1 }), 0, 1.0, -1.2);
    add(g, B(2.4, 1.6, 1.4), mGris, -3.2, 3.6, -1.2);
    add(g, B(1.6, 0.12, 1.8), mGris, -3.2, 2.75, -0.4, 0, -0.35, 0);
    for (const x of [-4.2, -2.2]) add(g, B(0.25, 2.8, 0.25), mJaune, x, 1.4, -0.6);
  }
  for (const [a, b, nm] of [
    [[120, 285], [124, 296], 'REFUGE R1'],
    [[420, 152], [414, 142], 'REFUGE R2'],
  ]) {
    const e = bout([a, b]),
      g = groupe(e.x - e.ux * 0.4, e.y - e.uy * 0.4, e.ang + Math.PI / 2);
    add(g, B(2.6, 3.0, 0.3), mBeton, 0, 1.5, -0.1);
    add(g, B(1.2, 2.1, 0.12), M(0x3f5a4a, { metalness: 0.5 }), 0, 1.05, 0.1);
    add(g, B(0.08, 0.2, 0.08), mGris, 0.45, 1.05, 0.18);
    add(g, B(0.3, 0.18, 0.1), mFeuV, 0, 2.4, 0.1, 0, 0, 0, false);
    const pl = new T3.Mesh(new T3.PlaneGeometry(1.6, 0.4), txt(nm, '#1F6F43', '#fff', 256, 64));
    pl.position.set(0, 2.75, 0.06);
    g.add(pl);
  }
  for (const x of XC) {
    const e = bout(x.pts),
      g = groupe(e.x - e.ux * 1.4, e.y - e.uy * 1.4, e.ang + Math.PI / 2);
    if (x.c === 'PD') {
      for (let i = -6; i <= 6; i++) add(g, CY(0.03, 2.6, 6), mGris, i * 0.25, 1.3, 0);
      add(g, B(3.3, 0.1, 0.1), mGris, 0, 2.5, 0);
      add(g, B(3.3, 0.1, 0.1), mGris, 0, 0.15, 0);
      const pl = new T3.Mesh(new T3.PlaneGeometry(1.2, 0.45), txt('EXPLOSIFS', '#B3261E', '#fff', 256, 96));
      pl.position.set(0, 1.6, 0.06);
      g.add(pl);
    } else if (x.c === 'AT') {
      add(g, B(6, 2.6, 2.4), M(0x2d5a88, { metalness: 0.4 }), -0.6, 1.3, -1.6);
      add(g, B(2.4, 1.0, 0.8), mGris, 2.4, 0.5, 0.2);
      add(g, B(2.6, 2.2, 0.1), mSombre, 2.4, 1.6, -0.3);
      add(g, B(2, 1.8, 4.2), M(0xe2e2dc), -1.2, 0.9, 2.4);
      for (let i = 0; i < 4; i++)
        add(g, CY(0.3, 0.9, 16), M(i % 2 ? 0x2e7d4f : 0x1f4f8f), 2.0 + i * 0.65, 0.45, 1.6);
      add(g, B(0.6, 1.4, 0.6), mRouge, 3.3, 0.7, -0.9);
    } else if (x.c === 'SS') {
      for (let i = -1; i <= 1; i++) {
        add(g, B(1, 2.1, 0.6), M(0x9aa0a6, { metalness: 0.6, roughness: 0.4 }), i * 1.1, 1.05, 0);
        add(g, B(0.25, 0.25, 0.02), mJaune, i * 1.1, 1.6, 0.31);
        add(g, B(0.06, 0.06, 0.02), mLed, i * 1.1 + 0.3, 1.85, 0.31, 0, 0, 0, false);
      }
      const pl = new T3.Mesh(
        new T3.PlaneGeometry(1.8, 0.4),
        txt('DANGER · 4 160 V', '#E8B400', '#111', 360, 80),
      );
      pl.position.set(0, 2.45, 0.05);
      g.add(pl);
    } else {
      const pile = new T3.ConeGeometry(2.4, 1.7, 10, 3);
      const pa = pile.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        if (pa.getY(i) < 0.8)
          pa.setXYZ(
            i,
            pa.getX(i) * (0.85 + rnd() * 0.3),
            pa.getY(i) + (rnd() - 0.5) * 0.25,
            pa.getZ(i) * (0.85 + rnd() * 0.3),
          );
      }
      pile.computeVertexNormals();
      add(g, pile, M(0x5a5650, { roughness: 1 }), 0, 0.8, -0.2);
      const fp = new T3.Mesh(
        new T3.PlaneGeometry(3.4, 3.6),
        M(0x6e675c, {
          roughness: 1,
          map: mkTex(
            canv(256, 256, c => {
              c.fillStyle = '#6e675c';
              c.fillRect(0, 0, 256, 256);
              c.fillStyle = '#111';
              for (let i = 0; i < 5; i++)
                for (let j = 0; j < 5; j++) {
                  c.beginPath();
                  c.arc(30 + i * 49 + (j % 2) * 8, 30 + j * 49, 7, 0, 7);
                  c.fill();
                }
              c.strokeStyle = '#d8261e';
              c.lineWidth = 3;
              c.strokeRect(10, 10, 236, 236);
            }),
            false,
          ),
        }),
      );
      fp.position.set(0, 1.9, -1.35);
      g.add(fp);
    }
  }
  add(SC, CY(1.3, 0.6, 24), mNoir, 250, hSol(250, 184) + 4.7, 184, 0, 0, 0, false);
  /* modèles : travailleurs, chargeuse, foreuse, obstacle, camion */
  const mCombi = M(0x2b3442, { roughness: 0.9 }),
    mGilet = M(0xf2c200, { emissive: 0x1e1600, roughness: 0.6 }),
    mBande = M(0xe6e6e6, { emissive: 0x222222, metalness: 0.85, roughness: 0.2 }),
    mPeau = M(0xc49a7a),
    mCasque = M(0xf4f4f0, { roughness: 0.35 }),
    mBotte = M(0x111111);
  const mkPers = () => {
    const g = new T3.Group();
    for (const x of [-0.11, 0.11]) {
      add(g, B(0.17, 0.8, 0.2), mCombi, x, 0.5, 0);
      add(g, B(0.19, 0.14, 0.28), mBotte, x, 0.07, 0.03);
      add(g, B(0.175, 0.04, 0.205), mBande, x, 0.42, 0);
    }
    add(g, B(0.46, 0.62, 0.28), mCombi, 0, 1.17, 0);
    add(g, B(0.5, 0.48, 0.31), mGilet, 0, 1.2, 0);
    add(g, B(0.51, 0.045, 0.32), mBande, 0, 1.06, 0);
    add(g, B(0.51, 0.045, 0.32), mBande, 0, 1.33, 0);
    for (const x of [-0.31, 0.31]) add(g, B(0.12, 0.6, 0.14), mGilet, x, 1.13, 0);
    add(g, new T3.SphereGeometry(0.12, 12, 10), mPeau, 0, 1.62, 0);
    add(g, new T3.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mCasque, 0, 1.66, 0);
    add(g, B(0.08, 0.06, 0.05), mFeu, 0, 1.72, 0.15, 0, 0, 0, false);
    add(g, B(0.16, 0.2, 0.08), mNoir, 0, 1.0, -0.17);
    return g;
  };
  const roue = (g, x, z, r, w) => {
    add(g, CY(r, w, 22), mPneu, x, r, z, 0, Math.PI / 2, 0);
    add(g, CY(r * 0.55, w + 0.02, 14), mJante, x, r, z, 0, Math.PI / 2, 0);
  };
  const mkLHD = () => {
    const g = new T3.Group();
    add(g, B(3.4, 1.7, 2.4), mJaune, -1.6, 1.45, 0);
    add(g, B(2.6, 1.2, 2.2), mJaune, 1.4, 1.2, 0);
    add(g, B(1.4, 1.0, 2.7), mSombre, 3.4, 0.6, 0);
    add(g, B(0.2, 1.0, 0.2), mGris, 2.6, 1.3, -0.8);
    add(g, B(0.2, 1.0, 0.2), mGris, 2.6, 1.3, 0.8);
    add(g, B(1.1, 1.4, 0.9), mSombre, 0, 2.6, 0.75);
    add(g, B(0.9, 0.8, 0.05), mVerre, 0.1, 2.7, 1.21);
    for (const x of [-2.2, 1.6]) for (const z of [-1.15, 1.15]) roue(g, x, z, 0.78, 0.6);
    for (const z of [-0.8, 0.8]) add(g, B(0.08, 0.16, 0.22), mFeu, 2.75, 1.6, z, 0, 0, 0, false);
    add(g, CY(0.1, 0.18, 10), mGyro, -0.6, 2.4, 0, 0, 0, 0, false);
    const l = new T3.PointLight(0xfff0d0, 0.9, 14, 2);
    l.position.set(3.4, 1.6, 0);
    g.add(l);
    return g;
  };
  const mkForeuse = () => {
    const g = new T3.Group();
    add(g, B(4, 1.6, 2.2), M(0xc4522a), 0, 1.25, 0);
    add(g, B(1.2, 1.4, 1.2), mSombre, -0.9, 2.6, 0.4);
    add(g, B(1.0, 0.7, 0.05), mVerre, -0.9, 2.7, 1.01);
    for (const x of [-1.3, 1.3]) for (const z of [-1.05, 1.05]) roue(g, x, z, 0.6, 0.5);
    for (const z of [-0.5, 0.5]) {
      add(g, CY(0.12, 4.5, 8), mGris, 3.6, 2.1, z, 0, 0, Math.PI / 2 - 0.12);
      add(g, B(4.6, 0.18, 0.18), mJaune, 4.6, 2.6, z, 0, 0, -0.08);
    }
    add(g, CY(0.05, 1.5, 8), M(0x2a6fb0), 2.5, 1.6, -1.0, 0, 0, 1.2);
    return g;
  };
  const mkObst = () => {
    const g = new T3.Group();
    const rg = new T3.DodecahedronGeometry(0.75, 1);
    const ra = rg.attributes.position;
    for (let i = 0; i < ra.count; i++)
      ra.setXYZ(
        i,
        ra.getX(i) * (0.85 + rnd() * 0.3),
        ra.getY(i) * (0.7 + rnd() * 0.3),
        ra.getZ(i) * (0.85 + rnd() * 0.3),
      );
    rg.computeVertexNormals();
    add(g, rg, M(0x6a6258, { roughness: 1 }), 0, 0.5, 0);
    return g;
  };
  const pool = {};
  const SEEN = new Set();
  const placer = (id, mk, x, y, ang) => {
    let o = pool[id];
    if (!o) {
      o = mk();
      pool[id] = o;
      SC.add(o);
    }
    o.visible = true;
    o.position.set(x, hSol(x, y), y);
    o.rotation.y = -ang;
    SEEN.add(id);
    return o;
  };
  placer('LHD', mkLHD, S.lhd.x, S.lhd.y, 0);
  for (const f of FIXES) placer(f.id, mkForeuse, f.x, f.y, -1.86);
  // camion TH-01 : avant (cabine, moteur) et benne, articulés ; feux dans un groupe séparé (toujours actif)
  const tr = new T3.Group(),
    av = new T3.Group(),
    ar = new T3.Group();
  tr.add(av);
  tr.add(ar);
  SC.add(tr);
  const avL = new T3.Group(),
    arL = new T3.Group();
  SC.add(avL);
  SC.add(arL);
  // unité avant (moteur + cabine) ; origine = pivot d'articulation, +X vers l'avant
  add(av, B(2.9, 1.35, 2.5), mJaune, 2.05, 1.65, 0);
  add(av, B(0.25, 1.0, 2.2), mSombre, 3.55, 1.55, 0);
  for (let i = 0; i < 7; i++) add(av, B(0.04, 0.85, 0.06), mNoir, 3.69, 1.55, -0.9 + i * 0.3, 0, 0, 0, false);
  add(av, B(0.45, 0.35, 3.0), mSombre, 3.6, 0.75, 0);
  add(av, B(1.8, 0.5, 2.9), mSombre, 2.2, 0.95, 0);
  for (const z of [-1.32, 1.32]) add(av, B(1.9, 0.12, 0.78), mJaune, 2.2, 2.02, z);
  add(av, B(1.6, 1.45, 1.25), mJaune, 0.9, 3.0, -0.75);
  add(av, B(1.7, 0.1, 1.35), mSombre, 0.9, 3.77, -0.75);
  add(av, B(0.05, 0.85, 1.0), mVerre, 1.71, 3.1, -0.75);
  add(av, B(1.3, 0.85, 0.05), mVerre, 0.9, 3.1, -1.38);
  add(av, B(1.3, 0.85, 0.05), mVerre, 0.9, 3.1, -0.12);
  add(av, CY(0.09, 1.2, 10), mNoir, 2.9, 2.9, 0.85);
  add(av, B(0.06, 0.32, 0.22), mNoir, 1.75, 3.35, -1.5);
  for (let i = 0; i < 4; i++) add(av, B(0.5, 0.05, 0.12), mGris, 0.5, 0.9 + i * 0.4, -1.5, 0, 0, 0, false);
  for (const z of [-0.95, 0.95]) add(av, B(0.08, 0.22, 0.38), mFeu, 3.72, 1.95, z, 0, 0, 0, false);
  for (const z of [-1.0, -0.5]) add(av, B(0.08, 0.16, 0.3), mFeu, 1.76, 3.65, z, 0, 0, 0, false);
  add(av, CY(0.13, 0.22, 12), mGyro, 0.4, 3.95, -0.4, 0, 0, 0, false);
  add(av, CY(0.1, 0.14, 16), M(0x222222, { metalness: 0.4 }), 3.3, 2.42, 0, 0, 0, 0, false);
  for (const z of [-0.6, 0.6]) add(av, B(0.16, 0.12, 0.14), M(0x222222), 3.72, 2.25, z, 0, 0, 0, false);
  for (const z of [-1.25, 1.25]) roue(av, 2.2, z, 0.95, 0.75);
  add(av, B(0.7, 0.7, 1.0), mSombre, 0.1, 1.0, 0);
  add(av, CY(0.18, 1.1, 12), mGris, 0, 1.0, 0);
  // unité arrière : benne ouverte, raidisseurs, charge de minerai
  const prof = new T3.Shape();
  prof.moveTo(-6.45, 1.15);
  prof.lineTo(-0.55, 1.15);
  prof.lineTo(-0.45, 3.05);
  prof.lineTo(-6.6, 2.55);
  prof.lineTo(-6.45, 1.15);
  const flanc = new T3.ExtrudeGeometry(prof, { depth: 0.08, bevelEnabled: false });
  for (const z of [-1.565, 1.485]) add(ar, flanc, mJaune, 0, 0, z);
  add(ar, B(5.95, 0.1, 3.05), mJaune, -3.5, 1.15, 0);
  add(ar, B(0.1, 1.95, 3.13), mJaune, -0.5, 2.1, 0);
  add(ar, B(1.1, 0.08, 3.13), mJaune, 0.05, 3.07, 0, 0, 0, -0.05);
  for (let i = 0; i < 5; i++)
    for (const z of [-1.6, 1.6]) add(ar, B(0.12, 1.25, 0.06), mJaune, -1.2 - i * 1.2, 1.95, z);
  add(ar, B(0.12, 0.12, 3.2), mJaune, -6.55, 2.55, 0);
  add(ar, B(6.0, 0.4, 1.7), mSombre, -3.3, 0.85, 0);
  for (const z of [-1.25, 1.25]) roue(ar, -4.2, z, 0.95, 0.75);
  for (const z of [-1.15, 1.15]) add(ar, B(0.06, 0.22, 0.3), mFeuR, -6.56, 1.45, z, 0, 0, 0, false);
  const tasG = new T3.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  {
    const a = tasG.attributes.position,
      nz = tn(16, 16);
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        y = a.getY(i),
        z = a.getZ(i);
      if (y > 0.04) {
        const k = 0.9 + 0.2 * nz(x * 4 + 8, z * 4 + 8);
        a.setXYZ(i, x * k, y * (0.85 + 0.3 * nz(z * 5 + 3, x * 5 + 3)), z * k);
      }
    }
    tasG.computeVertexNormals();
  }
  const tas = add(ar, tasG, M(0x3c3833, { roughness: 1, flatShading: true }), -3.4, 1.2, 0);
  tas.scale.set(2.85, 1.2, 1.42);
  for (const sd of [-1, 1]) {
    const pl = new T3.Mesh(new T3.PlaneGeometry(1.6, 0.55), txt('TH-01', '#d9a400', '#111', 300, 100));
    pl.position.set(-3.6, 2.0, sd * 1.61);
    pl.rotation.y = sd > 0 ? 0 : Math.PI;
    ar.add(pl);
  }
  const ph = [-0.9, 0.9].map(z => {
    const s = new T3.SpotLight(0xfff2dc, 2.4, 80, 0.52, 0.45, 1.1);
    s.position.set(3.75, 1.85, z);
    s.target.position.set(25, 0.3, z * 2);
    avL.add(s);
    avL.add(s.target);
    return s;
  });
  ph.forEach(p => (p.position.x = 3.8));
  ph[0].castShadow = true;
  ph[0].shadow.mapSize.set(1024, 1024);
  ph[0].shadow.bias = -0.0006;
  ph[0].shadow.normalBias = 0.03;
  ph[0].shadow.camera.near = 0.5;
  ph[0].shadow.camera.far = 60;
  const phAr = new T3.PointLight(0xff3020, 0.4, 6, 2);
  phAr.position.set(-6.9, 1.6, 0);
  arL.add(phAr);
  const gyL = new T3.PointLight(0xff9a1a, 0.5, 9, 2);
  gyL.position.set(0.4, 4.0, -0.55);
  avL.add(gyL);
  /* poussière en suspension */
  const NP = 1800,
    dp = new Float32Array(NP * 3),
    dv = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) {
    dp[i * 3] = (rnd() - 0.5) * 40;
    dp[i * 3 + 1] = 0.3 + rnd() * 4;
    dp[i * 3 + 2] = (rnd() - 0.5) * 40;
    dv[i * 3] = (rnd() - 0.5) * 0.15;
    dv[i * 3 + 1] = (rnd() - 0.5) * 0.05;
    dv[i * 3 + 2] = (rnd() - 0.5) * 0.15;
  }
  const dg = new T3.BufferGeometry();
  dg.setAttribute('position', new T3.BufferAttribute(dp, 3));
  const mDust = new T3.PointsMaterial({
    map: tGlow,
    color: 0x8a8272,
    size: 0.05,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: T3.AdditiveBlending,
  });
  const dust = new T3.Points(dg, mDust);
  dust.frustumCulled = false;
  SC.add(dust);
  let lastMaj = performance.now();
  const trail = [],
    camP = new T3.Vector3(),
    camT = new T3.Vector3();
  let camOk = false;
  function maj() {
    const now = performance.now(),
      dt = Math.min(0.1, (now - lastMaj) / 1000);
    lastMaj = now;
    const T = S.tr;
    SEEN.clear();
    for (const o of objets()) {
      if (o.type === 'personne') {
        const a = Math.atan2(T.y - o.y, T.x - o.x);
        const m = placer(o.id, mkPers, o.x, o.y, 0);
        m.rotation.y = Math.PI / 2 - a;
      } else if (o.type === 'chargeuse') placer(o.id, mkLHD, o.x, o.y, S.lhd.h || 0);
      else if (o.type === 'foreuse') placer(o.id, mkForeuse, o.x, o.y, -1.86);
      else placer(o.id, mkObst, o.x, o.y, 0);
    }
    for (const k in pool) if (!SEEN.has(k)) pool[k].visible = false;
    const yr = yawAr(T),
      px = T.x + Math.cos(T.yaw) * 0.9,
      py = T.y + Math.sin(T.yaw) * 0.9,
      gr = penteAt(T.x, T.y, Math.cos(T.yaw), Math.sin(T.yaw)),
      gra = penteAt(T.x, T.y, Math.cos(yr), Math.sin(yr));
    av.position.set(px, hSol(px, py), py);
    av.rotation.set(0, -T.yaw, Math.atan(gr), 'YXZ');
    ar.position.copy(av.position);
    ar.rotation.set(0, -yr, Math.atan(gra), 'YXZ');
    const ch = clamp((T.charge || 0) / P.charge_max_kg, 0, 1.2);
    tas.visible = ch > 0.02;
    tas.scale.y = 0.25 + 1.05 * ch;
    {
      const l = trail[trail.length - 1];
      if (l && Math.hypot(T.x - l[0], T.y - l[1]) > 12) trail.length = 0;
      if (!l || Math.hypot(T.x - l[0], T.y - l[1]) > 0.5) {
        trail.push([T.x, T.y]);
        if (trail.length > 90) trail.shift();
      }
    }
    avL.position.copy(av.position);
    avL.rotation.copy(av.rotation);
    arL.position.copy(ar.position);
    arL.rotation.copy(ar.rotation);
    const blink = Math.sin(now / 120) > 0,
      alerte = S.mode === 'arret' || S.au;
    mGyro.color.setHex(alerte ? (blink ? 0xff2a1a : 0x400a06) : blink ? 0xff9a1a : 0x402606);
    gyL.color.setHex(alerte ? 0xff2a1a : 0xff9a1a);
    gyL.intensity = S.power && blink ? 0.6 : 0;
    ph.forEach(s => (s.intensity = S.power ? 2.4 : 0));
    phAr.intensity = S.power ? (T.bA > 0.3 && Math.abs(T.v) > 0.05 ? 0.8 : 0.3) : 0;
    const dz = !!S.scen.poussiere;
    FOGD.density = 1.52 / Math.max(3, P.visibilite_poussiere_m);
    SC.fog = dz ? FOGD : FOG0;
    mDust.opacity = dz ? 0.8 : 0.35;
    mDust.size = dz ? 0.09 : 0.05;
    mDust.color.setHex(dz ? 0xb8b0a0 : 0x8a8272);
    mHalo.size = dz ? 4.4 : 2.6;
    mSol.roughness = S.scen.mouille ? 0.55 : 1;
    const cx = T.x,
      cy = T.y,
      cz = hSol(T.x, T.y);
    for (let i = 0; i < NP; i++) {
      const o = i * 3;
      dp[o] += dv[o] * dt;
      dp[o + 1] += dv[o + 1] * dt;
      dp[o + 2] += dv[o + 2] * dt;
      if (
        Math.abs(dp[o] - cx) > 22 ||
        Math.abs(dp[o + 2] - cy) > 22 ||
        dp[o + 1] < cz ||
        dp[o + 1] > cz + 4.5
      ) {
        dp[o] = cx + (rnd() - 0.5) * 40;
        dp[o + 1] = cz + 0.3 + rnd() * 4;
        dp[o + 2] = cy + (rnd() - 0.5) * 40;
      }
    }
    dg.attributes.position.needsUpdate = true;
    R.shadowMap.needsUpdate = true;
  }
  const v3 = new T3.Vector3();
  function poser(id, asp) {
    const T = id === 'suivi' ? S.tr : poseVideo();
    const c = Math.cos(T.yaw),
      s = Math.sin(T.yaw);
    let x, y, z, lx, ly, lz, fov;
    if (id === 'suivi') {
      const d = T.dir < 0 ? -1 : 1;
      let acc = 0,
        q = null;
      if (d > 0) {
        for (let i = trail.length - 1; i > 0; i--) {
          acc += Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
          if (acc >= 12.5) {
            q = trail[i - 1];
            break;
          }
        }
      }
      if (q) {
        x = q[0];
        y = q[1];
      } else {
        const a = Math.atan2(-s * d, -c * d);
        const r = castRay(T.x, T.y, a, 14);
        const k = Math.max(3, Math.min(12.5, r.d - 1.2));
        x = T.x - c * k * d;
        y = T.y - s * k * d;
      }
      z = hSol(x, y) + 3.3;
      lx = T.x + c * 5 * d;
      ly = T.y + s * 5 * d;
      lz = hSol(lx, ly) + 1.2;
      fov = 66;
      camT.set(x, z, y);
      if (!camOk || camP.distanceTo(camT) > 25) {
        camP.copy(camT);
        camOk = true;
      } else camP.lerp(camT, 0.4);
      x = camP.x;
      z = camP.y;
      y = camP.z;
    } else {
      const C = CAMS[id];
      x = T.x + c * C.dx - s * C.dy;
      y = T.y + s * C.dx + c * C.dy;
      z = hSol(x, y) + C.h;
      const a = T.yaw + C.off;
      lx = x + Math.cos(a) * 10;
      ly = y + Math.sin(a) * 10;
      lz = z + (hSol(lx, ly) - hSol(x, y)) - 0.6;
      fov = (2 * Math.atan(Math.tan((C.fov * DEG) / 2) / clamp(asp || 16 / 9, 1.2, 3.4))) / DEG;
    }
    cam.position.set(x, z, y);
    cam.up.set(0, 1, 0);
    cam.lookAt(lx, lz, ly);
    cam.fov = fov;
    tr.visible = id === 'suivi';
    const L = LUM.map(l => [l, (l.x - x) ** 2 + (l.y - y) ** 2]).sort((a, b) => a[1] - b[1]);
    proches.forEach((p, i) => {
      const l = L[i][0];
      p.position.set(l.x, hSol(l.x, l.y) + 4.25, l.y);
    });
  }
  function rendre(cv, id, over) {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = over ? Math.round(clamp(r.width * dpr, 960, 1600)) : 480;
    const ra = r.width > 0 && r.height > 0 ? clamp(r.height / r.width, 0.3, 1.2) : 9 / 16;
    const H = Math.round(W * ra);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const ctx = cv.getContext('2d');
    if (id !== 'suivi' && ((id === 'avant' && S.scen.camera) || !S.power)) {
      renderCam2D(cv, id, over);
      return;
    }
    if (G3frame !== fr) {
      G3frame = fr;
      maj();
    }
    if (W > GW3 || H > GH3) {
      GW3 = Math.max(GW3, W);
      GH3 = Math.max(GH3, H);
      R.setSize(GW3, GH3, false);
    }
    poser(id, W / H);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    R.setViewport(0, 0, W, H);
    R.setScissor(0, 0, W, H);
    R.setScissorTest(true);
    R.render(SC, cam);
    ctx.drawImage(glc, 0, GH3 - H, W, H, 0, 0, W, H);
    if (id === 'avant' && over) surcouche(ctx, W, H);
    else if (id === 'suivi') legende(ctx, W, H);
  }
  function legende(ctx, W, H) {
    const fz = Math.max(12, Math.round(W / 90)),
      T = S.tr;
    ctx.save();
    ctx.font = '700 ' + fz + 'px Inter';
    const t =
      'Vue 3D · TH-01 · ' +
      fmt(Math.abs(T.v) * 3.6, 1) +
      ' km/h · ' +
      (T.dir < 0 ? 'marche arrière' : 'marche avant');
    const w = ctx.measureText(t).width + fz * 1.4;
    ctx.fillStyle = 'rgba(15,18,21,.72)';
    ctx.fillRect(fz * 0.8, fz * 0.8, w, fz * 2);
    ctx.fillStyle = '#E8EBEF';
    ctx.fillText(t, fz * 1.5, fz * 2.15);
    ctx.restore();
  }
  function surcouche(ctx, W, H) {
    const T = poseVideo(),
      c = Math.cos(T.yaw),
      s = Math.sin(T.yaw),
      C = CAMS.avant,
      ox = T.x + c * C.dx,
      oy = T.y + s * C.dx,
      fz = Math.max(12, Math.round(W / 80));
    const pj = (x, y, z) => {
      v3.set(x, z, y).project(cam);
      return [((v3.x + 1) / 2) * W, ((1 - v3.y) / 2) * H, v3.z];
    };
    const at = (d, l) => {
      const x = ox + c * d - s * l,
        y = oy + s * d + c * l;
      return pj(x, y, hSol(x, y) + 0.02);
    };
    ctx.save();
    ctx.setLineDash([12, 9]);
    ctx.strokeStyle = 'rgba(232,235,239,.8)';
    ctx.lineWidth = Math.max(2, W / 500);
    for (const l of [-1.6, 1.6]) {
      ctx.beginPath();
      for (let d = 3; d <= 32; d += 1) {
        const p = at(d, l);
        d === 3 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.font = '700 ' + fz + 'px Inter';
    ctx.fillStyle = '#E8EBEF';
    for (const d of [10, 15]) {
      const p = at(d, 1.6);
      ctx.fillRect(p[0] - 1, p[1] - 1, fz, 3);
      ctx.fillText(d + ' m', p[0] + fz * 1.4, p[1] + fz * 0.35);
    }
    const z1 = at(P.zone_arret_m, -1.9),
      z2 = at(P.zone_arret_m, 1.9);
    ctx.strokeStyle = '#5AA2FF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(z1[0], z1[1]);
    ctx.lineTo(z2[0], z2[1]);
    ctx.stroke();
    ctx.fillStyle = '#8EC1FF';
    ctx.fillText('zone ' + P.zone_arret_m + ' m', z2[0] + fz * 0.5, z2[1] + fz * 0.35);
    for (const e of S.det) {
      const pe = e.type === 'personne',
        hz = pe ? 1.95 : e.type === 'obstacle' ? 1.2 : 2.9,
        z0 = hSol(e.x, e.y);
      const b = pj(e.x, e.y, z0),
        t = pj(e.x, e.y, z0 + hz);
      if (b[2] > 1 || b[2] < -1 || t[2] > 1) continue;
      const h = b[1] - t[1];
      if (h < 4) continue;
      const w = h * (pe ? 0.55 : 1.2);
      if (b[0] < -w || b[0] > W + w) continue;
      const crit = e.inC && e.dist < P.zone_arret_m;
      ctx.strokeStyle = crit ? '#E5484D' : '#F5A524';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      ctx.strokeRect(b[0] - w / 2, t[1], w, h);
      ctx.setLineDash([]);
      const tx = etiq(e) + ' · ' + fmt(e.dist) + ' m';
      const tw = ctx.measureText(tx).width + fz;
      ctx.fillStyle = crit ? '#E5484D' : '#F5A524';
      ctx.fillRect(b[0] - w / 2, t[1] - fz * 1.8, tw, fz * 1.6);
      ctx.fillStyle = crit ? '#fff' : '#1A1205';
      ctx.fillText(tx, b[0] - w / 2 + fz * 0.5, t[1] - fz * 0.55);
    }
    ctx.restore();
  }
  return {
    maj,
    rendre,
    R,
    SC,
    info: () => ({
      tris: R.info.render.triangles,
      calls: R.info.render.calls,
      geo: R.info.memory.geometries,
      tex: R.info.memory.textures,
      prog: R.info.programs.length,
    }),
  };
}
function renderCam(cv, id, over) {
  const g = g3();
  if (g) {
    try {
      g.rendre(cv, id, over);
      return;
    } catch (e) {
      console.error(e);
      G3err = true;
      G3 = null;
    }
  }
  renderCam2D(cv, id === 'suivi' ? 'avant' : id, over);
}
