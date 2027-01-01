// @ts-expect-error : les types de Node ne sont pas installés, seul le test s'en sert.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { chiffre, chiffrer, dechiffrer, ecart, type EtatTele, ouvrirCle, pourLaTele, TOUCHES, VERSION_BOX } from './box'
import { coteAu, sensDe } from './pad'
import { allerA } from './sources'
import { direct, placeDe, teinteAu } from './direct'
import { appliquer, assembler, duree, motsMachine } from './connect'

const machine = { id: 'a', marque: 'hon', type: 'lavelinge', nom: 'Linge', enligne: true } as const
const t = Date.UTC(2026, 11, 29, 20)

describe('machine', () => {
  it('fait le compte à rebours entre deux lectures', () => {
    const m = { ...machine, cycle: 'en_cours', phase: 'Rinçage', fin: new Date(t + 65 * 60_000).toISOString() } as const
    expect(motsMachine(m, t).titre).toBe('1 h 05')
    expect(motsMachine(m, t + 30 * 60_000).titre).toBe('35 min')
    expect(motsMachine(m, t + 70 * 60_000).titre).toBe('Bientôt fini')
    expect(motsMachine(m, t).detail).toContain('Rinçage · fini vers')
  })
  it('dit terminé, prête ou éteinte', () => {
    expect(motsMachine({ ...machine, cycle: 'termine', fin: null }, t).titre).toBe('Terminé')
    expect(motsMachine({ ...machine, cycle: 'pret' }, t).titre).toBe('Prête')
    expect(motsMachine({ ...machine, cycle: 'pret', enligne: false }, t).titre).toBe('Éteinte')
  })
  it('écrit les durées', () => expect([duree(5), duree(60), duree(125)]).toEqual(['5 min', '1 h', '2 h 05']))
})

it('la consigne ne change que pour le mode en cours', () => {
  const c = { valeur: 20, min: 10, max: 30, pas: 0.5 }
  const clim = { id: 'c', marque: 'daikin', type: 'clim', nom: 'Chambre', enligne: true, mode: 'heating', consignes: { heating: c, cooling: c } } as const
  const r = appliquer(clim as never, { quoi: 'consigne', valeur: 21 })
  expect([r.consignes!.heating.valeur, r.consignes!.cooling.valeur]).toEqual([21, 20])
  expect(appliquer({ ...clim, mode: 'fanOnly' } as never, { quoi: 'consigne', valeur: 21 }).consignes!.heating.valeur).toBe(20)
})

it('un appareil relié par les deux personnes n’a qu’une carte, la sienne', () => {
  const l = (proprietaire: string, ids: string[], etat = 'ok') => ({ proprietaire, marque: 'hon', etat, lu_le: null, appareils: ids.map((id) => ({ ...machine, id })) }) as never
  expect(assembler([l('max', ['a', 'b']), l('lea', ['a'])], 'lea').map((x) => `${x.l.proprietaire}:${x.a.id}`)).toEqual(['lea:a', 'max:b'])
  expect(assembler([l('max', ['a'], 'attente')], 'lea')).toEqual([])
})

it('un message pour la box ne s’ouvre qu’avec la bonne clé et la bonne séance', async () => {
  const cle = (c: string, seance = 's.1') => ouvrirCle({ seance, cle: btoa(c.repeat(32)) })
  const p = await chiffrer(await cle('a'), { q: 'texte', v: 'été', n: 1 })
  expect(JSON.stringify(p)).not.toContain('texte')
  expect(await dechiffrer(await cle('a'), p.d)).toEqual({ q: 'texte', v: 'été', n: 1 })
  await expect(dechiffrer(await cle('b'), p.d)).rejects.toThrow()
  await expect(dechiffrer(await cle('a', 's.2'), p.d)).rejects.toThrow()
})

describe('le module peut déménager dans une autre appli', () => {
  const code = import.meta.glob<string>(['./*.ts', './*.tsx', '!./*.test.ts'], { query: '?raw', import: 'default', eager: true })
  it('n’importe rien hors de son dossier, sauf React et les types de Supabase', () => {
    expect(Object.keys(code).length).toBeGreaterThan(5)
    for (const [fichier, texte] of Object.entries(code)) {
      for (const [, type, de] of texte.matchAll(/^(?:import|export) (type )?(?:[^'\n]*from )?'([^']+)'/gm)) {
        const permis = /^\.\/[\w.]+$/.test(de) || de === 'react' || (de === '@supabase/supabase-js' && !!type)
        expect(permis, `${fichier} importe ${de}`).toBe(true)
      }
    }
  })
  it('ne pose aucun style hors de .nc', () => {
    const css = readFileSync(new URL('./connect.css', import.meta.url), 'utf8')
    const regles = css.replace(/\/\*[^]*?\*\//g, '').replace(/@keyframes [\w-]+ \{(?:[^{}]*\{[^{}]*\})+\s*\}/g, '').replace(/@media[^{]+\{/g, '')
    const selecteurs = [...regles.matchAll(/([^{}]+)\{[^{}]*\}/g)].map((m) => m[1].trim())
    expect(selecteurs.length).toBeGreaterThan(50)
    for (const s of selecteurs) expect(s, s).toMatch(/^(\[data-theme='sombre'\] )?(:where\(\.nc\)|\.nc\b)/)
  })
})

it('la roue : rouge à droite, blanc au centre, jamais hors du cercle', () => {
  expect(teinteAu(1, 0)).toEqual({ teinte: 0, saturation: 1 })
  expect(teinteAu(0, 0.5)).toEqual({ teinte: 90, saturation: 0.5 })
  expect(teinteAu(-3, 0)).toEqual({ teinte: 180, saturation: 1 })
  expect(teinteAu(0, 0).saturation).toBe(0)
  const p = placeDe({ teinte: 90, saturation: 0.5 })
  expect([Math.round(parseFloat(p.left)), Math.round(parseFloat(p.top))]).toEqual([50, 75])
})

it('la couleur en direct : la dernière part toujours, et jamais plus de 85 demandes par minute', async () => {
  let t = 0
  const envois: [number, number][] = []
  let suivre: (v: number) => Promise<void>
  // Le doigt bouge sans arrêt pendant trois minutes.
  suivre = direct<number>(async (v) => { envois.push([t, v]); t += 200; if (t < 180_000) void suivre(t); return true }, () => t, async (ms) => { t += ms })
  await suivre(0)
  for (const [d] of envois) expect(envois.filter(([x]) => x >= d && x < d + 60_000).length).toBeLessThanOrEqual(85)
  expect(envois.at(-1)![1]).toBeGreaterThan(178_000)
  expect(envois[3][0]).toBeLessThan(1_200)
})

it('écrire en direct : seule la fin qui change est effacée puis retapée', () => {
  expect(ecart('bon', 'bonj')).toEqual({ effacer: 0, texte: 'j' })
  expect(ecart('bonj', 'bon')).toEqual({ effacer: 1, texte: '' })
  expect(ecart('salut ca', 'salut ça ')).toEqual({ effacer: 2, texte: 'ça ' })
  expect(ecart('été', 'été')).toEqual({ effacer: 0, texte: '' })
  expect(ecart('a👨‍👩‍👧', 'a')).toEqual({ effacer: 1, texte: '' })
  expect(ecart('abc', '')).toEqual({ effacer: 3, texte: '' })
})

it('le pad : les bords font leur flèche, le milieu valide, le balayage donne son sens', () => {
  expect([coteAu(0.5, 0.1), coteAu(0.5, 0.9), coteAu(0.05, 0.5), coteAu(0.95, 0.5)]).toEqual(['haut', 'bas', 'gauche', 'droite'])
  expect([coteAu(0.5, 0.5), coteAu(0.17, 0.25), coteAu(0.83, 0.75)]).toEqual(['ok', 'ok', 'ok'])
  expect([coteAu(0.08, 0.02), coteAu(0.01, 0.12)]).toEqual(['haut', 'gauche'])
  expect([sensDe(5, -30), sensDe(-40, 10), sensDe(8, 8)]).toEqual(['haut', 'gauche', null])
})

it('les touches de la télé sont celles que Nido Box accepte, et les versions vont ensemble', () => {
  expect(pourLaTele({ q: 'touche', v: TOUCHES.haut })).toEqual({ q: 'tele', v: 'KEY_UP' })
  expect(pourLaTele({ q: 'touche', v: chiffre(0) })).toEqual({ q: 'tele', v: 'KEY_0' })
  expect([pourLaTele({ q: 'touche', v: TOUCHES.lecture }), pourLaTele({ q: 'clic' })]).toEqual([null, null])
  const java = readFileSync('box/src/fr/nido/box/Tele.java', 'utf8')
  for (const v of Object.values(TOUCHES)) {
    const t = pourLaTele({ q: 'touche', v })
    if (t?.q === 'tele') expect(java).toContain(`"${t.v}"`)
  }
  expect(readFileSync('box/src/fr/nido/box/Veilleur.java', 'utf8')).toContain(`VERSION = ${VERSION_BOX};`)
  expect(readFileSync('box/AndroidManifest.xml', 'utf8')).toContain(`versionCode="${VERSION_BOX}"`)
})

it('aller à une source : allume la télé si besoin, se cale dans le coin, puis refait le chemin montré', async () => {
  const essai = async (etat: EtatTele, vraiment = etat) => {
    const touches: number[] = []
    let e = etat
    await allerA({ appuyer: (c) => { touches.push(c); if (c === TOUCHES.marche) e = 'ALLUMEE' }, etat: () => e, regarder: () => { e = vraiment }, dormir: async () => {} }, 'bd')
    return touches
  }
  const { source, haut, gauche, bas, droite, ok, marche } = TOUCHES
  const chemin = [source, haut, haut, haut, haut, ...Array(6).fill(gauche), bas, droite, ok]
  expect(await essai('ALLUMEE')).toEqual(chemin)
  expect(await essai('ETEINTE')).toEqual([marche, ...chemin])
  // L'écran la croyait éteinte : surtout ne pas l'éteindre.
  expect(await essai('ETEINTE', 'ALLUMEE')).toEqual(chemin)
})
