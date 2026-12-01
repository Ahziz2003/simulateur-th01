/*
 * TH-01 · 06-pas-simulation.js
 * Pas de simulation : automate PLC, sécurité, détection, collisions et opérateur.
 */
/* ---------- Pas de simulation ---------- */
let tf = 1,
  paused = false,
  isMaster = true;
function step(dt) {
  S.t += dt;
  if (S.t - S.lastPlc >= 0.01) {
    S.lastPlc = S.t;
    reseauTick();
    operateur();
    plcTick();
    if (S.mis) avancerMission(0.01);
    monde(0.01);
    telemetrie(0.01);
    S.poseH.push({ t: S.t, x: S.tr.x, y: S.tr.y, yaw: S.tr.yaw });
    if (S.poseH.length > 40) S.poseH.shift();
    if (S.scen.pirate && rnd() < 0.02) {
      S.rej.push(S.t);
      journal('Commande rejetée : signature invalide');
    }
    S.loc = S.scen.localisation ? 2.0 : 0.1;
    for (const k in S.scen) {
      const sc = SCEN[k];
      if (sc && sc.dur && S.t - S.scen[k] > sc.dur) {
        delete S.scen[k];
        sc.f(false);
        journal('Fin du problème : ' + sc.n);
      }
    }
  }
  if (S.t - S.lastHb >= P.heartbeat_periode_ms / 1000) {
    S.lastHb = S.t;
    hbTick();
  }
  if (S.t - S.lastDet >= 1 / P.lidar_hz) {
    S.lastDet = S.t;
    detection();
  }
  physique(dt);
  if (collision()) {
    const T = S.tr,
      v0 = T.v;
    if (S.lastFree) Object.assign(T, S.lastFree);
    T.v = 0;
    if (Math.abs(v0) < 0.05) {
      T.dcmd = T.delta;
    } else {
      const sg = segAt(T.x, T.y);
      if (sg && S.mode === 'manuel' && Math.abs(v0) > 0.05) {
        let a = Math.atan2(sg.uy, sg.ux);
        if (Math.cos(a - T.yaw) < 0) a += Math.PI;
        const keep = { x: T.x, y: T.y, yaw: T.yaw, delta: T.delta };
        T.yaw = angN(T.yaw + clamp(angN(a - T.yaw), -0.0015, 0.0015));
        T.delta *= 0.995;
        const sp = Math.abs(v0) * dt * Math.sign(v0);
        const nx = -Math.sin(a),
          ny = Math.cos(a),
          lat = (T.x - sg.a[0]) * -sg.uy + (T.y - sg.a[1]) * sg.ux,
          sgn = Math.sign(-sg.uy * nx + sg.ux * ny) || 1,
          pl = clamp(-lat * sgn, -0.004, 0.004);
        T.x += Math.cos(a) * sp + nx * pl;
        T.y += Math.sin(a) * sp + ny * pl;
        if (collision()) Object.assign(T, keep);
        else {
          T.v = v0 * 0.985;
          arriere(T);
          S.lastFree = { x: T.x, y: T.y, yaw: T.yaw, delta: T.delta, rax: T.rax, ray: T.ray };
        }
      }
      S.contactT = S.t;
      if (!S.alarms.some(a => a.id === 'coll')) {
        alarm('coll', true, 'avert', 'Contact avec la paroi : braquez ou reculez (maintenez ↓ à l’arrêt)');
        journal('Contact avec la paroi');
      }
      if (S.mode === 'semi') S.mode = 'arret';
    }
  } else {
    S.lastFree = { x: S.tr.x, y: S.tr.y, yaw: S.tr.yaw, delta: S.tr.delta, rax: S.tr.rax, ray: S.tr.ray };
    if (S.contactT && S.t - S.contactT > 2) {
      alarm('coll', false);
      S.contactT = 0;
    }
  }
}
/* commandes de l'opérateur : passent par le réseau avec la latence */
const keys = {};
let gp = null;
function operateur() {
  const T = S.tr;
  let u = 0,
    b = 0,
    d = T.dcmd;
  const up = keys.ArrowUp || keys.padUp,
    dn = keys.ArrowDown || keys.padDn,
    lf = keys.ArrowLeft || keys.padL,
    rt = keys.ArrowRight || keys.padR;
  if (S.mode === 'manuel' && Math.abs(T.v) < 0.1 && ((T.dir > 0 && dn) || (T.dir < 0 && up))) {
    S.revHold = (S.revHold || 0) + 0.01;
    if (S.revHold > 0.6) {
      T.dir *= -1;
      S.revHold = 0;
      S.stopLatch = false;
      journal('Marche ' + (T.dir > 0 ? 'avant' : 'arrière') + ' engagée');
      msg(T.dir > 0 ? 'Marche avant : ↑ pour avancer.' : 'Marche arrière : ↓ pour reculer, ↑ pour freiner.');
    }
  } else S.revHold = 0;
  const gas = T.dir > 0 ? up : dn,
    brk = T.dir > 0 ? dn : up;
  if (gas) u = 1;
  if (brk) b = 1;
  if (!gas && !brk) b = Math.abs(T.v) < 0.3 ? 1 : 0.05;
  const dm = P.articulation_max_deg * DEG;
  if (lf) d = Math.max(-dm, d - 0.6 * DEG);
  if (rt) d = Math.min(dm, d + 0.6 * DEG);
  if (!lf && !rt && Math.abs(T.v) > 0.5) d *= 0.995;
  if (gp) {
    u = gp.u;
    b = gp.b;
    d = gp.d * dm;
  }
  if (S.scen.distrait && S.distraitUntil > S.t && S.frozen) {
    ({ u, b, d } = S.frozen);
  } else if (S.scen.distrait && S.alarms.some(a => a.sev !== 'info' && S.t - a.t < 0.05)) {
    S.distraitUntil = S.t + P.t_distraction_s;
    S.frozen = { u, b, d };
  }
  if (S.mode !== 'manuel') {
    d = T.dcmd;
  }
  const c = { u, b, d, t: S.t, steer: !!(lf || rt || (gp && Math.abs(gp.d) > 0.05)) };
  if (S.link && rnd() > P.pertes_pct / 100) S.cmdQ.push({ at: S.t + S.lat, c });
  while (S.cmdQ.length && S.cmdQ[0].at <= S.t) S.cmdRx = S.cmdQ.shift().c;
}
