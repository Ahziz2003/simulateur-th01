/*
 * TH-01 · 02-carte.js
 * Carte du niveau −500 : galeries, grille d’occupation, boucles de virage, éclairage, balises et panneaux.
 */
/* ---------- Carte du niveau −500 (mètres) ---------- */
const WM = 660,
  HM = 420,
  CELL = 0.5,
  GW = WM / CELL,
  GH = HM / CELL;
const grid = new Uint8Array(GW * GH),
  segOf = new Int16Array(GW * GH).fill(-1),
  segD = new Float32Array(GW * GH).fill(1e9);
const SEGS = [];
const N = {
  C3A: [130, 95],
  J1: [200, 250],
  J2: [330, 200],
  J3: [480, 120],
  E: [560, 90],
  PVA: [440, 310],
  STA: [505, 172],
  PUA: [612, 38],
  W: [40, 320],
};
const EDGES = {
  'C3A-J1': [
    [130, 95],
    [165, 150],
    [200, 250],
  ],
  'J1-J2': [
    [200, 250],
    [330, 200],
  ],
  'J2-J3': [
    [330, 200],
    [480, 120],
  ],
  'J3-E': [
    [480, 120],
    [560, 90],
  ],
  'J2-PVA': [
    [330, 200],
    [400, 270],
    [440, 310],
  ],
  'J3-STA': [
    [480, 120],
    [505, 172],
  ],
  'E-PUA': [
    [560, 90],
    [595, 55],
    [612, 38],
  ],
  'W-J1': [
    [40, 320],
    [120, 285],
    [200, 250],
  ],
};
const ADJ = {};
for (const k in EDGES) {
  const [a, b] = k.split('-');
  (ADJ[a] = ADJ[a] || []).push(b);
  (ADJ[b] = ADJ[b] || []).push(a);
}
const TERM = {
  C3A: { nom: 'Point de chargement C3', pre: [165, 150] },
  PVA: { nom: 'Concasseur', pre: [400, 270] },
  STA: { nom: 'Station de carburant', pre: [480, 120] },
  PUA: { nom: 'Puits (bas de la rampe)', pre: [560, 90] },
};
const POI = {
  refuges: [
    { n: 'R1', x: 124, y: 296 },
    { n: 'R2', x: 414, y: 142 },
  ],
  antennes: [
    { n: 'A-08', x: 150, y: 118 },
    { n: 'A-09', x: 118, y: 283 },
    { n: 'A-10', x: 262, y: 223 },
    { n: 'A-11', x: 404, y: 156 },
    { n: 'A-12', x: 522, y: 101 },
    { n: 'A-13', x: 386, y: 255 },
    { n: 'A-14', x: 584, y: 64 },
    { n: 'A-16', x: 628, y: 30 },
    { n: 'A-15', x: 500, y: 186 },
  ],
};
function addSeg(a, b, w, pente) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    L = Math.hypot(dx, dy);
  if (L < 1e-6) return;
  SEGS.push({ a, b, w, pente, ux: dx / L, uy: dy / L, L });
}
function addPoly(pts, w, pente = 0) {
  for (let i = 0; i < pts.length - 1; i++) addSeg(pts[i], pts[i + 1], w, pente);
}
function raster() {
  for (let si = 0; si < SEGS.length; si++) {
    const s = SEGS[si],
      r = s.w / 2;
    const x0 = Math.max(0, Math.floor((Math.min(s.a[0], s.b[0]) - r - 1) / CELL)),
      x1 = Math.min(GW - 1, Math.ceil((Math.max(s.a[0], s.b[0]) + r + 1) / CELL));
    const y0 = Math.max(0, Math.floor((Math.min(s.a[1], s.b[1]) - r - 1) / CELL)),
      y1 = Math.min(GH - 1, Math.ceil((Math.max(s.a[1], s.b[1]) + r + 1) / CELL));
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) {
        const px = (cx + 0.5) * CELL,
          py = (cy + 0.5) * CELL;
        let t = (px - s.a[0]) * s.ux + (py - s.a[1]) * s.uy;
        t = clamp(t, 0, s.L);
        const d = Math.hypot(px - (s.a[0] + s.ux * t), py - (s.a[1] + s.uy * t));
        if (d <= r) {
          const i = cy * GW + cx;
          grid[i] = 1;
          const dd = d + (s.pente ? 0 : 0.001);
          if (dd < segD[i]) {
            segD[i] = dd;
            segOf[i] = si;
          }
        }
      }
  }
}
function segAt(x, y) {
  const cx = Math.floor(x / CELL),
    cy = Math.floor(y / CELL);
  if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) return null;
  const i = segOf[cy * GW + cx];
  return i >= 0 ? SEGS[i] : null;
}
function free(x, y) {
  const cx = Math.floor(x / CELL),
    cy = Math.floor(y / CELL);
  return cx >= 0 && cy >= 0 && cx < GW && cy < GH && grid[cy * GW + cx] === 1;
}
function resample(pts, step = 1) {
  const o = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i],
      [x1, y1] = pts[i + 1];
    const L = Math.hypot(x1 - x0, y1 - y0),
      n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      o.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
    }
  }
  o.push(pts[pts.length - 1].slice());
  return o;
}
function smooth(pts, R) {
  if (pts.length < 3) return pts.map(p => p.slice());
  const o = [pts[0].slice()];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i],
      a = pts[i - 1],
      b = pts[i + 1];
    let d1 = [p[0] - a[0], p[1] - a[1]],
      d2 = [b[0] - p[0], b[1] - p[1]];
    const l1 = Math.hypot(...d1),
      l2 = Math.hypot(...d2);
    d1 = [d1[0] / l1, d1[1] / l1];
    d2 = [d2[0] / l2, d2[1] / l2];
    const th = Math.acos(clamp(d1[0] * d2[0] + d1[1] * d2[1], -1, 1));
    if (th < 0.02) {
      o.push(p.slice());
      continue;
    }
    let r = R,
      t = r * Math.tan(th / 2);
    const tm = Math.min(l1, l2) * 0.45;
    if (t > tm) {
      t = tm;
      r = t / Math.tan(th / 2);
    }
    const s = [p[0] - d1[0] * t, p[1] - d1[1] * t];
    const cr = d1[0] * d2[1] - d1[1] * d2[0];
    const k = (cr > 0 ? 1 : -1) / r;
    let h = Math.atan2(d1[1], d1[0]);
    const len = r * th,
      n = Math.max(2, Math.ceil(len / 1));
    let x = s[0],
      y = s[1];
    o.push([x, y]);
    for (let j = 0; j < n; j++) {
      h += (k * len) / n;
      x += (Math.cos(h) * len) / n;
      y += (Math.sin(h) * len) / n;
      o.push([x, y]);
    }
  }
  o.push(pts[pts.length - 1].slice());
  return o;
}
function balloon(A, u, R = 12, phi = 60 * DEG) {
  let x = A[0],
    y = A[1],
    h = Math.atan2(u[1], u[0]);
  const pts = [[x, y]];
  let far = 0;
  const arc = (k, ang) => {
    const len = ang / Math.abs(k),
      n = Math.ceil(len / 1),
      ds = len / n;
    for (let i = 0; i < n; i++) {
      h += k * ds;
      x += Math.cos(h) * ds;
      y += Math.sin(h) * ds;
      pts.push([x, y]);
    }
  };
  arc(-1 / R, phi);
  const s2 = pts.length;
  arc(1 / R, Math.PI + 2 * phi);
  far = Math.round((s2 + pts.length) / 2);
  arc(-1 / R, phi);
  const l = pts[pts.length - 1];
  if (Math.hypot(l[0] - A[0], l[1] - A[1]) < 0.3) pts.pop();
  pts.push([A[0], A[1]]);
  return { pts, far };
}
function edgePts(a, b) {
  if (EDGES[a + '-' + b]) return EDGES[a + '-' + b].map(p => p.slice());
  if (EDGES[b + '-' + a])
    return EDGES[b + '-' + a]
      .slice()
      .reverse()
      .map(p => p.slice());
  return null;
}
function routePts(nodes) {
  let o = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const e = edgePts(nodes[i], nodes[i + 1]);
    if (o.length) e.shift();
    o = o.concat(e);
  }
  return o;
}
function bfs(a, b) {
  const prev = { [a]: null },
    q = [a];
  while (q.length) {
    const n = q.shift();
    if (n === b) break;
    for (const m of ADJ[n] || [])
      if (!(m in prev)) {
        prev[m] = n;
        q.push(m);
      }
  }
  if (!(b in prev)) return null;
  const r = [];
  for (let n = b; n; n = prev[n]) r.unshift(n);
  return r;
}
function termU(t) {
  const A = N[t],
    p = TERM[t].pre;
  const L = Math.hypot(A[0] - p[0], A[1] - p[1]);
  return [(A[0] - p[0]) / L, (A[1] - p[1]) / L];
}
function buildPath(nodes, stop) {
  const raw = routePts(nodes);
  const end = nodes[nodes.length - 1];
  let pts = resample(smooth(raw, 20), 1);
  let stopIdx = -1;
  if (TERM[end]) {
    const bl = balloon(N[end], termU(end));
    const base = pts.length - 1;
    pts = pts.concat(bl.pts.slice(1));
    stopIdx = stop ? base + bl.far - 0 : -1;
  }
  const path = [];
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    path.push({ x: pts[i][0], y: pts[i][1], s, p: 0 });
  }
  return { path, stopIdx };
}
/* construction des galeries */
for (const k in EDGES) {
  if (k === 'E-PUA') {
    const e = EDGES[k];
    addSeg(e[0], e[1], P.galerie_largeur_m, -P.rampe_pct);
    addSeg(e[1], e[2], P.galerie_largeur_m, 0);
  } else addPoly(EDGES[k], P.galerie_largeur_m, 0);
}
const ALLR = [
  ['C3A', 'J1', 'J2', 'PVA'],
  ['C3A', 'J1', 'J2', 'J3', 'STA'],
  ['C3A', 'J1', 'J2', 'J3', 'E', 'PUA'],
  ['PVA', 'J2', 'J3', 'STA'],
  ['PVA', 'J2', 'J3', 'E', 'PUA'],
  ['STA', 'J3', 'E', 'PUA'],
  ['W', 'J1', 'C3A'],
  ['W', 'J1', 'J2'],
];
for (const r of ALLR) addPoly(resample(smooth(routePts(r), 20), 2), 6.5, 0);
for (const t in TERM) addPoly(balloon(N[t], termU(t)).pts, 8.5, 0);
addPoly(
  [
    [120, 285],
    [124, 296],
  ],
  3.2,
);
addPoly(
  [
    [420, 152],
    [414, 142],
  ],
  3.2,
);
/* galeries secondaires : chantiers, poudrière, atelier, sous-station */
const XC = [
  {
    n: 'Chantier 500-1',
    c: 'CH1',
    pts: [
      [262, 226],
      [250, 185],
    ],
    w: 4.5,
  },
  {
    n: 'Chantier 500-2',
    c: 'CH2',
    pts: [
      [455, 134],
      [470, 166],
    ],
    w: 4.5,
  },
  {
    n: 'Chantier 500-3',
    c: 'CH3',
    pts: [
      [380, 250],
      [352, 279],
    ],
    w: 4.5,
  },
  {
    n: 'Poudrière',
    c: 'PD',
    pts: [
      [152, 130],
      [176, 121],
    ],
    w: 3.5,
  },
  {
    n: 'Atelier mécanique',
    c: 'AT',
    pts: [
      [78, 303],
      [86, 324],
    ],
    w: 8,
  },
  {
    n: 'Sous-station électrique',
    c: 'SS',
    pts: [
      [520, 105],
      [515, 90],
    ],
    w: 4,
  },
];
for (const x of XC) addPoly(x.pts, x.w, 0);
raster();
const FIXES = [{ id: 'F1', type: 'foreuse', x: 251, y: 191 }];
/* éclairage, gaine de ventilation, balises réfléchissantes, panneaux */
function noiseGrid(nx, ny, wrap) {
  const g = new Float32Array(nx * ny);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (x, y) => {
    const x0 = Math.floor(x),
      y0 = Math.floor(y),
      fx = x - x0,
      fy = y - y0,
      sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy);
    const ix = a => (wrap ? ((a % nx) + nx) % nx : clamp(a, 0, nx - 1)),
      iy = b => clamp(b, 0, ny - 1),
      v = (a, b) => g[iy(b) * nx + ix(a)];
    return (
      (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) +
      (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy
    );
  };
}
const LM = new Float32Array(GW * GH),
  LUM = [],
  DUCTS = [],
  DELI = [];
{
  const lignes = [];
  for (const k in EDGES) lignes.push({ pts: EDGES[k], w: P.galerie_largeur_m });
  for (const x of XC) lignes.push({ pts: x.pts, w: x.w });
  for (const t in TERM) lignes.push({ pts: balloon(N[t], termU(t)).pts, w: 8.5, loop: true });
  for (const L of lignes) {
    const pts = resample(L.pts, 1);
    let a = 9,
      m = 5;
    const duct = [];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1],
        [x1, y1] = pts[i];
      const l = Math.hypot(x1 - x0, y1 - y0) || 1,
        ux = (x1 - x0) / l,
        uy = (y1 - y0) / l,
        nx = -uy,
        ny = ux;
      a += l;
      m += l;
      if (a >= 18) {
        a = 0;
        LUM.push({ x: x1, y: y1 });
      }
      if (!L.loop) {
        duct.push([x1 - nx * 1.3, y1 - ny * 1.3]);
        if (m >= 12) {
          m = 0;
          for (const sd of [-1, 1]) {
            const r = castRay(x1, y1, Math.atan2(ny * sd, nx * sd), 6);
            if (!r.none) DELI.push({ x: x1 + nx * sd * (r.d - 0.06), y: y1 + ny * sd * (r.d - 0.06) });
          }
        }
      }
    }
    if (duct.length > 1) DUCTS.push(duct);
  }
  for (const l of LUM) {
    const R = Math.round(10 / CELL),
      c0 = Math.floor(l.x / CELL),
      r0 = Math.floor(l.y / CELL);
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const x = c0 + dx,
          y = r0 + dy;
        if (x < 0 || y < 0 || x >= GW || y >= GH) continue;
        const d2 = (dx * dx + dy * dy) * CELL * CELL,
          i = y * GW + x;
        LM[i] = Math.min(1.1, LM[i] + Math.exp(-d2 / 40));
      }
  }
}
const SIGNS = [
  { x: 141, y: 112, t: 'C3 · CHARGEMENT', c: '#1F6F43' },
  { x: 343, y: 214, t: 'CONCASSEUR', c: '#1F4F8F' },
  { x: 487, y: 137, t: 'STATION CARBURANT', c: '#1F4F8F' },
  { x: 567, y: 84, t: 'RAMPE 10 % · PUITS', c: '#8A5A00' },
  { x: 117, y: 288, t: 'REFUGE R1', c: '#1F6F43' },
  { x: 418, y: 154, t: 'REFUGE R2', c: '#1F6F43' },
  { x: 262, y: 221, t: 'CHANTIER 500-1', c: '#4A5058' },
  { x: 457, y: 138, t: 'CHANTIER 500-2', c: '#4A5058' },
  { x: 376, y: 248, t: 'CHANTIER 500-3', c: '#4A5058' },
  { x: 212, y: 245, t: '20', spd: 1 },
  { x: 300, y: 212, t: '20', spd: 1 },
  { x: 470, y: 125, t: '20', spd: 1 },
  { x: 180, y: 192, t: '20', spd: 1 },
];
for (const g of SIGNS) {
  const sg = segAt(g.x, g.y);
  if (!sg) continue;
  let t = clamp((g.x - sg.a[0]) * sg.ux + (g.y - sg.a[1]) * sg.uy, 0, sg.L);
  const cx = sg.a[0] + sg.ux * t,
    cy = sg.a[1] + sg.uy * t,
    nx = -sg.uy,
    ny = sg.ux;
  for (const sd of [1, -1]) {
    const r = castRay(cx, cy, Math.atan2(ny * sd, nx * sd), 6);
    if (!r.none) {
      g.x = cx + nx * sd * (r.d - 0.1);
      g.y = cy + ny * sd * (r.d - 0.1);
      break;
    }
  }
}
/* texture de paroi : béton projeté, roche, grillage, boulons d'ancrage */
const TEXW = 512,
  TEXH = 288,
  TEX = document.createElement('canvas');
TEX.width = TEXW;
TEX.height = TEXH;
{
  const c = TEX.getContext('2d'),
    im = c.createImageData(TEXW, TEXH),
    D = im.data;
  const n1 = noiseGrid(6, 5, true),
    n2 = noiseGrid(16, 12, true),
    n3 = noiseGrid(48, 30, true),
    n4 = noiseGrid(128, 72, true);
  for (let y = 0; y < TEXH; y++)
    for (let x = 0; x < TEXW; x++) {
      const a = n1(x / 85.33, y / 72),
        c2 = n2(x / 32, y / 24),
        c3 = n3(x / 10.67, y / 9.6),
        t = 0.4 * a + 0.3 * c2 + 0.2 * c3 + 0.1 * n4(x / 4, y / 4);
      const m = clamp((a - 0.35) / 0.35, 0, 1) * 0.8;
      let r = 122 * (1 - m) + 106 * m,
        g = 120 * (1 - m) + 98 * m,
        b = 114 * (1 - m) + 86 * m,
        k = 0.8 + 0.36 * t;
      if (Math.abs(c3 - 0.5) < 0.01 && m > 0.5) k *= 0.78;
      const bx = x % 154,
        by = y % 77;
      if (y < 250) {
        const d = Math.hypot(bx - 77, by - 38);
        if (d < 7) k *= d < 2.2 ? 1.25 : 0.72;
      }
      if (y >= 262) k *= 0.75 + (0.25 * (TEXH - y)) / 26;
      const o = (y * TEXW + x) * 4;
      D[o] = clamp(r * k, 0, 255);
      D[o + 1] = clamp(g * k, 0, 255);
      D[o + 2] = clamp(b * k, 0, 255);
      D[o + 3] = 255;
    }
  c.putImageData(im, 0, 0);
}
/* pente le long des chemins : rampe E→PUA descend de 10 % */
function penteAt(x, y, hx, hy) {
  const s = segAt(x, y);
  if (!s || !s.pente) return 0;
  return (s.pente / 100) * (hx * s.ux + hy * s.uy);
}
/* Lancer de rayon dans la grille d’occupation (utilisé par la carte, le LiDAR et les caméras) */
function castRay(x, y, a, maxD) {
  const dx = Math.cos(a),
    dy = Math.sin(a);
  let cx = Math.floor(x / CELL),
    cy = Math.floor(y / CELL);
  const sx = dx > 0 ? 1 : -1,
    sy = dy > 0 ? 1 : -1;
  const tdx = Math.abs(dx) < 1e-9 ? Infinity : Math.abs(CELL / dx),
    tdy = Math.abs(dy) < 1e-9 ? Infinity : Math.abs(CELL / dy);
  let tmx = Math.abs(dx) < 1e-9 ? Infinity : dx > 0 ? ((cx + 1) * CELL - x) / dx : (x - cx * CELL) / -dx,
    tmy = Math.abs(dy) < 1e-9 ? Infinity : dy > 0 ? ((cy + 1) * CELL - y) / dy : (y - cy * CELL) / -dy;
  let t = 0,
    side = 0;
  while (t < maxD) {
    if (tmx < tmy) {
      t = tmx;
      tmx += tdx;
      cx += sx;
      side = 0;
    } else {
      t = tmy;
      tmy += tdy;
      cy += sy;
      side = 1;
    }
    if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) return { d: t, cell: -1, side };
    const i = cy * GW + cx;
    if (!grid[i]) return { d: t, cell: i, side };
  }
  return { d: maxD, cell: -1, side, none: true };
}
