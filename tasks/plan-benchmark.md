# Plan : page « ETF vs benchmark »

Spec : [docs/specs/etf-vs-benchmark.md](../docs/specs/etf-vs-benchmark.md)

## Approche
1. Données : `universe_prices.csv` (fait) + `universe.json`.
2. Moteur pur `src/lib/stats.ts` : rééchantillonnage, statistiques, drawdown, capture, rendements annuels, quartiles, stats glissantes. Tests Vitest avant l'UI.
3. Navigation principale à deux pages (Decomposer / ETF vs benchmark), hash `#benchmark`.
4. Contrôles puis vues une par une, toutes branchées sur un même état (benchmark, sélection, période, fréquence).
5. Contrôle visuel (captures), PR vers main.

## Risques
- Palette limitée à 8 couleurs catégorielles : sélection plafonnée à 8.
- Box plots sur 20 années × 8 ETF : lisibilité, d'où un sélecteur d'années (défaut : 8 dernières).
