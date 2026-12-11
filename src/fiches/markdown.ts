// Renders a fiche's Markdown body to HTML, with Obsidian links [[id|text]]
// turned into links that open the fiche in the app.
//
// Fiches are my own files, so the HTML is not sanitised. If fiches ever come
// from elsewhere (imports, shared notes), add a sanitiser such as DOMPurify here.

import { Marked, type TokenizerAndRendererExtension } from 'marked'

function echapper(texte: string): string {
  return texte.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  )
}

/**
 * @param titreDe returns the title of a fiche, or undefined if it does not exist
 */
export function rendreMarkdown(corps: string, titreDe: (id: string) => string | undefined) {
  const lienInterne: TokenizerAndRendererExtension = {
    name: 'lienInterne',
    level: 'inline',
    start: (src) => src.indexOf('[['),
    tokenizer(src) {
      const m = /^\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/.exec(src)
      if (!m) return undefined
      return { type: 'lienInterne', raw: m[0], id: m[1].trim(), texte: m[2]?.trim() }
    },
    renderer(token) {
      const titre = titreDe(token.id)
      const texte = echapper(token.texte ?? titre ?? token.id)
      if (!titre) return `<span class="lien-casse" title="Fiche introuvable">${texte}</span>`
      return `<a href="#fiche/${encodeURIComponent(token.id)}" class="lien-fiche" data-fiche="${echapper(token.id)}">${texte}</a>`
    },
  }
  const marked = new Marked({ extensions: [lienInterne], gfm: true, breaks: false })
  return marked.parse(corps, { async: false })
}
