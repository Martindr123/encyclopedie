// Prepares the thematic tabs (Littérature, Philosophie et théologie, the Arts): the
// writers, thinkers, movements and works written by hand in donnees/themes/,
// checked and completed with Wikidata (CC0) and Wikipedia (CC BY-SA).
//
//   npm run themes
//   npm run themes -- litterature   (one tab only)
//
// For each folder of donnees/themes/ (one per tab):
// 1. Reads theme.yaml (lanes, eras) and one file per lane, and checks them:
//    unique ids, known lanes and movements, dates, no unknown field.
// 2. Finds the Wikidata entity of each French Wikipedia article.
// 3. Downloads people's births and deaths (year and place, with its
//    coordinates) and compares the years with mine; and works' dates.
// 4. Downloads the introduction of each article, for reading offline.
// 5. Writes <tab>.json (read by the app), resumes.json (the introductions,
//    loaded when a fiche is opened) and A-VERIFIER.md (what to check by hand).

import { readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import {
  entites,
  entitesDesArticles,
  introductions,
  premiereAnnee,
  urlArticle,
  valeur,
} from './wikimedia.mjs'

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..')
const DOSSIER = join(RACINE, 'donnees', 'themes')

// Longest Wikipedia introduction kept (characters), cut at the end of a paragraph.
const LONGUEUR_RESUME = 1800
// Gaps with Wikidata listed in A-VERIFIER.md: any for exact dates; for
// approximate ones ("vers 1135"), only beyond this many years.
const ECART_APPROX = 15

const SORTES = ['personne', 'mouvement', 'oeuvre', 'evenement']
const CHAMPS = new Set([
  'id',
  'nom',
  'court',
  'sorte',
  'role',
  'debut',
  'fin',
  'approx',
  'niveau',
  'wikipedia',
  'courants',
  'essentiel',
  'oeuvres',
  'lieu',
  'resume',
])
const CHAMPS_OEUVRE = new Set([
  'titre',
  'id',
  'court',
  'annee',
  'fin',
  'approx',
  'niveau',
  'wikipedia',
  'resume',
  'lieu',
])

const slug = (texte) =>
  texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const sansVide = (o) =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)),
  )

// --- 1. Reading and checking the hand-written files -------------------------

/**
 * A work written in one line: "1857 Les Fleurs du mal", "~1170 Érec et Énide"
 * (approximate), "-458 L'Orestie", "1913–1927 À la recherche du temps perdu".
 */
function lireOeuvre(texte) {
  const m = /^(~)?(-?\d+)(?:–(-?\d+))?\s+(.+)$/.exec(String(texte).trim())
  if (!m) return undefined
  return {
    titre: m[4],
    annee: Number(m[2]),
    ...(m[3] && { fin: Number(m[3]) }),
    ...(m[1] && { approx: true }),
  }
}

const dateValide = (a) => Number.isInteger(a) && a !== 0

async function lireTheme(dossier) {
  const theme = parse(await readFile(join(dossier, 'theme.yaml'), 'utf8'))
  const erreurs = []
  const items = []
  for (const couloir of theme.couloirs) {
    const fichier = `${couloir.id}.yaml`
    let liste
    try {
      liste = parse(await readFile(join(dossier, fichier), 'utf8')) ?? []
    } catch {
      erreurs.push(`${fichier} : fichier absent`)
      continue
    }
    for (const x of liste) {
      const id = x.id ?? slug(x.nom ?? '')
      const ou = `${fichier} › ${id || '?'}`
      for (const cle of Object.keys(x)) {
        if (!CHAMPS.has(cle)) erreurs.push(`${ou} : champ inconnu « ${cle} »`)
      }
      const sorte = x.sorte ?? 'personne'
      if (!x.nom) erreurs.push(`${ou} : pas de nom`)
      if (!SORTES.includes(sorte)) erreurs.push(`${ou} : sorte inconnue (${sorte})`)
      if (!dateValide(x.debut)) erreurs.push(`${ou} : début invalide`)
      if (x.fin !== undefined && (!dateValide(x.fin) || x.fin < x.debut)) {
        erreurs.push(`${ou} : fin invalide`)
      }
      if (![1, 2, 3].includes(x.niveau)) erreurs.push(`${ou} : niveau invalide (1, 2 ou 3)`)
      if (!x.essentiel?.length) erreurs.push(`${ou} : pas d'essentiel`)
      // A " : " in an unquoted YAML line turns the sentence into a key: quote it.
      if (x.essentiel?.some((e) => typeof e !== 'string')) {
        erreurs.push(`${ou} : une phrase de l'essentiel contient « : » sans guillemets`)
      }
      const oeuvres = (x.oeuvres ?? []).map((o) => {
        // (A title such as 1984 is read as a number by YAML.)
        const oeuvre =
          typeof o === 'object' ? { ...o, titre: o.titre && String(o.titre) } : lireOeuvre(o)
        if (!oeuvre?.titre || !dateValide(oeuvre.annee)) {
          erreurs.push(`${ou} : œuvre illisible (${JSON.stringify(o)})`)
          return undefined
        }
        for (const cle of Object.keys(oeuvre)) {
          if (!CHAMPS_OEUVRE.has(cle))
            erreurs.push(`${ou} › ${oeuvre.titre} : champ inconnu « ${cle} »`)
        }
        if (oeuvre.niveau !== undefined && ![1, 2, 3].includes(oeuvre.niveau)) {
          erreurs.push(`${ou} › ${oeuvre.titre} : niveau invalide`)
        }
        return oeuvre
      })
      const item = {
        id,
        nom: x.nom,
        court: x.court,
        sorte,
        couloir: couloir.id,
        role: x.role,
        debut: x.debut,
        // People and movements without an end are still alive (or active).
        fin: x.fin ?? (sorte === 'personne' || sorte === 'mouvement' ? null : undefined),
        approx: x.approx,
        niveau: x.niveau,
        courants: x.courants,
        essentiel: x.essentiel,
        resume: x.resume,
        lieu: x.lieu,
        wikipedia: x.wikipedia,
        oeuvres: oeuvres.filter(Boolean),
      }
      items.push(item)
      // A work with a level is drawn on the timeline: it becomes an item of its own.
      for (const o of item.oeuvres.filter((o) => o.niveau)) {
        o.id = o.id ?? slug(o.titre)
        items.push({
          id: o.id,
          nom: o.titre,
          court: o.court,
          sorte: 'oeuvre',
          couloir: couloir.id,
          debut: o.annee,
          fin: o.fin,
          approx: o.approx,
          niveau: o.niveau,
          auteur: id,
          resume: o.resume,
          lieu: o.lieu,
          wikipedia: o.wikipedia ?? o.titre,
        })
        if (!o.resume) erreurs.push(`${ou} › ${o.titre} : œuvre sur la frise sans résumé`)
      }
    }
  }

  const parId = new Map()
  for (const x of items) {
    if (parId.has(x.id)) erreurs.push(`${x.id} : id en double`)
    parId.set(x.id, x)
  }
  for (const x of items) {
    for (const c of x.courants ?? []) {
      if (parId.get(c)?.sorte !== 'mouvement') erreurs.push(`${x.id} : courant inconnu (${c})`)
    }
  }
  if (erreurs.length) throw new Error(`À corriger dans ${dossier} :\n` + erreurs.join('\n'))
  return { theme, items }
}

// --- 2 and 3. Wikidata: entities, births, deaths, dates ---------------------

const arrondi = (x) => Math.round(x * 1000) / 1000

/** A person's birth or death: year, place and its coordinates. */
function evenementDeVie(entite, pDate, pLieu, lieux) {
  const declaration = entite.claims?.[pDate]?.find((d) => d.rank !== 'deprecated')
  const temps = valeur(declaration?.mainsnak)
  // Wikidata gives some dates only to the century or the decade (precision < 9).
  const annee = temps && temps.precision >= 9 ? premiereAnnee(entite, pDate) : undefined
  const idLieu = valeur(entite.claims?.[pLieu]?.find((d) => d.rank !== 'deprecated')?.mainsnak)?.id
  const lieu = idLieu && lieux[idLieu]
  const coords = lieu && valeur(lieu.claims?.P625?.[0]?.mainsnak)
  // French names only: an English one ("castle of the counts of Aquino") would jar.
  const nom = lieu && (lieu.labels?.fr?.value ?? lieu.labels?.mul?.value)
  return sansVide({
    annee,
    lieu: nom && !/^Q\d+$/.test(nom) ? nom : undefined,
    coords: coords ? [arrondi(coords.longitude), arrondi(coords.latitude)] : undefined,
  })
}

// --- 5. Output --------------------------------------------------------------

async function preparer(nomDossier) {
  const dossier = join(DOSSIER, nomDossier)
  const { theme, items } = await lireTheme(dossier)
  console.log(`${theme.nom} : ${items.length} notions lues.`)

  const titreDe = (x) => x.wikipedia ?? x.nom
  const articles = await entitesDesArticles(items.map(titreDe))
  const aVerifier = []
  for (const x of items) {
    const a = articles.get(titreDe(x))
    if (!a) {
      aVerifier.push(`- **${x.nom}** (\`${x.id}\`) : article « ${titreDe(x)} » introuvable`)
      continue
    }
    x.wikidata = a.wikidata
    x.titreArticle = a.titre
    x.article = urlArticle(a.titre)
  }

  const details = await entites(items.map((x) => x.wikidata).filter(Boolean), 'claims|labels')
  const idsLieux = Object.values(details).flatMap((e) =>
    ['P19', 'P20'].flatMap((p) =>
      (e.claims?.[p] ?? []).map((d) => valeur(d.mainsnak)?.id).filter(Boolean),
    ),
  )
  const lieux = await entites(idsLieux, 'claims|labels')

  for (const x of items) {
    const e = x.wikidata && details[x.wikidata]
    if (!e) continue
    // A disambiguation page is not the right article.
    const natures = (e.claims?.P31 ?? []).map((d) => valeur(d.mainsnak)?.id)
    if (natures.includes('Q4167410')) {
      aVerifier.push(
        `- **${x.nom}** (\`${x.id}\`) : « ${x.titreArticle} » est une page d'homonymie`,
      )
    }
    const ecart = (moi, wd, quoi) => {
      if (moi === undefined || moi === null || wd === undefined) return
      const tolerance = x.approx ? ECART_APPROX : 0
      if (Math.abs(moi - wd) > tolerance) {
        aVerifier.push(`- **${x.nom}** (\`${x.id}\`) : ${quoi} ${moi}, Wikidata ${wd}`)
      }
    }
    if (x.sorte === 'personne') {
      if (!natures.includes('Q5')) {
        aVerifier.push(`- **${x.nom}** (\`${x.id}\`) : l'article ne parle pas d'une personne`)
      }
      x.naissance = evenementDeVie(e, 'P569', 'P19', lieux)
      x.mort = evenementDeVie(e, 'P570', 'P20', lieux)
      ecart(x.debut, x.naissance.annee, 'naissance')
      ecart(x.fin, x.mort.annee, 'mort')
      if (x.fin === null && x.mort.annee !== undefined) {
        aVerifier.push(`- **${x.nom}** (\`${x.id}\`) : mort en ${x.mort.annee} selon Wikidata`)
      }
    }
    if (x.sorte === 'oeuvre' && x.auteur) {
      ecart(x.debut, premiereAnnee(e, 'P577') ?? premiereAnnee(e, 'P571'), 'date')
    }
  }

  console.log('  introductions Wikipédia…')
  const textes = await introductions(
    items.map((x) => x.titreArticle).filter(Boolean),
    LONGUEUR_RESUME,
  )
  const resumes = Object.fromEntries(
    items.flatMap((x) => (textes.get(x.titreArticle) ? [[x.id, textes.get(x.titreArticle)]] : [])),
  )

  const sortie = {
    id: nomDossier,
    nom: theme.nom,
    description: theme.description,
    etendue: theme.etendue,
    metier: theme.metier,
    sources: {
      redaction:
        "Choix des notions, dates, « L'essentiel » et résumés des œuvres : rédigés pour l'app avec l'aide de Claude (IA), à relire.",
      wikidata: { lien: 'https://www.wikidata.org/', licence: 'CC0' },
      wikipedia: { lien: 'https://fr.wikipedia.org/', licence: 'CC BY-SA 4.0' },
    },
    eres: theme.eres,
    couloirs: theme.couloirs,
    items: items.map((x) =>
      sansVide({
        id: x.id,
        nom: x.nom,
        court: x.court,
        sorte: x.sorte,
        couloir: x.couloir,
        role: x.role,
        debut: x.debut,
        fin: x.fin,
        approx: x.approx || undefined,
        niveau: x.niveau,
        auteur: x.auteur,
        courants: x.courants,
        essentiel: x.essentiel,
        resume: x.resume,
        oeuvres: x.oeuvres?.map((o) =>
          sansVide({ ...o, niveau: undefined, resume: undefined, lieu: undefined }),
        ),
        lieu: x.lieu,
        naissance: x.naissance && Object.keys(x.naissance).length ? x.naissance : undefined,
        mort: x.mort && Object.keys(x.mort).length ? x.mort : undefined,
        wikidata: x.wikidata,
        article: x.article,
      }),
    ),
  }

  const json = JSON.stringify(sortie)
  await writeFile(join(dossier, `${nomDossier}.json`), json)
  await writeFile(join(dossier, 'resumes.json'), JSON.stringify(resumes))
  await writeFile(
    join(dossier, 'A-VERIFIER.md'),
    `# ${theme.nom} : à vérifier

Écrit par \`npm run themes\`. Les articles introuvables ou ambigus (corriger le champ
\`wikipedia\`), et les dates qui diffèrent de celles de Wikidata : naissance, mort ou
parution (au-delà de ${ECART_APPROX} ans pour une date approximative). L'un des deux se
trompe, ou ils ne comptent pas la même chose (écriture ou publication d'une œuvre…).

${aVerifier.join('\n') || 'Rien à signaler.'}
`,
  )
  const avec = (f) => sortie.items.filter(f).length
  console.log(
    `  ${avec((x) => x.wikidata)} reliées à Wikidata, ` +
      `${avec((x) => x.naissance?.coords || x.lieu)} placées sur la carte, ` +
      `${Object.keys(resumes).length} résumés ; ${aVerifier.length} points à vérifier ; ` +
      `${Math.round(json.length / 1024)} Ko + ${Math.round(JSON.stringify(resumes).length / 1024)} Ko de résumés.`,
  )
}

// `npm run themes -- litterature` prepares one tab only.
const choisis = process.argv.slice(2)
for (const d of await readdir(DOSSIER, { withFileTypes: true })) {
  if (d.isDirectory() && (!choisis.length || choisis.includes(d.name))) await preparer(d.name)
}
