# Plan : décomposeur de performance d'ETF obligataires

Spec : [docs/specs/bond-etf-decomposition.md](../docs/specs/bond-etf-decomposition.md)

## Approche
1. **Données d'abord** : figer les CSV (Yahoo depuis le cloud, FRED téléchargé par Thomas) et vérifier leur couverture 2019+. Tout le reste en dépend.
2. **Moteur de calcul pur** (`src/lib/`, TypeScript sans React) : parsing, alignement, interpolation, décomposition A, MCO glissante C. Testé avec Vitest avant toute UI.
3. **UI React + Highstock** vue par vue, en branchant le moteur.
4. **Contenu** : méthodologie, note d'analyse en anglais, écrite à partir des chiffres réels.
5. **Déploiement** : GitHub Action vers Pages.

## Dépendances
- T1 (squelette) avant tout ; T2–T3 (données) avant T5+ ; T4–T7 (moteur) avant T8+ ; la note (T13) après les vues de stress (T10–T11).

## Risques
- **Historique ICE BofA sur FRED tronqué** : si 2019–2020 manque, repli sur les spreads implicites (ETF vs Trésor) ou téléchargement par Thomas d'une autre source ; à vérifier dès T3.
- **FRED inaccessible depuis le cloud** : Thomas télécharge les CSV.
- **Dépôt privé** : Pages demande de le passer en public.
- **Licence Highcharts** : usage personnel non commercial, mention dans le README.
