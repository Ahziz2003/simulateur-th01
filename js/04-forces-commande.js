/*
 * TH-01 · 04-forces-commande.js
 * Physique longitudinale (traction, freinage, pente, roulement, air) et commande du camion articulé.
 */
/* ---------- Forces et commande ---------- */
function forces() {
  const T = S.tr,
    m = P.masse_vide_kg + T.charge,
    hx = Math.cos(T.yaw),
    hy = Math.sin(T.yaw);
  const gr = penteAt(T.x, T.y, hx, hy);
  const th = Math.atan(gr),
    c = Math.cos(th),
    s = Math.sin(th);
  const mu = S.scen.mouille ? P.mu_mouille : P.mu_sec,
    Fadh = mu * m * P.g * c,
    va = Math.abs(T.v);
  return {
    m,
    c,
    s,
    Fadh,
    Ftmax: Math.min((P.puissance_kw * 1000 * P.rendement_transmission) / Math.max(va, 1.5), Fadh),
    Fbmax: Math.min(m * P.decel_service_m_s2, Fadh),
    Fg: -m * P.g * s,
    Frr: P.f_rr * m * P.g * c,
    Fd: 0.5 * P.rho_air * P.cx * P.s_frontale_m2 * T.v * T.v,
  };
}
function versCommande(aDes, hold) {
  const T = S.tr,
    F = forces();
  if (hold) return { u: 0, b: 1 };
  const sg = T.dir;
  const need = F.m * aDes * sg - F.Fg + sg * (F.Frr + F.Fd) * (Math.abs(T.v) > 0.05 ? 1 : 1);
  if (need * sg > 0) return { u: clamp((need * sg) / F.Ftmax, 0, 1), b: 0 };
  return { u: 0, b: clamp((-need * sg) / F.Fbmax, 0, 1) };
}
function vPermise(L) {
  const a = P.decel_service_m_s2,
    T0 = L + P.t_frein_s,
    D = P.zone_arret_m - P.marge_m;
  return a * (-T0 + Math.sqrt(T0 * T0 + (2 * D) / a));
}
function vLidar(range) {
  const a = P.decel_service_m_s2,
    T0 = 1 / P.lidar_hz + P.t_detection_s + P.t_frein_s,
    D = range - P.marge_m;
  return D <= 0 ? 0 : a * (-T0 + Math.sqrt(T0 * T0 + (2 * D) / a));
}
function lidarPortee(sombre) {
  const L = LIDARS[P.lidar_modele] || LIDARS.OS1;
  return (sombre ? L.p10 : L.p80) * (S.scen.poussiere ? P.lidar_facteur_poussiere : 1);
}
function semiControl() {
  const m = S.mis,
    T = S.tr,
    v = T.v;
  const Ld = clamp(3 + 0.6 * Math.abs(v), 5, 9);
  const tg = ahead(m.idx, Ld);
  const al = angN(Math.atan2(tg.y - T.y, tg.x - T.x) - T.yaw);
  const d = Math.atan((2 * P.empattement_equiv_m * Math.sin(al)) / Ld);
  let vt = P.vitesse_nominale_kmh / 3.6;
  const k = courbureMax(m.idx, Math.max(12, (v * v) / 1.2 + 6));
  if (k > 1e-3) vt = Math.min(vt, Math.sqrt(0.8 / k));
  const dA = distArret();
  const vs =
    dA > 1.2
      ? Math.max(0.9, Math.sqrt(2 * 0.35 * Math.max(0, dA - 0.8 - Math.abs(v) * (P.t_frein_s + 0.1))))
      : 0;
  vt = Math.min(vt, vs);
  if (m.phase !== 'route') vt = 0;
  const c = versCommande(clamp(1.2 * (vt - v), -P.decel_service_m_s2, 1.0), vt < 0.05 && Math.abs(v) < 0.25);
  return { u: c.u, b: c.b, d: vt < 0.05 && Math.abs(v) < 0.3 ? T.delta : d };
}
function securite() {
  const T = S.tr;
  let stop = null,
    vcap = P.vitesse_max_kmh / 3.6,
    why = '';
  const L = S.lat;
  S.vperm = vPermise(L);
  if (S.au) stop = 'Arrêt d’urgence';
  else if (!S.power) stop = 'Perte d’alimentation';
  else if (S.hbLost) stop = 'Liaison perdue';
  else if (L > P.latence_max_s) stop = 'Latence au-delà de ' + fmt(P.latence_max_s * 1000) + ' ms';
  if (S.near) {
    const d = S.near.dist;
    if (d < P.zone_arret_m) {
      S.stopLatch = true;
      S.clearT = 0;
    }
    if (d < P.zone_alerte_m) {
      vcap = Math.min(vcap, P.vitesse_alerte_kmh / 3.6);
      why = 'Personne ou obstacle à ' + fmt(d) + ' m';
    }
  }
  if (S.stopLatch && !stop) {
    stop = 'Obstacle dans la zone de ' + P.zone_arret_m + ' m';
  }
  if (S.mode === 'semi') {
    const ck = conditions();
    const bad = ck.find(c => !c.ok && c.bloque);
    if (bad && !stop) stop = 'Semi-autonome suspendu : ' + bad.t;
  }
  if (S.scen.lidar || S.scen.camera) vcap = Math.min(vcap, P.vitesse_alerte_kmh / 3.6);
  vcap = Math.min(vcap, S.vperm, vLidar(S.scen.lidar ? 0.01 : lidarPortee(true)));
  if (S.mode === 'manuel') vcap = Math.min(vcap, P.vitesse_zone_kmh / 3.6);
  if (S.scen.lidar) vcap = Math.min(vcap, P.vitesse_alerte_kmh / 3.6);
  S.vcap = vcap;
  S.stopWhy = stop;
  S.slowWhy = why;
  return { stop, vcap };
}
function conditions() {
  const m = S.mis;
  return [
    { t: 'Trajet autorisé', ok: !!m, bloque: true },
    { t: 'Pas de rampe sous le camion', ok: !surRampe(), bloque: true },
    {
      t: 'Liaison et signal de vie',
      ok: S.link && !S.hbLost && S.lat * 1000 <= P.latence_alerte_ms,
      bloque: true,
    },
    {
      t: 'Localisation (≤ ' + fmt(P.localisation_max_m, 1) + ' m)',
      ok: S.loc <= P.localisation_max_m,
      bloque: true,
    },
    { t: 'LiDAR et caméra avant', ok: !S.scen.lidar && !S.scen.camera, bloque: true },
    { t: 'Aucun arrêt d’urgence', ok: !S.au, bloque: true },
    { t: 'Charge ≤ ' + fmt(P.charge_max_kg / 1000) + ' t', ok: S.tr.charge <= P.charge_max_kg, bloque: true },
  ];
}
function plcTick() {
  const T = S.tr;
  let u = 0,
    b = 1,
    d = T.dcmd;
  if (S.mode === 'semi' && S.mis) {
    const c = semiControl();
    u = c.u;
    b = c.b;
    d = c.d;
  } else if (S.mode === 'manuel') {
    let c = S.cmdRx || { u: 0, b: 1, d: 0 };
    if (S.t - c.t > 0.3) c = { u: 0, b: 1, d: c.d };
    u = c.u;
    b = c.b;
    d = c.d;
    if (S.guidage && S.mis && !c.steer && T.dir === 1) {
      majIdx();
      d = semiControl().d;
    }
  }
  const sv = securite();
  const va = Math.abs(T.v);
  if (sv.stop) {
    u = 0;
    b = 1;
  } else if (va > sv.vcap + 0.05) {
    u = 0;
    b = Math.max(b, clamp((va - sv.vcap) * 1.5, 0.15, 1));
  }
  S.hist.push({ t: S.t, u, b });
  if (S.hist.length > 120) S.hist.shift();
  const at = dl => {
    const tt = S.t - dl;
    for (let i = S.hist.length - 1; i >= 0; i--) if (S.hist[i].t <= tt) return S.hist[i];
    return S.hist[0];
  };
  T.uA = at(P.t_accel_s).u;
  T.bA = at(P.t_frein_s).b;
  if ((S.au && S.t - S.auT >= P.t_au_s) || !S.power) {
    T.uA = 0;
    T.bA = 1;
  }
  T.dcmd = d;
}
function physique(dt) {
  const T = S.tr,
    F = forces();
  const va = Math.abs(T.v);
  let Ft = T.uA * F.Ftmax * T.dir;
  if (va >= P.vitesse_max_kmh / 3.6 && Math.sign(T.v) === T.dir) Ft = 0;
  const Fb = T.bA * F.Fbmax,
    Fdr = Ft + F.Fg;
  if (va < 0.02) {
    const res = Fb + F.Frr;
    if (Math.abs(Fdr) <= res) T.v = 0;
    else T.v += ((Fdr - Math.sign(Fdr) * res) / F.m) * dt;
  } else {
    const s = Math.sign(T.v);
    T.v += ((Fdr - s * (Fb + F.Frr + F.Fd)) / F.m) * dt;
    if (Math.sign(T.v) !== s && T.uA < 0.05) T.v = 0;
  }
  const dm = P.articulation_max_deg * DEG,
    rt = P.vitesse_articulation_deg_s * DEG * dt;
  T.delta += clamp(clamp(T.dcmd, -dm, dm) - T.delta, -rt, rt);
  const nx = T.x + T.v * Math.cos(T.yaw) * dt,
    ny = T.y + T.v * Math.sin(T.yaw) * dt;
  T.x = nx;
  T.y = ny;
  T.yaw = angN(T.yaw + ((T.v * Math.tan(T.delta)) / P.empattement_equiv_m) * dt);
  arriere(T);
  T.odo += va * dt;
  const pw = T.uA * F.Ftmax * va;
  S.fuel = Math.max(
    0,
    S.fuel - ((P.conso_l_h * (0.45 + 0.55 * Math.min(1, pw / (P.puissance_kw * 500)))) / 3600) * dt,
  );
  if (S.fuel <= 0) {
    T.uA = 0;
  }
}
function arriere(T) {
  const px = T.x + Math.cos(T.yaw) * 0.9,
    py = T.y + Math.sin(T.yaw) * 0.9;
  if (T.rax == null || !isFinite(T.rax)) {
    T.rax = px - Math.cos(T.yaw) * 4.2;
    T.ray = py - Math.sin(T.yaw) * 4.2;
    return;
  }
  const dx = px - T.rax,
    dy = py - T.ray,
    L = Math.hypot(dx, dy) || 1;
  T.rax = px - (dx / L) * 4.2;
  T.ray = py - (dy / L) * 4.2;
}
const yawAr = T => {
  if (T.rax == null) return T.yaw;
  return Math.atan2(T.y + Math.sin(T.yaw) * 0.9 - T.ray, T.x + Math.cos(T.yaw) * 0.9 - T.rax);
};
function collision() {
  const T = S.tr,
    hx = Math.cos(T.yaw),
    hy = Math.sin(T.yaw),
    yr = yawAr(T),
    rx = Math.cos(yr),
    ry = Math.sin(yr),
    px = T.x + hx * 0.9,
    py = T.y + hy * 0.9,
    w = P.largeur_m / 2 - 0.25;
  for (const [a, l] of [
    [4.1, w],
    [4.1, -w],
    [1.6, w],
    [1.6, -w],
  ])
    if (!free(px + hx * a - hy * l, py + hy * a + hx * l)) return true;
  for (const [a, l] of [
    [-5.9, w],
    [-5.9, -w],
    [-3, w],
    [-3, -w],
  ])
    if (!free(px + rx * a - ry * l, py + ry * a + rx * l)) return true;
  return false;
}
