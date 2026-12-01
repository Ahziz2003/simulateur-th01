/*
 * TH-01 · 00-outils.js
 * Outils communs : sélecteurs, formats, nombres aléatoires reproductibles.
 */
const $ = s => document.querySelector(s),
  $$ = s => [...document.querySelectorAll(s)];
const esc = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const DEG = Math.PI / 180;
const angN = a => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};
const fmt = (x, d = 0) =>
  Number(x).toLocaleString('fr-CA', { minimumFractionDigits: d, maximumFractionDigits: d });
let seed = 42;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const randn = () => {
  const u = rnd() || 1e-9,
    v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
