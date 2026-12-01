/*
 * TH-01 · 16-synchronisation.js
 * Synchronisation entre onglets du même poste (BroadcastChannel).
 */
/* ---------- Synchronisation entre onglets et appareils ---------- */
let bc = null,
  room = null,
  lastRemote = 0;
try {
  bc = new BroadcastChannel('th01-sim');
} catch (e) {}
function snapshot(lite) {
  const T = S.tr,
    o = {
      t: S.t,
      tr: {
        x: T.x,
        y: T.y,
        yaw: T.yaw,
        v: T.v,
        delta: T.delta,
        dir: T.dir,
        charge: T.charge,
        rax: T.rax,
        ray: T.ray,
      },
      mode: S.mode,
      au: S.au,
      power: S.power,
      hbLost: S.hbLost,
      hbMissS: S.hbMissS,
      link: S.link,
      lat: S.lat,
      rssi: S.rssi,
      ant: S.ant,
      fuel: S.fuel,
      tel: S.tel,
      scen: Object.keys(S.scen),
      alarms: S.alarms.slice(0, 12),
      det: S.det,
      near: S.near,
      vcap: S.vcap,
      vperm: S.vperm,
      stopWhy: S.stopWhy || '',
      slowWhy: S.slowWhy || '',
      loc: S.loc,
      cycle: S.cycle,
      misSel: S.misSel,
      persons: S.persons.map(p => ({ id: p.id, x: p.x, y: p.y })),
      lhd: { x: S.lhd.x, y: S.lhd.y, h: S.lhd.h || 0 },
      obst: S.obst,
      mis: S.mis
        ? {
            id: S.mis.id,
            k: S.mis.k,
            idx: S.mis.idx,
            phase: S.mis.phase,
            tw: S.mis.tw,
            stopDone: S.mis.stopDone,
          }
        : null,
      P: lite ? undefined : { lidar_modele: P.lidar_modele, pente_max_semi_pct: P.pente_max_semi_pct },
    };
  if (!lite) o.journal = S.journal.slice(-60);
  return o;
}
function appliquer(d) {
  if (!d || typeof d !== 'object' || !d.tr) return;
  const n = x => (typeof x === 'number' && isFinite(x) ? x : 0);
  Object.assign(S.tr, {
    x: n(d.tr.x),
    y: n(d.tr.y),
    yaw: n(d.tr.yaw),
    v: n(d.tr.v),
    delta: n(d.tr.delta),
    dir: d.tr.dir === -1 ? -1 : 1,
    charge: n(d.tr.charge),
    rax: typeof d.tr.rax === 'number' ? d.tr.rax : null,
    ray: typeof d.tr.ray === 'number' ? d.tr.ray : null,
  });
  S.t = n(d.t);
  S.mode = BADGE[d.mode] ? d.mode : 'arret';
  S.au = !!d.au;
  S.power = d.power !== false;
  S.hbLost = !!d.hbLost;
  S.hbMissS = n(d.hbMissS);
  S.link = !!d.link;
  S.lat = n(d.lat);
  S.rssi = n(d.rssi);
  S.ant = String(d.ant || '');
  S.fuel = n(d.fuel);
  if (d.tel) S.tel = { hyd: n(d.tel.hyd), huile: n(d.tel.huile), temp: n(d.tel.temp), pneus: n(d.tel.pneus) };
  S.scen = {};
  (Array.isArray(d.scen) ? d.scen : []).forEach(k => {
    if (SCEN[k]) S.scen[k] = 1;
  });
  S.alarms = (Array.isArray(d.alarms) ? d.alarms : [])
    .filter(a => a && SEVO[a.sev] !== undefined)
    .map(a => ({ id: String(a.id), sev: a.sev, txt: String(a.txt), t: n(a.t), ack: !!a.ack }));
  S.det = (Array.isArray(d.det) ? d.det : []).map(e => ({
    type: ['personne', 'chargeuse', 'obstacle', 'foreuse'].includes(e.type) ? e.type : 'obstacle',
    id: String(e.id),
    x: n(e.x),
    y: n(e.y),
    dist: n(e.dist),
    inC: !!e.inC,
  }));
  S.near = d.near
    ? {
        type: ['personne', 'chargeuse', 'obstacle', 'foreuse'].includes(d.near.type)
          ? d.near.type
          : 'obstacle',
        dist: n(d.near.dist),
      }
    : null;
  S.vcap = n(d.vcap);
  S.vperm = n(d.vperm);
  S.stopWhy = String(d.stopWhy || '');
  S.slowWhy = String(d.slowWhy || '');
  S.loc = n(d.loc);
  S.cycle = n(d.cycle);
  if (MISSIONS.some(m => m.id === d.misSel)) S.misSel = d.misSel;
  S.persons = (Array.isArray(d.persons) ? d.persons : []).map(p => ({
    id: String(p.id),
    x: n(p.x),
    y: n(p.y),
    fix: true,
  }));
  if (d.lhd) Object.assign(S.lhd, { x: n(d.lhd.x), y: n(d.lhd.y), h: n(d.lhd.h) });
  S.obst = (Array.isArray(d.obst) ? d.obst : []).map(b => ({ id: String(b.id), x: n(b.x), y: n(b.y) }));
  if (d.P) {
    if (LIDARS[d.P.lidar_modele]) P.lidar_modele = d.P.lidar_modele;
    P.pente_max_semi_pct = n(d.P.pente_max_semi_pct);
  }
  if (Array.isArray(d.journal)) S.journal = d.journal.map(j => ({ t: n(j.t), txt: String(j.txt) }));
  if (d.mis) {
    const M = MISSIONS.find(m => m.id === d.mis.id);
    if (M) {
      if (!S.mis || S.mis.id !== M.id || S.mis.k !== d.mis.k) {
        const t = null;
        S.mis = {
          id: M.id,
          M,
          et: M.etapes.map(e => ({ nodes: e.nodes, arret: e.arret })),
          k: clamp(n(d.mis.k), 0, M.etapes.length - 1),
          rampeOk: false,
        };
        preparerEtape();
      }
      Object.assign(S.mis, {
        idx: clamp(n(d.mis.idx), 0, S.mis.path.length - 1),
        phase: ['route', 'arret', 'rampe'].includes(d.mis.phase) ? d.mis.phase : 'route',
        tw: n(d.mis.tw),
        stopDone: !!d.mis.stopDone,
      });
    }
  } else S.mis = null;
}
function onRemote(d) {
  if (isMaster && performance.now() - bootT > 1500) return;
  lastRemote = performance.now();
  if (isMaster) {
    isMaster = false;
  }
  appliquer(d);
}
function remoteTrigger(id) {
  const m = { id: String(id) };
  try {
    bc && bc.postMessage({ k: 'declencher', d: m });
  } catch (e) {}
  try {
    room && room.emit('declencher', m);
  } catch (e) {}
}
function onTrigger(d) {
  if (!isMaster || !d || typeof d.id !== 'string') return;
  const id = d.id;
  if (SCEN[id]) basculer(id);
  else if (id === 'au') pressAU();
  else if (id === 'f4') reprise();
  else if (id === 'f9') rearmer();
  else if (id === 'retablir') retablir();
  else if (id.startsWith('mode:')) setMode(id.slice(5));
}
if (bc)
  bc.onmessage = e => {
    const m = e.data || {};
    if (m.k === 'etat') onRemote(m.d);
    if (m.k === 'declencher') onTrigger(m.d);
  };
const bootT = performance.now();
const narrow = matchMedia('(max-width:700px)').matches;
if (narrow) isMaster = false;
(async () => {
  try {
    if (window.claude && typeof window.claude.use === 'function') {
      room = await window.claude.use('room');
      if (room) {
        room.on('etat', d => onRemote(d));
        room.on('declencher', d => onTrigger(d));
      }
    }
  } catch (e) {
    room = null;
  }
})();
function prendreMain() {
  isMaster = true;
}
$('#role').addEventListener('click', () => {
  if (!isMaster) {
    prendreMain();
  }
});
let lastBc = 0,
  lastRoom = 0;
function diffuser(now) {
  if (!isMaster) return;
  if (bc && now - lastBc > 50) {
    lastBc = now;
    try {
      bc.postMessage({ k: 'etat', d: snapshot(false) });
    } catch (e) {}
  }
  if (room && now - lastRoom > 250) {
    lastRoom = now;
    try {
      const r = room.emit('etat', snapshot(true));
      if (r && r.catch) r.catch(() => {});
    } catch (e) {}
  }
}
