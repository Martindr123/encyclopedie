# Encyclopédie — brief du projet

## Vision

Encyclopédie est mon espace personnel de connaissances, organisé dans le temps et l'espace. Une carte du monde avec un curseur de date montre les frontières qui évoluent. Sur cette carte, je rattache mes connaissances : histoire, art, littérature, théologie et voyages. Tout est relié au même endroit.

C'est un **mini Wikipédia historique et artistique couplé à la carte**. L'app s'organise en **onglets** (menu ☰ en haut à gauche) qui changent la visualisation : Histoire, Géographie, Littérature, Philosophie et théologie, Art… Ouvrir un article amène la carte sur sa zone et sa période.

Objectifs :

- **Comprendre** : avoir une représentation visuelle et synthétique de l'histoire du monde et prendre du recul, y compris région par région.
- **Mémoriser** des faits, des lieux et des dates grâce à la carte, à la frise et à des révisions espacées.
- **Relier** : faire des liens entre une œuvre, un texte, un concept, un lieu et une époque.
- **Ancrer** : rattacher ce que j'ai vu en voyage à l'histoire.

Usage personnel. Je ne suis pas développeur professionnel : explique tes choix simplement et garde le code lisible.

## Principes non négociables

1. **Local-first et hors ligne** : l'app doit fonctionner sans connexion sur Mac, puis sur iPhone. Le réseau sert seulement à la synchronisation (plus tard).
2. **Mes connaissances séparées du code** : les fiches vivent en Markdown dans `contenu/`. Elles doivent rester lisibles et exploitables même si l'app disparaît. Ne modifie jamais `contenu/` sans me le demander.
3. **Sobriété visuelle** : la carte ne doit jamais être surchargée. On montre peu, on révèle au zoom, au filtre ou au clic. À l'échelle du monde : seulement les territoires et le point de leur capitale (sans nom) ; les points des fiches n'apparaissent qu'en zoomant ou dans le contexte d'un article.
4. **Sources remplaçables** : les fonds de frontières sont des couches interchangeables, isolées derrière une petite interface.
5. **Licences respectées** : chaque donnée ou image externe garde sa source et sa licence, affichées dans l'app.
6. **Petits pas** : propose un plan avant de coder chaque étape, fais des commits petits et clairs, et demande-moi avant d'ajouter une dépendance lourde.

## Choix techniques (à confirmer à l'étape 0)

- **Web app progressive (PWA)** : installable sur Mac et sur iPhone (Safari → « Sur l'écran d'accueil »), avec un service worker pour le hors-ligne.
- **Vite + TypeScript**, avec un framework léger (Svelte par défaut ; propose mieux si tu le justifies).
- **Carte : MapLibre GL JS**. Tout est servi en local : pas de tuiles de fournisseur en ligne obligatoires.
- **Fond de carte** : terres et côtes issues de Natural Earth (domaine public), embarquées en local.
- **Frontières historiques** :
  - V1 : [historical-basemaps](https://github.com/aourednik/historical-basemaps), des fichiers GeoJSON du monde à des dates clés. Licence GPL-3.0 : citer la source. Ce sont des instantanés, donc on affiche le dernier instantané antérieur ou égal à la date choisie (jamais un état futur), en indiquant sa date réelle.
  - Plus tard : OpenHistoricalMap, avec des dates continues et beaucoup de détail en Europe, extrait en local (PMTiles) pour certaines régions ou époques.
- **Textes de référence** : le résumé d'un territoire vient de l'introduction de son article Wikipédia en français (CC BY-SA), récupérée par un script et stockée dans l'app pour la lecture hors ligne, avec le lien vers l'article source et la licence. Mes propres fiches peuvent compléter ou remplacer ce texte. On peut reprendre d'autres sources fiables sans tout réécrire, toujours avec leur lien.
- **Capitales dans le temps** : Wikidata (CC0), avec leurs dates de début et de fin. Pas de capitale connue, pas de point.
- **Correspondances** : un fichier relie chaque territoire des frontières à son entité Wikidata et à son article, avec des corrections manuelles possibles et, si besoin, des entités différentes selon la période.
- **Monde actuel (onglet Géographie)** : pays et capitales actuels de Natural Earth (domaine public).
- **Stockage local** : deux sources derrière la même interface (`DepotFiches`, `src/notes/bibliotheque.svelte.ts`).
  - Les fiches **publiques** de `contenu/` sont lues au build. Au démarrage, l'app ne charge qu'un **index léger** (en-têtes sans le texte, module virtuel `virtual:fiches`) ; le texte de chaque fiche est un petit fichier chargé à l'ouverture, et mis en cache pour le hors-ligne.
  - Mes notions **personnelles** sont écrites dans l'app et gardées sur l'appareil (IndexedDB, `src/notes/stockage.ts`), sous forme de fichiers identiques à ceux du dépôt privé : `fiches/<id>.md` et `medias/<nom>`. Une notion de l'appareil remplace la fiche de `contenu/` de même `id`. Une suppression laisse une trace (`supprime`) pour la synchronisation. Les photos sont allégées (1600 px, JPEG).
  - Sauvegarde : export et import `.zip` (même rangement que le dépôt privé) ou `.md` (Obsidian), via la petite bibliothèque `fflate` chargée à la demande.
- **Hébergement** : GitHub Pages, en HTTPS, ce qui est nécessaire pour la PWA sur iPhone. L'app et les données de référence sont publiques ; **mes notions personnelles n'y sont jamais** : elles vivent sur mes appareils et dans le dépôt privé `encyclopedie-notes`. Ne rien lier en dur à GitHub Pages.
- **Synchronisation** ✓ : avec le dépôt privé GitHub `encyclopedie-notes` (API GitHub appelée directement depuis l'app, jeton « fine-grained » limité à ce dépôt, que je crée et saisis moi-même sur chaque appareil ; il reste sur l'appareil). Chaque fichier est comparé par son empreinte Git sur trois versions : l'appareil, le dépôt et la dernière synchronisée ; ce qui a changé d'un seul côté est copié, un commit par synchronisation. Si une notion a changé des deux côtés, l'app garde les deux et me demande (Mes notions). Elle s'arrête si le dépôt semble vidé. Code : `src/notes/synchro.ts` (logique, testée), `github.ts` (le service, remplaçable), `synchronisation.svelte.ts` (quand : démarrage, après chaque modification, retour du réseau).

## Modèle de données : les notions et leurs liens

Le monde est vu comme une grande frise où s'entremêlent celles des États, des mouvements et des personnes. Chaque élément est une **notion** (un État, un mouvement, un artiste, une œuvre…), reliée aux autres par des **liens typés**. Deux couches se superposent :

- **la couche de référence**, importée et régénérable (`donnees/`) : les États de Wikidata reliés aux frontières, avec leurs capitales et leurs successions, et les pays actuels ;
- **mes fiches** (`contenu/`), qui complètent ou remplacent une notion de référence portant le même `id`, et en ajoutent de nouvelles.

Les liens typés s'écrivent dans l'en-tête des fiches (ajouter ou retirer un lien = modifier une ligne) :

| Clé              | Sens                                         | Exemple                      |
| ---------------- | -------------------------------------------- | ---------------------------- |
| `etats`          | appartient à un État (nationalité, lieu)     | `etats: [royaume-de-france]` |
| `mouvements`     | se rattache à un mouvement                   | `mouvements: [impressionnisme]` |
| `auteurs`        | œuvre de                                     | `auteurs: [claude-monet]`    |
| `partie-de`      | fait partie de                               | `partie-de: [concile-de-nicee]` |
| `successeur-de`  | succède à                                    | `successeur-de: [empire-romain]` |
| `voyages`        | vu ou appris pendant ce voyage               | `voyages: [sejour-chez-hamadi-tunis-2026]` |
| `notes-sur`      | mes notes sur une notion (montrées dedans)   | `notes-sur: [confessions-d-augustin]` |

Une cible peut être un `id` de fiche, `[[id]]` (Obsidian) ou un identifiant Wikidata (`Q142`). Chaque lien s'affiche dans les deux sens ; une cible absente apparaît « à créer ». La table des types est dans `src/notions/relations.ts` : on y ajoute un type sans rien casser.

La **fiche d'un pays** est une frise verticale (le plus récent en haut) : les États qui ont tenu sa capitale actuelle sur les cartes (`donnees/monde/lignees.json`), chacun avec sa capitale, son résumé Wikipédia replié et mes fiches de la période. Quand le territoire dépendait d'un autre État, la frise ne montre pas cet État (la France pour la Tunisie de 1950) mais le territoire tel qu'il était alors (le protectorat français de Tunisie), avec son histoire : ces périodes sont écrites à la main dans `donnees/monde/periodes.yaml`.

## Modèle de données : la fiche

Toute connaissance est une **fiche** : un fichier Markdown avec un en-tête YAML. La carte, la frise, le graphe et les révisions sont des vues sur ces mêmes fiches.

```markdown
---
id: concile-de-nicee
titre: Concile de Nicée
type: evenement        # evenement | personne | oeuvre | texte | concept | lieu | periode | voyage | etat | mouvement
debut: 325             # année ; négatif = av. J.-C.
fin: 325
approx: false          # true si la date est approximative (« vers », « IIIe siècle »)
date: 2026-12-15       # facultatif : le jour où je l'ai vécu (vu, visité) ; un voyage : 2026-12-15/2026-12-22
vecu: lu               # facultatif : lu | vu | visite | ecoute (« Lu », « Lu le 15 décembre 2026 »)
lieux:
  - nom: Nicée (İznik)
    coords: [29.72, 40.43]   # [longitude, latitude]
themes: [theologie, politique]   # art, litterature, theologie, philosophie, sciences, politique…
regions: [anatolie, empire-romain]
importance: 4          # 1 à 5 : règle l'affichage selon le zoom
liens: [constantin-ier, credo-de-nicee, arianisme]
etats: [empire-romain] # liens typés (voir le tableau plus haut)
zone: [26, 38, 33, 43] # facultatif : cadre de carte à montrer [ouest, sud, est, nord]
masque: false          # facultatif : true cache la notion de l'app de même id (carte, frises, recherche)
a-relire: claude       # facultatif : écrite par Claude, pas encore relue (« Rédigée avec l'aide de Claude (IA), à relire »)
images:
  - fichier: medias/nicee.jpg
    source: Wikimedia Commons
    licence: CC BY-SA 4.0
sources: []
---

Texte libre : ce que je sais et ce que j'en retiens.
Les liens internes s'écrivent [[id-de-fiche]], comme dans Obsidian.

```

Règles :

- `id` est unique, en minuscules, avec des tirets (c'est le nom du fichier).
- Les liens sont bidirectionnels à l'affichage : si A cite B, B montre A en « rétroliens ».
- Le format doit rester compatible avec Obsidian, pour que je puisse aussi éditer mes fiches dans Obsidian.

## Vues prévues

Les **onglets** (menu ☰) :

1. **Histoire** : la carte du temps avec les territoires et leurs capitales ; elle s'ouvre sur 2026. Un clic sur un territoire zoome dessus, montre sa capitale de l'époque et ouvre la fiche du pays actuel qui s'y trouve : sa frise, avec la période de l'année choisie mise en avant. Un sommaire d'articles retrace des périodes ; ouvrir un article amène la carte sur sa zone et sa période.
2. **Géographie** : le monde actuel en trois panneaux, **Pays**, **Capitales** et **Fleuves** (tous les fleuves principaux de France, les grands d'Europe et du monde, `npm run fleuves`), chacun montré sur la carte et avec son jeu par continent (placer les pays, les capitales, les fleuves). Le jeu des capitales, façon Seterra (le jeu nomme une capitale, je touche le bon point en 3 essais au plus : 3, 2 ou 1 point ; score, chrono, choix par continent ; plus tard un niveau « placement libre »). Un clic sur un pays ouvre sa fiche en frise.
3. **Littérature** ✓ et **Philosophie et théologie** ✓ : des frises en couloirs (écrivains, penseurs, œuvres, courants, conciles), écrites à la main dans `donnees/themes/` et complétées par Wikidata et Wikipédia ; chaque personne a sa fiche (l'essentiel, œuvres, lieux, l'État de sa naissance d'après les cartes, contemporains) ; vue Carte : ceux qui vivaient à l'année choisie. Mes fiches de même `id` les complètent.
4. **Arts** ✓ : un groupe de sous-onglets sur le même modèle (Peinture, Sculpture, Architecture, Musique, Cinéma ; `groupe: 'arts'` dans `src/onglets/onglets.ts`). Dans chaque onglet de savoir, un couloir « Mes notions » montre mes fiches qui portent son thème.

**Avec Claude** ✓ : le serveur MCP `encyclopedie-mcp` (dépôt séparé, dossier voisin) laisse Claude ajouter des notions depuis le Mac (Claude Desktop) ou l'iPhone (connecteur sur Azure App Service, offre gratuite F1). Il cherche dans `catalogue.json` (toutes les notions de l'app, écrit au build par `src/notions/catalogue.ts`), dans les fiches publiques et dans mes notions, puis écrit les connaissances générales en **public** (des fiches de `contenu/` dans ce dépôt, commit « content: … (via Claude) », publiées au déploiement suivant) et ce qui est personnel en **privé** (le dépôt `encyclopedie-notes`, reçu à la synchronisation). Il refuse qu'une fiche publique cite une notion privée ou une notion qui n'existe pas (le site ne serait pas publié), et marque ses fiches publiques `a-relire: claude`. `lire_notion` lui montre ce que l'app affiche déjà (fichiers `notions/<id>.json`, écrits au build par `src/notions/details.ts`) ; `marquer_vecu` note un livre lu ou un film vu, toujours en privé (sur une notion de l'app ou une fiche publique, dans des notes `notes-sur` que l'app montre dans la notion). `contenu/` peut donc changer sur GitHub à ma demande faite à Claude : faire `git pull` avant de travailler ; dans l'app, « rafraîchir » (menu ☰) charge la dernière version publiée. Garder son écriture des fiches (`src/fiche.ts`) et sa liste de relations alignées sur celles de l'app.

La **recherche** ✓ (loupe à côté du menu, `/` ou ⌘K) couvre toute l'app : pays et capitales, États, périodes, événements, colonies, personnes, œuvres, courants, mes fiches et années ; « livres lus », « films vus », « tableaux vus », « lieux visités » listent ce que j'ai marqué `vecu` (aussi filtrable dans Mes notions, et `lister_vecus` pour Claude). Un résultat s'ouvre dans l'onglet courant s'il y vit, sinon dans l'onglet où il vit le mieux, la carte ou la frise placée sur son lieu et son époque (`src/recherche/`, `allerA` dans `App.svelte`).

Plus tard :

5. **Frise du monde** ✓ (bouton Carte | Frise de l'onglet Histoire) : un couloir par grande région, en parallèle (esprit de l'Histomap de 1931), zoom sémantique (les dynasties apparaissent au zoom) et **« Pendant ce temps-là… »**. Données écrites à la main dans `donnees/frise/` (périodes, événements, « l'essentiel »), complétées par Wikidata ; mes fiches de même `id` complètent une période.
6. **Vue région** : l'histoire d'un lieu en couches successives.
7. **Graphe des liens** entre fiches.
8. **Révision** : des questions générées depuis les fiches (« Où ? », « Quand ? », « Quoi d'autre à la même époque ? »), avec répétition espacée (FSRS).
9. **Voyages** (en partie ✓) : mes voyages comme fiches de type `voyage` (avec `date`), et ce que j'y ai vu relié par `voyages:` ; reste une vue dédiée (carte et frise de mes voyages).

## Feuille de route

Chaque étape doit se terminer par quelque chose qui fonctionne, puis un commit.

- **Étape 0 — Fondations** ✓ Projet Vite, TypeScript, Svelte, PWA minimale, déploiement GitHub Pages, README.
- **Étape 1 — Carte du temps** ✓ Carte MapLibre hors ligne, fond Natural Earth et frontières historical-basemaps, curseur de date affichant le dernier instantané antérieur avec sa date réelle, nom du territoire au clic, crédits visibles.
- **Étape 2 — Fiches** ✓ Lecture de `contenu/*.md`, fiches sur la carte, panneau de lecture, rétroliens, 10 fiches d'exemple avec images.
- **Étape 3 — Onglets et onglet Histoire** ✓ Menu ☰, capitales historiques, clic sur un territoire → zoom, capitale et résumé Wikipédia hors ligne ; hors-ligne au démarrage sur iPhone.
- **Étape 4 — Le monde de 2026** ✓ L'app s'ouvre sur 2026 avec les pays et capitales actuels (Natural Earth).
- **Étape 5 — Onglet Géographie et quiz des capitales** ✓ Continent par continent, 3 essais (3, 2, 1 point), chrono, records sur l'appareil.
- **Étape 6 — Notions et liens typés** ✓ Couche de référence + mes fiches, liens typés dans les deux sens, index léger des fiches.
- **Étape 7 — Fiche pays en frise** ✓ Les États successifs, du plus récent au plus ancien, avec mes fiches dedans.
- **Étape 8 — Onglets de savoir** : Littérature ✓, Philosophie et théologie ✓ et Arts ✓ (Peinture, Sculpture, Architecture, Musique, Cinéma : frises en couloirs, fiches des personnes et des œuvres, vue carte) ; restent les sommaires, articles de périodes qui amènent la carte sur leur zone et leur période (champ `zone`) ; frises des mouvements et des artistes.
- **Étape 9 — Frise en couloirs et « Pendant ce temps-là… »** ✓ Frise du monde à huit couloirs, zoom par pincement, fiches de périodes (l'essentiel, repères, souverains, ailleurs au même moment), passage carte ↔ frise.
- **Étape 10 — Édition** ✓ (première partie) Créer, modifier, compléter (fiche de même `id` qu'une notion de l'app, montrée en « Mes notes » dans son panneau), masquer et supprimer une notion depuis l'app : titre, type, dates, lieux (nom, carte, position, capitales connues), thèmes, liens typés, texte avec liens `[[id]]`, images, sources. Gardé sur l'appareil, hors ligne ; panneau « Mes notions » (menu ☰), export et import `.zip`. Synchronisation avec le dépôt privé ✓.
- **Étape 11 — Révision** : questions et répétition espacée.
- **Étape 12 — iPhone et synchronisation** : synchronisation ✓ ; serveur MCP pour ajouter des notions en parlant à Claude ✓ ; reste l'usage réel sur iPhone (et le déploiement du serveur sur Cloudflare).
- **Plus tard** : couche OpenHistoricalMap, graphe.

## Arborescence visée

```
encyclopedie/
├── CLAUDE.md          # ce brief
├── README.md
├── contenu/           # MES fiches .md (ne pas modifier sans demander)
│   └── medias/        # images des fiches
├── donnees/           # données externes : frontières, fond de carte (+ fichier SOURCES.md)
├── src/               # code de l'app
└── scripts/           # préparation des données (conversion, simplification)

```

## Conventions

- L'interface est en français. Le code, les noms de variables et les commits sont en anglais.
- Pas de clé d'API ni de service payant sans mon accord.
- Simplifie les géométries des frontières pour garder l'app légère, et documente comment dans `scripts/`.
- Si une décision engage la suite (format de données, framework, synchronisation), présente-moi 2 ou 3 options avec leurs compromis avant de choisir.

## Hors périmètre pour l'instant

Comptes utilisateurs, partage public, application native, contenu rédigé automatiquement en masse (importer des textes de référence sourcés, comme les introductions Wikipédia, est permis).