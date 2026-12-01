/*
 * TH-01 · 13-problemes.js
 * Gestionnaire des problèmes (page téléphone) : chaque risque et la réaction du camion.
 */
/* ---------- Gestionnaire des problèmes ---------- */
const PROBLEMES = [
  {
    id: 'personne',
    al: ['pers', 'pers2'],
    t: 'Personne devant le camion',
    d: 'LiDAR : personne dans le couloir du camion à moins de 30 m.',
    r: 'Entre 21 et 30 m : vitesse limitée à 10 km/h. Sous 21 m : arrêt automatique. Le semi-autonome reprend seul quand le couloir est libre depuis 3 s.',
    a: 'Écran 1 : cadre et bandeau « ralentir », rouge sous 21 m. Alarme sonore.',
    us: 'US-30, US-31, US-32',
  },
  {
    id: 'recul',
    al: [],
    t: 'Obstacle en marche arrière',
    d: 'LiDAR arrière quand la marche arrière est engagée.',
    r: 'Même règle qu’en marche avant : arrêt sous 21 m.',
    a: 'Cadre sur la vue arrière et bip.',
    us: 'US-33',
  },
  {
    id: 'liaison',
    al: ['liaison'],
    t: 'Perte de liaison',
    d: '3 signaux de vie manqués de suite (300 ms).',
    r: 'Le PLC freine et immobilise le camion. Il ne repart jamais seul : retour du signal, puis F4.',
    a: '« LIAISON PERDUE », alarme critique.',
    us: 'US-07, US-08',
  },
  {
    id: 'latence',
    al: ['lat'],
    t: 'Latence élevée',
    d: 'Latence de commande au-dessus de 150 ms.',
    r: 'Vitesse permise recalculée pour s’arrêter avant 20 m. Au-delà de 375 ms : arrêt.',
    a: 'Pastille orange puis rouge, bandeau, bip.',
    us: 'US-05, US-06',
  },
  {
    id: 'antenne',
    al: ['ant'],
    t: 'Changement d’antenne',
    d: 'Une autre antenne capte plus fort (écart de 3 dB).',
    r: 'Coupure de 100 ms, absorbée par le signal de vie (moins de 3 manqués).',
    a: '« A-09 → A-10 » pendant 3 s.',
    us: 'US-09',
  },
  {
    id: 'au',
    al: ['au'],
    t: 'Arrêt d’urgence',
    d: 'Bouton du poste, sur un canal de sécurité indépendant du logiciel.',
    r: 'Traction coupée et freins serrés en 0,1 s. Réarmement : bouton tiré, F9 et raison.',
    a: '« ARRÊT D’URGENCE », alarme.',
    us: 'US-34, US-35',
  },
  {
    id: 'lidar',
    al: ['lidarp'],
    t: 'Panne du LiDAR',
    d: 'Plus de nuage de points.',
    r: 'Semi-autonome interdit (arrêt s’il est actif). En manuel : 10 km/h au maximum.',
    a: 'Pastille rouge LiDAR, alarme critique.',
    us: 'US-17',
  },
  {
    id: 'camera',
    al: ['camp'],
    t: 'Panne de la caméra avant',
    d: 'Plus d’image sur le flux avant.',
    r: 'Semi-autonome interdit ; manuel limité à 10 km/h. L’opérateur passe sur une autre caméra.',
    a: '« PAS DE SIGNAL », alarme.',
    us: 'US-10, US-17',
  },
  {
    id: 'localisation',
    al: ['locp'],
    t: 'Localisation incertaine',
    d: 'Incertitude de position au-dessus de 0,5 m.',
    r: 'Semi-autonome suspendu, arrêt. La conduite reprend en manuel.',
    a: 'Condition en rouge sur l’écran 2.',
    us: 'US-23',
  },
  {
    id: 'carburant',
    al: ['fuel'],
    t: 'Carburant bas',
    d: 'Niveau sous 25 % du réservoir.',
    r: 'Alarme ; la mission M2 (ravitaillement) est conseillée.',
    a: 'Jauge orange, alarme.',
    us: 'US-16',
  },
  {
    id: 'surcharge',
    al: ['surch'],
    t: 'Surcharge',
    d: 'Pesée au-dessus de 40 t.',
    r: 'Départ en mission refusé tant que la charge dépasse 40 t.',
    a: '« Surcharge » sur l’écran 2.',
    us: 'US-40',
  },
  {
    id: 'rampe',
    al: ['rampe', 'vit'],
    t: 'Rampe de 10 % en semi-autonome',
    d: 'Pente sous le camion ou devant lui plus forte que la pente permise.',
    r: 'Arrêt au haut de la rampe et passage en manuel. L’essai « semi en rampe » montre pourquoi : 0,8 m/s² de freinage ne retient pas les 0,98 m/s² de la pente.',
    a: 'Bandeau « passez en manuel », alarme de survitesse.',
    us: 'US-23, rapport 2.2.7',
  },
  {
    id: 'engin',
    al: ['engin'],
    t: 'Engin à moins de 50 m',
    d: 'Position de la chargeuse et LiDAR.',
    r: 'Alerte ; arrêt si l’engin entre dans le couloir à moins de 21 m.',
    a: 'Alarme et engin sur la carte.',
    us: 'US-21',
  },
  {
    id: 'alimentation',
    al: ['pwr'],
    t: 'Perte d’alimentation',
    d: 'Tension 24 V absente.',
    r: 'Freins à ressort serrés automatiquement (sécurité positive). Plus de télémétrie.',
    a: 'Liaison perdue, alarme critique.',
    us: 'Rapport 2.2.2',
  },
  {
    id: 'poussiere',
    al: [],
    t: 'Poussière',
    d: 'Visibilité caméra de 15 m, portée LiDAR divisée par 2.',
    r: 'Si la portée du LiDAR devient plus courte que la distance de détection nécessaire, la vitesse permise baisse (sensible avec le Livox Mid-360).',
    a: 'Image voilée, pastille LiDAR orange.',
    us: 'Rapport 2.2.6',
  },
  {
    id: 'mouille',
    al: [],
    t: 'Sol mouillé',
    d: 'Adhérence de 0,35 au lieu de 0,60.',
    r: 'Freinage limité par l’adhérence : la distance d’arrêt s’allonge.',
    a: '—',
    us: 'Rapport 7.4',
  },
  {
    id: 'distrait',
    al: [],
    t: 'Opérateur distrait',
    d: 'Commandes figées 5,3 s après une alerte.',
    r: 'Seul l’arrêt automatique protège : il ne dépend jamais de l’opérateur.',
    a: '—',
    us: 'Étude de Newcastle',
  },
  {
    id: 'pirate',
    al: ['cyber'],
    t: 'Commande non signée',
    d: 'Signature invalide ou séquence rejouée.',
    r: 'Commande rejetée par le PLC ; alarme après 3 rejets en 10 s.',
    a: 'Alarme critique, ligne au journal.',
    us: 'Risque 8.1',
  },
];
$('#pb').innerHTML = PROBLEMES.map(
  p =>
    '<article class="pb" id="pb-' +
    p.id +
    '"><div class="hd"><h3>' +
    esc(p.t) +
    '</h3><span class="st">Surveillé</span></div><dl><dt>Détection</dt><dd>' +
    esc(p.d) +
    '</dd><dt>Réaction</dt><dd>' +
    esc(p.r) +
    '</dd><dt>Affichage</dt><dd>' +
    esc(p.a) +
    '</dd><dt>Référence</dt><dd>' +
    esc(p.us) +
    '</dd></dl><button class="btn" data-sc="' +
    p.id +
    '">Déclencher dans le simulateur</button></article>',
).join('');
$('#scen').innerHTML = Object.entries(SCEN)
  .map(([k, v]) => '<button class="btn" data-sc="' + k + '">' + esc(v.n) + '</button>')
  .join('');
function rendreScen() {
  $$('#scen [data-sc]').forEach(b => b.classList.toggle('on', !!S.scen[b.dataset.sc]));
}
$('#missions').innerHTML = MISSIONS.map(
  m =>
    '<button class="btn" data-m="' +
    m.id +
    '"><div>' +
    esc(m.nom) +
    '</div><div class="sm mut" style="font-weight:400">' +
    esc(m.desc) +
    '</div></button>',
).join('');
$('#tf').innerHTML = [1, 10, 60]
  .map(k => '<button class="btn' + (k === 1 ? ' on' : '') + '" data-tf="' + k + '">× ' + k + '</button>')
  .join('');
