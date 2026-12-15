# Les onglets de savoir : Littérature, Philosophie et théologie, Arts

Un dossier par onglet : `litterature/`, `philosophie/`, et les sous-onglets du groupe Arts
(`peinture/`, `sculpture/`, `architecture/`, `musique/`, `cinema/` ; le groupe est déclaré dans
`src/onglets/onglets.ts`). Les fichiers YAML sont écrits à la main ;
`npm run themes` les vérifie, les complète avec Wikidata et Wikipédia, et écrit ce que lit l'app
(voir `scripts/README.md`). Pour un seul onglet : `npm run themes -- litterature`.

## `theme.yaml`

Le nom de l'onglet, sa description, les années montrées à l'ouverture de la frise (`etendue`),
le métier par défaut d'une personne (`metier`), les ères de la bande du haut, et les **couloirs** :
un par famille (Poésie française, Philosophie antique…), avec sa couleur et le métier de ses
personnes (« Poète »), utilisé quand une entrée n'a pas de `role`.

## Un fichier par couloir

Chaque fichier porte le nom d'un couloir (`poesie.yaml`) et contient une liste d'entrées :

```yaml
- nom: Victor Hugo # nom complet ; l'id en est tiré (victor-hugo) sauf si `id` est donné
  court: Hugo # nom court, pour les barres étroites de la frise
  role: Poète, romancier et dramaturge # sinon, le métier du couloir
  sorte: personne # personne (par défaut) | mouvement | oeuvre | evenement
  debut: 1802
  fin: 1885 # absent pour une personne vivante ou un courant encore actif
  approx: false # true si les dates sont approximatives
  niveau: 1 # 1 : visible sur toute la frise ; 2 et 3 : en zoomant
  wikipedia: Victor Hugo # titre de l'article français, si ce n'est pas le nom
  courants: [romantisme] # ids de mouvements de cet onglet
  lieu: # facultatif : où il a vécu ou agi (sinon, le lieu de naissance de Wikidata)
    nom: Paris
    coords: [2.35, 48.86] # [longitude, latitude]
  essentiel:
    - Deux ou trois phrases à retenir.
  oeuvres:
    - 1831 Notre-Dame de Paris # « année titre », « ~1170 titre » (vers), « 1913–1927 titre »
    - titre: Les Misérables # une œuvre peut aussi avoir sa propre entrée sur la frise :
      annee: 1862
      niveau: 1 # avec un niveau…
      resume: Une ou deux phrases. # …et un résumé
      lieu: # facultatif : où la voir (un tableau dans son musée, un monument)
        nom: Musée du Louvre, Paris
        coords: [2.338, 48.861]
```

Règles :

- Une phrase qui contient « : » s'écrit entre guillemets (sinon YAML la lit comme une clé).
- Un `id` est unique dans l'onglet. Une entrée qui porte le même `id` dans les deux onglets
  (Pascal, les Lumières) est une seule notion dans l'app, avec les liens des deux.
- Une de mes fiches de `contenu/` qui porte le même `id` qu'une entrée la complète : son texte
  s'affiche en premier, avec « L'essentiel » de l'onglet. Une fiche qui cite une entrée dans
  `auteurs:` ou `mouvements:` apparaît sur la frise de l'onglet, dans le couloir de l'entrée ;
  une fiche qui porte seulement le thème de l'onglet (`themes: [cinema]`) apparaît dans le
  couloir « Mes notions ».

## Ce que le script écrit (à ne pas modifier)

- `<onglet>.json` : l'onglet lu par l'app ;
- `resumes.json` : l'introduction Wikipédia de chaque entrée, chargée à l'ouverture d'une fiche ;
- `A-VERIFIER.md` : les articles introuvables ou ambigus, et les dates qui diffèrent de Wikidata.

## Rédaction

Le choix des entrées, les dates, « L'essentiel » et les résumés des œuvres ont été rédigés pour
l'app avec l'aide de Claude (IA), à partir des connaissances courantes : ils sont à relire. L'app
le signale dans les sources de chaque fiche.
