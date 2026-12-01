/*
 * TH-01 · 08-rendu-carte.js
 * Rendu 2D de la carte (Écran 3 et simulateur).
 */
/* ---------- Rendu : carte ---------- */
const mapImg = document.createElement('canvas');
mapImg.width = GW;
mapImg.height = GH;
{
  const c = mapImg.getContext('2d'),
    im = c.createImageData(GW, GH),
    D = im.data;
  const rn = noiseGrid(Math.ceil(GW / 14) + 2, Math.ceil(GH / 14) + 2, false),
    rn2 = noiseGrid(Math.ceil(GW / 4) + 2, Math.ceil(GH / 4) + 2, false);
  for (let y = 0; y < GH; y++)
    for (let x = 0; x < GW; x++) {
      const i = y * GW + x;
      let r, g, b;
      if (grid[i]) {
        const sg = segOf[i] >= 0 ? SEGS[segOf[i]] : null,
          rel = sg ? clamp(segD[i] / (sg.w / 2), 0, 1) : 0.6,
          k = (1 - 0.4 * rel * rel) * (0.82 + 0.32 * Math.min(1, LM[i]));
        const rim =
          (x > 0 && !grid[i - 1]) ||
          (x < GW - 1 && !grid[i + 1]) ||
          (y > 0 && !grid[i - GW]) ||
          (y < GH - 1 && !grid[i + GW]);
        if (rim) {
          r = 104;
          g = 110;
          b = 118;
        } else if (sg && sg.pente) {
          const st = ((x + y) >> 2) % 3 === 0 ? 0.78 : 1;
          r = 92 * k * st;
          g = 74 * k * st;
          b = 48 * k * st;
        } else {
          r = 60 * k;
          g = 64 * k;
          b = 70 * k;
        }
      } else {
        const n = 0.65 * rn(x / 14, y / 14) + 0.35 * rn2(x / 4, y / 4);
        r = 13 + n * 12;
        g = 15 + n * 12;
        b = 18 + n * 13;
      }
      const o = i * 4;
      D[o] = r;
      D[o + 1] = g;
      D[o + 2] = b;
      D[o + 3] = 255;
    }
  c.putImageData(im, 0, 0);
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function halo(ctx, t, x, y, col, fs) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, fs * 0.3);
  ctx.strokeStyle = 'rgba(9,11,14,.92)';
  ctx.strokeText(t, x, y);
  ctx.fillStyle = col;
  ctx.fillText(t, x, y);
}
function badge(ctx, x, y, s, bg, bd, txt, fg) {
  ctx.fillStyle = bg;
  ctx.strokeStyle = bd;
  ctx.lineWidth = 1.5;
  rrect(ctx, x - s / 2, y - s / 2, s, s, s * 0.22);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = '700 ' + Math.round(s * (txt.length > 2 ? 0.42 : 0.55)) + 'px Inter,sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, x, y + 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
const ctrB = t => {
  const u = termU(t),
    A = N[t];
  return [A[0] + u[0] * 20.8, A[1] + u[1] * 20.8];
};
const SITES = [
  { p: ctrB('C3A'), c: 'C3', n: 'Point de chargement C3', bg: '#12305A', bd: '#2D6BC4', fg: '#8EC1FF' },
  { p: ctrB('PVA'), c: 'CO', n: 'Concasseur', bg: '#2A2F36', bd: '#C9D0D8', fg: '#E8EBEF' },
  { p: ctrB('STA'), c: 'CB', n: 'Station de carburant', bg: '#33260F', bd: '#C77A12', fg: '#FFC266' },
  { p: ctrB('PUA'), c: 'PU', n: 'Puits · bas de la rampe', bg: '#2A2F36', bd: '#C9D0D8', fg: '#E8EBEF' },
  ...XC.map(x => ({
    p: x.pts[1],
    c: x.c,
    n: x.n,
    bg: x.c === 'PD' ? '#4A1416' : '#20252B',
    bd: x.c === 'PD' ? '#C0353A' : '#5A636E',
    fg: x.c === 'PD' ? '#FF8A8D' : '#C9D0D8',
  })),
  {
    p: [250, 183],
    c: 'V',
    n: 'Cheminée de ventilation',
    bg: '#20252B',
    bd: '#5A636E',
    fg: '#C9D0D8',
    dx: 0,
    dy: -26,
  },
];
const SITES_OFF = {
  C3: [-8, -26],
  CO: [18, 6],
  CB: [18, 8],
  PU: [-150, -14],
  CH1: [-118, 6],
  CH2: [-118, 12],
  CH3: [-118, 10],
  PD: [14, -8],
  AT: [14, 12],
  SS: [-70, -24],
};
function drawTruck(ctx, X, Y, sc, T, col) {
  const yr = yawAr(T),
    hx = Math.cos(T.yaw),
    hy = Math.sin(T.yaw),
    rx = Math.cos(yr),
    ry = Math.sin(yr),
    px = T.x + hx * 0.9,
    py = T.y + hy * 0.9,
    k = Math.max(1, 10 / (P.longueur_m * sc));
  const part = (cx, cy, ang, L, Wd, fill) => {
    ctx.save();
    ctx.translate(X(cx), Y(cy));
    ctx.rotate(ang);
    ctx.fillStyle = fill;
    rrect(ctx, (-L * sc * k) / 2, (-Wd * sc * k) / 2, L * sc * k, Wd * sc * k, Math.min(3, 0.4 * sc * k));
    ctx.fill();
    ctx.lineWidth = Math.max(1.6, 0.3 * sc);
    ctx.strokeStyle = col;
    ctx.stroke();
    ctx.restore();
  };
  part(px - rx * 3.15 * k, py - ry * 3.15 * k, yr, 6.3, 3.13, '#D9A400');
  part(px + hx * 2.1 * k, py + hy * 2.1 * k, T.yaw, 4.2, 2.9, '#3A3F46');
  ctx.save();
  ctx.translate(X(px + hx * 4.2 * k), Y(py + hy * 4.2 * k));
  ctx.rotate(T.yaw);
  ctx.fillStyle = '#FFF4D0';
  const s2 = Math.max(2, 0.6 * sc * k);
  ctx.fillRect(-s2 / 2, -1.2 * sc * k, s2, s2);
  ctx.fillRect(-s2 / 2, 1.2 * sc * k - s2, s2, s2);
  ctx.restore();
}
function fitCanvas(cv) {
  const r = cv.getBoundingClientRect(),
    dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(10, Math.round(r.width * dpr)),
    h = Math.max(10, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  return dpr;
}
let follow = false;
function drawMap(cv, big) {
  const dpr = fitCanvas(cv),
    ctx = cv.getContext('2d'),
    W = cv.width,
    H = cv.height,
    T = S.tr;
  let sc, ox, oy;
  if (big && follow) {
    sc = 3.4 * dpr;
    ox = W / 2 - T.x * sc;
    oy = H / 2 - T.y * sc;
  } else {
    sc = Math.min(W / WM, H / HM) * 0.98;
    ox = (W - WM * sc) / 2;
    oy = (H - HM * sc) / 2;
  }
  ctx.fillStyle = '#0B0D10';
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mapImg, ox, oy, WM * sc, HM * sc);
  const X = x => ox + x * sc,
    Y = y => oy + y * sc,
    fs = Math.max(11, (follow && big ? 13 : 12) * dpr);
  ctx.save();
  ctx.strokeStyle = 'rgba(245,165,36,.45)';
  ctx.lineWidth = Math.max(1, 0.22 * sc);
  ctx.setLineDash([5 * dpr, 7 * dpr]);
  for (const k in EDGES) {
    const e = EDGES[k];
    ctx.beginPath();
    e.forEach((q, i) => (i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))));
    ctx.stroke();
  }
  ctx.restore();
  if (sc > 2.2 * dpr) {
    ctx.fillStyle = 'rgba(255,236,180,.85)';
    for (const l of LUM) {
      ctx.beginPath();
      ctx.arc(X(l.x), Y(l.y), Math.max(1.5, 0.35 * sc), 0, 7);
      ctx.fill();
    }
  }
  if (S.mis && S.mis.path) {
    ctx.strokeStyle = '#8EC1FF';
    ctx.lineWidth = Math.max(2.5, 0.7 * sc);
    ctx.setLineDash([9 * dpr, 6 * dpr]);
    ctx.beginPath();
    const p = S.mis.path;
    for (let i = S.mis.idx; i < p.length; i += 2)
      i === S.mis.idx ? ctx.moveTo(X(p[i].x), Y(p[i].y)) : ctx.lineTo(X(p[i].x), Y(p[i].y));
    ctx.stroke();
    ctx.setLineDash([]);
    const m = S.mis;
    if (m.stopIdx > 0 && !m.stopDone) {
      const q = p[m.stopIdx];
      ctx.fillStyle = '#8EC1FF';
      ctx.beginPath();
      ctx.arc(X(q.x), Y(q.y), Math.max(4, 0.9 * sc), 0, 7);
      ctx.fill();
    }
  }
  const bs = Math.max(15, Math.min(26, 3.4 * sc));
  ctx.font = '600 ' + fs + 'px Inter,sans-serif';
  for (const r of POI.refuges) {
    badge(ctx, X(r.x), Y(r.y), bs * 0.9, '#13361F', '#6EE596', r.n, '#6EE596');
  }
  for (const s of SITES) {
    const x = X(s.p[0]),
      y = Y(s.p[1]);
    badge(ctx, x, y, bs, s.bg, s.bd, s.c, s.fg);
    const o = SITES_OFF[s.c] || [s.dx || 14, s.dy || 0];
    ctx.font = '600 ' + fs + 'px Inter,sans-serif';
    halo(ctx, s.n, x + o[0] * dpr + (o[0] >= 0 ? bs / 2 : 0), y + o[1] * dpr + fs * 0.35, '#C9D0D8', fs);
  }
  for (const a of POI.antennes) {
    const on = a.n === S.ant,
      s = Math.max(6, 1.8 * sc);
    ctx.beginPath();
    ctx.moveTo(X(a.x), Y(a.y) - s);
    ctx.lineTo(X(a.x) + s, Y(a.y) + s * 0.8);
    ctx.lineTo(X(a.x) - s, Y(a.y) + s * 0.8);
    ctx.closePath();
    if (on) {
      ctx.fillStyle = '#8EC1FF';
      ctx.fill();
    } else {
      ctx.fillStyle = '#20252B';
      ctx.fill();
      ctx.strokeStyle = '#A3ACB7';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (big || on) {
      ctx.font = '600 ' + Math.round(fs * 0.85) + 'px Inter,sans-serif';
      halo(ctx, a.n, X(a.x) + s + 3, Y(a.y) + 3, on ? '#8EC1FF' : '#A3ACB7', fs);
    }
  }
  ctx.font = '700 ' + fs + 'px Inter,sans-serif';
  halo(ctx, 'Rampe 10 %', X(593), Y(80), '#E8B866', fs);
  for (const f of FIXES) {
    ctx.save();
    ctx.translate(X(f.x), Y(f.y));
    ctx.rotate(-1.86);
    ctx.strokeStyle = '#FF8A5B';
    ctx.lineWidth = 2;
    const w = Math.max(12, 8 * sc),
      h = Math.max(6, 2.4 * sc);
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
  const L = S.lhd;
  ctx.save();
  ctx.translate(X(L.x), Y(L.y));
  ctx.rotate(L.h || 0);
  ctx.fillStyle = 'rgba(255,194,102,.25)';
  ctx.strokeStyle = '#FFC266';
  ctx.lineWidth = 2;
  const lw = Math.max(14, 9 * sc),
    lh = Math.max(7, 2.8 * sc);
  ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
  ctx.strokeRect(-lw / 2, -lh / 2, lw, lh);
  ctx.restore();
  if (big) {
    ctx.font = '600 ' + fs + 'px Inter,sans-serif';
    halo(ctx, 'Chargeuse', X(L.x) + 10, Y(L.y) - 10, '#FFC266', fs);
  }
  for (const b of S.obst) {
    ctx.fillStyle = '#F5A524';
    ctx.fillRect(X(b.x) - 5, Y(b.y) - 5, 10, 10);
  }
  for (const p of S.persons) {
    const d = S.det.find(e => e.id === p.id);
    ctx.beginPath();
    ctx.arc(X(p.x), Y(p.y), Math.max(3.5, 0.7 * sc), 0, 7);
    ctx.fillStyle = d && d.inC ? '#F5A524' : '#F2F4F6';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#0B0D10';
    ctx.stroke();
  }
  if (big && follow) {
    ctx.save();
    ctx.translate(X(T.x), Y(T.y));
    ctx.strokeStyle = 'rgba(90,162,255,.6)';
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, (P.zone_arret_m + P.longueur_m / 2) * sc, 0, 7);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  drawTruck(ctx, X, Y, sc, T, S.mode === 'semi' ? '#8EC1FF' : S.mode === 'manuel' ? '#FFC266' : '#FF8A8D');
  ctx.font = '700 ' + fs + 'px Inter,sans-serif';
  halo(ctx, 'TH-01', X(T.x) + Math.max(14, 6 * sc), Y(T.y) - Math.max(10, 3 * sc), '#E8EBEF', fs);
  // échelle, nord, légende
  const m50 = 50 * sc,
    bx = W - m50 - 18 * dpr,
    by = H - 18 * dpr;
  ctx.fillStyle = '#E8EBEF';
  ctx.fillRect(bx, by, m50, 3 * dpr);
  ctx.fillRect(bx, by - 6 * dpr, 2 * dpr, 9 * dpr);
  ctx.fillRect(bx + m50 - 2 * dpr, by - 6 * dpr, 2 * dpr, 9 * dpr);
  ctx.font = '600 ' + fs + 'px Inter,sans-serif';
  halo(ctx, '50 m', bx + m50 / 2 - fs, by - 8 * dpr, '#E8EBEF', fs);
  const nx = W - 24 * dpr,
    ny = 26 * dpr;
  ctx.fillStyle = '#E8EBEF';
  ctx.beginPath();
  ctx.moveTo(nx, ny - 12 * dpr);
  ctx.lineTo(nx + 7 * dpr, ny + 6 * dpr);
  ctx.lineTo(nx, ny + 2 * dpr);
  ctx.lineTo(nx - 7 * dpr, ny + 6 * dpr);
  ctx.closePath();
  ctx.fill();
  halo(ctx, 'N', nx - fs * 0.35, ny + 22 * dpr, '#E8EBEF', fs);
  if (big && !follow && W > 620) {
    const items = [
      ['#D9A400', 'Camion TH-01', 'r'],
      ['#F2F4F6', 'Travailleur', 'c'],
      ['#FFC266', 'Engin', 'o'],
      ['#6EE596', 'Refuge', 'o'],
      ['#8EC1FF', 'Trajet de la mission', 'd'],
      ['rgba(245,165,36,.8)', 'Axe de roulage', 'd'],
      ['#E8B866', 'Rampe 10 %', 'r'],
    ];
    const lh = fs * 1.5,
      bw = fs * 12,
      bh = items.length * lh + fs,
      lx = 14 * dpr,
      ly = H - bh - 14 * dpr;
    ctx.fillStyle = 'rgba(15,18,21,.86)';
    rrect(ctx, lx, ly, bw, bh, 8 * dpr);
    ctx.fill();
    ctx.strokeStyle = '#2C333B';
    ctx.lineWidth = 1;
    ctx.stroke();
    items.forEach(([c, t, k], i) => {
      const y = ly + fs * 0.9 + i * lh,
        x = lx + fs * 0.8;
      ctx.fillStyle = c;
      ctx.strokeStyle = c;
      ctx.lineWidth = 2;
      if (k === 'r') ctx.fillRect(x, y - fs * 0.3, fs * 1.1, fs * 0.6);
      else if (k === 'c') {
        ctx.beginPath();
        ctx.arc(x + fs * 0.55, y, fs * 0.3, 0, 7);
        ctx.fill();
      } else if (k === 'o') ctx.strokeRect(x, y - fs * 0.3, fs * 1.1, fs * 0.6);
      else {
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + fs * 1.1, y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#C9D0D8';
      ctx.font = '500 ' + Math.round(fs * 0.92) + 'px Inter,sans-serif';
      ctx.fillText(t, x + fs * 1.6, y + fs * 0.32);
    });
  }
}
