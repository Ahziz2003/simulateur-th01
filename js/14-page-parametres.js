/*
 * TH-01 · 14-page-parametres.js
 * Page Paramètres : tableau de tous les paramètres et export JSON.
 */
/* ---------- Paramètres ---------- */
function rendreParams() {
  $('#ptab').innerHTML = PGROUPS.map(
    ([g, ks]) =>
      '<h2 style="font-size:15px;margin:14px 0 4px">' +
      g +
      '</h2><table><tbody>' +
      ks
        .map(
          k =>
            '<tr><td><code>' +
            k +
            '</code></td><td style="text-align:right">' +
            (k === 'lidar_modele'
              ? '<select data-p="' +
                k +
                '">' +
                Object.keys(LIDARS)
                  .map(
                    o =>
                      '<option value="' +
                      o +
                      '"' +
                      (P[k] === o ? ' selected' : '') +
                      '>' +
                      LIDARS[o].nom +
                      '</option>',
                  )
                  .join('') +
                '</select>'
              : '<input type="number" step="any" data-p="' +
                k +
                '" value="' +
                P[k] +
                '" aria-label="' +
                k +
                '">') +
            '</td></tr>',
        )
        .join('') +
      '</tbody></table>',
  ).join('');
  $('#pjson').textContent = JSON.stringify(P, null, 2);
}
rendreParams();
document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.p;
  if (!k) return;
  P[k] = k === 'lidar_modele' ? e.target.value : Number(e.target.value);
  $('#pjson').textContent = JSON.stringify(P, null, 2);
});
