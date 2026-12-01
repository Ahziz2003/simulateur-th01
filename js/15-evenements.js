/*
 * TH-01 · 15-evenements.js
 * Clavier, boutons, commandes tactiles et raccourcis (F1, F2, F4, F9, 5 à 8, Espace).
 */
/* ---------- Événements ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.sc) {
    basculer(b.dataset.sc);
    return;
  }
  if (b.dataset.m) {
    S.misSel = b.dataset.m;
    return;
  }
  if (b.dataset.tf) {
    tf = Number(b.dataset.tf);
    $$('[data-tf]').forEach(x => x.classList.toggle('on', x === b));
    return;
  }
  if (b.dataset.mode) {
    setMode(b.dataset.mode);
    return;
  }
  if (b.dataset.vue3) {
    vue3 = b.dataset.vue3;
    $$('[data-vue3]').forEach(x => x.classList.toggle('on', x === b));
    return;
  }
  if (b.classList.contains('cam') && b.dataset.cam) {
    zoomCam(b.dataset.cam);
    return;
  }
  switch (b.id) {
    case 'b-au':
      if (isMaster) pressAU();
      else remoteTrigger('au');
      break;
    case 'b-semi':
      setMode('semi');
      break;
    case 'b-man':
      setMode('manuel');
      break;
    case 'b-f4':
      reprise();
      break;
    case 'b-f9':
      rearmer();
      break;
    case 'b-go':
      if (isMaster) lancerMission(S.misSel);
      break;
    case 'b-stopm':
      if (isMaster) {
        S.mis = null;
        if (S.mode === 'semi') S.mode = 'arret';
        journal('Mission annulée');
      }
      break;
    case 'b-pause':
      paused = !paused;
      b.textContent = paused ? 'Reprendre' : 'Pause';
      break;
    case 'b-reset':
      S = etatInitial();
      Object.assign(P, PDEF);
      rendreParams();
      rendreScen();
      msg('Simulation réinitialisée.');
      break;
    case 'b-ret':
      retablir();
      break;
    case 'b-guid':
      S.guidage = !S.guidage;
      b.classList.toggle('on', S.guidage);
      b.setAttribute('aria-pressed', S.guidage);
      b.textContent = 'Guidage de trajectoire : ' + (S.guidage ? 'activé' : 'désactivé');
      break;
    case 'follow':
      follow = !follow;
      b.classList.toggle('on', follow);
      b.setAttribute('aria-pressed', follow);
      break;
    case 'b-ack':
      acquitter();
      break;
    case 'b-hist':
      ouvrirHist();
      break;
    case 'dlg-x':
      $('#dlg').classList.remove('on');
      break;
    case 'b-copy':
      try {
        navigator.clipboard.writeText(JSON.stringify(P, null, 2)).then(
          () => (b.textContent = 'Copié'),
          () => (b.textContent = 'Copie refusée'),
        );
      } catch (err) {
        b.textContent = 'Copie refusée';
      }
      break;
    case 'b-pdef':
      Object.assign(P, PDEF);
      rendreParams();
      break;
  }
});
function acquitter() {
  const a = alarmesTriees().find(x => !x.ack);
  if (a) {
    a.ack = true;
    journal('Alarme acquittée : ' + a.txt);
  }
}
function ouvrirHist() {
  $('#dlg-c').innerHTML =
    S.journal
      .slice()
      .reverse()
      .map(
        j =>
          '<div class="kv"><span>' +
          esc(j.txt) +
          '</span><span class="mut" style="font-size:13px;font-weight:400">' +
          esc(horlogeAt(j.t)) +
          '</span></div>',
      )
      .join('') || 'Aucun événement.';
  $('#dlg').classList.add('on');
}
const LMAP = {
  a: acquitter,
  h: ouvrirHist,
  z: () => {
    if (Math.abs(S.tr.v) < 0.2 && S.mode === 'manuel') {
      S.tr.dir *= -1;
      journal('Marche ' + (S.tr.dir > 0 ? 'avant' : 'arrière'));
    }
  },
};
const KMAP = {
  F1: () => setMode('semi'),
  F2: () => setMode('manuel'),
  F4: reprise,
  F9: rearmer,
  Space: () => {
    if (isMaster) pressAU();
    else remoteTrigger('au');
  },
  Digit5: () => zoomCam('avant'),
  Digit6: () => zoomCam('arriere'),
  Digit7: () => zoomCam('gauche'),
  Digit8: () => zoomCam('droite'),
  F5: () => zoomCam('avant'),
  F6: () => zoomCam('arriere'),
  F7: () => zoomCam('gauche'),
  F8: () => zoomCam('droite'),
  Escape: () => {
    $('#dlg').classList.remove('on');
    camZoom = null;
  },
};
addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,select,textarea')) return;
  if (
    [
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'F1',
      'F2',
      'F4',
      'F5',
      'F6',
      'F7',
      'F8',
      'F9',
    ].includes(e.code)
  )
    e.preventDefault();
  if (!e.repeat) {
    if (KMAP[e.code]) KMAP[e.code]();
    else if (e.key && LMAP[e.key.toLowerCase()]) LMAP[e.key.toLowerCase()]();
  }
  keys[e.code] = true;
});
addEventListener('keyup', e => {
  keys[e.code] = false;
});
const padOff = e => {
  const b = e.target.closest && e.target.closest('[data-k]');
  if (b) {
    keys[b.dataset.k] = false;
    b.classList.remove('on');
  }
};
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('[data-k]');
  if (!b) return;
  e.preventDefault();
  keys[b.dataset.k] = true;
  b.classList.add('on');
  try {
    b.setPointerCapture(e.pointerId);
  } catch (_) {}
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => document.addEventListener(t, padOff));
addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});
function manette() {
  try {
    const g = navigator.getGamepads && [...navigator.getGamepads()].find(x => x);
    if (!g) {
      gp = null;
      return;
    }
    const ax = x => (Math.abs(x) < 0.05 ? 0 : x);
    gp = {
      d: ax(g.axes[0] || 0),
      u: g.buttons[7] ? g.buttons[7].value : Math.max(0, -ax(g.axes[1] || 0)),
      b: g.buttons[6] ? g.buttons[6].value : Math.max(0, ax(g.axes[1] || 0)),
    };
  } catch (e) {
    gp = null;
  }
}
