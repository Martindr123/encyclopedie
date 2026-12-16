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

Wikimedia limite le nombre de requêtes : le script va lentement et attend quand on le lui demande. Ses réponses sont gardées dans `scripts/.cache/wikimedia/`, donc une relance ne redemande que ce qui manque. Supprimer ce dossier pour tout rafraîchir. Les fonctions qui interrogent Wikidata et Wikipédia sont partagées avec les scripts de la frise et des onglets, dans `wikimedia.mjs`.

## `preparer-frise.mjs` : la frise du monde

```bash
npm run frise
```

La frise du monde part de fichiers écrits à la main, dans `donnees/frise/` :

- `regions.yaml` : les huit couloirs de la frise (Europe, Proche-Orient, Asie du Sud…), leur couleur, les cadres géographiques qui servent à placer mes fiches dans le bon couloir, et les grandes ères de la bande du haut ;
- `periodes/<region>.yaml` : les civilisations, États et périodes de chaque région, avec leurs dates, leur niveau de zoom (1 : toujours visible, 2 : au zoom, 3 : dynasties et sous-périodes), leur parent, l'État qu'ils suivent, et « l'essentiel » à retenir en quelques phrases ;
- `evenements.yaml` : les grands événements (batailles, traités, inventions, révolutions).

Le format est expliqué en tête de chaque fichier. Le script vérifie ces fichiers (identifiants uniques, dates sans année 0, parents connus…), puis, pour chaque période et chaque événement :

1. trouve son entité Wikidata à partir du titre de son article Wikipédia en français ;
2. récupère ses capitales datées et leurs coordonnées, ses souverains ou chefs d'État, et les événements notables que Wikidata lui rattache (au plus 12, parmi ceux qui ont un article en français) ;
3. pour une période qui figure sur les cartes historiques, cherche l'instantané où elle est la plus étendue, pour que « Voir sur la carte » montre le bon moment et le bon cadre.

Il écrit `donnees/frise/frise.json`, lu par l'app, et `donnees/frise/A-VERIFIER.md` : les articles introuvables et les dates qui s'écartent de plus de 40 ans de celles de Wikidata. À lancer après `npm run territoires`.

**Retirer un repère hors sujet** : Wikidata range sous un pays des choses qui ne sont pas des événements historiques (compétitions sportives, monnaies, régions…). Le script les écarte avec la liste `HORS_SUJET`, en tête de `preparer-frise.mjs` : y ajouter un mot du nom du repère, puis relancer. Les pays actuels les plus vastes (France, Royaume-Uni, Canada…) dépassent le délai du service de requêtes : ils n'ont que les repères écrits à la main. `npm run frise -- --sans-reperes` saute cette étape, pour aller vite.

**Ajouter une période** : une entrée dans le fichier de sa région, puis `npm run frise`. Une de mes fiches qui porte le même `id` qu'une période la complète : son texte s'affiche en premier, et la frise et le contexte restent.

## `preparer-themes.mjs` : les onglets Littérature et Philosophie et théologie

```bash
npm run themes                  # tous les onglets
npm run themes -- litterature   # un seul
```

Chaque onglet de savoir a son dossier dans `donnees/themes/` : un `theme.yaml` (couloirs, ères, étendue de la frise) et un fichier YAML par couloir, écrits à la main. Le format est expliqué dans `donnees/themes/LISEZMOI.md`. Le script :

1. lit et vérifie ces fichiers (identifiants uniques, couloirs et courants connus, dates, aucun champ inconnu) ; une erreur arrête le script avec la liste de ce qu'il faut corriger ;
2. trouve l'entité Wikidata de chaque article de Wikipédia en français, et signale les pages d'homonymie et les articles qui ne parlent pas d'une personne ;
3. récupère dans Wikidata l'année et le lieu (en français, avec ses coordonnées) de la naissance et de la mort de chaque personne, la date des œuvres, et les compare aux miennes ;
4. récupère l'introduction de chaque article, pour la lecture hors ligne.

Il écrit `<onglet>.json` (lu par l'app au démarrage), `resumes.json` (chargé à l'ouverture d'une fiche) et `A-VERIFIER.md` : les articles introuvables et les dates qui diffèrent de Wikidata (au-delà de 15 ans pour une date approximative). Les écarts qui restent sont des conventions (date d'écriture ou de publication d'une œuvre, dates traditionnelles des Anciens).

**Ajouter un écrivain ou un penseur** : une entrée dans le fichier de son couloir, puis `npm run themes`. Si l'article Wikipédia porte un autre nom, l'indiquer dans `wikipedia:`.

## `preparer-periodes.mjs` : colonies, protectorats et mandats dans la frise des pays

```bash
npm run periodes
```

Les cartes de historical-basemaps dessinent souvent une colonie aux couleurs de sa métropole : Tunis est « France » sur la carte de 1945. La frise de la Tunisie montrait donc la France et son résumé. `donnees/monde/periodes.yaml`, écrit à la main, donne pour chaque pays les périodes où son territoire dépendait d'un autre État, sous leur vrai nom et à leurs vraies dates : régences ottomanes, colonies, protectorats, mandats, vice-royautés espagnoles, républiques soviétiques. Le script :

1. vérifie le fichier (pays connus, dates, périodes dans l'ordre) ;
2. trouve l'entité Wikidata de l'article de Wikipédia de chaque période (`wikipedia: false` quand aucun article ne la traite) ;
3. récupère ses capitales (Wikidata) et l'introduction de l'article (Wikipédia) ;
4. écrit `donnees/monde/periodes.json` et `donnees/monde/A-VERIFIER-PERIODES.md`, où sont listées les dates qui diffèrent de Wikidata. Beaucoup d'écarts sont normaux : la vice-royauté du Pérou dure jusqu'en 1824, mais l'Argentine la quitte en 1776.

Dans l'app (`src/pays/frise.ts`), ces périodes remplacent ce que dessinent les cartes pendant leurs années ; ce que les cartes continuent de dessiner juste après (leurs instantanés ont du retard sur l'histoire) disparaît, et le pays actuel commence à l'indépendance. Les autres périodes gouvernées depuis une capitale hors du pays (l'Empire ottoman en Bulgarie…) sont signalées comme telles.

**Ajouter une période** : une entrée dans `periodes.yaml`, sous le code du pays (celui de `pays.json`), puis `npm run periodes`.

## `preparer-monde.mjs` : pays et capitales d'aujourd'hui

```bash
npm run monde
```

Prépare, depuis Natural Earth, les frontières actuelles (`donnees/monde/pays.geojson`, montrées sur la carte à partir de 2013) et la liste des 197 pays des jeux avec leur capitale, leur continent et le point où écrire leur nom (`etiquette`, celui de Natural Earth) (`donnees/monde/pays.json`).

Il écrit aussi `donnees/monde/lignees.json`, la base de la frise de chaque pays : pour chaque instantané des frontières historiques, le territoire qui contient la capitale actuelle du pays (test « point dans un polygone », avec une petite tolérance pour les villes côtières). Les instantanés successifs du même territoire sont regroupés en périodes. Il faut donc avoir lancé `npm run donnees` avant.

**Corriger un nom, une capitale ou un continent** : les tables en tête du script (`NOMS`, `CAPITALES_CHOISIES`, `NOMS_DE_CAPITALES`, `CONTINENTS_CHOISIS`…), puis relancer.

## `preparer-villes.mjs` : les grandes villes de chaque pays

```bash
npm run villes
```

À lancer après `npm run monde`. Écrit `donnees/monde/villes.json` (environ 70 Ko) : pour chaque pays, ses plus grandes villes hors capitale, d'après les lieux habités de Natural Earth (population de l'agglomération). Sont gardées les villes d'au moins 150 000 habitants, 15 au plus par pays ; un petit pays garde quand même ses 3 plus grandes. L'app les montre sur la carte quand un pays est ouvert, sur le monde d'aujourd'hui seulement, et les liste dans la fiche du pays.

**Changer le nombre de villes** : les constantes `MINIMUM`, `MAXIMUM` et `PLANCHER` en tête du script, puis relancer.

## `preparer-fleuves.mjs` : les fleuves de l'onglet Géographie

```bash
npm run fleuves
```

Écrit `donnees/monde/fleuves.geojson` (environ 240 Ko) : tous les principaux fleuves et rivières de France, et les grands fleuves d'Europe et du monde (92 en tout), d'après les rivières de Natural Earth au 1:10 000 000 (monde, et le complément plus détaillé pour l'Europe). Dans Natural Earth, un fleuve est souvent découpé en morceaux nommés différemment le long de son cours (Rhein, Rhin, Rhine) : la table `FLEUVES`, en tête du script, dit quels morceaux forment chaque fleuve, avec son nom français, ses listes (`france`, `europe`, `monde`), son rang (1 : les plus grands, dessinés plus épais), sa longueur approximative et l'endroit où il se jette. Les morceaux sont fusionnés puis simplifiés (25 % des points, avec mapshaper).

Quelques rivières manquent dans Natural Earth, ou n'y ont qu'un petit morceau : l'Isère, l'Oise, l'Aisne, l'Orne, l'Hérault et le Saint-Laurent. Leur cours est tracé à la main dans `TRACES`, par les villes qu'elles traversent : une ligne simplifiée, suffisante pour apprendre où elles coulent.

**Ajouter un fleuve** : une entrée dans `FLEUVES` (avec les noms de ses morceaux dans Natural Earth, et un `cadre` si un autre cours d'eau porte le même nom ailleurs), ou un tracé dans `TRACES`, puis relancer.

**Ordre complet** : `npm run donnees`, puis `npm run monde` (et `npm run villes`, `npm run fleuves`), puis `npm run territoires`, puis `npm run frise`. `npm run themes` et `npm run periodes` ne dépendent d'aucun autre.

## `generer-icones.sh` : icônes de l'app

Voir les commentaires en tête du fichier.
