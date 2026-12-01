/*
 * TH-01 · 11-ecran1-vue-dessus.js
 * Écran 1 : vue de dessus au centre de la croix (carte locale, champs des caméras, détections).
 */
/* ---------- Écran 1 : vue de dessus (carte locale + détections, avant en haut) ---------- */
function dessus(cv) {
  const dpr = fitCanvas(cv),
    ctx = cv.getContext('2d'),
    W = cv.width,
    H = cv.height,
    T = S.tr,
    c = Math.cos(T.yaw),
    s = Math.sin(T.yaw);
  const k = Math.max(3 * dpr, Math.min((H * 0.72) / 22, W / 30)),
    cx = W / 2,
    cy = H * 0.74;
  const st = Math.max(2, Math.round(3 * dpr)),
    gw = Math.ceil(W / st),
    gh = Math.ceil(H / st);
  if (!dessus.im || dessus.im.width !== gw || dessus.im.height !== gh) {
    dessus.c = document.createElement('canvas');
    dessus.c.width = gw;
    dessus.c.height = gh;
    dessus.im = dessus.c.getContext('2d').createImageData(gw, gh);
  }
  const d = dessus.im.data;
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const lat = (i * st + st / 2 - cx) / k,
        al = (cy - j * st - st / 2) / k,
        x = T.x + c * al - s * lat,
        y = T.y + s * al + c * lat,
        o = (j * gw + i) * 4;
      if (free(x, y)) {
        const l = LM[Math.floor(y / CELL) * GW + Math.floor(x / CELL)] || 0,
          v = 40 + Math.min(1.1, l) * 42;
        d[o] = v;
        d[o + 1] = v * 0.97;
        d[o + 2] = v * 0.92;
      } else {
        d[o] = 14;
        d[o + 1] = 16;
        d[o + 2] = 19;
      }
      d[o + 3] = 255;
    }
  dessus.c.getContext('2d').putImageData(dessus.im, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(dessus.c, 0, 0, gw * st, gh * st);
  const P2 = (al, lat) => [cx + lat * k, cy - al * k],
    W2 = (x, y) => {
      const dx = x - T.x,
        dy = y - T.y;
      return P2(dx * c + dy * s, -dx * s + dy * c);
    };
  ctx.save();
  ctx.lineJoin = 'round';
  // champs des quatre caméras
  const fz = Math.round(11 * dpr);
  ctx.font = '700 ' + fz + 'px Inter';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const id of ['avant', 'arriere', 'gauche', 'droite']) {
    const C = CAMS[id],
      o = P2(C.dx, C.dy),
      th = Math.atan2(-Math.cos(C.off), Math.sin(C.off)),
      h = (C.fov * DEG) / 2,
      R = (id === 'avant' ? 11 : 7.5) * k,
      ko = !S.power || (id === 'avant' && S.scen.camera);
    const g = ctx.createRadialGradient(o[0], o[1], 0, o[0], o[1], R);
    g.addColorStop(0, ko ? 'rgba(229,72,77,.32)' : 'rgba(142,193,255,.30)');
    g.addColorStop(1, ko ? 'rgba(229,72,77,0)' : 'rgba(142,193,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(o[0], o[1]);
    ctx.arc(o[0], o[1], R, th - h, th + h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ko ? '#FF8A8D' : '#BFDAFF';
    const t = [o[0] + Math.cos(th) * R * 0.78, o[1] + Math.sin(th) * R * 0.78];
    ctx.fillText(C.n.replace('Vue ', '').toUpperCase(), t[0], t[1]);
  }
  // couloir et zone d'arrêt
  const f0 = CAMS.avant.dx;
  ctx.setLineDash([6 * dpr, 5 * dpr]);
  ctx.strokeStyle = 'rgba(232,235,239,.55)';
  ctx.lineWidth = 1.5 * dpr;
  for (const l of [-1.6, 1.6]) {
    const a = P2(f0, l),
      b = P2(f0 + P.zone_arret_m, l);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  {
    const a = P2(f0 + P.zone_arret_m, -2.2),
      b = P2(f0 + P.zone_arret_m, 2.2);
    ctx.fillStyle = '#8EC1FF';
    ctx.textAlign = 'left';
    if (a[1] > 6 * dpr) {
      ctx.strokeStyle = '#5AA2FF';
      ctx.lineWidth = 2.5 * dpr;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      ctx.fillText('zone ' + P.zone_arret_m + ' m', b[0] + 5 * dpr, b[1]);
    } else ctx.fillText('↑ zone ' + P.zone_arret_m + ' m', b[0] + 5 * dpr, fz);
  }
  // camion articulé
  const pv = 0.9,
    ra = yawAr(T) - T.yaw,
    ua = [Math.cos(ra), Math.sin(ra)],
    na = [-ua[1], ua[0]];
  const poly = (pts, fill, stroke) => {
    ctx.beginPath();
    pts.forEach((q, i) => {
      const p = P2(q[0], q[1]);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2 * dpr;
    ctx.stroke();
  };
  const rear = (t, w) => [pv + ua[0] * t + na[0] * w, ua[1] * t + na[1] * w];
  poly([rear(0.3, -1.565), rear(0.3, 1.565), rear(-6.6, 1.565), rear(-6.6, -1.565)], '#B88A00', '#1A1205');
  poly(
    [
      [pv - 0.3, -1.45],
      [pv - 0.3, 1.45],
      [pv + 3.85, 1.45],
      [pv + 3.85, -1.45],
    ],
    '#D9A400',
    '#1A1205',
  );
  poly(
    [
      [pv + 0.15, -1.4],
      [pv + 0.15, -0.1],
      [pv + 1.65, -0.1],
      [pv + 1.65, -1.4],
    ],
    '#2A2F35',
    '#1A1205',
  );
  {
    const r = rear(-3.2, 0),
      q = P2(r[0], r[1]);
    ctx.fillStyle = '#1A1205';
    ctx.textAlign = 'center';
    ctx.fillText('TH-01', q[0], q[1]);
  }
  // détections
  for (const e of S.det) {
    const p = W2(e.x, e.y),
      crit = e.inC && e.dist < P.zone_arret_m,
      col = crit ? '#E5484D' : '#F5A524';
    ctx.fillStyle = col;
    ctx.strokeStyle = '#0F1215';
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath();
    ctx.arc(p[0], p[1], (e.type === 'personne' ? 5 : 7) * dpr, 0, 7);
    ctx.fill();
    ctx.stroke();
    const t = etiq(e) + ' · ' + fmt(e.dist) + ' m';
    ctx.font = '700 ' + fz + 'px Inter';
    ctx.textAlign = 'left';
    const w = ctx.measureText(t).width + 10 * dpr;
    ctx.fillStyle = 'rgba(10,12,15,.8)';
    ctx.fillRect(p[0] + 9 * dpr, p[1] - fz * 0.8, w, fz * 1.6);
    ctx.fillStyle = col;
    ctx.fillText(t, p[0] + 14 * dpr, p[1]);
  }
  // échelle
  {
    const x0 = 12 * dpr,
      y0 = H - 12 * dpr,
      L = 10 * k;
    ctx.strokeStyle = '#E8EBEF';
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 5 * dpr);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0 + L, y0);
    ctx.lineTo(x0 + L, y0 - 5 * dpr);
    ctx.stroke();
    ctx.fillStyle = '#E8EBEF';
    ctx.textAlign = 'center';
    ctx.fillText('10 m', x0 + L / 2, y0 - 9 * dpr);
  }
  ctx.restore();
}
