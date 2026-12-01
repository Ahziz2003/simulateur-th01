/*
 * TH-01 · 09-cameras-2d.js
 * Rendu des caméras en 2D par lancer de rayons (repli si WebGL est indisponible).
 */
/* ---------- Rendu : caméras (lancer de rayons dans la grille) ---------- */

const CAMS = {
  avant: { n: 'Vue avant', k: '5', off: 0, fov: 90, h: 2.9, dx: 5.2, dy: 0 },
  arriere: { n: 'Vue arrière', k: '6', off: Math.PI, fov: 120, h: 2.3, dx: -5.2, dy: 0 },
  gauche: { n: 'Vue gauche', k: '7', off: -Math.PI / 2, fov: 120, h: 2.6, dx: 1.5, dy: -1.45 },
  droite: { n: 'Vue droite', k: '8', off: Math.PI / 2, fov: 120, h: 2.6, dx: 1.5, dy: 1.45 },
};
let camMain = 'avant',
  camZoom = null;
const zoomCam = k => {
  camZoom = camZoom === k ? null : k;
};
function poseVideo() {
  if (!isMaster || !S.poseH.length) return S.tr;
  const tt = S.t - P.latence_video_ms / 1000;
  for (let i = S.poseH.length - 1; i >= 0; i--) if (S.poseH[i].t <= tt) return S.poseH[i];
  return S.poseH[0];
}
const hash = i => ((Math.imul(i, 2654435761) >>> 0) % 997) / 997;
function renderCam2D(cv, id, over) {
  const C = CAMS[id],
    ctx = cv.getContext('2d');
  const r = cv.getBoundingClientRect();
  const W = over ? 960 : 320;
  const ra = r.width > 0 && r.height > 0 ? clamp(r.height / r.width, 0.3, 1.2) : 9 / 16;
  const H = Math.round(W * ra);
  const fz = Math.max(11, Math.round(W / 80));
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  const pz = poseVideo(),
    c = Math.cos(pz.yaw),
    s = Math.sin(pz.yaw);
  const cx = pz.x + c * C.dx - s * C.dy,
    cy = pz.y + s * C.dx + c * C.dy,
    yaw = pz.yaw + C.off,
    cyw = Math.cos(yaw),
    syw = Math.sin(yaw);
  if ((id === 'avant' && S.scen.camera) || !S.power) {
    const im = ctx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const v = rnd() * 90;
      im.data[i * 4] = v;
      im.data[i * 4 + 1] = v;
      im.data[i * 4 + 2] = v;
      im.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.font = '700 ' + Math.round(W / 22) + 'px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('PAS DE SIGNAL', W / 2, H / 2);
    ctx.textAlign = 'left';
    return;
  }
  const vf = 2 * Math.atan((Math.tan((C.fov * DEG) / 2) * 9) / 16),
    f = H / 2 / Math.tan(vf / 2),
    hc = C.h,
    Ht = P.galerie_hauteur_m,
    hor = H / 2;
  const dust = !!S.scen.poussiere,
    vis = dust ? P.visibilite_poussiere_m : P.visibilite_m,
    amb = 0.09;
  const phare =
    (id === 'avant' && S.tr.dir > 0) || (id === 'arriere' && S.tr.dir < 0)
      ? 1
      : id === 'arriere'
        ? 0.55
        : 0.35;
  const hl = d => phare * Math.exp(-d / 26) * Math.min(1.2, 3.5 / Math.max(0.5, d) + 0.55);
  const lum = (x, y, d) => {
    const gx = Math.floor(x / CELL),
      gy = Math.floor(y / CELL);
    const lm = gx >= 0 && gy >= 0 && gx < GW && gy < GH ? LM[gy * GW + gx] : 0;
    return clamp(amb + lm * 0.95 + hl(d), 0, 1.25);
  };
  const fogA = d => (dust ? 1 - Math.exp(-d / vis) : 0);
  const rgb = (col, k) =>
    'rgb(' +
    Math.round(clamp(col[0] * k, 0, 255)) +
    ',' +
    Math.round(clamp(col[1] * k, 0, 255)) +
    ',' +
    Math.round(clamp(col[2] * k, 0, 255)) +
    ')';
  for (let y = 0; y < H; y += 2) {
    let d, col, k;
    if (y >= hor) {
      d = (f * hc) / (y - hor + 1);
      col = [86, 78, 66];
      k = amb + 0.14 + hl(d);
    } else {
      d = (f * (Ht - hc)) / (hor - y + 1);
      col = [48, 46, 42];
      k = amb + 0.06 + hl(d) * 0.7;
    }
    ctx.fillStyle = rgb(col, Math.min(1, k));
    ctx.fillRect(0, y, W, 2);
    if (dust) {
      ctx.fillStyle = 'rgba(56,54,50,' + fogA(d).toFixed(3) + ')';
      ctx.fillRect(0, y, W, 2);
    }
  }
  const zb = new Float32Array(W);
  for (let i = 0; i < W; i++) {
    const a = yaw + Math.atan((i + 0.5 - W / 2) / f),
      dx = Math.cos(a),
      dy = Math.sin(a);
    const rr = castRay(cx, cy, a, 150);
    const dp = Math.max(0.05, rr.d * Math.cos(a - yaw));
    zb[i] = dp;
    const top = hor - (f * (Ht - hc)) / dp,
      bot = hor + (f * hc) / dp,
      hh = bot - top;
    if (rr.none) {
      ctx.fillStyle = '#000';
      ctx.fillRect(i, top, 1, hh);
      continue;
    }
    const hx = cx + dx * rr.d,
      hy = cy + dy * rr.d,
      u = rr.side === 0 ? hy : hx,
      tx = Math.floor(((((u % 4) + 4) % 4) / 4) * TEXW) % TEXW;
    ctx.drawImage(TEX, tx, 0, 1, TEXH, i, top, 1, hh);
    const L =
      clamp(amb + (rr.cell >= 0 ? LM[rr.cell] : 0) * 0.95 + hl(rr.d), 0, 1) *
      (rr.side ? 0.84 : 1) *
      Math.exp(-rr.d / 170);
    ctx.fillStyle = 'rgba(0,0,0,' + (1 - L).toFixed(3) + ')';
    ctx.fillRect(i, top, 1, hh + 1);
    if (dust) {
      ctx.fillStyle = 'rgba(56,54,50,' + fogA(rr.d).toFixed(3) + ')';
      ctx.fillRect(i, top, 1, hh + 1);
    }
  }
  const pr = (x, y) => {
    const rx = x - cx,
      ry = y - cy;
    return { fw: rx * cyw + ry * syw, lt: -rx * syw + ry * cyw };
  };
  const vu = (sx, fw) => {
    const k = Math.round(clamp(sx, 0, W - 1));
    return zb[k] >= fw - 0.35;
  };
  // gaine de ventilation
  ctx.lineCap = 'round';
  for (const du of DUCTS) {
    let prev = null;
    for (const q of du) {
      const o = pr(q[0], q[1]);
      if (o.fw > 5 && o.fw < 70) {
        const sx = W / 2 + (f * o.lt) / o.fw,
          sy = hor - (f * (3.95 - hc)) / o.fw;
        const cur = { sx, sy, fw: o.fw, x: q[0], y: q[1] };
        if (
          prev &&
          Math.abs(prev.sx - sx) < W &&
          (sx > -50 || prev.sx > -50) &&
          (sx < W + 50 || prev.sx < W + 50)
        ) {
          const mx = (sx + prev.sx) / 2,
            mf = Math.min(o.fw, prev.fw);
          if (vu(mx, mf)) {
            const k = lum(q[0], q[1], mf) * 0.95;
            const lw = clamp((f * 0.6) / ((o.fw + prev.fw) / 2), 1, H * 0.06);
            ctx.strokeStyle = rgb([170, 128, 30], k);
            ctx.lineWidth = lw;
            ctx.beginPath();
            ctx.moveTo(prev.sx, prev.sy);
            ctx.lineTo(sx, sy);
            ctx.stroke();
            if (lw > 3) {
              ctx.strokeStyle = rgb([236, 186, 70], k);
              ctx.lineWidth = lw * 0.4;
              ctx.beginPath();
              ctx.moveTo(prev.sx, prev.sy - lw * 0.18);
              ctx.lineTo(sx, sy - lw * 0.18);
              ctx.stroke();
            }
          }
        }
        prev = cur;
      } else prev = null;
    }
  }
  // éléments : lampes, balises, panneaux, travailleurs et engins
  const it = [];
  const add = (x, y, kind, o) => {
    const p = pr(x, y);
    if (p.fw < 0.6 || p.fw > 90) return;
    const sx = W / 2 + (f * p.lt) / p.fw;
    if (sx < -120 || sx > W + 120) return;
    it.push({ kind, x, y, fw: p.fw, sx, o });
  };
  for (const l of LUM) add(l.x, l.y, 'lampe');
  for (const d of DELI) add(d.x, d.y, 'balise');
  for (const g of SIGNS) add(g.x, g.y, 'panneau', g);
  for (const o of objets()) add(o.x, o.y, 'objet', o);
  it.sort((a, b) => b.fw - a.fw);
  const boxes = [];
  for (const q of it) {
    const { fw, sx } = q,
      yb = hor + (f * hc) / fw,
      K = lum(q.x, q.y, fw);
    if (q.kind === 'lampe') {
      const yl = hor - (f * (Ht - 0.12 - hc)) / fw;
      if (vu(sx, fw)) {
        const rg = (f * 1.4) / fw;
        const g = ctx.createRadialGradient(sx, yl, 0, sx, yl, rg);
        g.addColorStop(0, 'rgba(255,240,200,.55)');
        g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = g;
        ctx.fillRect(sx - rg, yl - rg, rg * 2, rg * 2);
        ctx.fillStyle = '#FFF6DC';
        ctx.fillRect(sx - (f * 0.3) / fw, yl - (f * 0.05) / fw, (f * 0.6) / fw, Math.max(1, (f * 0.1) / fw));
        if (yb < H + 40) {
          const rx = (f * 2.8) / fw,
            ry = Math.max(1, Math.min(rx, (f * hc * 2.8) / (fw * fw)));
          ctx.save();
          ctx.translate(sx, yb);
          ctx.scale(1, ry / rx);
          const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
          g2.addColorStop(0, 'rgba(255,225,160,.22)');
          g2.addColorStop(1, 'rgba(255,225,160,0)');
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, 7);
          ctx.fill();
          ctx.restore();
        }
      }
      continue;
    }
    if (!vu(sx, fw)) continue;
    if (q.kind === 'balise') {
      const k = Math.min(1.3, 0.15 + hl(fw) * 3 + K * 0.4);
      const w = Math.max(1, (f * 0.11) / fw),
        h = Math.max(2, (f * 0.32) / fw),
        y0 = hor - (f * (1.25 - hc)) / fw;
      ctx.fillStyle = rgb([255, 176, 48], k);
      ctx.fillRect(sx - w / 2, y0, w, h);
      continue;
    }
    if (q.kind === 'panneau') {
      const g = q.o,
        k = Math.max(0.4, K);
      if (g.spd) {
        const rad = (f * 0.42) / fw,
          y0 = hor - (f * (2.7 - hc)) / fw;
        if (rad < 1.5) continue;
        ctx.fillStyle = rgb([235, 235, 230], k);
        ctx.beginPath();
        ctx.arc(sx, y0, rad, 0, 7);
        ctx.fill();
        ctx.lineWidth = Math.max(1, rad * 0.22);
        ctx.strokeStyle = rgb([200, 40, 40], k);
        ctx.stroke();
        if (rad > 6) {
          ctx.fillStyle = rgb([20, 20, 20], k);
          ctx.font = '700 ' + Math.round(rad * 0.9) + 'px Inter';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(g.t, sx, y0 + 1);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
        }
      } else {
        const bw = (f * 2.3) / fw,
          bh = (f * 0.62) / fw,
          y0 = hor - (f * (3.15 - hc)) / fw;
        if (bh < 2) continue;
        const c0 = g.c.match(/\w\w/g).map(h => parseInt(h, 16));
        ctx.fillStyle = rgb(c0, k * 1.4);
        ctx.fillRect(sx - bw / 2, y0, bw, bh);
        ctx.strokeStyle = rgb([230, 230, 225], k);
        ctx.lineWidth = Math.max(1, bh * 0.06);
        ctx.strokeRect(sx - bw / 2, y0, bw, bh);
        if (bh > 9) {
          ctx.fillStyle = rgb([245, 245, 240], Math.max(0.6, k));
          ctx.font = '700 ' + Math.round(bh * 0.42) + 'px Inter';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(g.t, sx, y0 + bh / 2 + 1, bw * 0.92);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
        }
      }
      continue;
    }
    const o = q.o,
      k = K;
    if (o.type === 'personne') {
      const h = (f * 1.75) / fw,
        w = (f * 0.55) / fw,
        rf = Math.min(1.4, k + hl(fw) * 2.2);
      ctx.fillStyle = rgb([58, 68, 82], k);
      ctx.fillRect(sx - w / 2, yb - h * 0.88, w, h * 0.88);
      ctx.fillStyle = rgb([236, 200, 60], Math.min(1.2, k * 1.5));
      ctx.fillRect(sx - w / 2, yb - h * 0.72, w, h * 0.2);
      ctx.fillStyle = rgb([240, 240, 235], rf);
      ctx.fillRect(sx - w / 2, yb - h * 0.64, w, Math.max(1, h * 0.035));
      ctx.fillRect(sx - w / 2, yb - h * 0.3, w, Math.max(1, h * 0.03));
      ctx.beginPath();
      ctx.arc(sx, yb - h * 0.93, w * 0.33, 0, 7);
      ctx.fillStyle = rgb([245, 245, 240], k);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,250,215,.95)';
      ctx.beginPath();
      ctx.arc(sx, yb - h * 0.95, Math.max(1, w * 0.09), 0, 7);
      ctx.fill();
    } else if (o.type === 'foreuse') {
      const h = (f * 2.6) / fw,
        w = (f * 2.5) / fw;
      ctx.fillStyle = rgb([196, 82, 40], k);
      ctx.fillRect(sx - w / 2, yb - h * 0.62, w, h * 0.62);
      ctx.fillStyle = rgb([40, 40, 40], k);
      ctx.fillRect(sx - w * 0.35, yb - h * 0.95, w * 0.7, h * 0.33);
      ctx.strokeStyle = rgb([150, 150, 150], k);
      ctx.lineWidth = Math.max(1, w * 0.06);
      ctx.beginPath();
      ctx.moveTo(sx, yb - h * 0.6);
      ctx.lineTo(sx + w * 0.9, yb - h * 1.05);
      ctx.stroke();
    } else {
      const ch = o.type === 'chargeuse',
        h = (f * (ch ? 2.4 : 1.0)) / fw,
        w = (f * (ch ? 2.8 : 1.2)) / fw;
      ctx.fillStyle = rgb(ch ? [214, 164, 32] : [200, 120, 40], k);
      ctx.fillRect(sx - w / 2, yb - h, w, h);
      ctx.fillStyle = rgb([28, 28, 28], k);
      ctx.fillRect(sx - w * 0.3, yb - h * 0.85, w * 0.6, h * 0.3);
      if (ch) {
        ctx.fillStyle = 'rgba(255,246,210,' + Math.min(1, 0.4 + k) + ')';
        ctx.fillRect(sx - w * 0.42, yb - h * 0.42, w * 0.12, h * 0.1);
        ctx.fillRect(sx + w * 0.3, yb - h * 0.42, w * 0.12, h * 0.1);
      }
    }
    boxes.push({ o, sx, yb, sc: f / fw });
  }
  if (id === 'avant' && over) {
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(232,235,239,.75)';
    ctx.lineWidth = Math.max(2, W / 480);
    const P2 = (lt, d) => [W / 2 + (f * lt) / d, hor + (f * hc) / d];
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      const a = P2(sgn * 1.6, 3),
        b = P2(sgn * 1.6, 32);
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.font = '700 ' + fz + 'px Inter';
    ctx.fillStyle = '#E8EBEF';
    for (const d of [10, 15]) {
      const a = P2(1.6, d);
      ctx.fillRect(a[0] - 1, a[1] - 1, fz, 3);
      ctx.fillText(d + ' m', a[0] + fz * 1.4, a[1] + fz * 0.35);
    }
    const z1 = P2(-1.9, P.zone_arret_m),
      z2 = P2(1.9, P.zone_arret_m);
    ctx.strokeStyle = '#5AA2FF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(...z1);
    ctx.lineTo(...z2);
    ctx.stroke();
    ctx.fillStyle = '#8EC1FF';
    ctx.fillText('zone ' + P.zone_arret_m + ' m', z2[0] + fz * 0.5, z2[1] + fz * 0.35);
    for (const q of boxes) {
      const e = S.det.find(d => d.id === q.o.id);
      if (!e) continue;
      const { sx, yb, sc } = q;
      const pe = q.o.type === 'personne';
      const h = (pe ? 1.9 : 2.8) * sc,
        w = (pe ? 1.0 : 3.2) * sc;
      const crit = e.inC && e.dist < P.zone_arret_m;
      ctx.strokeStyle = crit ? '#E5484D' : '#F5A524';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 5]);
      ctx.strokeRect(sx - w / 2, yb - h, w, h);
      ctx.setLineDash([]);
      const t = etiq(e) + ' · ' + fmt(e.dist) + ' m';
      ctx.font = '700 ' + fz + 'px Inter';
      const tw = ctx.measureText(t).width + fz;
      ctx.fillStyle = crit ? '#E5484D' : '#F5A524';
      ctx.fillRect(sx - w / 2, yb - h - fz * 1.8, tw, fz * 1.6);
      ctx.fillStyle = crit ? '#fff' : '#1A1205';
      ctx.fillText(t, sx - w / 2 + fz * 0.5, yb - h - fz * 0.55);
    }
    ctx.restore();
  }
}
function renderLidar(cv) {
  const dpr = fitCanvas(cv),
    ctx = cv.getContext('2d'),
    W = cv.width,
    H = cv.height,
    T = S.tr;
  const R = Math.min(W, H) / 2 - 14 * dpr,
    sc = R / 30,
    cx = W / 2,
    cy = H / 2;
  ctx.fillStyle = '#0F1215';
  ctx.fillRect(0, 0, W, H);
  ctx.font = 11 * dpr + 'px Inter';
  for (const r of [10, 20, 30]) {
    ctx.strokeStyle = '#3A424C';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * sc, 0, 7);
    ctx.stroke();
    ctx.fillStyle = '#A3ACB7';
    ctx.fillText(r + ' m', cx + r * sc * 0.7 + 4, cy - r * sc * 0.7);
  }
  ctx.strokeStyle = '#F5A524';
  ctx.lineWidth = 2 * dpr;
  ctx.setLineDash([10, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, P.zone_arret_m * sc, 0, 7);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  if (S.scen.lidar || !S.power) {
    ctx.fillStyle = '#FF8A8D';
    ctx.font = '700 ' + 16 * dpr + 'px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('LiDAR hors service', cx, cy + R * 0.55);
    ctx.textAlign = 'left';
  } else {
    const rng = Math.min(30, lidarPortee());
    ctx.fillStyle = 'rgba(160,175,190,.9)';
    for (let k = 0; k < 360; k += 1.5) {
      const a = T.yaw + k * DEG;
      const r = castRay(T.x, T.y, a, rng);
      if (r.none) continue;
      const lx = Math.cos(k * DEG) * r.d,
        ly = Math.sin(k * DEG) * r.d;
      ctx.fillRect(cx + ly * sc - 1.5 * dpr, cy - lx * sc - 1.5 * dpr, 3 * dpr, 3 * dpr);
    }
    if (S.scen.poussiere) {
      ctx.fillStyle = 'rgba(160,175,190,.5)';
      for (let k = 0; k < 50; k++) {
        const a = rnd() * 7,
          d = 2 + rnd() * 10;
        ctx.fillRect(cx + Math.cos(a) * d * sc, cy + Math.sin(a) * d * sc, 2 * dpr, 2 * dpr);
      }
    }
    for (const e of S.det) {
      const rx = e.x - T.x,
        ry = e.y - T.y,
        f = rx * Math.cos(T.yaw) + ry * Math.sin(T.yaw),
        l = -rx * Math.sin(T.yaw) + ry * Math.cos(T.yaw);
      if (Math.hypot(f, l) > 31) continue;
      ctx.fillStyle = e.type === 'personne' ? '#F5A524' : '#FFC266';
      ctx.beginPath();
      ctx.arc(cx + l * sc, cy - f * sc, 6 * dpr, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#F5A524';
      ctx.font = '700 ' + 13 * dpr + 'px Inter';
      ctx.fillText(etiq(e) + ' · ' + fmt(e.dist) + ' m', cx + l * sc + 10 * dpr, cy - f * sc - 6 * dpr);
    }
  }
  ctx.fillStyle = '#C9D0D8';
  const tl = P.longueur_m * sc,
    tw = P.largeur_m * sc;
  ctx.fillRect(cx - tw / 2, cy - tl / 2, tw, tl);
  ctx.fillStyle = '#0F1215';
  ctx.beginPath();
  ctx.moveTo(cx, cy - tl / 2 + 2);
  ctx.lineTo(cx - tw * 0.3, cy - tl / 2 + tw * 0.5);
  ctx.lineTo(cx + tw * 0.3, cy - tl / 2 + tw * 0.5);
  ctx.fill();
}
