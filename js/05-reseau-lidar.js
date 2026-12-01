/*
 * TH-01 · 05-reseau-lidar.js
 * Réseau (latence, perte, antennes, signal de vie), LiDAR et objets du monde (personnes, engins).
 */
/* ---------- Réseau, LiDAR, monde ---------- */
function reseauTick() {
  const T = S.tr;
  let best = null,
    bd = 1e9;
  for (const a of POI.antennes) {
    const d = Math.hypot(a.x - T.x, a.y - T.y);
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  const cur = POI.antennes.find(a => a.n === S.ant);
  const dc = cur ? Math.hypot(cur.x - T.x, cur.y - T.y) : 1e9;
  const rs = d => -30 - 20 * Math.log10(Math.max(1, d));
  if (best.n !== S.ant && (rs(bd) - rs(dc) > 3 || dc > P.portee_antenne_m)) {
    pulse('ant', 'info', 'Changement d’antenne ' + S.ant + ' → ' + best.n, 3);
    S.ant = best.n;
    S.hoUntil = S.t + P.handover_ms / 1000;
  }
  const a = POI.antennes.find(x => x.n === S.ant);
  const d = Math.hypot(a.x - T.x, a.y - T.y);
  S.rssi = rs(d) + randn() * 0.8;
  S.link =
    !S.scen.liaison && S.power && S.rssi > P.rssi_perte_dbm && d <= P.portee_antenne_m && S.t >= S.hoUntil;
  S.lat =
    P.latence_reseau_ms / 1000 +
    (Math.abs(randn()) * P.gigue_ms) / 1000 +
    (S.rssi < P.rssi_alerte_dbm ? 0.03 : 0) +
    (S.scen.latence ? 0.32 : 0);
}
function hbTick() {
  const p = P.pertes_pct / 100 + (S.rssi < P.rssi_alerte_dbm ? 0.02 : 0);
  const ok1 = S.link && rnd() > p,
    ok2 = S.link && rnd() > p && S.power;
  S.hbMiss = ok1 ? 0 : S.hbMiss + 1;
  S.hbMissS = ok2 ? 0 : S.hbMissS + 1;
  S.hbOkRun = ok1 ? S.hbOkRun + 1 : 0;
  if (S.hbMiss >= P.heartbeat_manques_max && !S.hbLost) {
    S.hbLost = true;
    S.mode = 'arret';
    journal('Liaison perdue : arrêt automatique');
  }
  alarm(
    'liaison',
    S.hbLost || S.hbMissS >= P.heartbeat_manques_max,
    'critique',
    'LIAISON PERDUE — camion immobilisé. Retour du signal puis F4.',
  );
}
function losLibre(x, y, ox, oy) {
  const d = Math.hypot(ox - x, oy - y);
  const r = castRay(x, y, Math.atan2(oy - y, ox - x), d);
  return r.none || r.d >= d - 0.6;
}
function objets() {
  const o = S.persons.map(p => ({ type: 'personne', x: p.x, y: p.y, r: 0.35, id: p.id }));
  o.push({ type: 'chargeuse', x: S.lhd.x, y: S.lhd.y, r: 1.6, id: 'LHD' });
  for (const b of S.obst) o.push({ type: 'obstacle', x: b.x, y: b.y, r: 0.8, id: b.id });
  for (const f of FIXES) o.push({ type: 'foreuse', x: f.x, y: f.y, r: 1.5, id: f.id });
  return o;
}
function detection() {
  const T = S.tr;
  S.det = [];
  S.near = null;
  if (S.scen.lidar || !S.power) return;
  const R = lidarPortee(),
    hx = Math.cos(T.yaw) * T.dir,
    hy = Math.sin(T.yaw) * T.dir;
  const fx = T.x + (hx * P.longueur_m) / 2,
    fy = T.y + (hy * P.longueur_m) / 2;
  for (const o of objets()) {
    const dc = Math.hypot(o.x - T.x, o.y - T.y);
    if (dc > R + 6) continue;
    if (!losLibre(T.x, T.y, o.x, o.y)) continue;
    let inC = false,
      dist = Math.max(0, Math.hypot(o.x - fx, o.y - fy) - o.r);
    if (S.mis && S.mode === 'semi' && T.dir === 1) {
      const p = S.mis.path;
      let bd = 1e9,
        bj = -1;
      for (let j = S.mis.idx; j < p.length && p[j].s - p[S.mis.idx].s < P.zone_alerte_m + P.longueur_m; j++) {
        const dd = Math.hypot(p[j].x - o.x, p[j].y - o.y);
        if (dd < bd) {
          bd = dd;
          bj = j;
        }
      }
      if (bj >= 0 && bd < P.couloir_m + o.r) {
        inC = true;
        dist = Math.max(0, p[bj].s - p[S.mis.idx].s - P.longueur_m / 2 - o.r);
      }
    } else {
      const rx = o.x - fx,
        ry = o.y - fy,
        f = rx * hx + ry * hy,
        l = Math.abs(-rx * hy + ry * hx);
      if (f > -1 && l < P.couloir_m + o.r) {
        inC = true;
        dist = Math.max(0, f - o.r);
      }
    }
    const e = { type: o.type, id: o.id, x: o.x, y: o.y, dist, inC, dc };
    S.det.push(e);
    if (inC && (!S.near || dist < S.near.dist)) S.near = e;
  }
  if (S.stopLatch) {
    if (!S.near || S.near.dist > P.zone_arret_m) {
      S.clearT += 1 / P.lidar_hz;
      if (S.clearT > (S.mode === 'manuel' ? 0.5 : 3)) {
        S.stopLatch = false;
        journal('Couloir libre : reprise possible');
      }
    } else S.clearT = 0;
  }
  const n = S.near;
  alarm(
    'pers',
    !!n && n.dist < P.zone_arret_m,
    'critique',
    'Arrêt : ' + (n ? n.type : '') + ' à ' + (n ? fmt(n.dist) : '') + ' m',
  );
  alarm(
    'pers2',
    !!n && n.dist >= P.zone_arret_m && n.dist < P.zone_alerte_m,
    'avert',
    (n ? (n.type === 'personne' ? 'Personne' : 'Obstacle') : '') +
      ' à ' +
      (n ? fmt(n.dist) : '') +
      ' m — ralentir',
  );
  const l = S.det.find(e => e.type === 'chargeuse');
  const dl = Math.hypot(S.lhd.x - T.x, S.lhd.y - T.y) - 5;
  alarm('engin', dl < P.distance_engin_m, 'avert', 'Chargeuse à ' + fmt(Math.max(0, dl)) + ' m');
}
function monde(dt) {
  for (const p of S.persons) {
    if (p.fix) continue;
    if (p.spawn) {
      p.life -= dt;
      const d = Math.hypot(p.x - S.tr.x, p.y - S.tr.y);
      if (p.stage === 0 && d < 19) {
        p.stage = 1;
        p.wait = 8;
      }
      if (p.stage === 1) {
        p.wait -= dt;
        if (p.wait <= 0) {
          p.stage = 2;
          p.life = 6;
        }
      }
      if (p.stage === 2 && p.life <= dt * 2) journal('Le travailleur s’est mis à l’abri');
      const tg = p.stage === 2 ? p.home : [S.tr.x, S.tr.y];
      const dx = tg[0] - p.x,
        dy = tg[1] - p.y,
        L = Math.hypot(dx, dy);
      if (p.stage !== 1 && L > 0.5) {
        const sp = p.stage === 2 ? 1.4 : 0.7;
        p.x += (dx / L) * sp * dt;
        p.y += (dy / L) * sp * dt;
      }
      continue;
    }
    const tg = p.dirp > 0 ? p.b : p.a,
      dx = tg[0] - p.x,
      dy = tg[1] - p.y,
      L = Math.hypot(dx, dy);
    if (L < 0.5) p.dirp *= -1;
    else {
      p.x += (dx / L) * p.sp * dt;
      p.y += (dy / L) * p.sp * dt;
    }
  }
  S.persons = S.persons.filter(p => !p.spawn || p.life > 0);
  const l = S.lhd;
  if (l.wait > 0) l.wait -= dt;
  else {
    const tg = l.dirp > 0 ? l.b : l.a,
      dx = tg[0] - l.x,
      dy = tg[1] - l.y,
      L = Math.hypot(dx, dy);
    if (L < 0.5) {
      l.dirp *= -1;
      l.wait = 20;
    } else {
      l.x += (dx / L) * l.sp * dt;
      l.y += (dy / L) * l.sp * dt;
      l.h = Math.atan2(dy, dx);
    }
  }
}
function telemetrie(dt) {
  const T = S.tr,
    te = S.tel,
    pw = T.uA;
  te.temp += ((80 + 14 * pw - te.temp) * dt) / 60;
  te.hyd =
    120 +
    Math.abs(T.delta - T.dcmd) * 300 +
    (S.mis && S.mis.phase === 'arret' && S.mis.et[S.mis.k].arret.type === 'vidage' ? 120 : 0);
  te.huile = 1.2 + 2.9 * (0.6 + 0.4 * pw);
  te.pneus = 6.8 + Math.sin(S.t / 50) * 0.03;
  alarm(
    'fuel',
    (S.fuel / P.reservoir_l) * 100 < P.seuil_carburant_pct,
    'avert',
    'Carburant à ' + fmt((S.fuel / P.reservoir_l) * 100) + ' % — mission M2 conseillée',
  );
  alarm('temp', te.temp > 105, 'avert', 'Température moteur ' + fmt(te.temp) + ' °C');
  alarm('surch', T.charge > P.charge_max_kg, 'avert', 'Surcharge : ' + fmt(T.charge / 1000, 1) + ' t');
  const lim = (S.mode === 'manuel' ? P.vitesse_zone_kmh : P.vitesse_nominale_kmh) / 3.6;
  alarm(
    'vit',
    Math.abs(T.v) > lim + 1,
    'critique',
    'Survitesse ' +
      fmt(Math.abs(T.v) * 3.6, 1) +
      ' km/h' +
      (surRampe() ? ' dans la rampe : freins insuffisants (0,8 m/s² contre 0,98 m/s² de pente)' : ''),
  );
  alarm(
    'lat',
    !S.hbLost && S.lat * 1000 > P.latence_alerte_ms,
    S.lat > P.latence_max_s ? 'critique' : 'avert',
    'Latence ' + fmt(S.lat * 1000) + ' ms — vitesse limitée à ' + fmt(S.vperm * 3.6, 1) + ' km/h',
  );
  alarm('lidarp', !!S.scen.lidar, 'critique', 'LiDAR hors service — semi-autonome interdit, 10 km/h maximum');
  alarm('camp', !!S.scen.camera, 'avert', 'Caméra avant sans image — semi-autonome interdit');
  alarm('locp', S.loc > P.localisation_max_m, 'avert', 'Localisation incertaine : ±' + fmt(S.loc, 1) + ' m');
  alarm('au', S.au, 'critique', 'ARRÊT D’URGENCE — réarmer avec F9');
  alarm('pwr', !S.power, 'critique', 'Perte d’alimentation 24 V — freins serrés');
  S.rej = S.rej.filter(t => S.t - t < 10);
  alarm(
    'cyber',
    S.rej.length >= 3,
    'critique',
    'Commandes non signées rejetées : ' + S.rej.length + ' en 10 s',
  );
  for (const a of S.alarms.slice()) if (a.until && S.t > a.until) S.alarms.splice(S.alarms.indexOf(a), 1);
}
