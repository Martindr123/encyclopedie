# Encyclopédie — brief du projet

## Vision

Encyclopédie est mon espace personnel de connaissances, organisé dans le temps et l'espace. Une carte du monde avec un curseur de date montre les frontières qui évoluent. Sur cette carte, je rattache mes connaissances : histoire, art, littérature, théologie et voyages. Tout est relié au même endroit.

Objectifs :

- **Comprendre** : avoir une représentation visuelle et synthétique de l'histoire du monde et prendre du recul, y compris région par région.
- **Mémoriser** des faits, des lieux et des dates grâce à la carte, à la frise et à des révisions espacées.
- **Relier** : faire des liens entre une œuvre, un texte, un concept, un lieu et une époque.
- **Ancrer** : rattacher ce que j'ai vu en voyage à l'histoire.

Usage personnel. Je ne suis pas développeur professionnel : explique tes choix simplement et garde le code lisible.

## Principes non négociables

1. **Local-first et hors ligne** : l'app doit fonctionner sans connexion sur Mac, puis sur iPhone. Le réseau sert seulement à la synchronisation (plus tard).
2. **Mes connaissances séparées du code** : les fiches vivent en Markdown dans `contenu/`. Elles doivent rester lisibles et exploitables même si l'app disparaît. Ne modifie jamais `contenu/` sans me le demander.
3. **Sobriété visuelle** : la carte ne doit jamais être surchargée. On montre peu, on révèle au zoom, au filtre ou au clic.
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
- **Stockage local** : les fiches sont lues depuis `contenu/` au build et intégrées à l'app (donc disponibles hors ligne), derrière une petite interface (`DepotFiches`). IndexedDB arrivera avec l'édition (étape 4).
- **Hébergement** : GitHub Pages, en HTTPS, ce qui est nécessaire pour la PWA sur iPhone. Le dépôt et le site sont publics : les fiches ne contiennent pour l'instant que des connaissances publiques. Plus tard, quand j'écrirai des notes personnelles, je passerai le dépôt en privé et j'hébergerai l'app sur Azure : ne rien lier en dur à GitHub Pages.
- **Synchronisation (plus tard)** : à étudier, par exemple Git, un CRDT (Automerge) ou un petit backend. Ne rien figer maintenant qui l'empêcherait.

## Modèle de données : la fiche

Toute connaissance est une **fiche** : un fichier Markdown avec un en-tête YAML. La carte, la frise, le graphe et les révisions sont des vues sur ces mêmes fiches.

```markdown
---
id: concile-de-nicee
titre: Concile de Nicée
type: evenement        # evenement | personne | oeuvre | texte | concept | lieu | periode | voyage
debut: 325             # année ; négatif = av. J.-C.
fin: 325
approx: false          # true si la date est approximative (« vers », « IIIe siècle »)
lieux:
  - nom: Nicée (İznik)
    coords: [29.72, 40.43]   # [longitude, latitude]
themes: [theologie, politique]   # art, litterature, theologie, philosophie, sciences, politique…
regions: [anatolie, empire-romain]
importance: 4          # 1 à 5 : règle l'affichage selon le zoom
liens: [constantin-ier, credo-de-nicee, arianisme]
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

1. **Carte + curseur de date** : les frontières de l'époque, puis les fiches actives à cette date, filtrées par importance selon le zoom et par thème.
2. **Frise en couloirs** : une bande par région ou civilisation, en parallèle (esprit de l'Histomap de 1931), pour comparer.
3. **« Pendant ce temps-là… »** : je choisis une date et je vois ce qui se passe ailleurs dans le monde.
4. **Vue région** : l'histoire d'un lieu en couches successives.
5. **Thèmes** : sections art, littérature et théologie, sous forme de frises ou de listes, toujours reliées à la carte.
6. **Graphe des liens** entre fiches.
7. **Révision** : des questions générées depuis les fiches (« Où ? », « Quand ? », « Quoi d'autre à la même époque ? »), avec répétition espacée (FSRS).
8. **Voyages** : mes voyages comme fiches de type `voyage`, reliés aux lieux et aux époques.

## Feuille de route

Chaque étape doit se terminer par quelque chose qui fonctionne, puis un commit.

- **Étape 0 — Fondations** Initialiser le projet (Vite, TypeScript, framework, lint, formatage), la PWA minimale et le déploiement sur GitHub Pages. Rédiger un `README.md` court : lancer le projet en local et le déployer.
- **Étape 1 — Carte du temps** Carte MapLibre hors ligne, fond Natural Earth et frontières historical-basemaps. Un curseur de date (av. et apr. J.-C.) affiche le dernier instantané antérieur à la date, en indiquant la date réelle de cet instantané. Au clic sur un territoire, son nom. Les crédits des sources sont visibles. *Critère de réussite* : couper le Wi-Fi, recharger l'app et faire défiler de -2000 à aujourd'hui sans rien casser.
- **Étape 2 — Fiches** Lecture de `contenu/*.md`, fiches affichées sur la carte selon la date, l'importance et le zoom, panneau de lecture d'une fiche, rétroliens. Ajouter 10 fiches d'exemple variées (un événement, une œuvre d'art, un texte, un concept théologique, un voyage…).
- **Étape 3 — Frise et filtres** : frise en couloirs synchronisée avec la carte, filtres par thème, « Pendant ce temps-là… ».
- **Étape 4 — Édition** : créer et modifier une fiche depuis l'app, avec des images.
- **Étape 5 — Révision** : questions et répétition espacée.
- **Étape 6 — iPhone et synchronisation.**
- **Plus tard** : couche OpenHistoricalMap, import assisté depuis Wikidata, graphe.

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

Comptes utilisateurs, partage public, application native, contenu généré automatiquement en masse.