# Spec : page « ETF vs benchmark »

Statut : brouillon à valider · 12/12/2026

## 1. Contexte et objectif
Deuxième page du site (même contrainte : statique, CSV figés, calcul dans le navigateur). Comparer statistiquement des ETF obligataires US à un benchmark, sur une période choisie, pour montrer une lecture risque / rendement de trader ETF FIC.

## 2. Périmètre fonctionnel

### 2.1 Univers, benchmark, période
- 14 ETF : AGG, BND, LQD, VCIT, VCSH, HYG, JNK, TLT, IEF, SHY, TIP, MBB, EMB, MUB. BIL sert de taux sans risque (non sélectionnable).
- Benchmark par défaut : AGG, remplaçable par n'importe lequel des 14 via une liste déroulante.
- Sélection multiple des ETF comparés (puces cliquables), défaut : LQD, HYG, TLT, IEF, MBB, EMB. Maximum 8 sélectionnés à la fois (lisibilité et palette de couleurs) ; le benchmark est toujours affiché en noir.
- Historique : 03/01/2007 à la dernière date. Chaque ETF démarre à sa première cotation (VCIT et VCSH : 23/11/2009 ; JNK, EMB : déc. 2007).
- Sélecteur de période commun à toute la page : 1A, 3A, 5A, 10A, depuis 2007, plus dates libres « du / au ».
- Fréquence des rendements pour les statistiques : quotidienne, hebdomadaire (vendredi) ou mensuelle (fin de mois), défaut mensuelle (évite le bruit de clôtures asynchrones, ex. EMB).

### 2.2 Calculs (pour chaque ETF sélectionné, sur les dates communes avec le benchmark dans la période)
- Rendement annualisé : (P_fin / P_début)^(365,25 / jours) − 1.
- Volatilité annualisée : écart-type des rendements × √N (N = 252, 52 ou 12).
- Sharpe : (rendement annualisé − rendement annualisé de BIL sur la même période) / volatilité. Avant le 30/05/2007 (BIL inexistant), le Sharpe est calculé à partir de la première date de BIL et signalé.
- Bêta et corrélation vs benchmark ; alpha annualisé (régression MCO).
- Tracking error : écart-type de (r − r_bench) × √N ; information ratio : (rendement ann. − rendement ann. bench) / TE.
- Max drawdown et date du creux (sur prix quotidiens).
- Up / down capture : moyenne de r les périodes où r_bench > 0 (resp. < 0), divisée par la moyenne de r_bench sur ces mêmes périodes.
- Rendements calendaires par année ; année en cours marquée « YTD », première année partielle marquée.

### 2.3 Vues (une page « ETF vs benchmark », accessible depuis le menu principal)
1. **Contrôles** : benchmark, sélection, période, fréquence.
2. **Tableau de statistiques** trié par colonne, une ligne par ETF + benchmark.
3. **Performance cumulée** rebasée à 0 au début de la période (Highstock).
4. **Rendements calendaires** : barres groupées par année, une barre par ETF, + tableau.
5. **Distribution par année** : box plot des rendements quotidiens par année et par ETF (médiane, quartiles, moustaches à 1,5 × IQR, extrêmes en points).
6. **Drawdown** : courbe de drawdown de chaque ETF.
7. **Bêta et corrélation glissants** vs benchmark (fenêtre réglable, défaut 126 jours en quotidien / 26 semaines / 24 mois).
8. **Heatmap des corrélations** entre tous les sélectionnés et le benchmark.
9. **Nuage de régression** : un ETF « focus » vs benchmark, droite MCO, bêta et R².

### 2.4 Cas limites
- ETF sans donnée sur la période : grisé dans la sélection avec infobulle, exclu des calculs.
- Moins de 3 observations communes : statistiques affichées « n/a ».
- Benchmark sélectionné aussi comme ETF comparé : retiré de la sélection (pas de doublon).
- Tentative de sélectionner un 9e ETF : refus avec message.

## 3. Critères d'acceptation
- Changer benchmark, sélection, période ou fréquence met à jour toutes les vues en moins de 300 ms.
- Bêta d'un ETF vs lui-même = 1, TE = 0 (test unitaire).
- Les statistiques sont testées sur des séries synthétiques à résultat connu (rendement annualisé, vol, bêta, max drawdown, capture).
- Sur 2008 avec benchmark AGG : TLT a un rendement calendaire positif et HYG négatif (contrôle de cohérence des données).
- Aucune requête réseau autre que les fichiers du site.

## 4. Hors périmètre (jalon suivant)
- Holdings / composants des ETF (photo statique iShares, fournie par Thomas).
- ETF UCITS européens, autres devises.

## 5. Interfaces et données
- `public/data/universe_prices.csv` : date + 15 colonnes (cours ajustés Yahoo, depuis 2007).
- `public/data/universe.json` : nom, catégorie et date de lancement de chaque ETF.
- `src/lib/stats.ts` (fonctions pures testées), `src/components/benchmark/*` (vues), navigation par hash `#benchmark`.
- Graphiques Highcharts (module `highcharts-more` pour box plot, `heatmap` pour la matrice).

## 6. Questions ouvertes
- Aucune bloquante.
