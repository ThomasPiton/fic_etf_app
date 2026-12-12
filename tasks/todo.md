# Todo

- [x] **T1 Squelette** : Vite + React + TS, Highcharts, PapaParse, Vitest, ESLint. Fin : `npm run build` et `npm test` passent. (CA déploiement)
- [x] **T2 Prix** : `scripts/fetch_data.py`, télécharger LQD/HYG/TLT/IEF ajustés 2019+ → `data/prices.csv`. Fin : CSV sans trou hors jours fériés.
- [x] **T3 Taux et spreads** : CSV FRED (DGS2/5/7/10/20/30, BAMLC0A0CM, BAMLH0A0HYM2) fournis par Thomas → `data/rates.csv`, `data/spreads.csv` ; `data/etf_params.json`. Fin : couverture vérifiée depuis 02/01/2019.
- [x] **T4 Chargement et alignement** : parsing CSV, gestion des « . », jointure interne des dates. Fin : tests sur cas férié et valeur manquante.
- [x] **T5 Interpolation de courbe** : taux à maturité D. Fin : tests (points exacts, entre deux nœuds, hors bornes).
- [x] **T6 Décomposition A** : portage, taux, spread, résidu. Fin : test somme = rendement (< 1e-10), corrélation TLT > 0,9 sur les vraies données (spread à valider après T3).
- [x] **T7 MCO glissante C** : bêtas sur fenêtre N. Fin : test contre une régression connue.
- [x] **T8 Layout et navigation** : 5 onglets, sélecteur d'ETF, champs D/SD, message d'erreur si CSV manquant. Fin : visible en local.
- [x] **T9 Vue Overview** : contributions cumulées Highstock. Fin : recalcul < 300 ms au changement de D.
- [x] **T10 Vue March 2020** : barres empilées + annotations Fed. Fin : résidu LQD/HYG visible autour du 20/03.
- [x] **T11 Vue 2022 rate shock**. Fin : effet taux dominant visible.
- [x] **T12 Vue Empirical durations** : bêtas vs factsheet, curseur N. Fin : curseur met à jour le graphique.
- [x] **T13 Methodology & note** (anglais) à partir des chiffres réels. Fin : relue par Thomas (à faire).
- [x] **T14 Déploiement Pages** : Action de build, base path, README (licence Highcharts, données). Fin : site accessible une fois le dépôt public (action de Thomas).
