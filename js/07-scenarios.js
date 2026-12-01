/*
 * TH-01 · 07-scenarios.js
 * Scénarios de problèmes tirés du rapport et réaction du camion à chacun.
 */
/* ---------- Scénarios (problèmes) ---------- */
const SCEN = {
  personne: {
    n: 'Personne devant',
    f(on) {
      if (on) {
        const T = S.tr;
        let x, y;
        if (S.mis) {
          const p = S.mis.path;
          const j = Math.min(p.length - 1, S.mis.idx + 40);
          x = p[j].x;
          y = p[j].y;
        } else {
          x = T.x + Math.cos(T.yaw) * 40;
          y = T.y + Math.sin(T.yaw) * 40;
        }
        if (!free(x, y)) {
          x = T.x + Math.cos(T.yaw) * 25;
          y = T.y + Math.sin(T.yaw) * 25;
        }
        S.persons.push({
          id: 'P4',
          x,
          y,
          spawn: true,
          stage: 0,
          life: 120,
          home: [x + (x - T.x) * 0.5, y + (y - T.y) * 0.5],
        });
        journal('Travailleur dans la galerie devant le camion');
      } else S.persons = S.persons.filter(p => !p.spawn);
    },
    once: true,
  },
  recul: {
    n: 'Obstacle en recul',
    dur: 40,
    f(on) {
      S.obst = [];
      if (on) {
        const T = S.tr;
        S.obst.push({
          id: 'O1',
          x: T.x - Math.cos(T.yaw) * (P.longueur_m / 2 + 12),
          y: T.y - Math.sin(T.yaw) * (P.longueur_m / 2 + 12),
        });
      }
    },
  },
  liaison: { n: 'Coupure de liaison', dur: 8, f() {} },
  latence: { n: 'Latence élevée', dur: 20, f() {} },
  antenne: {
    n: 'Changement d’antenne',
    f(on) {
      if (on) {
        const o = POI.antennes
          .filter(a => a.n !== S.ant)
          .sort((a, b) => Math.hypot(a.x - S.tr.x, a.y - S.tr.y) - Math.hypot(b.x - S.tr.x, b.y - S.tr.y))[0];
        pulse('ant', 'info', 'Changement d’antenne ' + S.ant + ' → ' + o.n, 3);
        S.ant = o.n;
        S.hoUntil = S.t + P.handover_ms / 1000;
      }
    },
    once: true,
  },
  au: {
    n: 'Arrêt d’urgence',
    f(on) {
      if (on) pressAU();
    },
    once: true,
  },
  lidar: { n: 'Panne du LiDAR', dur: 30, f() {} },
  camera: { n: 'Panne caméra avant', dur: 30, f() {} },
  localisation: { n: 'Localisation incertaine', dur: 20, f() {} },
  carburant: {
    n: 'Carburant bas',
    f(on) {
      if (on) S.fuel = P.reservoir_l * 0.252;
    },
    once: true,
  },
  surcharge: {
    n: 'Surcharge',
    f(on) {
      S.tr.charge = on ? 43200 : 38500;
    },
  },
  rampe: {
    n: 'Essai : semi en rampe',
    f(on) {
      P.pente_max_semi_pct = on ? 12 : PDEF.pente_max_semi_pct;
      rendreParams();
    },
  },
  engin: {
    n: 'Engin proche',
    f(on) {
      if (on) {
        const T = S.tr;
        const l = S.lhd;
        l.x = T.x + Math.cos(T.yaw + 0.4) * 35;
        l.y = T.y + Math.sin(T.yaw + 0.4) * 35;
        if (!free(l.x, l.y)) {
          l.x = T.x - Math.cos(T.yaw) * 35;
          l.y = T.y - Math.sin(T.yaw) * 35;
        }
        l.wait = 15;
      }
    },
    once: true,
  },
  alimentation: {
    n: 'Perte d’alimentation',
    dur: 10,
    f(on) {
      S.power = !on;
      if (on) {
        S.mode = 'arret';
        journal('Perte d’alimentation');
      }
    },
  },
  poussiere: { n: 'Poussière', dur: 60, f() {} },
  mouille: { n: 'Sol mouillé', dur: 60, f() {} },
  distrait: { n: 'Opérateur distrait', dur: 30, f() {} },
  pirate: { n: 'Commande pirate', dur: 15, f() {} },
};
function basculer(id) {
  if (!SCEN[id]) return;
  if (!isMaster) {
    remoteTrigger(id);
    return;
  }
  const sc = SCEN[id];
  if (sc.once) {
    sc.f(true);
    S.scen[id] = S.t;
    setTimeout(() => {
      delete S.scen[id];
      rendreScen();
    }, 4000);
  } else {
    const on = !S.scen[id];
    if (on) S.scen[id] = S.t;
    else delete S.scen[id];
    sc.f(on);
  }
  journal((S.scen[id] ? 'Problème déclenché : ' : 'Problème arrêté : ') + sc.n);
  rendreScen();
}
function retablir() {
  if (!isMaster) {
    remoteTrigger('retablir');
    return;
  }
  for (const k of Object.keys(S.scen)) {
    const sc = SCEN[k];
    delete S.scen[k];
    if (sc && !sc.once) sc.f(false);
  }
  S.persons = S.persons.filter(p => !p.spawn);
  S.obst = [];
  S.au = false;
  S.power = true;
  S.stopLatch = false;
  S.clearT = 0;
  S.hbLost = false;
  S.hbMiss = 0;
  S.hbMissS = 0;
  alarm('coll', false);
  P.pente_max_semi_pct = PDEF.pente_max_semi_pct;
  if (S.tr.charge > P.charge_max_kg) S.tr.charge = 38500;
  rendreParams();
  S.mode = 'manuel';
  journal('Tout rétabli (simulation)');
  msg('Tout est rétabli. Vous êtes en manuel : ↑ pour avancer.');
  rendreScen();
}
function quoiFaire() {
  const T = S.tr;
  if (S.au) return 'Arrêt d’urgence : F9 pour réarmer, puis F2 ou F1.';
  if (!S.power) return 'Pas d’alimentation : attendez la fin du problème ou « Tout rétablir ».';
  if (S.hbLost)
    return S.link && S.hbOkRun >= 3
      ? 'Le signal est revenu : F4 pour reprendre en manuel.'
      : 'Liaison coupée : le camion attend le retour du signal.';
  if (S.stopLatch)
    return 'Obstacle devant : attendez qu’il parte, ou maintenez ↓ à l’arrêt pour la marche arrière.';
  if (S.alarms.some(a => a.id === 'coll'))
    return 'Contact avec la paroi : braquez (← →) ou maintenez ↓ à l’arrêt pour reculer.';
  if (S.mode === 'arret')
    return S.mis
      ? 'Mode Arrêt : F1 semi-autonome ou F2 pour conduire.'
      : 'Mode Arrêt : F2 pour conduire, ou lancez une mission.';
  if (S.mode === 'semi' && S.stopWhy) return S.stopWhy;
  if (S.mis && S.mis.phase === 'rampe') return 'Rampe : passez en manuel (F2), puis ↑ pour descendre.';
  if (S.mode === 'manuel')
    return T.dir > 0
      ? 'Manuel : ↑ avancer, ↓ freiner, ← → braquer. ↓ maintenu à l’arrêt = marche arrière.'
      : 'Marche arrière : ↓ recule, ↑ freine. ↑ maintenu à l’arrêt = marche avant.';
  return S.slowWhy || phaseTxt();
}
function pressAU() {
  S.au = true;
  S.auT = S.t;
  S.mode = 'arret';
  journal('Arrêt d’urgence actionné');
}
function setMode(m) {
  if (!isMaster) {
    remoteTrigger('mode:' + m);
    return;
  }
  if (m === 'semi') {
    if (S.au) {
      msg('Réarmez d’abord l’arrêt d’urgence (F9).');
      return;
    }
    if (!S.mis) {
      msg('Lancez d’abord une mission.');
      return;
    }
    const bad = conditions().filter(c => !c.ok);
    if (bad.length) {
      msg('Semi-autonome refusé : ' + bad.map(c => c.t.toLowerCase()).join(', ') + '.');
      return;
    }
    S.stopLatch = false;
  }
  if (m === 'manuel' && (S.au || S.hbLost)) {
    msg(
      S.au
        ? 'Réarmez d’abord l’arrêt d’urgence (F9).'
        : 'Liaison perdue : attendez le retour du signal puis F4.',
    );
    return;
  }
  S.mode = m;
  alarm('coll', false);
  journal('Mode : ' + { semi: 'semi-autonome', manuel: 'manuel', arret: 'arrêt' }[m]);
  if (m === 'semi') msg('Semi-autonome actif. L’opérateur supervise ; F2 reprend la main à tout moment.');
}
function reprise() {
  if (!isMaster) {
    remoteTrigger('f4');
    return;
  }
  if (!S.hbLost) {
    msg('Aucune coupure en cours.');
    return;
  }
  if (S.link && S.hbOkRun >= 3) {
    S.hbLost = false;
    S.hbMiss = 0;
    S.mode = 'manuel';
    journal('Connexion rétablie, reprise en manuel (F4)');
    msg('Connexion rétablie. Vous êtes en manuel.');
  } else msg('Le signal n’est pas revenu.');
}
function rearmer() {
  if (!isMaster) {
    remoteTrigger('f9');
    return;
  }
  if (!S.au) return;
  S.au = false;
  S.mode = 'arret';
  journal('Réarmement après arrêt d’urgence (F9) — raison : essai');
  msg('Système réarmé, mode Arrêt. Choisissez F1 ou F2.');
}
function msg(t) {
  S.msg = t;
  const e = $('#sim-msg');
  if (e) e.textContent = t;
}
