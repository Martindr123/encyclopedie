import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClientGitHub, ErreurDepot, lireDepot } from './github'
import { DepotAvance } from './synchro'

const reponse = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => vi.unstubAllGlobals())

describe('client GitHub', () => {
  it('lit le nom du dépôt', () => {
    expect(lireDepot('moi/notes')).toBe('moi/notes')
    expect(lireDepot(' https://github.com/moi/notes.git ')).toBe('moi/notes')
    expect(lireDepot('notes')).toBeUndefined()
  })

  it('lit la liste des fichiers, puis publie un commit sans forcer', async () => {
    const appels: { url: string; methode: string; corps?: unknown }[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        const methode = init.method ?? 'GET'
        appels.push({ url, methode, corps: init.body && JSON.parse(init.body as string) })
        const chemin = url.replace('https://api.github.com/repos/moi/notes', '')
        if (chemin === '') return reponse({ default_branch: 'main' })
        if (chemin === '/git/ref/heads/main') return reponse({ object: { sha: 'c1' } })
        if (chemin === '/git/commits/c1') return reponse({ tree: { sha: 't1' } })
        if (chemin.startsWith('/git/trees/t1'))
          return reponse({
            tree: [
              { path: 'README.md', type: 'blob', sha: 'r' },
              { path: 'fiches', type: 'tree', sha: 'd' },
              { path: 'fiches/.gitkeep', type: 'blob', sha: 'g' },
              { path: 'fiches/a.md', type: 'blob', sha: 'a1' },
            ],
          })
        if (chemin === '/git/blobs/a1') return reponse({ content: btoa('é'.normalize()) })
        if (chemin === '/git/blobs') return reponse({ sha: 'b2' })
        if (chemin === '/git/trees') return reponse({ sha: 't2' })
        if (chemin === '/git/commits') return reponse({ sha: 'c2' })
        if (chemin === '/git/refs/heads/main') return reponse({}, 422)
        return reponse({}, 500)
      }),
    )
    const client = new ClientGitHub('moi/notes', 'jeton-de-test')
    const etat = await client.lire()
    expect(etat).toEqual({ commit: 'c1', arbre: 't1', fichiers: new Map([['fiches/a.md', 'a1']]) })
    await expect(
      client.publier(
        etat,
        [
          { chemin: 'fiches/b.md', octets: new TextEncoder().encode('Église') },
          { chemin: 'fiches/a.md' },
        ],
        'Notions depuis Mac',
      ),
    ).rejects.toBeInstanceOf(DepotAvance)
    const blob = appels.find((a) => a.url.endsWith('/git/blobs'))!.corps as { content: string }
    expect(
      new TextDecoder().decode(Uint8Array.from(atob(blob.content), (c) => c.charCodeAt(0))),
    ).toBe('Église')
    expect(appels.find((a) => a.url.endsWith('/git/trees'))!.corps).toEqual({
      base_tree: 't1',
      tree: [
        { path: 'fiches/b.md', mode: '100644', type: 'blob', sha: 'b2' },
        { path: 'fiches/a.md', mode: '100644', type: 'blob', sha: null },
      ],
    })
    expect(appels.find((a) => a.url.endsWith('/git/commits'))!.corps).toEqual({
      message: 'Notions depuis Mac',
      tree: 't2',
      parents: ['c1'],
    })
    expect(appels.at(-1)).toMatchObject({ methode: 'PATCH', corps: { sha: 'c2', force: false } })
    expect((fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].headers.Authorization).toBe(
      'Bearer jeton-de-test',
    )
  })

  it('explique un jeton refusé', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse({}, 401)),
    )
    await expect(new ClientGitHub('moi/notes', 'x').lire()).rejects.toThrow(ErreurDepot)
    await expect(new ClientGitHub('moi/notes', 'x').lire()).rejects.toThrow(/expiré/)
  })
})
