import { describe, expect, it } from 'vitest'
import { actualiser, aChoisir, aRelireAujourdhui, aSuivre, conclure, deplacer, deconnecter, demander, modifierLien } from './banques'
import * as c from './coffre'
import { creerCommun, inviter, quitter, rejoindre, sessionCommune } from './commun'
import { ajouterCompte, choisirTheme, importer, lire, noterSolde, nouvelles, operationsDe, renommerCompte, supprimerCompte, type Session } from './depot'
import { lireDate, lireFichier, lireMontant } from './lecture'
import { Conflit, type Communs, type Magasin } from './magasin'
import { ErreurRelais, type Relais } from './relais'
import { nettoyer, sansNumeros } from './nettoyage'
import { classer, marchand } from './classer'
import { codePartage, partagerCompte, publier, toutRetirer } from './partage'
import { assembler, chargesRegulieres, cleDuCode, filtrer, grouper, ouvrirPartage, trier, type LignePartage } from '../partage/lecteur'
import { partageExemple } from '../partage/exemple'
import type { Bloc, Coffre, Enveloppe, OperationLue } from './types'

const octets = (s: string) => new TextEncoder().encode(s)
const latin = (s: string) => Uint8Array.from(s, (ch) => ch.charCodeAt(0))
const U = 'utilisateur-1'

export function magasinMemoire() {
  let coffre: Coffre | null = null
  const blocs = new Map<string, Bloc>()
  const m: Magasin & { blocs: Map<string, Bloc>; avant?: () => void } = {
    blocs,
    lireCoffre: async () => coffre,
    creerCoffre: async (x) => void (coffre = x),
    changerCoffre: async (x) => void (coffre = { ...x, revision: x.revision + 1 }),
    effacerTout: async () => { coffre = null; blocs.clear() },
    lireBlocs: async () => [...blocs.values()],
    ajouterBloc: async (b) => void blocs.set(b.id, b),
    async remplacerBloc(b) {
      const f = m.avant
      m.avant = undefined
      f?.()
      if (blocs.get(b.id)?.revision !== b.revision - 1) throw new Conflit()
      blocs.set(b.id, b)
    },
    supprimerBlocs: async (ids) => ids.forEach((i) => blocs.delete(i)),
  }
  return m
}
const ouvrirSession = async () => {
  const magasin = magasinMemoire()
  return { magasin, utilisateur: U, cle: await c.cleDeBlocs(c.hasard(32)) } satisfies Session
}
const op = (date: string, montant: number, libelle: string) => ({ date, montant, libelle })

const page = (o: OperationLue[], suite: string | null = null) => ({ operations: o, ignorees: 0, suite })
function fauxRelais() {
  const appels: unknown[][] = []
  const r: Relais & { appels: unknown[][]; etat: string; pages: Relais['operations']; leSolde: Awaited<ReturnType<Relais['solde']>> } = {
    appels, etat: '', leSolde: null,
    pages: async () => page([]),
    banques: async () => [],
    autoriser: async (_b, _d, etat) => { r.etat = etat; return 'https://auth.enablebanking.com/x' },
    ouvrir: async () => ({
      session: 'SESSION-SECRETE', jusqua: '2027-06-01T00:00:00Z',
      comptes: [{ uid: `uid-${appels.length}`, cle: 'empreinte', nom: 'Compte', fin: '0189', devise: 'EUR' }],
    }),
    operations: (...a) => { appels.push(a); return r.pages(...a) },
    solde: async () => r.leSolde,
    fermer: async (x) => void appels.push(['fermer', x]),
  }
  return r
}

describe('coffre', () => {
  it('le code de secours ouvre, un autre non', async () => {
    const brute = c.hasard(32)
    const code = c.nouveauCode()
    const env = await c.fermer(brute, c.secretDuCode(c.normaliserCode(code)!), U, { genre: 'secours', nom: 'x' })
    const coffre: Coffre = { selPrf: '', enveloppes: [env], revision: 1 }
    expect(await c.ouvrirAvecCode(coffre, code.toLowerCase().replaceAll('-', ' '), U)).toEqual(brute)
    await expect(c.ouvrirAvecCode(coffre, c.nouveauCode(), U)).rejects.toThrow("n'ouvre pas")
    await expect(c.ouvrirAvecCode(coffre, 'ABCD', U)).rejects.toThrow('32')
    await expect(c.ouvrirAvecCode(coffre, code, 'autre')).rejects.toThrow()
  })
  it('codes : 32 caractères sans ambiguïté, confusions O/0 et I/1 corrigées', () => {
    for (let i = 0; i < 50; i++) expect(c.nouveauCode()).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/)
    expect(c.normaliserCode('O'.repeat(16) + 'il'.repeat(8))).toBe('0'.repeat(16) + '1'.repeat(16))
    expect(c.normaliserCode('U'.repeat(32))).toBeNull()
  })
  it('un bloc ne se lit ni sous un autre identifiant, ni une autre révision, ni modifié', async () => {
    const cle = await c.cleDeBlocs(c.hasard(32))
    const contenu = { genre: 'compte' as const, compte: { id: 'a', nom: 'LCL é' } }
    const b = await c.chiffrer(cle, U, 'id1', 2, contenu)
    expect(await c.dechiffrer(cle, U, b)).toEqual(contenu)
    await expect(c.dechiffrer(cle, U, { ...b, id: 'id2' })).rejects.toThrow()
    await expect(c.dechiffrer(cle, U, { ...b, revision: 1 })).rejects.toThrow()
    await expect(c.dechiffrer(cle, 'autre', b)).rejects.toThrow()
    const o = c.deB64(b.donnees)
    o[40] ^= 1
    await expect(c.dechiffrer(cle, U, { ...b, donnees: c.versB64(o) })).rejects.toThrow()
  })
  it('la taille ne trahit pas le nombre d’opérations', async () => {
    const cle = await c.cleDeBlocs(c.hasard(32))
    const t = async (n: number) => (await c.chiffrer(cle, U, 'i', 1, { genre: 'mois', compte: 'a', mois: '2026-12', operations: Array.from({ length: n }, () => ({ id: '1', ...op('2026-12-01', -1, 'x') })) })).donnees.length
    expect(await t(1)).toBe(await t(20))
  })
})

describe('montants et dates', () => {
  it.each([['1 234,56', 123456], ['-12,3', -1230], ['+1.234,56', 123456], ['1,234.56', 123456], ['-0,07', -7], ['12', 1200], ['1\u202f000,00 €', 100000], ['1.000', 100000], ['0', 0]])('%s', (s, n) => expect(lireMontant(s)).toBe(n))
  it.each(['', 'abc', '12a', '-', ','])('refuse « %s »', (s) => expect(lireMontant(s)).toBeNull())
  it('dates', () => {
    expect(lireDate('05/12/2026')).toBe('2026-12-05')
    expect(lireDate("05/12'26")).toBe('2026-12-05')
    expect(lireDate('2026-12-05')).toBe('2026-12-05')
    expect(lireDate('31/02/2026')).toBeNull()
  })
})

const CE = `Date de comptabilisation;Libelle simplifie;Libelle operation;Reference;Informations complementaires;Type operation;Categorie;Sous categorie;Debit;Credit;Date operation;Date de valeur;Pointage operation
20/12/2026;BOULANGERIE;CB BOULANGERIE FACT 191226;ABC;;Carte bancaire;Alimentation;Boulangerie;-3,50;;19/12/2026;20/12/2026;0
18/12/2026;SALAIRE;VIR SEPA SALAIRE;DEF;"note; avec point-virgule";Virement recu;Revenus;Salaire;;+2 000,00;18/12/2026;18/12/2026;0
xx;CASSEE;CASSEE;;;;;;-1,00;;;;0
`

describe('fichiers', () => {
  it('CSV Caisse d’Épargne', () => {
    const l = lireFichier(octets(CE))
    expect(l.format).toContain('Épargne')
    expect(l.operations).toEqual([
      { date: '2026-12-20', montant: -350, libelle: 'BOULANGERIE', detail: 'CB BOULANGERIE FACT 191226', categorie: 'Alimentation' },
      { date: '2026-12-18', montant: 200000, libelle: 'SALAIRE', detail: 'VIR SEPA SALAIRE', categorie: 'Revenus' },
    ])
    expect(l.illisibles).toEqual([4])
  })
  it('texte LCL sans en-têtes, en latin-1, avec chèque et ligne de solde', () => {
    const l = lireFichier(latin('01/12/2026;-12,34;Carte;;CB CAF\u00c9 30/11/26;;0;Divers\r\n02/12/2026;50,00;Virement;;;VIR M DUPONT;0;Divers\r\n03/12/2026;-80,00;Ch\u00e8que;5815952;;;0;Divers\r\n04/12/2026;1234,56;;;00123 123456X\r\n'))
    expect(l.format).toContain('LCL')
    expect(l.operations.map((o) => [o.montant, o.libelle])).toEqual([[-1234, 'CB CAFÉ 30/11/26'], [5000, 'VIR M DUPONT'], [-8000, 'Chèque 5815952']])
    expect(l.illisibles).toEqual([])
  })
  it('tabulations et colonne montant', () => {
    expect(lireFichier(octets('Date\tMontant\tLibellé\n01/12/2026\t-4,20\tCafé\n')).operations).toEqual([op('2026-12-01', -420, 'Café')])
  })
  it('OFX sans balises fermantes', () => {
    const l = lireFichier(octets('OFXHEADER:100\n<OFX><CURDEF>EUR<ACCTID>1\n<BANKTRANLIST><STMTTRN><TRNTYPE>DEBIT\n<DTPOSTED>20261220\n<TRNAMT>-3.50\n<FITID>1\n<NAME>TOM &amp; CO\n<MEMO>CB\n</STMTTRN>\n<STMTTRN><DTPOSTED>2026<TRNAMT>1</STMTTRN></BANKTRANLIST></OFX>'))
    expect(l.operations).toEqual([{ ...op('2026-12-20', -350, 'TOM & CO'), detail: 'CB' }])
    expect(l.illisibles).toEqual([2])
    expect(() => lireFichier(octets('<OFX><CURDEF>USD</OFX>'))).toThrow('USD')
    expect(() => lireFichier(octets('<OFX><ACCTID>1<ACCTID>2</OFX>'))).toThrow('plusieurs comptes')
  })
  it('QIF', () => {
    expect(lireFichier(octets('!Type:Bank\nD20/12/2026\nT-3,50\nPBOULANGERIE\n^\nD21/12/26\nT10\nPX\n^\n')).operations).toEqual([op('2026-12-20', -350, 'BOULANGERIE'), op('2026-12-21', 1000, 'X')])
  })
  it('PDF, Excel et n’importe quoi : message clair', () => {
    expect(() => lireFichier(octets('%PDF-1.7'))).toThrow('PDF')
    expect(() => lireFichier(octets('PK\u0003\u0004'))).toThrow('Excel')
    expect(() => lireFichier(octets('bonjour'))).toThrow('reconnais')
  })
})

describe('nettoyage', () => {
  it('retire IBAN et numéros, garde le reste', () => {
    expect(sansNumeros('VIR FR76 3000 6000 0112 3456 7890 189 LOYER')).toBe('VIR [IBAN] LOYER')
    expect(sansNumeros('PRLV DE89370400440532013000')).toBe('PRLV [IBAN]')
    expect(sansNumeros('CARTE 4970 1234 5678 9012 X')).toMatch(/^CARTE \[numéro\]/)
    expect(sansNumeros('CB CARREFOUR 30/11/26 1234')).toBe('CB CARREFOUR 30/11/26 1234')
  })
  it('masque les noms des virements seulement', () => {
    expect(nettoyer({ ...op('2026-12-01', -100, 'DUPONT'), detail: 'VIR SEPA M DUPONT' }, true)).toEqual(op('2026-12-01', -100, 'Virement envoyé'))
    expect(nettoyer(op('2026-12-01', -100, 'CB VIROFLAY'), true).libelle).toBe('CB VIROFLAY')
  })
})

describe('dépôt', () => {
  it('compte les opérations identiques du même jour', () => {
    const cafe = op('2026-12-01', -350, 'CAFE')
    expect(nouvelles([cafe], [cafe, cafe])).toEqual([cafe])
    expect(nouvelles([cafe, cafe], [cafe])).toEqual([])
    expect(nouvelles([op('2026-12-01', -350, 'CB CAFE')], [cafe])).toEqual([])
    expect(nouvelles([cafe], [op('2026-12-01', -350, 'PAIN'), cafe])).toEqual([op('2026-12-01', -350, 'PAIN')])
  })
  it('importe, réimporte sans doublon, range par mois, ne laisse rien en clair', async () => {
    const s = await ouvrirSession()
    const a = await ajouterCompte(s, 'LCL')
    const lues = [op('2026-11-30', -100, 'BOULANGERIE'), op('2026-12-01', -200, 'PAIN')]
    expect(await importer(s, a.id, lues)).toBe(2)
    expect(await importer(s, a.id, [...lues, op('2026-12-02', 5, 'NEUF')])).toBe(1)
    const d = await lire(s)
    expect(d.mois).toHaveLength(2)
    expect(operationsDe(d, a.id)).toHaveLength(3)
    const brut = [...s.magasin.blocs.values()].map((b) => atob(b.donnees)).join()
    expect(brut).not.toMatch(/BOULANGERIE|LCL|2026/)
  })
  it('un autre appareil écrit en même temps : on relit et rien ne se perd', async () => {
    const s = await ouvrirSession()
    const a = await ajouterCompte(s, 'A')
    await importer(s, a.id, [op('2026-12-01', -1, 'un')])
    const bloc = (await lire(s)).mois[0].bloc
    const autre = await c.chiffrer(s.cle, U, bloc.id, 2, { genre: 'mois', compte: a.id, mois: '2026-12', operations: [{ id: '1', ...op('2026-12-01', -1, 'un') }, { id: '2', ...op('2026-12-02', -2, 'deux') }] })
    s.magasin.avant = () => s.magasin.blocs.set(bloc.id, autre)
    expect(await importer(s, a.id, [op('2026-12-02', -2, 'deux'), op('2026-12-03', -3, 'trois')])).toBe(1)
    expect(operationsDe(await lire(s), a.id).map((o) => o.libelle)).toEqual(['un', 'deux', 'trois'])
  })
  it('signale un bloc abîmé et supprime un seul compte', async () => {
    const s = await ouvrirSession()
    const [a, b] = [await ajouterCompte(s, 'A'), await ajouterCompte(s, 'B')]
    await importer(s, a.id, [op('2026-12-01', -1, 'a')])
    await importer(s, b.id, [op('2026-12-01', -1, 'b')])
    await supprimerCompte(s, a.id)
    s.magasin.blocs.set('z', { id: 'z', revision: 1, donnees: btoa('x'.repeat(60)) })
    const d = await lire(s)
    expect(d.comptes.map((x) => x.nom)).toEqual(['B'])
    expect(d.mois).toHaveLength(1)
    expect(d.abimes).toBe(1)
  })
})

describe('banques', () => {
  async function connecte() {
    const s = await ouvrirSession()
    const r = fauxRelais()
    await demander(s, r, { nom: 'LCL', duree: 100 })
    await conclure(s, r, { etat: r.etat, code: 'c' })
    const compte = await ajouterCompte(s, 'LCL')
    const lien = (await lire(s)).liens[0].contenu.lien
    await modifierLien(s, lien.id, (l) => ({ ...l, comptes: l.comptes.map((x) => ({ ...x, compte: compte.id })) }))
    return { s, r, compte, id: lien.id }
  }

  it('tout l’historique d’abord, pages vides comprises, puis seulement les jours récents', async () => {
    const { s, r, compte } = await connecte()
    const o = op('2026-12-20', -350, 'CB PAIN')
    r.pages = async (_c, _d, suite) => (!suite ? page([], 'k1') : suite === 'k1' ? page([o], 'k2') : page([op('2026-12-19', 5, 'X')]))
    expect(await actualiser(s, r)).toEqual({ ajoutees: 2, ignorees: 0, erreurs: [] })
    expect(r.appels.map((a) => a.slice(1))).toEqual([[undefined, undefined], [undefined, 'k1'], [undefined, 'k2']])
    r.pages = async () => page([o])
    expect((await actualiser(s, r)).ajoutees).toBe(0)
    expect(r.appels.at(-1)![1]).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(operationsDe(await lire(s), compte.id)).toHaveLength(2)
    expect([...s.magasin.blocs.values()].map((b) => atob(b.donnees)).join()).not.toMatch(/SESSION|LCL|PAIN/)
  })
  it('garde le solde de la banque, et s’en passe si elle ne le donne pas', async () => {
    const { s, r, compte } = await connecte()
    await actualiser(s, r)
    expect((await lire(s)).comptes[0]).not.toHaveProperty('solde')
    r.leSolde = { montant: 12345, date: '2026-12-31' }
    await actualiser(s, r)
    await noterSolde(s, compte.id, { montant: 1, date: '2026-12-01' }) // un vieux fichier
    expect((await lire(s)).comptes[0].solde).toEqual({ montant: 12345, date: '2026-12-31' })
    const { solde } = r
    r.solde = async () => { throw new ErreurRelais('acces', 'refusé') }
    expect((await actualiser(s, r)).erreurs).toEqual([])
    r.solde = solde
  })
  it('une lecture automatique par jour, et le nom du compte se change', async () => {
    const { s, r, compte } = await connecte()
    expect(aRelireAujourdhui(await lire(s))).toBe(true)
    await actualiser(s, r)
    const d = await lire(s)
    expect([aRelireAujourdhui(d), aRelireAujourdhui(d, '2999-01-01')]).toEqual([false, true])
    await ajouterCompte(s, 'Livret')
    await renommerCompte(s, compte.id, ' Courant ')
    expect((await lire(s)).comptes.map((x) => x.nom)).toEqual(['Courant', 'Livret'])
    await expect(renommerCompte(s, compte.id, 'livret')).rejects.toThrow('déjà')
    await expect(renommerCompte(s, compte.id, ' ')).rejects.toThrow('Donne un nom')
    expect(aSuivre(await lire(s), (await lire(s)).liens[0].contenu.lien).length).toBeGreaterThan(0)
  })
  it('période refusée : relit sans date', async () => {
    const { s, r } = await connecte()
    await actualiser(s, r)
    r.pages = async (_c, depuis) => { if (depuis) throw new ErreurRelais('periode', 'x'); return page([op('2026-12-20', 1, 'A')]) }
    expect(await actualiser(s, r)).toMatchObject({ ajoutees: 1, erreurs: [] })
  })
  it('un fichier déjà importé n’est pas doublé, même avec un ou deux jours d’écart', async () => {
    const { s, r, compte } = await connecte()
    await importer(s, compte.id, [op('2026-12-18', -350, 'PAIN'), op('2026-12-10', -350, 'PAIN')])
    r.pages = async () => page([op('2026-12-20', -350, 'CB PAIN'), op('2026-12-15', -350, 'CB PAIN')])
    expect((await actualiser(s, r)).ajoutees).toBe(1)
    // Deux opérations venues de la même source gardent leurs jours exacts.
    expect(nouvelles([op('2026-12-18', -350, 'A')], [op('2026-12-19', -350, 'A')])).toHaveLength(1)
  })
  it('autorisation expirée : signalée, oubliée, puis renouvelée sans refaire les choix', async () => {
    const { s, r, compte } = await connecte()
    r.pages = async () => { throw new ErreurRelais('expire', 'Terminée.') }
    expect((await actualiser(s, r)).erreurs).toEqual(['LCL : Terminée.'])
    expect((await lire(s)).liens[0].contenu.lien.session).toBeUndefined()
    await demander(s, r, { nom: 'LCL', duree: 100 })
    await conclure(s, r, { etat: r.etat, code: 'c2' })
    const d = await lire(s)
    expect(d.liens).toHaveLength(1)
    expect(d.liens[0].contenu.lien.comptes[0].compte).toBe(compte.id)
  })
  it('refuse un retour inconnu ou annulé', async () => {
    const { s, r } = await connecte()
    await expect(conclure(s, r, { etat: 'autre', code: 'c' })).rejects.toThrow('aucune demande')
    await demander(s, r, { nom: 'LCL', duree: 100 })
    await expect(conclure(s, r, { etat: r.etat })).rejects.toThrow('annulé')
  })
  it('masque les virements reconnus par la banque, déconnecte sans perdre les opérations', async () => {
    const { s, r, compte, id } = await connecte()
    await modifierLien(s, id, (l) => ({ ...l, masquer: true }))
    r.pages = async () => page([{ ...op('2026-12-20', -100, 'M DUPONT'), virement: true } as OperationLue])
    await actualiser(s, r)
    await deconnecter(s, r, id)
    const d = await lire(s)
    expect(operationsDe(d, compte.id)[0]).toMatchObject({ libelle: 'Virement envoyé', banque: true })
    expect(operationsDe(d, compte.id)[0]).not.toHaveProperty('virement')
    expect(d.liens).toHaveLength(0)
    expect(r.appels.at(-1)).toEqual(['fermer', 'SESSION-SECRETE'])
  })
})

describe('coffre commun', () => {
  /** Le serveur, réduit à ses règles : membres, invitation à usage unique dont il ne garde que l'empreinte. */
  function serveur() {
    const membres = new Map<string, Set<string>>()
    const invitations = new Map<string, { empreinte: string; enveloppe: Enveloppe }>()
    const magasins = new Map<string, ReturnType<typeof magasinMemoire>>()
    const etat = { membres, invitations, magasins, panne: false }
    const condenser = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', octets(t)))].map((o) => o.toString(16).padStart(2, '0')).join('')
    const pour = (qui: string): Communs => ({
      ouvrir: (id) => magasins.get(id)!,
      async creer(id) {
        if (etat.panne) throw new Error('panne')
        membres.set(id, new Set([qui]))
        magasins.set(id, magasinMemoire())
      },
      personnes: async (id) => (membres.get(id)?.has(qui) ? membres.get(id)!.size : 0),
      async inviter(id, empreinte, enveloppe) {
        invitations.set(id, { empreinte, enveloppe })
        return '2026-12-24T00:00:00Z'
      },
      annuler: async (id) => void invitations.delete(id),
      async invitation(preuve) {
        const e = await condenser(preuve)
        const x = [...invitations].find(([, i]) => i.empreinte === e)
        return x ? { commun: x[0], enveloppe: x[1].enveloppe } : null
      },
      async rejoindre(preuve) {
        if (etat.panne) throw new Error('panne')
        const x = await this.invitation(preuve)
        invitations.delete(x!.commun)
        membres.get(x!.commun)!.add(qui)
      },
      quitter: async (id) => void membres.get(id)?.delete(qui),
      partages: () => { throw new Error('pas utilisé ici') },
    })
    return { etat, pour }
  }
  const cleDe = async (s: Session) => (await lire(s)).communs[0].contenu.commun

  it('deux personnes partagent le même coffre, chacune depuis le sien', async () => {
    const { etat, pour } = serveur()
    const [max, lea] = [await ouvrirSession(), { ...(await ouvrirSession()), utilisateur: 'utilisateur-2' }]
    await creerCommun(max, pour('max'))
    const chezMax = await sessionCommune(pour('max'), await cleDe(max))
    const joint = await ajouterCompte(chezMax, 'Joint')
    await importer(chezMax, joint.id, [op('2026-12-01', -500, 'COURSES')])

    const { code } = await inviter(pour('max'), await cleDe(max))
    const vu = JSON.stringify([...etat.invitations])
    expect(vu).not.toContain(code)
    expect(vu).not.toContain((await cleDe(max)).cle)
    await rejoindre(lea, pour('lea'), code.toLowerCase())

    const chezLea = await sessionCommune(pour('lea'), await cleDe(lea))
    expect(operationsDe(await lire(chezLea), joint.id).map((o) => o.libelle)).toEqual(['COURSES'])
    expect((await lire(lea)).comptes).toEqual([])
    const brut = [...lea.magasin.blocs.values(), ...(await chezMax.magasin.lireBlocs())].map((b) => atob(b.donnees)).join()
    expect(brut).not.toMatch(/COURSES|Joint|commun/)

    await expect(rejoindre(await ouvrirSession(), pour('autre'), code)).rejects.toThrow('déjà utilisé')
    await quitter(lea, pour('lea'), (await cleDe(lea)).id)
    expect((await lire(lea)).communs).toEqual([])
    expect(await pour('max').personnes((await cleDe(max)).id)).toBe(1)
  })
  it('un mauvais code, une invitation modifiée ou une panne ne laissent aucune trace', async () => {
    const { etat, pour } = serveur()
    const [max, lea] = [await ouvrirSession(), await ouvrirSession()]
    etat.panne = true
    await expect(creerCommun(max, pour('max'))).rejects.toThrow('panne')
    expect(max.magasin.blocs.size).toBe(0)
    etat.panne = false
    await creerCommun(max, pour('max'))
    await expect(creerCommun(max, pour('max'))).rejects.toThrow('déjà')
    const { code } = await inviter(pour('max'), await cleDe(max))
    await expect(rejoindre(lea, pour('lea'), 'ABC')).rejects.toThrow('32')
    await expect(rejoindre(lea, pour('lea'), c.nouveauCode())).rejects.toThrow('inconnu')
    etat.panne = true
    await expect(rejoindre(lea, pour('lea'), code)).rejects.toThrow('panne')
    // Le serveur présente l'invitation sous un autre coffre : la clé ne s'ouvre pas.
    const [[id, i]] = etat.invitations
    etat.invitations.delete(id)
    etat.invitations.set('piege', i)
    await expect(rejoindre(lea, pour('lea'), code)).rejects.toThrow('modifiée')
    expect(lea.magasin.blocs.size).toBe(0)
  })
})

describe('compte joint relié à la banque', () => {
  it('passe seul dans le commun, puis s’y met à jour ; l’autre personne ne voit que lui', async () => {
    const magasins = new Map<string, ReturnType<typeof magasinMemoire>>()
    let membre = true
    const communs = {
      creer: async (id: string) => void magasins.set(id, magasinMemoire()), ouvrir: (id: string) => magasins.get(id)!, personnes: async () => (membre ? 1 : 0),
    } as unknown as Communs
    const s = { ...(await ouvrirSession()), communs }
    const r = fauxRelais()
    await creerCommun(s, communs)
    await demander(s, r, { nom: 'Banque', duree: 100 })
    await conclure(s, r, { etat: r.etat, code: 'c' })
    const [joint, perso] = [await ajouterCompte(s, 'Joint'), await ajouterCompte(s, 'Perso')]
    await importer(s, joint.id, [op('2026-10-01', -500, 'A'), op('2026-12-01', -500, 'B'), op('2026-12-01', -500, 'B')])
    await importer(s, perso.id, [op('2026-12-02', -900, 'SECRET')])
    await noterSolde(s, joint.id, { montant: 100, date: '2026-12-01' })
    const lien = (await lire(s)).liens[0].contenu.lien
    await modifierLien(s, lien.id, (l) => ({ ...l, comptes: l.comptes.map((x, i) => (i ? { ...x, ignore: true } : { ...x, compte: joint.id })) }))

    await deplacer(s, joint.id, 'commun')
    const commun = await sessionCommune(communs, (await lire(s)).communs[0].contenu.commun)
    const vu = await lire(commun)
    expect(vu.comptes).toEqual([{ ...joint, solde: { montant: 100, date: '2026-12-01' } }])
    expect(operationsDe(vu, joint.id)).toHaveLength(3)
    expect(JSON.stringify(vu)).not.toMatch(/SECRET|Perso/)
    expect((await lire(s)).comptes.map((c) => c.nom)).toEqual(['Perso'])

    r.leSolde = { montant: 7777, date: '2026-12-31' }
    r.pages = async () => ({ operations: [op('2026-12-30', -42, 'NOUVELLE')], ignorees: 0, suite: null })
    expect(await actualiser(s, r)).toMatchObject({ ajoutees: 1, erreurs: [] })
    expect((await lire(commun)).comptes[0].solde!.montant).toBe(7777)
    expect(JSON.stringify((await lire(s)).mois)).not.toContain('NOUVELLE')
    await demander(s, r, { nom: 'Banque', duree: 100 })
    await conclure(s, r, { etat: r.etat, code: 'c2' })
    expect(aSuivre(await lire(s), (await lire(s)).liens[0].contenu.lien)).toHaveLength(1)

    await deplacer(s, joint.id, 'perso')
    expect((await lire(commun)).comptes).toEqual([])
    expect((await lire(commun)).mois).toEqual([])
    expect(operationsDe(await lire(s), joint.id)).toHaveLength(4)
    expect(await actualiser(s, r)).toMatchObject({ ajoutees: 0, erreurs: [] })
    await deplacer(s, joint.id, 'commun')

    membre = false
    expect((await actualiser(s, r)).erreurs[0]).toContain('n’est plus dans le coffre commun')
    const d = await lire(s)
    expect([aSuivre(d, d.liens[0].contenu.lien).length, aChoisir(d, d.liens[0].contenu.lien).length]).toEqual([0, 1])
  })
})

describe('solde dans les fichiers', () => {
  it('OFX et LCL', () => {
    const ofx = '<OFX><STMTRS><BANKTRANLIST><STMTTRN><DTPOSTED>20261215<TRNAMT>-5.00<NAME>PAIN</STMTTRN></BANKTRANLIST><LEDGERBAL><BALAMT>-12.30<DTASOF>20261231120000</LEDGERBAL><AVAILBAL><BALAMT>500<DTASOF>20261231</AVAILBAL></STMTRS></OFX>'
    expect(lireFichier(octets(ofx)).solde).toEqual({ montant: -1230, date: '2026-12-31' })
    expect(lireFichier(octets(ofx.replace(/<LEDGERBAL>.*<\/LEDGERBAL>/, ''))).solde).toBeUndefined()
    expect(lireFichier(latin('01/12/2026;-12,34;Carte;;CB CINEMA;;0;Divers\r\n04/12/2026;1234,56;;;00123 123456X\r\n')).solde).toEqual({ montant: 123456, date: '2026-12-04' })
  })
})

describe('classement', () => {
  const o = (id: string, compte: string, date: string, montant: number, libelle: string, plus = {}) => ({ id, compte, ...op(date, montant, libelle), ...plus })
  it('un même marchand garde le même nom', () => {
    expect(marchand('CB BOULANGERIE DU PORT FACT 191226')).toBe(marchand('BOULANGERIE DU PORT 05/01/27'))
    expect(marchand('PRLV SEPA EDF 123456')).toBe('Edf')
    expect(marchand('123')).toBe('Sans libelle')
  })
  it('thèmes : libellé, puis banque, puis choix à la main', () => {
    const l = classer([
      o('1', 'a', '2026-12-01', -100, 'CB CARREFOUR CITY'), o('2', 'a', '2026-12-01', -100, 'XYZ', { categorie: 'Transports' }),
      o('3', 'a', '2026-12-01', -100, 'INCONNU'), o('4', 'a', '2026-12-01', 200000, 'VIR SEPA SOCIETE'),
      o('5', 'a', '2026-12-01', -100, 'PRLV ASSURANCE HABITATION'), o('6', 'a', '2026-12-01', -500, 'VIREMENT M DUPONT'),
    ], { Inconnu: 'sante' })
    expect(l.map((x) => x.theme)).toEqual(['alimentation', 'transport', 'sante', 'revenus', 'logement', 'virements'])
  })
  it('un virement entre ses comptes n’est ni une dépense ni un revenu, chacun une seule fois', () => {
    const l = classer([
      o('1', 'a', '2026-12-01', -5000, 'VIR VERS LIVRET'), o('2', 'b', '2026-12-02', 5000, 'VIREMENT RECU'),
      o('3', 'a', '2026-12-03', -5000, 'VIR LOYER'), o('4', 'b', '2026-12-20', 5000, 'VIR AUTRE'), o('5', 'b', '2026-12-01', 5000, 'REMBOURSEMENT'),
    ])
    expect(l.map((x) => x.nature)).toEqual(['interne', 'interne', 'depense', 'revenu', 'revenu'])
  })
  it('charges régulières', () => {
    const mois = (n: number, pas: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) =>
      o(`${pas}-${i}`, 'a', new Date(Date.UTC(2026, i * pas, 5)).toISOString().slice(0, 10), f(i), `PRLV C${'ABCDEFGHIJKLM'[pas]}X`))
    const l = classer([...mois(4, 1, (i) => -1000 - i), ...mois(3, 3, () => -3000), ...mois(2, 12, () => -9000), ...mois(4, 2, () => -100)])
    const r = (p: string) => [...new Set(l.filter((x) => x.id.startsWith(p)).map((x) => x.rythme))]
    expect([r('1-'), r('3-'), r('12-'), r('2-')]).toEqual([['mensuel'], ['trimestriel'], ['annuel'], [undefined]])
  })
})

describe('partage avec Homy', () => {
  async function foyer() {
    const lignes = new Map<string, Omit<LignePartage, 'maj'>>()
    const ecrits: number[] = []
    const communs = {
      partages: (commun: string, qui: string | null) => ({
        lire: async () => [...lignes.values()].filter((l) => l.commun_id === commun && l.user_id === qui),
        ecrire: async (l: Omit<LignePartage, 'maj'>[]) => { ecrits.push(l.length); l.forEach((x) => lignes.set(x.id, x)) },
        supprimer: async (ids: string[]) => ids.forEach((i) => lignes.delete(i)),
      }),
    } as unknown as Communs
    const commun = { id: 'commun-1', cle: c.versB64(c.hasard(32)) }
    const s = await ouvrirSession()
    const [a, b] = [await ajouterCompte(s, 'Courant'), await ajouterCompte(s, 'Secret')]
    await noterSolde(s, a.id, { montant: 99900, date: '2026-12-31' })
    await importer(s, a.id, [{ ...op('2026-11-05', -350, 'CB BOULANGERIE'), detail: 'DU PORT' }, op('2026-12-05', -700, 'CB BOULANGERIE')])
    await importer(s, b.id, [op('2026-12-06', -900, 'CADEAU SURPRISE')])
    const voir = async () => {
      const cle = await cleDuCode(await codePartage(commun))
      return assembler(await Promise.all([...lignes.values()].map(async (l) => ({ proprietaire: l.user_id, maj: '', contenu: await ouvrirPartage(cle, l) }))))
    }
    return { s, communs, commun, a, b, lignes, ecrits, voir }
  }
  it('seul le compte choisi sort, chiffré, et rien n’est réécrit sans changement', async () => {
    const f = await foyer()
    await publier(f.s, f.communs, f.commun, U)
    expect(f.lignes.size).toBe(0)
    await partagerCompte(f.s, f.communs, f.commun, U, f.a.id, { libelles: true })
    const p = await f.voir()
    expect(p.comptes).toEqual([{ id: f.a.id, nom: 'Courant', libelles: true, proprietaire: U, solde: { montant: 99900, date: '2026-12-31' } }])
    expect(p.operations.map((o) => [o.date, o.montant, o.theme, o.marchand, o.detail])).toEqual([
      ['2026-12-05', -700, 'alimentation', 'Boulangerie', undefined], ['2026-11-05', -350, 'alimentation', 'Boulangerie', 'DU PORT']])
    expect(JSON.stringify(p)).not.toMatch(/CADEAU|Secret/)
    expect([...f.lignes.values()].map((l) => atob(l.donnees)).join()).not.toMatch(/BOULANG|Courant|2026/)
    const n = f.ecrits.reduce((x, y) => x + y)
    await publier(f.s, f.communs, f.commun, U)
    expect(f.ecrits.reduce((x, y) => x + y)).toBe(n)
    await choisirTheme(f.s, 'Boulangerie', 'loisirs')
    await publier(f.s, f.communs, f.commun, U)
    expect((await f.voir()).operations.map((o) => o.theme)).toEqual(['loisirs', 'loisirs'])
  })
  it('sans libellés et depuis un mois : le reste est retiré, puis tout', async () => {
    const f = await foyer()
    await partagerCompte(f.s, f.communs, f.commun, U, f.a.id, { libelles: true })
    await partagerCompte(f.s, f.communs, f.commun, U, f.a.id, { libelles: false, depuis: '2026-12' })
    const p = await f.voir()
    expect(p.operations).toHaveLength(1)
    expect(JSON.stringify(p)).not.toMatch(/boulang|port/i)
    await partagerCompte(f.s, f.communs, f.commun, U, f.b.id, { libelles: true })
    await partagerCompte(f.s, f.communs, f.commun, U, f.a.id, null)
    expect((await f.voir()).comptes.map((x) => x.nom)).toEqual(['Secret'])
    const enCours = publier(f.s, f.communs, f.commun, U)
    await Promise.all([toutRetirer(f.s, f.communs, f.commun, U), enCours])
    await publier(f.s, f.communs, f.commun, U)
    expect(f.lignes.size).toBe(0)
  })
  it('un compte supprimé disparaît ; un autre coffre commun ne reçoit rien ; un morceau déplacé ne s’ouvre pas', async () => {
    const f = await foyer()
    await partagerCompte(f.s, f.communs, f.commun, U, f.a.id, { libelles: true })
    const l = [...f.lignes.values()][0]
    const cle = await cleDuCode(await codePartage(f.commun))
    await expect(ouvrirPartage(cle, { ...l, user_id: 'autre' })).rejects.toThrow()
    await expect(cleDuCode('ABC')).rejects.toThrow('32')
    await publier(f.s, f.communs, { ...f.commun, id: 'commun-2' }, U)
    expect([...f.lignes.values()].every((x) => x.commun_id === 'commun-1')).toBe(true)
    await supprimerCompte(f.s, f.a.id)
    await publier(f.s, f.communs, f.commun, U)
    expect(f.lignes.size).toBe(0)
  })
  it('un coffre abîmé ne remplace pas la copie', async () => {
    const f = await foyer()
    await partagerCompte(f.s, f.communs, f.commun, U, f.a.id, { libelles: true })
    const n = f.lignes.size
    f.s.magasin.blocs.set('z', { id: 'z', revision: 1, donnees: btoa('x'.repeat(60)) })
    await expect(publier(f.s, f.communs, f.commun, U)).rejects.toThrow('illisible')
    expect(f.lignes.size).toBe(n)
  })
  it('foyer d’exemple : filtres, tri, groupes, charges', () => {
    const p = partageExemple('m', 'l', new Date(2026, 11, 31))
    const dec = { du: '2026-12-01', au: '2026-12-31' }
    expect(p.comptes.map((x) => x.proprietaire).sort()).toEqual(['l', 'm', null].sort())
    expect(filtrer(p, { ...dec, natures: ['interne'] })).toHaveLength(4)
    expect(filtrer(p, { ...dec, proprietaires: [null], natures: ['depense'] })).toHaveLength(5)
    expect(filtrer(p, { ...dec, texte: 'electricite' })).toHaveLength(1)
    expect(filtrer(p, { ...dec, min: 9000, max: 10000, natures: ['depense'] })).toHaveLength(1)
    const depenses = filtrer(p, { ...dec, natures: ['depense'] })
    expect(trier(depenses, 'montant')[0].marchand).toBe('Crédit Exemple')
    expect(grouper(depenses, 'theme')[0].cle).toBe('banque')
    expect(grouper(depenses, 'theme').reduce((t, g) => t + g.total, 0)).toBe(depenses.reduce((t, o) => t + o.montant, 0))
    expect(grouper(p.operations, 'mois').map((g) => g.cle)).toHaveLength(12)
    expect(chargesRegulieres(p).find((x) => x.marchand === 'Électricité Exemple')).toMatchObject({ montant: 9430, jour: 12, rythme: 'mensuel', theme: 'energie' })
  })
})
