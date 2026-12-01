# TH-01 · Code des interfaces et du simulateur

Code source des trois écrans de l’opérateur (Écran 1 · Caméras, Écran 2 · État, Écran 3 · Carte), du simulateur de mine et du gestionnaire des problèmes du camion téléopéré / semi-autonome TH-01.

**En ligne :** https://ahziz2003.github.io/simulateur-th01/

## Lancer

Ouvrir `index.html` dans Chrome ou Edge (double-clic). Aucun serveur ni connexion Internet n’est nécessaire.
Dans VS Code, l’extension *Live Server* permet aussi de l’ouvrir avec rechargement automatique.

## Organisation

| Fichier | Rôle |
|---|---|
| `index.html` | Structure des vues : Simulateur, Écran 1, Écran 2, Écran 3, Problèmes, Paramètres |
| `css/style.css` | Thème anthracite, grilles des écrans, disposition en croix de l’Écran 1 |
| `js/00-outils.js` | Outils communs : sélecteurs, formats, nombres aléatoires reproductibles. |
| `js/01-parametres.js` | Paramètres du camion, de la mine, du réseau et de la sécurité (mêmes clés que le registre des paramètres). |
| `js/02-carte.js` | Carte du niveau −500 : galeries, grille d’occupation, boucles de virage, éclairage, balises et panneaux. |
| `js/03-missions-etat.js` | Les trois missions (M1, M2, M3), l’état du camion, les alarmes, le journal et le suivi de mission. |
| `js/04-forces-commande.js` | Physique longitudinale (traction, freinage, pente, roulement, air) et commande du camion articulé. |
| `js/05-reseau-lidar.js` | Réseau (latence, perte, antennes, signal de vie), LiDAR et objets du monde (personnes, engins). |
| `js/06-pas-simulation.js` | Pas de simulation : automate PLC, sécurité, détection, collisions et opérateur. |
| `js/07-scenarios.js` | Scénarios de problèmes tirés du rapport et réaction du camion à chacun. |
| `js/08-rendu-carte.js` | Rendu 2D de la carte (Écran 3 et simulateur). |
| `js/09-cameras-2d.js` | Rendu des caméras en 2D par lancer de rayons (repli si WebGL est indisponible). |
| `js/10-rendu-3d.js` | Rendu 3D de la mine avec Three.js : parois, éclairage, services, installations, camion et caméras. |
| `js/11-ecran1-vue-dessus.js` | Écran 1 : vue de dessus au centre de la croix (carte locale, champs des caméras, détections). |
| `js/12-interface.js` | Mise à jour des trois écrans (Écran 1, Écran 2, Écran 3) et du simulateur. |
| `js/13-problemes.js` | Gestionnaire des problèmes (page téléphone) : chaque risque et la réaction du camion. |
| `js/14-page-parametres.js` | Page Paramètres : tableau de tous les paramètres et export JSON. |
| `js/15-evenements.js` | Clavier, boutons, commandes tactiles et raccourcis (F1, F2, F4, F9, 5 à 8, Espace). |
| `js/16-synchronisation.js` | Synchronisation entre onglets du même poste (BroadcastChannel). |
| `js/17-vues-boucle.js` | Navigation entre les vues et boucle principale (simulation + affichage). |
| `js/lib/three.min.js` | Three.js r149 (rendu WebGL), licence MIT |
| `js/lib/qrcode.js` | Générateur de code QR (Kazuhiko Arase), licence MIT |

Les scripts sont chargés dans l’ordre de leur numéro : chaque fichier utilise ce que les précédents ont défini.

## Points clés

- **Physique** : m·a = F_traction − F_frein − m·g·(f_rr·cos θ + sin θ) − ½·ρ·Cx·S·v², freinage limité par l’adhérence μ·m·g·cos θ (`04-forces-commande.js`).
- **Sécurité** : priorités arrêt d’urgence > obstacle > perte de liaison > opérateur > semi-autonome ; vitesse permise calculée à partir de la zone d’arrêt de 21 m (`06-pas-simulation.js`).
- **Réseau** : latence, gigue, pertes, changement d’antenne et signal de vie toutes les 100 ms (3 manqués = arrêt) (`05-reseau-lidar.js`).
- **Rendu** : 3D WebGL de la mine (`10-rendu-3d.js`), avec repli automatique sur un rendu 2D par lancer de rayons (`09-cameras-2d.js`).
