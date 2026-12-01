/*
 * TH-01 · 12-interface.js
 * Mise à jour des trois écrans (Écran 1, Écran 2, Écran 3) et du simulateur.
 */
/* ---------- Rendu : interface ---------- */
const BADGE = {
  semi: ['b-semi', 'Semi-autonome'],
  manuel: ['b-manuel', 'Manuel'],
  arret: ['b-arret', 'Arrêt'],
};
const ICK = ok =>
  ok
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3DCB6C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF8A8D" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const horloge = () => {
  const s = Math.floor(8 * 3600 + 30 * 60 + S.t);
  return (
    String(Math.floor(s / 3600) % 24).padStart(2, '0') +
    ':' +
    String(Math.floor(s / 60) % 60).padStart(2, '0') +
    ':' +
    String(s % 60).padStart(2, '0')
  );
};
const etiq = e =>
  ({ personne: 'Personne', chargeuse: 'Chargeuse', foreuse: 'Foreuse' })[e.type] || 'Obstacle';
function phaseTxt() {
  const m = S.mis;
  if (!m) return 'Aucune mission';
  const e = m.et[m.k];
  if (m.phase === 'arret') return e.arret.label + ' · ' + fmt(Math.max(0, m.tw)) + ' s';
  if (m.phase === 'rampe') return 'Arrêt au haut de la rampe : passez en manuel';
  return 'Trajet vers ' + TERM[e.nodes[e.nodes.length - 1]].nom;
}
function alarmesTriees() {
  return S.alarms.slice().sort((a, b) => SEVO[a.sev] - SEVO[b.sev] || b.t - a.t);
}
function alHTML(a) {
  return (
    '<div class="al ' +
    a.sev +
    (a.ack ? ' ack' : '') +
    '"><span class="sev">' +
    { critique: 'CRITIQUE', avert: 'AVERTISSEMENT', info: 'INFO' }[a.sev] +
    '</span><span class="tx">' +
    esc(a.txt) +
    '</span><span class="sm mut">' +
    (a.ack ? 'acquittée · ' : '') +
    esc(horlogeAt(a.t)) +
    '</span></div>'
  );
}
const horlogeAt = t => {
  const s = Math.floor(8 * 3600 + 30 * 60 + t);
  return (
    String(Math.floor(s / 3600) % 24).padStart(2, '0') +
    ':' +
    String(Math.floor(s / 60) % 60).padStart(2, '0')
  );
};
function majUI() {
  const T = S.tr,
    v = Math.abs(T.v) * 3.6,
    [bc, bt] = BADGE[S.mode] || BADGE.arret;
  $$('[data-badge]').forEach(e => {
    e.className = 'badge ' + bc;
    e.textContent = bt;
  });
  $$('[data-clock]').forEach(e => (e.textContent = horloge()));
  const lc = S.hbLost || !S.link ? 'c' : S.lat * 1000 > P.latence_alerte_ms ? 'w' : '';
  $$('[data-link]').forEach(
    e =>
      (e.innerHTML =
        '<span style="display:flex;align-items:center;gap:6px"><span class="dot ' +
        lc +
        '"></span>' +
        (S.hbLost ? 'Liaison perdue' : 'Liaison ' + fmt(S.lat * 1000) + ' ms') +
        '</span>'),
  );
  const sb = $('#s-badge');
  sb.className = 'badge ' + bc;
  sb.textContent = bt;
  $('#s-v').textContent = fmt(v, 1);
  $('#s-vp').textContent = fmt(S.vcap * 3.6, 1) + ' km/h';
  $('#s-ph').textContent = quoiFaire();
  $('#e1hint').textContent = quoiFaire();
  rendreScen();
  const act = Object.keys(S.scen).filter(k => SCEN[k]);
  $('#scen-act').textContent = act.length
    ? 'Actifs : ' +
      act
        .map(
          k =>
            SCEN[k].n + (SCEN[k].dur ? ' (' + fmt(Math.max(0, SCEN[k].dur - (S.t - S.scen[k]))) + ' s)' : ''),
        )
        .join(', ')
    : 'Aucun problème actif.';
  $('#b-semi').classList.toggle('on', S.mode === 'semi');
  $('#b-man').classList.toggle('on', S.mode === 'manuel');
  $('#b-au').classList.toggle('on', S.au);
  $('#b-f9').disabled = !S.au;
  $('#b-f4').disabled = !S.hbLost;
  $$('#missions .btn').forEach(b => b.classList.toggle('on', b.dataset.m === S.misSel));
  $('#b-stopm').disabled = !S.mis;
  // écran 1
  $('#e1v').textContent = fmt(v, 0);
  $('#e1vp').textContent = fmt(S.vcap * 3.6, 1) + ' km/h';
  $('#e1ch').textContent = fmt(T.charge / 1000, 1) + ' t';
  $('#e1fu').textContent = fmt((S.fuel / P.reservoir_l) * 100, 0) + ' %';
  $('#e1art').textContent = fmt(angN(yawAr(T) - T.yaw) / DEG, 1) + '°';
  $('#e1').classList.toggle('zoom', !!camZoom);
  $$('#e1>.cam[data-cam]').forEach(c => c.classList.toggle('z', c.dataset.cam === camZoom));
  {
    const dl = S.det
      .slice()
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 3);
    $('#e1det').innerHTML = dl.length
      ? dl
          .map(
            e =>
              '<div><b' +
              (e.inC ? ' style="color:var(--red)"' : '') +
              '>' +
              etiq(e) +
              '</b> · ' +
              fmt(e.dist) +
              ' m' +
              (e.inC ? ' · dans le couloir' : '') +
              '</div>',
          )
          .join('')
      : '<span class="mut">Rien dans le champ des capteurs.</span>';
    $('#e1cams').innerHTML = ['avant', 'arriere', 'gauche', 'droite']
      .map(k => {
        const ko = !S.power || (k === 'avant' && !!S.scen.camera);
        return (
          '<div class="ecam' +
          (ko ? ' ko' : '') +
          '"><i></i>' +
          CAMS[k].n +
          ' · F' +
          CAMS[k].k +
          '<b>' +
          (!S.power ? 'Hors tension' : ko ? 'Panne' : 'OK') +
          '</b></div>'
        );
      })
      .join('');
  }
  $('#e1dir').textContent = 'Sens de marche : ' + (T.dir > 0 ? 'avant' : 'arrière');
  const wn = $('#e1warn');
  const n = S.near;
  let wt = '',
    wc = '';
  if (S.hbLost) {
    wt = 'LIAISON PERDUE — camion immobilisé';
    wc = 'c';
  } else if (S.au) {
    wt = 'ARRÊT D’URGENCE';
    wc = 'c';
  } else if (n && n.dist < P.zone_arret_m) {
    wt = 'ARRÊT : ' + etiq(n).toLowerCase() + ' à ' + fmt(n.dist) + ' m';
    wc = 'c';
  } else if (n && n.dist < P.zone_alerte_m) {
    wt = etiq(n) + ' à ' + fmt(n.dist) + ' m — ralentir';
    wc = 'w';
  } else if (S.lat * 1000 > P.latence_alerte_ms) {
    wt = 'Latence ' + fmt(S.lat * 1000) + ' ms — vitesse réduite';
    wc = 'w';
  } else if (S.mis && S.mis.phase === 'rampe') {
    wt = 'Rampe : passez en manuel (F2)';
    wc = 'w';
  }
  wn.className = 'warn ' + wc;
  wn.textContent = wt;
  // écran 2
  $$('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === S.mode));
  $('#e2ck').innerHTML = conditions()
    .map(
      c =>
        '<div class="ck">' +
        ICK(c.ok) +
        '<span' +
        (c.ok ? '' : ' style="color:var(--red)"') +
        '>' +
        esc(c.t) +
        '</span></div>',
    )
    .join('');
  $('#e2v').textContent = fmt(v, 0);
  $('#e2dir').textContent = T.dir > 0 ? 'marche avant' : 'marche arrière';
  const lim = S.mode === 'manuel' ? P.vitesse_zone_kmh : P.vitesse_nominale_kmh;
  $('#e2lim').textContent = fmt(lim);
  $('#e2vp').textContent = fmt(S.vcap * 3.6, 1) + ' km/h';
  const ang = k => Math.PI - clamp(k / 30, 0, 1) * Math.PI,
    pt = (k, r) => [200 + r * Math.cos(ang(k)), 190 - r * Math.sin(ang(k))];
  const pv = pt(v, 150),
    pl = pt(lim, 150);
  $('#g-val').setAttribute('d', 'M 50 190 A 150 150 0 0 1 ' + pv[0].toFixed(1) + ' ' + pv[1].toFixed(1));
  $('#g-lim').setAttribute(
    'd',
    'M ' + pl[0].toFixed(1) + ' ' + pl[1].toFixed(1) + ' A 150 150 0 0 1 350 190',
  );
  const pn = pt(v, 128);
  $('#g-n').setAttribute('x2', pn[0].toFixed(1));
  $('#g-n').setAttribute('y2', pn[1].toFixed(1));
  const m = S.mis;
  $('#e2mis').textContent = m
    ? m.M.nom + ' — ' + phaseTxt()
    : 'Aucune mission. Choisissez-en une dans le simulateur.';
  $('#e2cyc').textContent = m && m.M.boucle ? 'cycle ' + (S.cycle + 1) : '';
  if (m) {
    const it = [];
    m.et.forEach((e, i) => {
      const dest = TERM[e.nodes[e.nodes.length - 1]];
      it.push({
        t: 'Vers ' + (dest ? dest.nom.split(' (')[0] : ''),
        st: i < m.k ? 'd' : i === m.k ? (m.phase === 'arret' || m.stopDone ? 'd' : 'c') : '',
      });
      if (e.arret)
        it.push({
          t: e.arret.label,
          st: i < m.k ? 'd' : i === m.k ? (m.phase === 'arret' ? 'c' : m.stopDone ? 'd' : '') : '',
        });
    });
    $('#e2steps').innerHTML = it
      .slice(0, 4)
      .map(x => '<li class="' + x.st + '"><i></i>' + esc(x.t) + '</li>')
      .join('');
    const p = m.path;
    const rest = p[p.length - 1].s - p[m.idx].s;
    $('#e2rest').textContent =
      fmt(rest) + ' m · ≈ ' + fmt(rest / (P.vitesse_nominale_kmh / 3.6) / 60, 1) + ' min';
  } else {
    $('#e2steps').innerHTML = '';
    $('#e2rest').textContent = '—';
  }
  const chg = T.charge / 1000;
  $('#e2ch').innerHTML =
    fmt(chg, 1) +
    ' t sur ' +
    fmt(P.charge_max_kg / 1000) +
    ' t' +
    (T.charge > P.charge_max_kg
      ? ' <span class="st" style="background:var(--amb);color:#1A1205">Surcharge</span>'
      : T.charge >= (P.charge_max_kg * P.charge_complete_pct) / 100
        ? ' <span class="st" style="background:var(--grnBg);color:#6EE596">Charge complète</span>'
        : '');
  const te = S.tel;
  $('#e2tel').innerHTML = [
    ['Charge utile', fmt(chg, 1) + ' t'],
    ['Pression hydraulique', fmt(te.hyd) + ' bar'],
    ['Pression d’huile', fmt(te.huile, 1) + ' bar'],
    ['Température moteur', fmt(te.temp) + ' °C'],
    ['Pression des pneus', fmt(te.pneus, 1) + ' bar'],
  ]
    .map(([a, b]) => '<div class="kv"><span>' + a + '</span><span>' + b + '</span></div>')
    .join('');
  const fp = (S.fuel / P.reservoir_l) * 100;
  $('#e2fuel').textContent = fmt(fp) + ' % · ≈ ' + fmt(S.fuel / P.conso_l_h, 1) + ' h';
  $('#e2fb').style.width = clamp(fp, 0, 100) + '%';
  $('#e2fb').style.background = fp < P.seuil_carburant_pct ? 'var(--amb)' : 'var(--m2)';
  const al = alarmesTriees();
  $('#e2nb').textContent = al.length
    ? '· ' + al.filter(a => !a.ack).length + ' non acquittée(s)'
    : '· aucune';
  $('#e2al').innerHTML = al.length ? al.map(alHTML).join('') : '<div class="sm mut">Aucune alarme.</div>';
  const sens = [
    ['Caméras', S.scen.camera ? 'c' : '', S.scen.camera ? '3/4' : '4/4 OK'],
    [
      'LiDAR',
      S.scen.lidar ? 'c' : S.scen.poussiere ? 'w' : '',
      S.scen.lidar ? 'hors service' : (LIDARS[P.lidar_modele] || LIDARS.OS1).nom + ' OK',
    ],
    ['PLC', S.power ? '' : 'c', S.power ? 'OK' : 'hors tension'],
    ['Capteur de vitesse', S.power ? '' : 'c', S.power ? 'OK' : '—'],
    ['Localisation', S.loc > P.localisation_max_m ? 'w' : '', '±' + fmt(S.loc, 1) + ' m'],
  ];
  $('#e2sens').innerHTML =
    '<div class="l"><b style="font-size:15px">Capteurs</b>' +
    sens
      .map(
        ([a, c, t]) =>
          '<span style="display:flex;align-items:center;gap:6px"><span class="dot ' +
          c +
          '"></span>' +
          a +
          ' ' +
          esc(t) +
          '</span>',
      )
      .join('') +
    '</div>';
  // écran 3
  const deb = (S.scen.camera ? 3 : 4) * P.debit_camera_mbit_s + P.debit_donnees_mbit_s;
  $('#e3t').innerHTML = [
    [
      'Latence de commande',
      '<span class="dot ' + lc + '"></span>' + (S.hbLost ? '—' : fmt(S.lat * 1000) + ' ms'),
      'Vidéo ' +
        fmt(P.latence_video_ms) +
        ' ms · alerte ' +
        P.latence_alerte_ms +
        ' ms · max ' +
        fmt(P.latence_max_s * 1000) +
        ' ms',
    ],
    [
      'Signal radio',
      '<span class="dot ' +
        (S.rssi < P.rssi_perte_dbm ? 'c' : S.rssi < P.rssi_alerte_dbm ? 'w' : '') +
        '"></span>' +
        fmt(S.rssi) +
        ' dBm',
      'Alerte ' + P.rssi_alerte_dbm + ' · perte ' + P.rssi_perte_dbm + ' dBm',
    ],
    ['Antenne active', esc(S.ant), 'Changement d’antenne : ' + P.handover_ms + ' ms'],
    [
      'Débit',
      fmt(deb) + ' Mbit/s',
      fmt((deb / P.fibre_capacite_mbit_s) * 100, 1) + ' % de la fibre 1 Gbit/s',
    ],
    [
      'Signal de vie',
      '<span class="dot ' +
        (S.hbLost ? 'c' : S.hbMissS ? 'w' : '') +
        '"></span>' +
        (S.hbLost ? 'Perdu' : 'OK'),
      'Toutes les ' +
        P.heartbeat_periode_ms +
        ' ms · ' +
        Math.min(S.hbMissS, 3) +
        ' sur ' +
        P.heartbeat_manques_max +
        ' manqués',
    ],
  ]
    .map(
      ([a, b, c]) =>
        '<div class="tile"><div class="sm mut">' +
        a +
        '</div><div class="v">' +
        b +
        '</div><div class="sm mut">' +
        c +
        '</div></div>',
    )
    .join('');
  $('#e3lm').textContent = (LIDARS[P.lidar_modele] || LIDARS.OS1).nom + ' · ' + P.lidar_hz + ' Hz';
  $('#e3mis').textContent = m ? 'Mission ' + m.id + ' : ' + phaseTxt() : 'Aucune mission';
  // problèmes
  $('#pb-live').textContent =
    (m ? m.M.nom + ' · ' : '') +
    fmt(v, 1) +
    ' km/h · ' +
    (S.hbLost ? 'liaison perdue' : 'liaison ' + fmt(S.lat * 1000) + ' ms') +
    ' · carburant ' +
    fmt(fp) +
    ' %';
  $('#pb-al').innerHTML =
    al.slice(0, 3).map(alHTML).join('') || '<div class="sm mut">Aucune alarme en cours.</div>';
  for (const pr of PROBLEMES) {
    const el = document.getElementById('pb-' + pr.id);
    if (!el) continue;
    const act = !!S.scen[pr.id] || (pr.al || []).some(id => S.alarms.some(a => a.id === id));
    el.classList.toggle('act', act);
    el.querySelector('.st').textContent = act ? 'Actif' : 'Surveillé';
  }
  $('#role').textContent = isMaster
    ? 'Simulation sur ce poste' + (room ? ' · diffusée' : '')
    : performance.now() - lastRemote < 2500
      ? 'Relié à la simulation'
      : 'En attente de la simulation…';
}
