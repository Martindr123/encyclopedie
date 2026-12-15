# Encyclopédie

Mon espace personnel de connaissances, organisé dans le temps et l'espace : une carte du monde avec un curseur de date, à laquelle je rattache mes fiches. Le brief complet est dans [CLAUDE.md](CLAUDE.md).

C'est une web app installable (PWA) qui fonctionne hors ligne, sur Mac comme sur iPhone.

## Ce que fait l'app

- **Histoire** : la carte du monde, ouverte sur 2026, avec un curseur de date qui montre les frontières de chaque époque et les capitales. Un clic sur un pays ouvre sa **frise** : les États qui se sont succédé sur sa capitale, du plus récent au plus ancien, avec mes fiches placées dans chaque période. Quand le territoire dépendait d'un autre État, la frise le dit sous son vrai nom (le protectorat français de Tunisie, le Raj britannique, la RSS d'Ukraine…) et raconte son histoire à cette période, au lieu de montrer la France ou le Royaume-Uni.
- **Frise du monde** (bouton Carte | Frise de l'onglet Histoire) : un couloir par grande région, de 3500 av. J.-C. à aujourd'hui, avec les civilisations, les États et les grands événements. On glisse pour avancer dans le temps, on pince ou on fait défiler pour zoomer : les dynasties et les petits États apparaissent au zoom. « Pendant ce temps-là… » montre ce qui existait ailleurs à l'année choisie. Chaque période a sa fiche : l'essentiel à retenir, ses capitales, ses repères, ses souverains, ce qui existait ailleurs, mes fiches, et un bouton pour la voir sur la carte.
- **Littérature** et **Philosophie et théologie** : des frises en couloirs (Poésie française, Roman, Théâtre… ; Philosophie antique, Théologie latine et catholique, Réforme…), avec les écrivains, les penseurs, les courants, les œuvres et les conciles. Chaque personne a sa fiche : l'essentiel, ses œuvres principales, ses lieux, l'État où elle est née (d'après les cartes) et le pays d'aujourd'hui, ses contemporains, son courant, le résumé Wikipédia. Le bouton Carte montre ceux qui vivaient à l'année choisie, à leur lieu de naissance.
- **Géographie** : les pays d'aujourd'hui et un **quiz des capitales**, continent par continent (3 essais, 3, 2 ou 1 point, chrono et records).
- **Arts** (menu ☰) : un groupe de cinq sous-onglets sur le même modèle, **Peinture**, **Sculpture**, **Architecture**, **Musique** et **Cinéma**, avec les artistes, les œuvres (et le musée où les voir), les monuments et les mouvements. Dans chaque onglet de savoir, un couloir « Mes notions » réunit mes fiches qui portent son thème (un film vu : `themes: [cinema]`).
- **Voyages** : une notion de type `voyage` (« Séjour chez Hamadi – Tunis ») avec ses jours (`date: 2026-12-15/2026-12-22`) ; ce que j'y ai vu ou appris s'y rattache par `voyages: [id]`, et le jour vécu d'une notion s'écrit dans `date` (« Vu le 15 décembre 2026 »).
- **Avec Claude** : le serveur MCP [encyclopedie-mcp](https://github.com/Martindr123/encyclopedie-mcp) permet de raconter à Claude (Mac ou iPhone) un voyage, une visite ou un film ; il cherche ce que l'app connaît déjà, crée ou complète les notions et le voyage, et les écrit dans mon dépôt privé, d'où l'app les reçoit à la synchronisation. Il s'appuie sur `catalogue.json`, la liste publique des notions de l'app écrite à chaque build (`src/notions/catalogue.ts`).
- **Recherche** (loupe à côté du menu, touche `/` ou ⌘K) : une seule barre pour toute l'app. Elle trouve les pays (aussi par leur capitale), les États historiques, les périodes et les événements de la frise du monde, les colonies et protectorats des frises de pays, les écrivains et les penseurs (aussi par le titre d'une de leurs œuvres), les courants, mes fiches, et une année (« 1789 », « 500 av. J.-C. »). Les résultats sont groupés (Mes fiches, Pays, Histoire, Littérature…), sans tenir compte des accents ; vide, elle propose les derniers résultats ouverts. Un résultat ouvre sa fiche là où il vit le mieux : on reste dans l'onglet courant s'il s'y trouve (Hugo dans Littérature, une période dans Histoire, un pays dans Géographie), sinon on va dans son onglet, et la carte ou la frise se place sur son lieu et son époque. Le code est dans `src/recherche/`.
- **Mes notions** (menu ☰, ou « Créer la notion » dans la recherche) : j'ajoute une notion (un lieu visité, une œuvre, une personne…), je la modifie ou je la supprime, avec ses dates, ses lieux (touchés sur la carte, ma position ou une capitale connue), ses thèmes, ses liens typés, son texte et ses photos. Le bouton « Compléter » d'un écrivain, d'un État ou d'une période ajoute mes notes à la fiche de l'app (« Mes notes » en tête de son panneau) ; je peux aussi masquer une notion de l'app. Tout est gardé **sur l'appareil**, hors ligne, jamais dans le dépôt public : un fichier Markdown par notion, rangé comme mon dépôt privé (`fiches/`, `medias/`). Elles se synchronisent entre Mac et iPhone par mon dépôt privé GitHub (Mes notions → Synchronisation, avec un jeton limité à ce dépôt) ; si une notion a changé sur deux appareils, l'app garde les deux et me laisse choisir. Export et import en `.zip` pour une sauvegarde de plus. Le code est dans `src/notes/` et `src/interface/Editeur.svelte`.
- **Fiches publiques** : les notes Markdown de `contenu/`, reliées entre elles et aux États par des liens typés (`etats`, `mouvements`, `auteurs`, `partie-de`, `successeur-de`). Le détail est dans [CLAUDE.md](CLAUDE.md).

## Lancer en local

Il faut [Node.js](https://nodejs.org/) (version 24 ou plus).

```bash
npm install      # une seule fois, installe les dépendances
npm run dev      # lance l'app sur http://localhost:5173
```

Autres commandes utiles :

| Commande                                                  | Rôle                                                              |
| --------------------------------------------------------- | ----------------------------------------------------------------- |
| `npm run build`                                           | Construit la version publiable dans `dist/`                       |
| `npm run preview`                                         | Sert `dist/` en local, pour tester le hors-ligne                  |
| `npm run lint`                                            | Repère les erreurs probables dans le code                         |
| `npm run check`                                           | Vérifie les types TypeScript et Svelte                            |
| `npm run format`                                          | Met le code en forme (le dossier `contenu/` n'est jamais modifié) |
| `npm test`                                                | Lance les tests                                                   |
| `npm run donnees`, `npm run monde`, `npm run territoires` | Régénèrent les données de `donnees/` (voir `scripts/README.md`)   |
| `npm run frise`                                           | Prépare la frise du monde depuis `donnees/frise/*.yaml`           |
| `npm run themes`                                          | Prépare les onglets de savoir et des Arts (`donnees/themes`)      |
| `npm run periodes`                                        | Prépare les colonies et protectorats des frises des pays          |

Le hors-ligne ne fonctionne qu'avec la version construite : `npm run build`, puis `npm run preview`, puis ouvrir http://localhost:4173/encyclopedie/.

Le hors-ligne se prépare en deux temps : à la première ouverture, l'app enregistre le nécessaire pour démarrer (environ 6 Mo), puis les frontières de chaque époque, une par une, en arrière-plan. Le menu ☰ indique l'avancement, puis « Disponible hors ligne ».

## Déployer

Chaque `git push` sur la branche `main` publie l'app sur https://martindr123.github.io/encyclopedie/ grâce à la GitHub Action `.github/workflows/deploy.yml`. Elle vérifie le code, construit l'app puis la publie.

Réglage à faire une seule fois sur GitHub : **Settings → Pages → Source : GitHub Actions**.

## Mises à jour

L'app installée se met à jour toute seule : à l'ouverture, elle cherche une nouvelle version et l'installe aussitôt (la page se recharge une fois). Si une version arrive pendant qu'on s'en sert, un point apparaît sur le menu ☰, qui propose « Mettre à jour maintenant ». En bas du menu : la date de la version installée et un bouton « Rechercher une mise à jour ».

## Installer l'app

- **iPhone** : ouvrir l'adresse dans Safari, puis Partager → « Sur l'écran d'accueil ».
- **Mac** : dans Safari, menu Fichier → « Ajouter au Dock » ; dans Chrome, l'icône d'installation dans la barre d'adresse.

## Organisation

```
contenu/   mes fiches Markdown (compatibles Obsidian)
donnees/   données externes (fonds de carte, frontières) et leurs licences dans SOURCES.md
scripts/   préparation des données et des icônes
src/       code de l'app (Svelte + TypeScript)
```
