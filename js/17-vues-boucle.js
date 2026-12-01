/*
 * TH-01 · 17-vues-boucle.js
 * Navigation entre les vues et boucle principale (simulation + affichage).
 */
/* ---------- Vues ---------- */
const VIEWS = ['simulateur', 'ecran-1', 'ecran-2', 'ecran-3', 'problemes', 'parametres'];
let vue = 'simulateur';
function route() {
  const h = location.hash.slice(1);
  vue = VIEWS.includes(h) ? h : narrow ? 'problemes' : 'simulateur';
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + vue));
  $$('nav a').forEach(a => a.classList.toggle('on', a.dataset.v === vue));
}
addEventListener('hashchange', route);
route();
const QR_SVG = (() => {
  try {
    if (/^https?:$/.test(location.protocol) && typeof qrcode === 'function') {
      const q = qrcode(0, 'M');
      q.addData(location.origin + location.pathname);
      q.make();
      return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'Code QR du simulateur' });
    }
  } catch (e) {}
  return '';
})();
if (QR_SVG) $('#qr').innerHTML = QR_SVG;
else
  $('#qr').innerHTML =
    '<div class="sm" style="color:#111;padding:8px">Le code QR apparaît une fois la page en ligne</div>';

/* ---------- Boucle ---------- */
let last = performance.now(),
  fr = 0,
  uiT = 0,
  vue3 = 'suivi';
function boucle(now) {
  const dtr = Math.min(0.1, (now - last) / 1000);
  last = now;
  fr++;
  manette();
  if (isMaster && !paused) {
    let n = Math.round((dtr * tf) / Math.max(0.0005, P.dt_s || 0.001));
    n = Math.min(n, 4000);
    const dt = (dtr * tf) / Math.max(1, n);
    for (let i = 0; i < n; i++) step(dt);
  }
  if (!isMaster && performance.now() - lastRemote > 3000 && performance.now() - bootT > 3000) {
    isMaster = true;
  }
  diffuser(now);
  try {
    if (vue === 'simulateur') {
      if (vue3 === 'carte' || !g3()) drawMap($('#cv-map'), true);
      else renderCam($('#cv-map'), vue3, true);
      if (fr % 2 === 0)
        renderCam($('#cv-mini'), vue3 === 'suivi' ? 'avant' : vue3 === 'avant' ? 'suivi' : 'avant', false);
    }
    if (vue === 'ecran-1') {
      const cvOf = k => (k === 'avant' ? $('#cv-cam') : $('#e1>.cam[data-cam="' + k + '"] canvas'));
      if (camZoom) renderCam(cvOf(camZoom), camZoom, true);
      else {
        renderCam($('#cv-cam'), 'avant', true);
        const o = ['gauche', 'droite', 'arriere'][fr % 3];
        renderCam(cvOf(o), o, true);
        if (fr % 2 === 0) dessus($('#cv-dessus'));
      }
    }
    if (vue === 'ecran-3') {
      if (fr % 3 === 0) renderLidar($('#cv-lidar'));
      drawMap($('#cv-map3'), false);
    }
  } catch (err) {
    console.error(err);
  }
  if (now - uiT > 200) {
    uiT = now;
    try {
      majUI();
    } catch (err) {
      console.error(err);
    }
  }
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);
window.__sim = {
  g3: () => G3,
  g3info: () => [typeof THREE, !!G3, G3err, G3 && G3.info(), G3ms],
  tp: t => {
    const bl = balloon(N[t], termU(t));
    return [bl.pts[bl.far], termU(t)];
  },
  keys,
  retablir,
  quoiFaire,
  reprise,
  rearmer,
  pressAU,
  get S() {
    return S;
  },
  P,
  lancerMission,
  setMode,
  basculer,
  step,
  MISSIONS,
  free,
  conditions,
  get master() {
    return isMaster;
  },
};
