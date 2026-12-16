// Prepares the rivers of the Geography tab: all the main rivers of France, and
// the great rivers of Europe and of the world.
//
//   npm run fleuves
//
// Source: Natural Earth (public domain), its rivers of the world and its more
// detailed rivers of Europe, both at 1:10 000 000. A river is often cut there
// into pieces named differently along its course (Rhein, Rhin, Rhine): the
// table FLEUVES below says, for each river, which pieces make it.
//
// A few rivers are missing from Natural Earth, or only a short piece of them:
// Isère, Oise, Aisne, Orne, Hérault, Saint-Laurent. Their course is drawn by
// hand in TRACES, through the towns they flow by: a simplified line, enough to
// learn where they run.
//
// Writes donnees/monde/fleuves.geojson: one feature per river, with its French
// name, the lists it belongs to (france, europe, monde), its rank (1: the
// greatest, drawn widest), its length, where it flows into, the point where
// its name is written and the frame to show it whole.

import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import mapshaper from 'mapshaper'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const CACHE = join(RACINE, 'scripts', '.cache', 'ne-master')
const SORTIE = join(RACINE, 'donnees', 'monde')
const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson'

const FICHIERS = {
  monde: 'ne_10m_rivers_lake_centerlines.geojson',
  europe: 'ne_10m_rivers_europe.geojson',
}

// Lengths are rounded, as usually given (a river's length depends on where
// its source is said to be). `mer`: where it flows into.
// `noms`: names of its pieces in Natural Earth (either file); `cadre`, when a
// name is shared by other rivers: [west, south, east, north] to keep.
// prettier-ignore
const FLEUVES = [
  // --- France: every main river ----------------------------------------------
  { id: 'loire', nom: 'Loire', listes: ['france', 'europe'], rang: 1, longueur: 1006, mer: 'océan Atlantique', noms: ['Loire'], cadre: [-3, 44, 5, 48.5] },
  { id: 'seine', nom: 'Seine', listes: ['france', 'europe'], rang: 1, longueur: 777, mer: 'Manche', noms: ['Seine'], cadre: [-1, 47, 5.5, 50] },
  { id: 'rhone', nom: 'Rhône', listes: ['france', 'europe'], rang: 1, longueur: 812, mer: 'mer Méditerranée', noms: ['Rhône', 'Rhne'], cadre: [4, 43, 9, 47] },
  { id: 'garonne', nom: 'Garonne', listes: ['france'], rang: 1, longueur: 529, mer: 'océan Atlantique (par la Gironde)', noms: ['Garonne'], cadre: [-1.5, 42, 2, 46] },
  { id: 'rhin', nom: 'Rhin', listes: ['france', 'europe'], rang: 1, longueur: 1233, mer: 'mer du Nord', noms: ['Rhein', 'Rhin', 'Rhine', 'Nederrijn', 'Lek'], cadre: [3.5, 46, 10, 52.5] },
  { id: 'meuse', nom: 'Meuse', listes: ['france'], rang: 2, longueur: 925, mer: 'mer du Nord', noms: ['Maas', 'Meuse'], cadre: [3.5, 47.5, 6.5, 52] },
  { id: 'moselle', nom: 'Moselle', listes: ['france'], rang: 2, longueur: 560, mer: 'Rhin', noms: ['Mosel', 'Moselle'], cadre: [5.5, 47.5, 8, 50.5] },
  { id: 'escaut', nom: 'Escaut', listes: ['france'], rang: 3, longueur: 350, mer: 'mer du Nord', noms: ['Schelde', 'Escaut'], cadre: [2.5, 49.5, 5, 51.5] },
  { id: 'saone', nom: 'Saône', listes: ['france'], rang: 2, longueur: 473, mer: 'Rhône', noms: ['Saône', 'Sane'], cadre: [4.5, 45.5, 6.5, 48.2] },
  { id: 'doubs', nom: 'Doubs', listes: ['france'], rang: 3, longueur: 453, mer: 'Saône', noms: ['Doubs'], cadre: [4.8, 46.5, 7.5, 47.6] },
  { id: 'dordogne', nom: 'Dordogne', listes: ['france'], rang: 2, longueur: 483, mer: 'océan Atlantique (par la Gironde)', noms: ['Dordogne'], cadre: [-1, 44.5, 3, 46] },
  { id: 'lot', nom: 'Lot', listes: ['france'], rang: 3, longueur: 485, mer: 'Garonne', noms: ['Lot'], cadre: [0, 44, 4, 45] },
  { id: 'tarn', nom: 'Tarn', listes: ['france'], rang: 3, longueur: 381, mer: 'Garonne', noms: ['Tarn'], cadre: [0.5, 43.5, 4, 44.5] },
  { id: 'aveyron', nom: 'Aveyron', listes: ['france'], rang: 3, longueur: 291, mer: 'Tarn', noms: ['Aveyron'], cadre: [1, 43.9, 3.2, 44.6] },
  { id: 'ariege', nom: 'Ariège', listes: ['france'], rang: 3, longueur: 163, mer: 'Garonne', noms: ['Ariège'], cadre: [1, 42.4, 2.2, 43.6] },
  { id: 'adour', nom: 'Adour', listes: ['france'], rang: 3, longueur: 309, mer: 'océan Atlantique', noms: ['Adour'], cadre: [-1.6, 42.8, 0.5, 44] },
  { id: 'charente', nom: 'Charente', listes: ['france'], rang: 3, longueur: 381, mer: 'océan Atlantique', noms: ['Charente'], cadre: [-1.3, 45.4, 0.9, 46.3] },
  { id: 'vienne', nom: 'Vienne', listes: ['france'], rang: 2, longueur: 363, mer: 'Loire', noms: ['Vienne'], cadre: [0, 45.5, 2.5, 47.3] },
  { id: 'creuse', nom: 'Creuse', listes: ['france'], rang: 3, longueur: 264, mer: 'Vienne', noms: ['Creuse'], cadre: [0.4, 45.6, 2.5, 47] },
  { id: 'allier', nom: 'Allier', listes: ['france'], rang: 2, longueur: 421, mer: 'Loire', noms: ['Allier'], cadre: [2.8, 44.4, 4, 47] },
  { id: 'cher', nom: 'Cher', listes: ['france'], rang: 3, longueur: 368, mer: 'Loire', noms: ['Cher'], cadre: [0.3, 45.8, 3, 47.5] },
  { id: 'sarthe', nom: 'Sarthe', listes: ['france'], rang: 3, longueur: 314, mer: 'Maine, puis Loire', noms: ['Sarthe'], cadre: [-0.7, 47.4, 0.8, 48.7] },
  { id: 'mayenne', nom: 'Mayenne', listes: ['france'], rang: 3, longueur: 202, mer: 'Maine, puis Loire', noms: ['Mayenne'], cadre: [-1, 47.4, 0, 48.6] },
  { id: 'vilaine', nom: 'Vilaine', listes: ['france'], rang: 3, longueur: 218, mer: 'océan Atlantique', noms: ['Vilaine'], cadre: [-2.6, 47.4, -0.9, 48.3] },
  { id: 'marne', nom: 'Marne', listes: ['france'], rang: 2, longueur: 514, mer: 'Seine', noms: ['Marne'], cadre: [2.3, 47.7, 5.5, 49.2] },
  { id: 'yonne', nom: 'Yonne', listes: ['france'], rang: 3, longueur: 292, mer: 'Seine', noms: ['Yonne'], cadre: [2.8, 46.9, 4.1, 48.5] },
  { id: 'aube', nom: 'Aube', listes: ['france'], rang: 3, longueur: 249, mer: 'Seine', noms: ['Aube'], cadre: [3.5, 47.6, 5.3, 48.7] },
  { id: 'eure', nom: 'Eure', listes: ['france'], rang: 3, longueur: 229, mer: 'Seine', noms: ['Eure'], cadre: [0.7, 48.2, 1.7, 49.4] },
  { id: 'somme', nom: 'Somme', listes: ['france'], rang: 3, longueur: 263, mer: 'Manche', noms: ['Somme'], cadre: [1.4, 49.6, 3.4, 50.3] },
  { id: 'durance', nom: 'Durance', listes: ['france'], rang: 2, longueur: 323, mer: 'Rhône', noms: ['Durance'], cadre: [4.6, 43.6, 6.9, 45.1] },
  { id: 'aude', nom: 'Aude', listes: ['france'], rang: 3, longueur: 224, mer: 'mer Méditerranée', noms: ['Aude'], cadre: [1.8, 42.5, 3.3, 43.4] },
  { id: 'ill', nom: 'Ill', listes: ['france'], rang: 3, longueur: 217, mer: 'Rhin', noms: ['Ill'], cadre: [7, 47.3, 8, 48.8] },
  { id: 'sarre', nom: 'Sarre', listes: ['france'], rang: 3, longueur: 246, mer: 'Moselle', noms: ['Sarre', 'Saar'], cadre: [6.3, 48.4, 7.3, 49.8] },
  // Drawn by hand (TRACES).
  { id: 'isere', nom: 'Isère', listes: ['france'], rang: 2, longueur: 286, mer: 'Rhône' },
  { id: 'oise', nom: 'Oise', listes: ['france'], rang: 2, longueur: 341, mer: 'Seine' },
  { id: 'aisne', nom: 'Aisne', listes: ['france'], rang: 3, longueur: 353, mer: 'Oise' },
  { id: 'orne', nom: 'Orne', listes: ['france'], rang: 3, longueur: 170, mer: 'Manche' },
  { id: 'herault', nom: 'Hérault', listes: ['france'], rang: 3, longueur: 148, mer: 'mer Méditerranée' },

  // --- Europe: the great rivers ------------------------------------------------
  { id: 'volga', nom: 'Volga', listes: ['europe', 'monde'], rang: 1, longueur: 3530, mer: 'mer Caspienne', noms: ['Volga'] },
  { id: 'danube', nom: 'Danube', listes: ['europe', 'monde'], rang: 1, longueur: 2850, mer: 'mer Noire', noms: ['Danube', 'Donau', 'Dunaj', 'Duna', 'Dunav', 'Dunărea', 'Dunarea'], cadre: [8, 42, 30, 50] },
  { id: 'oural', nom: 'Oural', listes: ['europe'], rang: 1, longueur: 2428, mer: 'mer Caspienne', noms: ['Ural'], cadre: [50, 46, 60, 55] },
  { id: 'dniepr', nom: 'Dniepr', listes: ['europe'], rang: 1, longueur: 2201, mer: 'mer Noire', noms: ['Dnipro', 'Dnepre', 'Dnepr', 'Dnyapro'] },
  { id: 'don', nom: 'Don', listes: ['europe'], rang: 1, longueur: 1870, mer: 'mer d’Azov', noms: ['Don'], cadre: [37, 46, 42, 54.5] },
  { id: 'petchora', nom: 'Petchora', listes: ['europe'], rang: 2, longueur: 1809, mer: 'mer de Barents', noms: ['Pechora'] },
  { id: 'kama', nom: 'Kama', listes: ['europe'], rang: 2, longueur: 1805, mer: 'Volga', noms: ['Kama'] },
  { id: 'dvina-du-nord', nom: 'Dvina du Nord', listes: ['europe'], rang: 2, longueur: 744, mer: 'mer Blanche', noms: ['Severnaya Dvina'] },
  { id: 'dniestr', nom: 'Dniestr', listes: ['europe'], rang: 2, longueur: 1352, mer: 'mer Noire', noms: ['Dniester', 'Dnister', 'Nistru'] },
  { id: 'elbe', nom: 'Elbe', listes: ['europe'], rang: 2, longueur: 1094, mer: 'mer du Nord', noms: ['Elbe', 'Labe'] },
  { id: 'vistule', nom: 'Vistule', listes: ['europe'], rang: 2, longueur: 1047, mer: 'mer Baltique', noms: ['Vistula', 'Wisla', 'Wisła'] },
  { id: 'oder', nom: 'Oder', listes: ['europe'], rang: 2, longueur: 854, mer: 'mer Baltique', noms: ['Oder', 'Odra'] },
  { id: 'daugava', nom: 'Daugava', listes: ['europe'], rang: 2, longueur: 1020, mer: 'mer Baltique', noms: ['Daugava', 'Zapadnaya Dvina'] },
  { id: 'niemen', nom: 'Niémen', listes: ['europe'], rang: 2, longueur: 937, mer: 'mer Baltique', noms: ['Neman', 'Nemunas'] },
  { id: 'tage', nom: 'Tage', listes: ['europe'], rang: 2, longueur: 1007, mer: 'océan Atlantique', noms: ['Tajo', 'Tejo', 'Tagus'] },
  { id: 'douro', nom: 'Douro', listes: ['europe'], rang: 2, longueur: 897, mer: 'océan Atlantique', noms: ['Duero', 'Douro'] },
  { id: 'ebre', nom: 'Èbre', listes: ['europe'], rang: 2, longueur: 910, mer: 'mer Méditerranée', noms: ['Ebro'] },
  { id: 'guadalquivir', nom: 'Guadalquivir', listes: ['europe'], rang: 2, longueur: 657, mer: 'océan Atlantique', noms: ['Guadalquivir'] },
  { id: 'po', nom: 'Pô', listes: ['europe'], rang: 2, longueur: 652, mer: 'mer Adriatique', noms: ['Po'], cadre: [6.5, 44, 13, 46] },
  { id: 'tibre', nom: 'Tibre', listes: ['europe'], rang: 3, longueur: 406, mer: 'mer Tyrrhénienne', noms: ['Tevere', 'Tiber'] },
  { id: 'tamise', nom: 'Tamise', listes: ['europe'], rang: 3, longueur: 346, mer: 'mer du Nord', noms: ['Thames'], cadre: [-2.5, 51, 1.5, 52] },
  { id: 'sava', nom: 'Save', listes: ['europe'], rang: 3, longueur: 945, mer: 'Danube', noms: ['Sava'] },

  // --- World: the great rivers -------------------------------------------------
  { id: 'nil', nom: 'Nil', listes: ['monde'], rang: 1, longueur: 6650, mer: 'mer Méditerranée', noms: ['Nile', 'White Nile', 'Albert Nile', 'Victoria Nile', 'Bahr el Jebel', 'Bahr al Jabal'] },
  { id: 'amazone', nom: 'Amazone', listes: ['monde'], rang: 1, longueur: 6400, mer: 'océan Atlantique', noms: ['Amazonas', 'Amazon', 'Solimões', 'Ucayali', 'Marañón'] },
  { id: 'yangzi', nom: 'Yangzi Jiang', listes: ['monde'], rang: 1, longueur: 6300, mer: 'mer de Chine orientale', noms: ['Chang Jiang', 'Yangtze', 'Jinsha'] },
  { id: 'mississippi', nom: 'Mississippi', listes: ['monde'], rang: 1, longueur: 3770, mer: 'golfe du Mexique', noms: ['Mississippi'] },
  { id: 'missouri', nom: 'Missouri', listes: ['monde'], rang: 2, longueur: 3767, mer: 'Mississippi', noms: ['Missouri'] },
  { id: 'ienissei', nom: 'Ienisseï', listes: ['monde'], rang: 1, longueur: 3487, mer: 'mer de Kara', noms: ['Yenisey', 'Malyy Yenisey', 'Bol’shoy Yenisey', 'Verkhniy Yenisey'] },
  { id: 'fleuve-jaune', nom: 'Fleuve Jaune', listes: ['monde'], rang: 1, longueur: 5464, mer: 'mer de Bohai', noms: ['Huang'] },
  { id: 'ob', nom: 'Ob', listes: ['monde'], rang: 1, longueur: 3650, mer: 'mer de Kara', noms: ['Ob'], cadre: [60, 50, 90, 68] },
  { id: 'irtych', nom: 'Irtych', listes: ['monde'], rang: 2, longueur: 4248, mer: 'Ob', noms: ['Irtysh'] },
  { id: 'parana', nom: 'Paraná', listes: ['monde'], rang: 1, longueur: 4880, mer: 'Río de la Plata', noms: ['Paraná'] },
  { id: 'congo', nom: 'Congo', listes: ['monde'], rang: 1, longueur: 4700, mer: 'océan Atlantique', noms: ['Congo', 'Lualaba'] },
  { id: 'amour', nom: 'Amour', listes: ['monde'], rang: 1, longueur: 2824, mer: 'mer d’Okhotsk', noms: ['Amur'] },
  { id: 'lena', nom: 'Léna', listes: ['monde'], rang: 1, longueur: 4400, mer: 'mer des Laptev', noms: ['Lena'] },
  { id: 'mekong', nom: 'Mékong', listes: ['monde'], rang: 1, longueur: 4350, mer: 'mer de Chine méridionale', noms: ['Mekong'] },
  { id: 'mackenzie', nom: 'Mackenzie', listes: ['monde'], rang: 2, longueur: 1738, mer: 'mer de Beaufort', noms: ['Mackenzie'], cadre: [-140, 55, -110, 70] },
  { id: 'niger', nom: 'Niger', listes: ['monde'], rang: 1, longueur: 4180, mer: 'golfe de Guinée', noms: ['Niger'] },
  { id: 'murray', nom: 'Murray', listes: ['monde'], rang: 2, longueur: 2508, mer: 'océan Indien', noms: ['Murray'], cadre: [138, -38, 149, -33] },
  { id: 'gange', nom: 'Gange', listes: ['monde'], rang: 1, longueur: 2525, mer: 'golfe du Bengale', noms: ['Ganges'] },
  { id: 'brahmapoutre', nom: 'Brahmapoutre', listes: ['monde'], rang: 2, longueur: 2900, mer: 'golfe du Bengale', noms: ['Brahmaputra'] },
  { id: 'indus', nom: 'Indus', listes: ['monde'], rang: 1, longueur: 3180, mer: 'mer d’Arabie', noms: ['Indus'] },
  { id: 'saint-laurent', nom: 'Saint-Laurent', listes: ['monde'], rang: 2, longueur: 1197, mer: 'golfe du Saint-Laurent' },
  { id: 'tigre', nom: 'Tigre', listes: ['monde'], rang: 2, longueur: 1850, mer: 'golfe Persique (par le Chatt-el-Arab)', noms: ['Tigris'] },
  { id: 'euphrate', nom: 'Euphrate', listes: ['monde'], rang: 2, longueur: 2780, mer: 'golfe Persique (par le Chatt-el-Arab)', noms: ['Euphrates', 'Firat', 'Al Furat'] },
  { id: 'zambeze', nom: 'Zambèze', listes: ['monde'], rang: 1, longueur: 2574, mer: 'océan Indien', noms: ['Zambezi'] },
  { id: 'orenoque', nom: 'Orénoque', listes: ['monde'], rang: 2, longueur: 2140, mer: 'océan Atlantique', noms: ['Orinoco'] },
  { id: 'yukon', nom: 'Yukon', listes: ['monde'], rang: 2, longueur: 3185, mer: 'mer de Béring', noms: ['Yukon'] },
  { id: 'rio-grande', nom: 'Rio Grande', listes: ['monde'], rang: 2, longueur: 3051, mer: 'golfe du Mexique', noms: ['Rio Grande'], cadre: [-110, 25, -96, 39] },
  { id: 'colorado', nom: 'Colorado', listes: ['monde'], rang: 2, longueur: 2330, mer: 'golfe de Californie', noms: ['Colorado'], cadre: [-116, 31, -105, 41] },
  { id: 'syr-daria', nom: 'Syr-Daria', listes: ['monde'], rang: 2, longueur: 2212, mer: 'mer d’Aral', noms: ['Syr  Darya', 'Syr Darya'] },
  { id: 'amou-daria', nom: 'Amou-Daria', listes: ['monde'], rang: 2, longueur: 2540, mer: 'mer d’Aral', noms: ['Amu  Darya', 'Amu Darya'] },
  { id: 'jourdain', nom: 'Jourdain', listes: ['monde'], rang: 3, longueur: 251, mer: 'mer Morte', noms: ['Jordan'], cadre: [34, 30, 37, 34] },
  { id: 'orange', nom: 'Orange', listes: ['monde'], rang: 2, longueur: 2200, mer: 'océan Atlantique', noms: ['Orange'], cadre: [15, -32, 30, -26] },
]

// Courses drawn by hand, from source to mouth, through towns on their banks
// ([longitude, latitude]).
// prettier-ignore
const TRACES = {
  // Val-d'Isère, Bourg-Saint-Maurice, Moûtiers, Albertville, Montmélian,
  // Grenoble, Saint-Marcellin, Romans-sur-Isère, then the Rhône north of Valence.
  isere: [[7.0, 45.43], [6.77, 45.62], [6.53, 45.49], [6.39, 45.67], [6.05, 45.5], [5.85, 45.28], [5.72, 45.19], [5.55, 45.2], [5.32, 45.15], [5.05, 45.04], [4.86, 44.98]],
  // Its source in Belgium (near Chimay), Hirson, Guise, La Fère, Chauny, Noyon,
  // Compiègne, Creil, Pontoise, then the Seine at Conflans-Sainte-Honorine.
  oise: [[4.36, 49.98], [4.08, 49.92], [3.63, 49.9], [3.37, 49.66], [3.21, 49.62], [3.0, 49.58], [2.83, 49.42], [2.47, 49.26], [2.27, 49.14], [2.1, 49.05], [2.09, 48.99]],
  // The Argonne, Sainte-Menehould, Vouziers, Rethel, Neufchâtel-sur-Aisne,
  // Soissons, then the Oise at Compiègne.
  aisne: [[5.0, 48.85], [4.9, 49.09], [4.82, 49.3], [4.7, 49.4], [4.37, 49.51], [4.03, 49.43], [3.65, 49.39], [3.32, 49.38], [3.05, 49.41], [2.85, 49.43]],
  // Near Sées, Argentan, Putanges, Thury-Harcourt, Caen, then the Channel at Ouistreham.
  orne: [[0.17, 48.6], [-0.02, 48.74], [-0.24, 48.76], [-0.47, 48.98], [-0.4, 49.13], [-0.36, 49.18], [-0.25, 49.28]],
  // Lake Ontario at Kingston, Cornwall, Montréal, Trois-Rivières, Québec,
  // Tadoussac, then the gulf past Pointe-des-Monts.
  'saint-laurent': [[-76.45, 44.2], [-75.6, 44.6], [-74.73, 45.02], [-74.2, 45.25], [-73.55, 45.5], [-73.15, 45.9], [-72.55, 46.34], [-71.85, 46.62], [-71.2, 46.81], [-70.6, 47.15], [-69.7, 48.14], [-68.6, 48.75], [-67.4, 49.3]],
  // Mont Aigoual, Ganges, Saint-Guilhem-le-Désert, Pézenas, then the sea at Agde.
  herault: [[3.58, 44.12], [3.71, 43.93], [3.62, 43.8], [3.55, 43.73], [3.47, 43.6], [3.42, 43.46], [3.47, 43.31], [3.44, 43.28]],
}

async function telecharger(fichier) {
  const chemin = join(CACHE, fichier)
  if (!existsSync(chemin)) {
    process.stdout.write(`  téléchargement ${fichier}… `)
    const reponse = await fetch(`${BASE}/${fichier}`)
    if (!reponse.ok) throw new Error(`${fichier} : ${reponse.status}`)
    await mkdir(CACHE, { recursive: true })
    await writeFile(chemin, Buffer.from(await reponse.arrayBuffer()))
    console.log('ok')
  }
  return JSON.parse(await readFile(chemin, 'utf8'))
}

const lignesDe = (g) =>
  g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []

const dans = ([o, s, e, n], [x, y]) => x >= o && x <= e && y >= s && y <= n

// Length of a line in degrees, corrected for latitude: enough to compare.
function longueur(ligne) {
  let total = 0
  for (let i = 1; i < ligne.length; i++) {
    const [x1, y1] = ligne[i - 1]
    const [x2, y2] = ligne[i]
    const dx = (x2 - x1) * Math.cos((((y1 + y2) / 2) * Math.PI) / 180)
    total += Math.hypot(dx, y2 - y1)
  }
  return total
}

// The point halfway along the longest piece: where the name is written.
function milieu(lignes) {
  const ligne = lignes.reduce((a, b) => (longueur(b) > longueur(a) ? b : a))
  const moitie = longueur(ligne) / 2
  let parcouru = 0
  for (let i = 1; i < ligne.length; i++) {
    parcouru += longueur([ligne[i - 1], ligne[i]])
    if (parcouru >= moitie) return ligne[i]
  }
  return ligne[0]
}

function cadreDe(lignes) {
  const points = lignes.flat()
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

const arrondi = (n) => Math.round(n * 1000) / 1000

async function principal() {
  console.log('Fleuves (Natural Earth)')
  const morceaux = []
  for (const fichier of Object.values(FICHIERS)) {
    const donnees = await telecharger(fichier)
    for (const f of donnees.features) {
      const p = f.properties
      const noms = [p.name, p.name_fr, p.name_en].filter(Boolean)
      morceaux.push({ noms, lignes: lignesDe(f.geometry) })
    }
  }

  const features = []
  const manquants = []
  for (const fleuve of FLEUVES) {
    let lignes
    if (TRACES[fleuve.id]) {
      lignes = [TRACES[fleuve.id]]
    } else {
      lignes = morceaux
        .filter((m) => m.noms.some((n) => fleuve.noms.includes(n)))
        .flatMap((m) => m.lignes)
        .filter((l) => l.length > 1 && (!fleuve.cadre || dans(fleuve.cadre, milieu([l]))))
    }
    if (lignes.length === 0) {
      manquants.push(fleuve.nom)
      continue
    }
    // Kept: id, name, lists, rank, length, mouth (not the names of the pieces).
    const { id, nom, listes, rang, longueur, mer } = fleuve
    features.push({
      type: 'Feature',
      properties: {
        id,
        nom,
        rang,
        longueur,
        mer,
        listes: listes.join(','),
        trace: TRACES[fleuve.id] ? 'main' : 'natural-earth',
      },
      geometry: { type: 'MultiLineString', coordinates: lignes },
    })
  }
  if (manquants.length) throw new Error(`Fleuves introuvables : ${manquants.join(', ')}`)

  // Lighter lines: what is lost does not show at the scale of a country.
  const sortie = await mapshaper.applyCommands(
    '-i entree.json -simplify 25% weighted keep-shapes -o sortie.json precision=0.001',
    { 'entree.json': JSON.stringify({ type: 'FeatureCollection', features }) },
  )
  const fleuves = JSON.parse(sortie['sortie.json'])
  for (const f of fleuves.features) {
    const lignes = lignesDe(f.geometry)
    f.properties.etiquette = milieu(lignes).map(arrondi)
    f.properties.cadre = cadreDe(lignes).map(arrondi)
  }

  await mkdir(SORTIE, { recursive: true })
  const texte = JSON.stringify(fleuves)
  await writeFile(join(SORTIE, 'fleuves.geojson'), texte)
  const compte = (liste) =>
    fleuves.features.filter((f) => f.properties.listes.includes(liste)).length
  console.log(
    `  ${fleuves.features.length} fleuves (France ${compte('france')}, Europe ${compte('europe')}, monde ${compte('monde')}) : ${(texte.length / 1024).toFixed(0)} Ko`,
  )
}

await principal()
