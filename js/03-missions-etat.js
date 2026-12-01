/*
 * TH-01 · 03-missions-etat.js
 * Les trois missions (M1, M2, M3), l’état du camion, les alarmes, le journal et le suivi de mission.
 */
/* ---------- Missions (3) ---------- */
const MISSIONS = [
  {
    id: 'M1',
    nom: 'M1 · Production : C3 → concasseur → C3',
    desc: 'Cycle répété : déchargement au concasseur puis chargement à C3. Tout le trajet est plat, donc entièrement en semi-autonome.',
    etapes: [
      { nodes: ['C3A', 'J1', 'J2', 'PVA'], arret: { type: 'vidage', duree: 14, label: 'Déchargement' } },
      { nodes: ['PVA', 'J2', 'J1', 'C3A'], arret: { type: 'chargement', duree: 45, label: 'Chargement' } },
    ],
    boucle: true,
  },
  {
    id: 'M2',
    nom: 'M2 · Ravitaillement : station de carburant',
    desc: 'Aller à la station, faire le plein (environ 3 min), revenir à C3. Proposée quand le carburant passe sous 25 %.',
    etapes: [
      {
        nodes: ['C3A', 'J1', 'J2', 'J3', 'STA'],
        arret: { type: 'plein', duree: 180, label: 'Plein de carburant' },
      },
      { nodes: ['STA', 'J3', 'J2', 'J1', 'C3A'], arret: null },
    ],
  },
  {
    id: 'M3',
    nom: 'M3 · Transfert au puits par la rampe de 10 %',
    desc: 'Semi-autonome jusqu’au haut de la rampe. La rampe se fait en manuel (recommandation 7.3 du rapport), puis le semi-autonome reprend en bas.',
    etapes: [
      {
        nodes: ['C3A', 'J1', 'J2', 'J3', 'E', 'PUA'],
        arret: { type: 'vidage', duree: 30, label: 'Déchargement au puits' },
      },
      { nodes: ['PUA', 'E', 'J3', 'J2', 'J1', 'C3A'], arret: null },
    ],
  },
];

/* ---------- État ---------- */
let S;
function etatInitial() {
  const a = N.C3A,
    p = TERM.C3A.pre;
  return {
    t: 0,
    tr: {
      x: a[0],
      y: a[1],
      yaw: Math.atan2(p[1] - a[1], p[0] - a[0]),
      rax: null,
      ray: null,
      v: 0,
      delta: 0,
      dcmd: 0,
      uA: 0,
      bA: 1,
      dir: 1,
      charge: 38500,
      benne: 0,
      odo: 0,
    },
    fuel: 0.64 * P.reservoir_l,
    mode: 'arret',
    au: false,
    auT: -1,
    power: true,
    hbLost: false,
    hbMiss: 0,
    hbMissS: 0,
    hbOkRun: 0,
    link: true,
    lat: 0.042,
    rssi: -62,
    ant: 'A-08',
    hoUntil: -1,
    cmd: { u: 0, b: 1, d: 0 },
    cmdQ: [],
    hist: [],
    poseH: [],
    mis: null,
    misSel: 'M1',
    scen: {},
    alarms: [],
    journal: [],
    det: [],
    near: null,
    stopLatch: false,
    clearT: 0,
    vperm: 5,
    vcap: 5,
    persons: [
      { id: 'P1', x: 124, y: 295, fix: true },
      { id: 'P2', x: 70, y: 307, a: [60, 311], b: [112, 288], sp: 1.4, dirp: 1 },
      { id: 'P3', x: 414, y: 143, fix: true },
      { id: 'P5', x: 468, y: 161, fix: true },
      { id: 'P6', x: 83, y: 318, fix: true },
    ],
    guidage: true,
    lastFree: null,
    lhd: { x: 60, y: 311, a: [52, 315], b: [172, 262], sp: 2.78, dirp: 1, wait: 0 },
    obst: [],
    rej: [],
    cycle: 0,
    loc: 0.1,
    tel: { hyd: 120, huile: 4.1, temp: 78, pneus: 6.8 },
    msg: '',
    lastPlc: 0,
    lastHb: 0,
    lastDet: 0,
    lastPose: 0,
    distraitUntil: -1,
    frozen: null,
  };
}
S = etatInitial();

/* ---------- Alarmes et journal ---------- */
const SEVO = { critique: 0, avert: 1, info: 2 };
function journal(txt) {
  S.journal.push({ t: S.t, txt });
  if (S.journal.length > 400) S.journal.shift();
}
function alarm(id, on, sev, txt) {
  const a = S.alarms.find(x => x.id === id);
  if (on) {
    if (!a) {
      S.alarms.push({ id, sev, txt, t: S.t, ack: false });
      journal(txt);
      if (sev === 'critique') bip();
    } else {
      a.txt = txt;
      a.sev = sev;
    }
  } else if (a) {
    S.alarms.splice(S.alarms.indexOf(a), 1);
  }
}
function pulse(id, sev, txt, dur = 10) {
  alarm(id, true, sev, txt);
  const a = S.alarms.find(x => x.id === id);
  a.until = S.t + dur;
}
let actx = null;
function bip() {
  try {
    if (!actx) return;
    const o = actx.createOscillator(),
      g = actx.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.06;
    o.connect(g);
    g.connect(actx.destination);
    o.start();
    o.stop(actx.currentTime + 0.18);
  } catch (e) {}
}
document.addEventListener(
  'pointerdown',
  () => {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {}
  },
  { once: true },
);

/* ---------- Mission : démarrage et suivi ---------- */
function terminalIci() {
  const T = S.tr;
  for (const t in TERM) {
    const A = N[t];
    if (Math.hypot(T.x - A[0], T.y - A[1]) < 7 && Math.abs(T.v) < 0.3) {
      const u = termU(t);
      if (-(Math.cos(T.yaw) * u[0] + Math.sin(T.yaw) * u[1]) > 0.6) return t;
    }
  }
  return null;
}
function lancerMission(id) {
  const M = MISSIONS.find(m => m.id === id);
  if (!M) return;
  if (S.tr.charge > P.charge_max_kg) {
    msg(
      'Départ refusé : surcharge (' +
        fmt(S.tr.charge / 1000, 1) +
        ' t sur ' +
        fmt(P.charge_max_kg / 1000) +
        ' t).',
    );
    return;
  }
  const t = terminalIci();
  if (!t) {
    msg(
      'Placez le camion, arrêté et tourné vers la sortie, à un terminal (C3, concasseur, station ou puits).',
    );
    return;
  }
  const et = M.etapes.map(e => ({ nodes: e.nodes.slice(), arret: e.arret }));
  if (t !== 'C3A') {
    const r = bfs(t, 'C3A');
    et.unshift({ nodes: r, arret: null, pre: true });
  }
  S.mis = { id, M, et, k: 0, idx: 0, phase: 'route', tw: 0, rampeOk: false };
  preparerEtape();
  S.misSel = id;
  journal('Mission lancée : ' + M.nom);
  msg('Mission ' + id + ' prête. Passez en semi-autonome (F1).');
}
function preparerEtape() {
  const m = S.mis,
    e = m.et[m.k];
  const b = buildPath(e.nodes, !!e.arret);
  m.path = b.path;
  m.stopIdx = b.stopIdx;
  m.idx = 0;
  m.phase = 'route';
  m.stopDone = false;
  for (const q of m.path) {
    const s = segAt(q.x, q.y);
    q.p = s && s.pente ? Math.abs(s.pente) : 0;
  }
}
function majIdx() {
  const m = S.mis,
    T = S.tr;
  let best = m.idx,
    bd = 1e9;
  for (let i = Math.max(0, m.idx - 4); i < Math.min(m.path.length, m.idx + 40); i++) {
    const d = (m.path[i].x - T.x) ** 2 + (m.path[i].y - T.y) ** 2;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  m.idx = best;
  m.ecart = Math.sqrt(bd);
}
function ahead(i, L) {
  const p = S.mis.path;
  const s0 = p[i].s;
  let j = i;
  while (j < p.length - 1 && p[j].s - s0 < L) j++;
  return p[j];
}
function courbureMax(i, L) {
  const p = S.mis.path;
  let k = 0;
  const s0 = p[i].s;
  for (let j = Math.max(1, i); j < p.length - 1 && p[j].s - s0 < L; j++) {
    const a = Math.atan2(p[j].y - p[j - 1].y, p[j].x - p[j - 1].x),
      b = Math.atan2(p[j + 1].y - p[j].y, p[j + 1].x - p[j].x);
    const ds = Math.max(0.9, p[j + 1].s - p[j].s);
    k = Math.max(k, Math.abs(angN(b - a)) / ds);
  }
  return k;
}
function rampeDevant() {
  const m = S.mis,
    p = m.path;
  for (let j = m.idx; j < p.length && p[j].s - p[m.idx].s < 120; j++)
    if (p[j].p > P.pente_max_semi_pct) return j;
  return -1;
}
function surRampe() {
  const T = S.tr;
  const s = segAt(T.x, T.y);
  return !!(s && s.pente && Math.abs(s.pente) > P.pente_max_semi_pct);
}
function distArret() {
  const m = S.mis,
    p = m.path,
    i = m.idx;
  let d = p[p.length - 1].s - p[i].s;
  if (m.stopIdx > i && !m.stopDone) d = Math.min(d, p[m.stopIdx].s - p[i].s);
  if (!m.rampeOk) {
    const r = rampeDevant();
    if (r >= 0) d = Math.min(d, p[r].s - p[i].s - P.longueur_m / 2 - 3);
  }
  return Math.max(0, d);
}
function avancerMission(dt) {
  const m = S.mis;
  if (!m) return;
  majIdx();
  const p = m.path,
    T = S.tr;
  if (m.phase === 'arret') {
    m.tw -= dt;
    if (m.tw <= 0) {
      const a = m.et[m.k].arret;
      if (a.type === 'vidage') T.charge = 0;
      if (a.type === 'chargement') T.charge = 37000 + Math.round(rnd() * 2800);
      if (a.type === 'plein') S.fuel = P.reservoir_l;
      m.phase = 'route';
      m.stopDone = true;
      journal('Fin : ' + a.label);
    }
    return;
  }
  if (!m.stopDone && m.stopIdx > 0 && p[m.stopIdx].s - p[m.idx].s < 2.0 && Math.abs(T.v) < 0.15) {
    const a = m.et[m.k].arret;
    m.phase = 'arret';
    m.tw = a.duree;
    journal(a.label + ' (' + a.duree + ' s)');
    return;
  }
  if ((m.idx >= p.length - 2 || p[p.length - 1].s - p[m.idx].s < 2.0) && Math.abs(T.v) < 0.15) {
    m.k++;
    if (m.k >= m.et.length) {
      if (m.M.boucle) {
        m.et = m.et.filter(e => !e.pre);
        m.k = 0;
        S.cycle++;
        journal('Cycle ' + S.cycle + ' terminé');
      } else {
        journal('Mission terminée : ' + m.M.nom);
        msg('Mission ' + m.id + ' terminée.');
        S.mis = null;
        S.mode = 'arret';
        return;
      }
    }
    preparerEtape();
  }
  const r = rampeDevant();
  if (
    !m.rampeOk &&
    r >= 0 &&
    p[r].s - p[m.idx].s < P.longueur_m / 2 + 8 &&
    Math.abs(T.v) < 0.2 &&
    S.mode === 'semi'
  ) {
    m.phase = 'rampe';
  }
  if (S.mode === 'manuel' && surRampe()) m.rampeOk = true;
  if (m.rampeOk && !surRampe() && r < 0) m.rampeOk = false;
  alarm(
    'rampe',
    m.phase === 'rampe' && S.mode === 'semi',
    'info',
    'Rampe de 10 % : semi-autonome interdit (rapport 7.3). Passez en manuel (F2).',
  );
  if (m.phase === 'rampe' && S.mode !== 'semi') m.phase = 'route';
}
