# Spec : décomposeur de performance d'ETF obligataires

Statut : validée par Thomas · 12/12/2026

## 1. Contexte et objectif
Projet portfolio pour un poste de trader ETF FIC. Montrer qu'on sait expliquer d'où vient la performance quotidienne d'un ETF obligataire (taux, crédit, portage) et ce qui reste inexpliqué (liquidité, prime/décote), en particulier pendant le stress de mars 2020 et le choc de taux de 2022.

Livrable : une application React statique (GitHub Pages), en anglais, qui lit uniquement des CSV figés dans le dépôt et calcule tout dans le navigateur.

## 2. Périmètre fonctionnel

### 2.1 Univers et période
- ETF : LQD (IG corporate), HYG (high yield), TLT (Trésor 20+ ans), IEF (Trésor 7-10 ans).
- Période : 02/01/2019 à la dernière date disponible au moment du téléchargement.
- Fréquence : quotidienne, jours ouvrés US communs à toutes les séries.

### 2.2 Modèle A : durations imposées (factsheet)
Pour chaque ETF et chaque jour t :

r_t = carry_t − D × Δy_t − SD × ΔOAS_t + résidu_t

- r_t : rendement total du jour (cours ajusté des dividendes).
- carry_t = (y_{t−1} + OAS_{t−1}) × jours calendaires écoulés / 365 (OAS = 0 pour TLT et IEF).
- y_t : taux du Trésor interpolé linéairement sur la courbe (2, 5, 7, 10, 20, 30 ans) à la maturité égale à la duration de l'ETF.
- D (duration) et SD (spread duration) : paramètres par défaut issus des factsheets iShares, modifiables par l'utilisateur via des champs numériques.
- OAS : ICE BofA US Corporate (BAMLC0A0CM) pour LQD, ICE BofA US High Yield (BAMLH0A0HYM2) pour HYG.
- Δ en points de pourcentage convertis en décimal.

### 2.3 Modèle C : durations empiriques (bêtas glissants)
- Régression MCO glissante sur une fenêtre de N jours (défaut 60, curseur 20 à 250) : r_t = α + β_y × Δy_t + β_s × ΔOAS_t + ε.
- Durations effectives = −β_y et −β_s, tracées dans le temps face aux valeurs du factsheet.
- Pour TLT et IEF : régression sur Δy seul.

### 2.4 Vues de l'application
1. **Overview** : sélecteur d'ETF, graphique Highstock des contributions cumulées (portage, taux, spread, résidu) et du rendement total, navigateur de dates.
2. **March 2020 stress** : zoom préréglé du 14/02 au 30/04/2020, barres quotidiennes empilées par composante, avec annotations (15/03 baisse de taux Fed, 23/03 annonce des achats d'ETF de crédit par la Fed).
3. **2022 rate shock** : même vue sur 2022, où l'effet taux domine.
4. **Empirical durations** : bêtas glissants vs factsheet, curseur de fenêtre.
5. **Analysis note** puis **Methodology** : formules, sources avec liens, limites, et la note d'analyse (environ une page) pour l'entretien.

### 2.5 Cas limites et erreurs
- Jour férié sur une série et pas sur l'autre : jointure interne sur les dates, le rendement est calculé entre deux dates communes consécutives (portage proratisé aux jours écoulés).
- Valeur manquante dans un CSV FRED (« . ») : ligne ignorée pour la série concernée.
- Fenêtre de régression incomplète (début de période) : pas de valeur affichée.
- CSV introuvable ou mal formé : message d'erreur lisible à l'écran, pas de page blanche.

## 3. Critères d'acceptation
- Étant donné les CSV du dépôt, quand on ouvre le site sur GitHub Pages, alors toutes les vues se chargent sans aucun appel réseau autre que les fichiers du site.
- Pour chaque ETF et chaque jour, carry + taux + spread + résidu = rendement total (écart < 1e-10).
- Sur TLT, la corrélation entre r_t et −D × Δy_t est supérieure à 0,9 sur la période (contrôle de cohérence du modèle).
- Pour LQD et HYG, le résidu cumulé sur mars 2020 est affiché et commenté dans la note (attendu : nettement négatif autour du 20/03 puis rebond après le 23/03).
- Changer D, SD ou la fenêtre N met à jour les graphiques en moins de 300 ms.
- Les fonctions de calcul (interpolation, rendements, décomposition, MCO glissante) ont des tests unitaires (Vitest) qui passent.
- `npm run build` produit un site statique déployé par une GitHub Action sur Pages.

## 4. Hors périmètre
- Récupération de données en ligne depuis le site ou depuis une Action.
- Mise à jour automatique des données (rafraîchissement manuel par un script hors site).
- Analyse NAV vs cours (prime/décote mesurée) : le résidu en tient lieu, interprété dans la note.
- Convexité, durations variables dans le temps issues des factsheets historiques.
- Autres ETF ou marchés (Europe, émergents).

## 5. Interfaces et données
- Fichiers servis tels quels depuis `public/data/` :
- `public/data/prices.csv` : date, LQD, HYG, TLT, IEF (cours ajustés, source Yahoo Finance).
- `public/data/rates.csv` : date, DGS2, DGS5, DGS7, DGS10, DGS20, DGS30 (FRED, en %).
- `public/data/spreads.csv` : date, IG, HY (en %), PROXY (1 avant le 12/12/2023).
- `public/data/etf_params.json` : duration et spread duration par défaut, date et source du factsheet.
- `scripts/fetch_data.py` : script de téléchargement exécuté une fois hors site (documenté, non appelé par l'app).
- Stack : Vite + React + TypeScript, Highcharts / Highstock (`highcharts-react-official`), PapaParse pour les CSV, Vitest pour les tests.
- Modules : `src/lib/` (calculs purs, testés), `src/components/` (vues).

## 6. Questions ouvertes
- FRED refuse les connexions depuis l'environnement cloud : Thomas téléchargera les CSV FRED chez lui (liens fournis).
- **Constaté le 12/12** : FRED ne fournit les OAS ICE BofA que depuis le 12/12/2023 (fenêtre glissante de 3 ans). Choix de Thomas : proxy Moody's BAA10Y avant cette date, bêta calibré sur les variations à 5 jours pendant le recouvrement (IG 0,60 ; HY 2,31), raccordé de façon continue. Colonnes IG, HY, PROXY dans `spreads.csv` ; `spreads_ice.csv` et `moodys.csv` conservés pour la traçabilité.
- Le dépôt `fic_etf_app` est privé : GitHub Pages exigera de le passer en public (ou un compte GitHub Pro).
- Licence Highcharts : gratuite pour un usage personnel non commercial, à mentionner dans le README.
