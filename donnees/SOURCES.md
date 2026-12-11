# Sources des données externes

Chaque jeu de données de `donnees/` est listé ici, avec son origine, sa licence et sa version. Ces fichiers sont générés par `npm run donnees` et `npm run territoires` (voir `scripts/README.md`) : ne pas les modifier à la main, sauf `territoires/correspondances.yaml`, fait pour être corrigé à la main.

| Dossier        | Source                                                                                                                                              | Licence                                                                                   | Version                                                                              |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `frontieres/`  | [historical-basemaps](https://github.com/aourednik/historical-basemaps), par André Ourednik                                                         | GPL-3.0 (texte complet dans `frontieres/LICENSE`)                                         | commit `2bc211e` (1er décembre 2026)                                                 |
| `fond/`        | [Natural Earth](https://www.naturalearthdata.com/), terres et lacs au 1:50 000 000                                                                  | Domaine public                                                                            | dépôt `nvkelso/natural-earth-vector`, branche `master`, récupéré le 11 décembre 2026 |
| `territoires/` | [Wikidata](https://www.wikidata.org/) (liens et capitales datées) et [Wikipédia en français](https://fr.wikipedia.org/) (introduction des articles) | Wikidata : CC0 ; Wikipédia : CC BY-SA 4.0 (chaque fiche affiche le lien vers son article) | récupéré le 11 décembre 2026                                                         |

## Modifications apportées

- **Frontières** : géométries simplifiées (mapshaper, 6 % des points conservés, frontières communes préservées), coordonnées arrondies à 0,001° (environ 100 m), champs renommés en français (`nom`, `souverain`, `ensemble`, `precision`) et ajout d'un champ `teinte` pour la couleur. Seuls les instantanés à partir de -2000 sont gardés.
- **Fond** : géométries simplifiées (40 % des points), seuls les grands lacs sont gardés.
- **Territoires** : introductions Wikipédia en texte brut, raccourcies à environ 2 200 caractères à la fin d'un paragraphe ; coordonnées des capitales arrondies à 0,001°. Le lien entre un territoire des cartes et Wikidata est automatique (recherche par nom, vérifiée par les dates) ou corrigé à la main dans `territoires/correspondances.yaml` ; les liens à relire sont listés dans `territoires/A-VERIFIER.md`.

Les données historiques sont approximatives, en particulier avant l'époque moderne : l'auteur rappelle qu'elles doivent être comparées à d'autres sources avant tout usage savant.
