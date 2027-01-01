// @ts-expect-error : les types de Node ne sont pas installés, seul le test s'en sert.
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { chiffre, chiffrer, dechiffrer, ecart, type EtatTele, ouvrirCle, pourLaTele, TOUCHES, VERSION_BOX } from './box'
import { ecrireReponse, lireOffre } from './direct'
import { coteAu, sensDe } from './pad'
import { assembler } from './relais'
import { allerA } from './sources'

it('un message pour la box ne s’ouvre qu’avec la bonne clé et la bonne séance', async () => {
  const cle = (c: string, seance = 's.1') => ouvrirCle({ seance, cle: btoa(c.repeat(32)) })
  const p = await chiffrer(await cle('a'), { q: 'texte', v: 'été', n: 1 })
  expect(JSON.stringify(p)).not.toContain('texte')
  expect(await dechiffrer(await cle('a'), p.d)).toEqual({ q: 'texte', v: 'été', n: 1 })
  await expect(dechiffrer(await cle('b'), p.d)).rejects.toThrow()
  await expect(dechiffrer(await cle('a', 's.2'), p.d)).rejects.toThrow()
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

it('une box reliée par les deux personnes n’apparaît qu’une fois, la sienne, avec ses boutons', () => {
  const l = (proprietaire: string, ...ids: string[]) => ({ proprietaire, appareils: ids.map((id) => ({ id, nom: 'Formuler', sources: [{ nom: proprietaire, chemin: 'b' }] })) })
  expect(assembler([l('max', 'a', 'b'), l('lea', 'a')], 'lea').map((b) => `${b.proprietaire}:${b.id}:${b.sources[0].nom}`)).toEqual(['lea:a:lea', 'max:b:max'])
  expect(assembler([{ proprietaire: 'max', appareils: [{ id: 'a', nom: 'Formuler' }] }], 'lea')[0].sources).toEqual([])
})

it('le direct : choisit le H.264 que tous savent lire, et rend une réponse du même nombre de pistes', () => {
  const offre = ['v=0', 'a=group:BUNDLE 0 1', 'a=fingerprint:sha-256 AA:BB', 'm=video 9 UDP/TLS/RTP/SAVPF 96 98 99 100', 'a=mid:0', 'a=rtpmap:96 VP8/90000', 'a=rtpmap:98 H264/90000',
    'a=fmtp:98 packetization-mode=1;profile-level-id=640c1f', 'a=rtpmap:99 H264/90000', 'a=fmtp:99 packetization-mode=0;profile-level-id=42e01f', 'a=rtpmap:100 H264/90000',
    'a=fmtp:100 packetization-mode=1;profile-level-id=42e01f', 'm=audio 9 UDP/TLS/RTP/SAVPF 111', 'a=mid:1', 'a=rtpmap:111 opus/48000/2', ''].join('\r\n')
  const d = lireOffre(offre)!
  expect(d).toEqual({ empreinte: 'AA:BB', video: 100, son: 111 })
  const r = ecrireReponse(offre, d, { id: 'x', nom: 'n', mdp: 'm', empreinte: 'CC', ou: ['192.168.1.5'], port: 5000, ssrc: [1, 2] })
  expect(r.match(/^m=.*$/gm)?.map((l) => l.trim())).toEqual(['m=video 9 UDP/TLS/RTP/SAVPF 100', 'm=audio 9 UDP/TLS/RTP/SAVPF 111'])
  expect(r).toContain('a=group:BUNDLE 0 1')
  expect(r).toContain('192.168.1.5 5000 typ host')
  expect(lireOffre(offre.replaceAll('H264', 'VP9'))).toBeNull()
})
