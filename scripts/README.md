# Scripts

## `preparer-donnees.mjs` : données de la carte

```bash
npm run donnees
```

Télécharge les frontières historiques et le fond de carte, les simplifie, puis écrit le résultat dans `donnees/`. Les fichiers bruts sont gardés dans `scripts/.cache/` (ignoré par git), donc relancer le script ne retélécharge rien.

**Mettre à jour les données** : changer le commit dans `HISTORICAL_BASEMAPS` en haut du script, supprimer `scripts/.cache/`, relancer, puis mettre à jour `donnees/SOURCES.md`.

### Réglages de simplification

Le but : garder toute l'histoire du monde sous 10 Mo pour qu'elle tienne hors ligne sur un iPhone, sans que la différence se voie à l'échelle d'un continent.

| Réglage                 | Effet                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `-simplify 6% weighted` | Garde 6 % des points des frontières. mapshaper simplifie les frontières communes une seule fois : pas de trou ni de chevauchement entre voisins. |
| `keep-shapes`           | Aucune petite île ne disparaît.                                                                                                                  |
| `-filter-slivers`       | Supprime les miettes laissées par la simplification.                                                                                             |
| arrondi à 3 décimales   | Environ 100 m de précision, invisible à cette échelle, et des fichiers bien plus petits.                                                         |
| terres et lacs : `40%`  | Le fond de carte est plus détaillé que les frontières, pour de jolies côtes.                                                                     |

Résultat (décembre 2026) : 75 Mo de frontières deviennent 6,2 Mo pour 53 instantanés, et le fond pèse 0,7 Mo.

Pour être plus fin, augmenter le pourcentage (par exemple `10%`) ; pour alléger, le diminuer.

## `generer-icones.sh` : icônes de l'app

Voir les commentaires en tête du fichier.
