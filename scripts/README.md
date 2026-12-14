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

## `preparer-territoires.mjs` : fiches des territoires

```bash
npm run territoires
```

À lancer après `npm run monde`. Pour chaque territoire important des cartes (présent dans au moins 10 instantanés, dont le nom indique un empire, un royaume, un califat…, ou qui figure dans la frise d'un pays), ainsi que pour chaque pays actuel, le script :

1. le relie à son entité Wikidata, en cherchant son nom puis en vérifiant que les dates de l'entité correspondent à sa présence sur les cartes ;
2. récupère ses capitales datées, les États qui le précèdent et le suivent (Wikidata), et l'introduction de son article Wikipédia en français ;
3. écrit `donnees/territoires/territoires.json`, lu par l'app et disponible hors ligne, et `donnees/territoires/A-VERIFIER.md`, la liste des liens à relire.

**Corriger un lien** : ajouter le nom du territoire dans `donnees/territoires/correspondances.yaml` (le format est expliqué en tête du fichier), puis relancer le script.

**Noms en français** : les cartes nomment les territoires en anglais. Un territoire relié à Wikidata prend le nom français de son entité ; pour les autres, la table `donnees/territoires/noms.yaml` (faite à la main) donne le nom français, recopié par le script dans `territoires.json`. Les noms que les peuples se donnent eux-mêmes restent tels quels.

Wikimedia limite le nombre de requêtes : le script va lentement et attend quand on le lui demande. Ses réponses sont gardées dans `scripts/.cache/wikimedia/`, donc une relance ne redemande que ce qui manque. Supprimer ce dossier pour tout rafraîchir.

## `preparer-monde.mjs` : pays et capitales d'aujourd'hui

```bash
npm run monde
```

Prépare, depuis Natural Earth, les frontières actuelles (`donnees/monde/pays.geojson`, montrées sur la carte à partir de 2013) et la liste des 197 pays du quiz avec leur capitale et leur continent (`donnees/monde/pays.json`).

Il écrit aussi `donnees/monde/lignees.json`, la base de la frise de chaque pays : pour chaque instantané des frontières historiques, le territoire qui contient la capitale actuelle du pays (test « point dans un polygone », avec une petite tolérance pour les villes côtières). Les instantanés successifs du même territoire sont regroupés en périodes. Il faut donc avoir lancé `npm run donnees` avant.

**Corriger un nom, une capitale ou un continent** : les tables en tête du script (`NOMS`, `CAPITALES_CHOISIES`, `NOMS_DE_CAPITALES`, `CONTINENTS_CHOISIS`…), puis relancer.

**Ordre complet** : `npm run donnees`, puis `npm run monde`, puis `npm run territoires`.

## `generer-icones.sh` : icônes de l'app

Voir les commentaires en tête du fichier.
