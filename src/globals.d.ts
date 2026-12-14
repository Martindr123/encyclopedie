// Values set at build time in vite.config.ts.

/** Name of the offline cache holding the borders of history. */
declare const __CACHE_FRONTIERES__: string

/** Index of the fiches of contenu/, prepared at build time (vite.config.ts). */
declare module 'virtual:fiches' {
  export const index: import('./fiches/modele').FicheIndex[]
  export const erreurs: string[]
}
