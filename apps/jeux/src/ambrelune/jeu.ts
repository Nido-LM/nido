import type { Reseau } from '../noyau/reseau'
import { tirer } from './alea'
import { agir, ajouter, ciblable, casesAPortee, courant, creer, DEFIS, empeche, qui, sortDe, stat, sur, tacle, libre, type Action, type Combat, type Combattant, type Entree, type Evt } from './combat'
import { cases, chemin, distance, LIBRE, portee, px, py, VOISINES } from './grille'
import { etape, versCarte } from './guide'
import { apprendre, combien, gagnerXp, niveauMetier, portees, prixVente, recevoir, retirer, stats, tenueDe, versCombat, type Heros, type Piece } from './heros'
import { penser } from './ia'
import { CARTE, entree, groupeSalle, nouveauGroupe, passage, patience, sortieDe, voisineDe, type Carte, type Cote, type Groupe } from './monde'
import { MONSTRE } from './monstres'
import { METIERS, OBJET, RECETTES, type MetierId } from './objets'
import { ECHOS, MURMURES, RECITS, SOUVENIRS, type Choix, type Ligne, type Replique } from './recits'
import { cible, dispo, HABITANTS, QUETE, QUETES, type But, type Quete } from './quetes'
import { allure, allurePnj, HAUT, type LookMonde } from './allure'
import { disparaitre, gesteDe, lancerSort } from './rendu/magie'
import { Scene, type Appui, type Etre, type Teinte } from './rendu/scene'
import { CLASSE, COULEUR_ELT, SORT, type ClasseId } from './sorts'
import { son } from './sons'

export type Fenetre = 'perso' | 'sac' | 'sorts' | 'quetes' | 'metiers' | 'carte' | 'betes' | 'reglages' | 'admin'
export type Bilan = {
  gagne: boolean; tours: number; xp: number; lunes: number; objets: [string, number][]; pieces: Piece[]; montes: number; defi: { nom: string; reussi: boolean; bonus: number } | null; salle?: number
}
/** `ligne` : la réplique affichée ; `choix` : les réponses possibles. Sans l'un ni l'autre, on en est à la conclusion. */
export type Dialogue = { ligne?: Replique; choix?: Choix; suite?: Ligne[]; scene?: string; a: string; texte: string; quete?: Quete; genre: 'salut' | 'propose' | 'encours' | 'rend' }
type Fiche = { nom: string; classe: ClasseId; look: LookMonde; niveau: number }
type Pos = { m: 'pos'; carte: string; case: number; fiche: Fiche; combat: boolean }
const attendre = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))
const REPOUSSE = 50_000
/** Cap de chaque direction de la grille. */
const CAPS = [Math.PI / 2, 0, -Math.PI / 2, Math.PI]

/** Chef d'orchestre : relie les règles, la scène et l'interface. Une partie ouverte = une instance. */
export class Jeu {
  h: Heros
  scene: Scene | null = null
  carte: Carte
  fenetre: Fenetre | null = null
  dialogue: Dialogue | null = null
  boutique: string | null = null
  atelier: MetierId | null = null
  voyage = false
  grille = false
  /** Groupe de créatures touché, en attente d'un « Attaquer ». */
  groupe: Groupe | null = null
  bilan: Bilan | null = null
  annonces: { id: number; x: string; ton: string }[] = []
  combat: Combat | null = null
  visee: string | null = null
  /** Case choisie au doigt, en attente de confirmation. */
  choix: number | null = null
  anime = false
  inspecte: number | null = null
  recolteEnCours = false
  /** Le compagnon : l'autre joueur, s'il est là. */
  ami: (Pos & { la: boolean }) | null = null
  amiCombat: { c: Combat; carte: string } | null = null
  /** null : je joue seul ou je mène le combat. */
  invite = false
  moi = 1
  /** Combat contre l'épouvantail : ni butin, ni défaite. */
  entrainement = false
  /** Ce que dit la boussole en ce moment. */
  boussole: { quete: string; texte: string; route: string } | null = null
  private reseau: Reseau | null = null
  private groupes = new Map<string, Groupe[]>()
  private cueilli: Record<string, number> = {}
  private hasard = { g: (Date.now() ^ (Math.random() * 1e9)) | 0 }
  private abonnes = new Set<() => void>()
  private v = 0
  private file: Promise<void> = Promise.resolve()
  private horloges: ReturnType<typeof setInterval>[] = []
  private battues = new Set<number>()
  private enCours: { groupe?: Groupe; salle?: number; patience: number } | null = null
  private transit = false
  private suiteMarche = 0
  private detruit = false
  private absent = 0
  tactile = false
  garder: (h: Heros) => void

  constructor(h: Heros, garder: (h: Heros) => void) {
    this.h = h
    this.garder = garder
    if (!CARTE[h.carte] || CARTE[h.carte].salle) { h.carte = CARTE[h.carte] ? 'eboulis' : 'village'; h.case = CARTE[h.carte].arrivee }
    this.carte = CARTE[h.carte]
    if (this.carte.sol[h.case] !== LIBRE) h.case = this.carte.arrivee
  }
  abonner = (f: () => void) => { this.abonnes.add(f); return () => void this.abonnes.delete(f) }
  version = () => this.v
  dire() { this.v++; this.orienter(); this.abonnes.forEach((f) => f()) }
  annoncer(x: string, ton = 'info') {
    const id = Math.random()
    this.annonces = [...this.annonces.slice(-3), { id, x, ton }]
    setTimeout(() => { this.annonces = this.annonces.filter((a) => a.id !== id); this.dire() }, 3400)
    this.dire()
  }
  private changer() { this.h.n++; this.garder(this.h); this.dire() }

  /* ---------- Démarrage ---------- */
  brancher(s: Scene) {
    this.scene = s
    s.auToucher = (a) => this.toucher(a)
    s.auSurvol = (c) => this.survoler(c)
    s.auMaintien = (a) => this.lire(a)
    s.auRenoncer = () => this.renoncer()
    s.phare = () => this.h.finies.includes('m10')
    s.pret = (id) => (this.cueilli[id] ?? 0) < Date.now()
    s.toile.addEventListener('pointerdown', (e) => { this.tactile = e.pointerType !== 'mouse' }, { capture: true })
    this.installer()
    this.horloges.push(setInterval(() => this.vivre(), 1000), setInterval(() => this.flaner(), 2600))
  }
  detruire() {
    this.detruit = true
    this.horloges.forEach(clearInterval)
    this.reseau?.fermer()
    this.scene?.detruire()
    this.scene = null
    this.garder(this.h)
  }
  /** Pose tout le monde sur la carte où se trouve le héros. */
  private installer() {
    const s = this.scene!
    s.viderEtres()
    s.solCombat = null; s.cadre = null
    s.charger(this.carte)
    const moi = s.ajouter({ cle: 'moi', x: px(this.h.case), y: py(this.h.case), modele: this.monModele() })
    moi.cap = 0.4
    s.suivi = 'moi'
    for (const p of this.carte.pnj) s.ajouter({ cle: `pnj:${p.id}`, x: px(p.c), y: py(p.c), nom: HABITANTS[p.id].nom, gauche: px(p.c) > 560, taille: p.id === 'pistache' ? 0.78 : 1, haut: HABITANTS[p.id].entraine ? HAUT.mannequin : 92, cap: 0.785, modele: HABITANTS[p.id].entraine ? { g: 'bete', id: 'mannequin' } : { g: 'perso', a: allurePnj(p.id) } })
    if (this.carte.id === 'village' && this.h.finies.includes('p4')) this.poserTreize()
    if (this.carte.salle) { if (!this.battues.has(this.carte.salle)) this.poserGroupe({ id: -this.carte.salle, qui: groupeSalle(this.carte, this.ami?.la && this.ami.carte === this.carte.id ? 2 : 1), c: this.placeSalle(), ne: Date.now() }) }
    else {
      const l = this.groupes.get(this.carte.id) ?? []
      while (l.length < 3) { const g = nouveauGroupe(this.carte, this.hasard, [...l.map((x) => x.c), this.h.case], Date.now()); if (!g) break; l.push(g) }
      // La créature que la quête suivie réclame est toujours au rendez-vous.
      const but = this.h.guide ? etape(this.h, this.h.guide)?.lieu : null
      if (but?.quoi === 'bete' && l.length && this.carte.faune.includes(but.id) && !l.some((g) => g.qui.includes(but.id))) l[l.length - 1].qui[0] = but.id
      this.groupes.set(this.carte.id, l)
      l.forEach((g) => this.poserGroupe(g))
    }
    this.poserAmi()
    this.marquer()
    s.viser(true)
    this.dire()
  }
  private placeSalle() { const l = [...portee(this.carte.porte!, 5, (k) => this.carte.sol[k] === LIBRE)]; return l.find(([, d]) => d === 5)?.[0] ?? this.carte.arrivee }
  private poserGroupe(g: Groupe) {
    const ou = this.autour(g.c, g.qui.length)
    g.qui.forEach((m, i) => this.scene!.ajouter({ cle: `grp:${g.id}:${i}`, x: px(ou[i]), y: py(ou[i]), taille: 0.95 * (MONSTRE[m].taille ?? 1), haut: HAUT[m], cap: Math.random() * 1.6, modele: { g: 'bete', id: m } }))
  }
  private autour(c: number, n: number) { const l = [...portee(c, 3, (k) => this.carte.sol[k] === LIBRE).keys()]; return Array.from({ length: n }, (_, i) => l[i ? Math.min(l.length - 1, i * 2) : 0]) }
  get groupesIci(): Groupe[] { return this.carte.salle ? (this.battues.has(this.carte.salle) ? [] : [{ id: -this.carte.salle, qui: groupeSalle(this.carte, this.ami?.la && this.ami.carte === this.carte.id ? 2 : 1), c: this.placeSalle(), ne: Date.now() }]) : this.groupes.get(this.carte.id) ?? [] }

  /* ---------- La vie de la carte ---------- */
  private tic = 0
  private vivre() {
    if (this.detruit || this.combat || document.hidden) return
    this.tic++
    const max = stats(this.h).vie!, moi = this.scene?.etres.get('moi')
    if (this.h.pv < max) {
      // On récupère deux fois plus vite sans bouger : le héros s'assoit.
      const calme = !moi?.route.length
      this.h.pv = Math.min(max, this.h.pv + Math.ceil(max * (calme ? 0.02 : 0.01)))
      if (this.tic % 10 === 0) this.changer(); else this.dire()
    }
    if (moi) moi.assis = this.h.pv < max * 0.95 && !moi.route.length && this.tic - this.suiteMarche > 4 && !this.recolteEnCours && !this.dialogue
    if (this.tic % 15 === 0 && !this.carte.salle) {
      const l = this.groupes.get(this.carte.id)
      if (l && l.length < 3) { const g = nouveauGroupe(this.carte, this.hasard, [...l.map((x) => x.c), this.h.case], Date.now()); if (g) { l.push(g); this.poserGroupe(g) } }
    }
    if (this.tic % 6 === 0) this.position()
  }
  private flaner() {
    if (this.detruit || this.combat || document.hidden || this.carte.salle || !this.scene) return
    if (Math.random() < 0.35 && !this.dialogue) this.murmurer()
    const l = this.groupes.get(this.carte.id) ?? []
    if (!l.length || this.groupe) return
    const g = l[Math.floor(Math.random() * l.length)]
    const pres = [...portee(g.c, 3, (k) => this.carte.sol[k] === LIBRE && !sortieDe(this.carte, k) && !this.carte.pnj.some((p) => p.c === k)).keys()]
    g.c = pres[Math.floor(Math.random() * pres.length)]
    const ou = this.autour(g.c, g.qui.length)
    g.qui.forEach((_, i) => { const e = this.scene!.etres.get(`grp:${g.id}:${i}`); if (e) { const k = chemin(this.caseDe(e), ou[i], (z) => this.carte.sol[z] === LIBRE, true); if (k?.length) setTimeout(() => this.scene && void this.scene.marcher(e, k, 0.075), i * 260) } })
  }
  /** Une fois guéri, Treize tourne près de Pistache. */
  private poserTreize() {
    const p = this.carte.pnj.find((x) => x.id === 'pistache'), k = p && VOISINES[p.c].find((x) => this.libre(x))
    if (k !== undefined) this.scene!.ajouter({ cle: 'treize', x: px(k), y: py(k), nom: 'Treize', taille: 0.55, haut: HAUT.toupin, cap: 0.785, modele: { g: 'bete', id: 'toupin' } })
  }
  /** Un habitant parle tout seul, dans une petite bulle. */
  private murmurer() {
    const p = this.carte.pnj[Math.floor(Math.random() * this.carte.pnj.length)], l = p && MURMURES[p.id], e = p && this.scene?.etres.get(`pnj:${p.id}`)
    if (l && e) this.scene!.bulle(e, l[Math.floor(Math.random() * l.length)])
  }
  private caseDe(e: Etre) { let m = 0, d = Infinity; for (let k = 0; k < this.carte.sol.length; k++) { const q = Math.hypot(px(k) - e.x, py(k) - e.y); if (q < d) { d = q; m = k } } return m }

  /* ---------- Marcher et agir ---------- */
  private libre = (k: number) => this.carte.sol[k] === LIBRE && !this.carte.pnj.some((p) => p.c === k)
  async aller(vers: number, contact = false): Promise<boolean> {
    const s = this.scene, moi = s?.etres.get('moi')
    if (!s || !moi || this.combat || this.transit) return false
    const ici = this.h.case
    let but = vers
    if (contact) {
      if (VOISINES[ici].includes(vers) || ici === vers) { s.arreter(moi); return true }
      const l = VOISINES[vers].filter(this.libre).map((k) => ({ k, l: chemin(ici, k, this.libre, true) })).filter((q) => q.l).sort((a, b) => a.l!.length - b.l!.length)
      if (!l.length) return false
      but = l[0].k
    }
    const l = chemin(ici, but, this.libre, true, true)
    if (!l?.length) return contact ? false : ici === but
    this.suiteMarche = this.tic
    s.arreter(moi)
    moi.assis = false
    if (!contact) s.repere(l[l.length - 1])
    // Se remettre en marche depuis l'endroit exact où l'on est : pas de saut à la case.
    let n = 0
    this.position(l)
    const arrive = l[l.length - 1]
    await s.marcher(moi, l, 0.24, (k) => { this.h.case = k; this.orienter(); if (++n % 2) son('pas') })
    if (this.detruit || this.h.case !== arrive) return false
    this.garder(this.h)
    const cote = !contact ? sortieDe(this.carte, this.h.case) : null
    if (cote) { await this.passer(cote); return false }
    if (!contact && this.carte.salle && this.carte.porte !== undefined && (this.h.case === this.carte.porte || VOISINES[this.carte.porte].includes(this.h.case))) await this.salleSuivante()
    return this.h.case === but
  }
  private async passer(cote: Cote) {
    const v = voisineDe(this.carte, cote)
    if (v) await this.arriver(v.id, entree(v, cote))
  }
  async sortir(cote: Cote) { if (!this.combat && voisineDe(this.carte, cote)) await this.aller(passage(cote)) }
  async arriver(id: string, c?: number) {
    if (this.transit || !this.scene) return
    this.transit = true
    this.groupe = null; this.grille = false
    await this.scene.fondre(1)
    if (!this.scene) return
    this.carte = CARTE[id]
    this.h.carte = id
    this.h.case = c ?? this.carte.arrivee
    if (!this.h.vues.includes(id)) this.h.vues.push(id)
    this.installer()
    this.position()
    this.progres((b) => b.t === 'voir' && b.carte === id)
    void this.scene.fondre(0)
    this.transit = false
    this.changer()
    if (!this.carte.salle) this.annoncer(this.carte.nom, 'lieu')
  }
  private toucher(a: Appui) {
    if (this.combat) { this.viser(a); return }
    if (this.transit || this.bilan) return
    this.groupe = null
    const cle = a.etre?.cle ?? ''
    if (cle.startsWith('pnj:')) { const id = cle.slice(4), p = this.carte.pnj.find((x) => x.id === id)!; void this.aller(p.c, true).then((ok) => ok && this.parler(id)); return }
    if (cle.startsWith('grp:')) { const g = this.groupesIci.find((x) => x.id === Number(cle.split(':')[1])); if (g) { this.groupe = g; this.dire(); return } }
    const c = a.case
    this.dire()
    if (c < 0) return
    const proche = <T extends { c: number }>(l: T[]) => l.find((x) => x.c === c) ?? l.find((x) => Math.abs(px(x.c) - a.x) < 28 && a.y < py(x.c) + 12 && a.y > py(x.c) - 46)
    const r = proche(this.carte.recoltes)
    if (r) { void this.recolter(r.id); return }
    const at = proche(this.carte.ateliers)
    if (at) { void this.aller(at.c, true).then((ok) => { if (ok) { this.atelier = at.metier; this.dire() } }); return }
    const ph = this.carte.phare
    if (ph !== undefined && Math.abs(px(ph) - a.x) < 30 && a.y < py(ph) + 16 && a.y > py(ph) - 160) { void this.aller(ph, true).then((ok) => { if (ok) this.ouvrirPhare() }); return }
    if (this.carte.porte !== undefined && !this.carte.salle && Math.abs(px(this.carte.porte) - a.x) < 90 && Math.abs(py(this.carte.porte) - 40 - a.y) < 90) { void this.aller(this.carte.porte, false).then((ok) => { if (ok) { this.grille = true; this.dire() } }); return }
    void this.aller(c)
  }

  /* ---------- Récolte, atelier, commerce ---------- */
  private async recolter(id: string) {
    const r = this.carte.recoltes.find((x) => x.id === id)!, m = METIERS[r.metier], n = m.recolte.find((x) => x.o === r.o)!.niveau
    if (this.recolteEnCours) return
    if ((this.cueilli[id] ?? 0) > Date.now()) { this.annoncer('Ça repousse. Reviens dans un instant.'); return }
    if (niveauMetier(this.h.metiers[r.metier]) < n) { son('refus'); this.annoncer(`${OBJET[r.o].nom} : ${m.nom} niveau ${n} requis`); return }
    if (!(await this.aller(r.c, true)) || this.recolteEnCours || !this.scene) return
    const moi = this.scene.etres.get('moi')!
    this.recolteEnCours = true
    this.scene.tourner(moi, px(r.c), py(r.c))
    this.dire()
    for (let i = 0; i < 2; i++) { moi.coup = { t0: performance.now(), duree: 520, geste: 'frappe' }; son('recolte'); await attendre(560) }
    this.recolteEnCours = false
    if (this.combat || !this.scene || this.h.carte !== this.carte.id) return
    this.cueilli[id] = Date.now() + REPOUSSE
    const nb = 1 + Math.floor(Math.random() * 2) + Math.floor(niveauMetier(this.h.metiers[r.metier]) / 4)
    recevoir(this.h, r.o, nb, this.hasard)
    this.scene.texte(px(r.c), py(r.c) - 50, `+${nb} ${OBJET[r.o].nom}`, '#fff6dc', 20)
    if (apprendre(this.h, r.metier, 4 + n * 2)) this.metierMonte(r.metier)
    this.progres((b) => b.t === 'recolter' && b.o === r.o, nb)
    this.changer()
  }
  private metierMonte(m: MetierId) { son('niveau'); this.annoncer(`${METIERS[m].nom} niveau ${niveauMetier(this.h.metiers[m])} !`, 'or') }
  fabriquer(o: string, fois = 1) {
    const r = RECETTES.find((x) => x.o === o)!
    let fait = 0
    for (; fait < fois; fait++) {
      if (niveauMetier(this.h.metiers[r.metier]) < r.niveau || r.avec.some(([i, n]) => combien(this.h, i) < n)) break
      r.avec.forEach(([i, n]) => retirer(this.h, i, n))
      recevoir(this.h, o, 1, this.hasard)
      if (apprendre(this.h, r.metier, 6 + r.niveau * 5)) this.metierMonte(r.metier)
      this.progres((b) => b.t === 'fabriquer' && (!b.o || b.o === o))
    }
    if (fait) { son('butin'); this.annoncer(`Fabriqué : ${OBJET[o].nom}${fait > 1 ? ` × ${fait}` : ''}`, 'or'); this.changer() } else son('refus')
  }
  acheter(o: string) {
    if (this.h.lunes < OBJET[o].prix) { son('refus'); this.annoncer('Pas assez de lunes'); return }
    this.h.lunes -= OBJET[o].prix
    recevoir(this.h, o, 1, this.hasard)
    son('piece'); this.changer()
  }
  vendre(o: string, n: number, piece?: number) {
    if (piece !== undefined) {
      if (portees(this.h).some((p) => p.id === piece)) return
      const i = this.h.pieces.findIndex((p) => p.id === piece); if (i < 0) return
      this.h.pieces.splice(i, 1); this.h.lunes += prixVente(o)
    } else { if (!retirer(this.h, o, n)) return; this.h.lunes += prixVente(o) * n }
    son('piece'); this.changer()
  }
  manger(o: string) {
    const max = stats(this.h).vie!
    if (this.combat || this.h.pv >= max) { this.annoncer(this.combat ? 'Pas en plein combat !' : 'Tu es déjà en pleine forme'); return }
    if (!retirer(this.h, o, 1)) return
    this.h.pv = Math.min(max, this.h.pv + OBJET[o].soin!)
    son('soin'); this.changer()
  }
  /** Après un changement du héros fait par l'interface. */
  private monModele(): Etre['modele'] { return { g: 'perso', a: allure(this.h.classe, { ...this.h.look, porte: tenueDe(this.h) }) } }
  modifie(bruit?: string) { if (bruit) son(bruit); const moi = this.scene?.etres.get('moi'); if (moi) moi.modele = this.monModele(); this.progres((b) => b.t === 'porter', 0); this.changer(); this.position() }
  ouvrirPhare() {
    if (!this.h.phares.includes(this.carte.id)) this.h.phares.push(this.carte.id)
    this.h.phare = this.carte.id
    this.voyage = true
    this.dire()
  }

  /* ---------- Quêtes ---------- */
  private progres(ok: (b: But) => boolean, n = 1) {
    for (const [id, l] of Object.entries(this.h.quetes)) QUETE[id].buts.forEach((b, i) => {
      if (l[i] >= cible(b) || !ok(b)) return
      l[i] = b.t === 'porter' ? Math.min(b.n, portees(this.h).length) : Math.min(cible(b), l[i] + n)
      if (l[i] >= cible(b)) { son('quete'); this.annoncer(`Objectif atteint : ${QUETE[id].nom}`, 'or') }
    })
    this.marquer()
  }
  fait(q: Quete, i: number): number { const b = q.buts[i]; return b.t === 'donner' ? Math.min(b.n, combien(this.h, b.o)) : this.h.quetes[q.id]?.[i] ?? 0 }
  finie(q: Quete) { return !!this.h.quetes[q.id] && q.buts.every((b, i) => this.fait(q, i) >= cible(b)) }
  private marquer() {
    if (this.combat) return
    for (const p of this.carte.pnj) {
      const e = this.scene?.etres.get(`pnj:${p.id}`)
      if (!e) continue
      const encours = QUETES.filter((q) => this.h.quetes[q.id])
      e.marque = encours.some((q) => q.rend === p.id && this.finie(q)) || encours.some((q) => q.buts.some((b, i) => b.t === 'parler' && b.a === p.id && this.h.quetes[q.id][i] < 1)) ? '?'
        : QUETES.some((q) => q.de === p.id && dispo(this.h, q)) ? '!' : encours.some((q) => q.rend === p.id) ? '…' : undefined
    }
  }
  parler(id: string) {
    const e = this.scene?.etres.get(`pnj:${id}`), moi = this.scene?.etres.get('moi')
    if (e && moi) { if (!HABITANTS[id].entraine) this.scene!.tourner(e, moi.x, moi.y); this.scene!.tourner(moi, e.x, e.y) }
    // On venait voir cette personne pour quelqu'un : elle a quelque chose à dire là-dessus.
    const visite = QUETES.find((q) => this.h.quetes[q.id] && RECITS[q.id]?.chez?.[id] && q.buts.some((b, i) => b.t === 'parler' && b.a === id && this.h.quetes[q.id][i] < 1))
    this.progres((b) => b.t === 'parler' && b.a === id)
    const h = HABITANTS[id], enCours = QUETES.filter((q) => this.h.quetes[q.id])
    const rend = enCours.find((q) => q.rend === id && this.finie(q)), propose = QUETES.find((q) => q.de === id && dispo(this.h, q)), attente = enCours.find((q) => q.rend === id || q.de === id)
    this.dialogue = rend ? { a: id, texte: rend.fin, quete: rend, genre: 'rend' } : propose ? { a: id, texte: propose.debut, quete: propose, genre: 'propose' }
      : attente ? { a: id, texte: attente.pendant, quete: attente, genre: 'encours' } : { a: id, texte: this.mot(id), genre: 'salut' }
    const d = this.dialogue, r = d.quete && RECITS[d.quete.id]
    const scenes: [string, Ligne[] | undefined][] = [[`${visite?.id}:${id}`, visite && RECITS[visite.id].chez![id]], [`${d.quete?.id}:${d.genre}`, d.genre === 'propose' ? r?.avant : d.genre === 'rend' ? r?.apres : undefined]]
    // Une visite et un rendu peuvent s'enchaîner ; une scène déjà écoutée ne se rejoue pas.
    const aJouer = scenes.filter(([cle, l]) => l && !this.scenesVues.has(cle))
    d.suite = aJouer.flatMap(([, l]) => l!); d.scene = aJouer.map(([cle]) => cle).join(' ')
    this.avancer()
  }
  private scenesVues = new Set<string>()
  /** Ce qu'un habitant dit sans rien demander : un souvenir de nos réponses, un écho de l'histoire, ou son refrain. */
  private mot(id: string) {
    const fini = (q: string) => this.h.finies.includes(q), l = [...HABITANTS[id].salut]
    const echo = (ECHOS[id] ?? []).find(([q]) => fini(q))
    if (echo) l.push(...echo.slice(1), ...echo.slice(1), ...echo.slice(1))
    for (const [qui, cle, n, q, t] of SOUVENIRS) if (qui === id && this.h.reponses?.[cle] === n && fini(q)) l.push(t, t)
    const autres = l.filter((t) => t !== this.dernierMot)
    return this.dernierMot = autres[Math.floor(Math.random() * autres.length)]
  }
  private dernierMot = ''
  /** Réplique suivante. */
  avancer() {
    const d = this.dialogue
    if (!d) return
    const l = d.suite?.shift()
    d.ligne = Array.isArray(l) ? l : undefined
    d.choix = l && !Array.isArray(l) ? l : undefined
    if (!l && d.scene) { d.scene.split(' ').forEach((x) => this.scenesVues.add(x)); d.scene = '' }
    this.changer()
  }
  repondre(n: number) {
    const d = this.dialogue, c = d?.choix
    if (!d || !c) return
    if (c.cle) (this.h.reponses ??= {})[c.cle] = n
    d.suite = [['moi', c.choix[n][0]], ...c.choix[n][1], ...(d.suite ?? [])]
    this.avancer()
  }
  /** On connaît la suite : droit à la conclusion. */
  abreger() { if (this.dialogue) { this.dialogue.suite = []; this.avancer() } }
  accepter() {
    const q = this.dialogue?.quete
    if (!q) return
    this.h.quetes[q.id] = q.buts.map((b) => (b.t === 'voir' && this.h.vues.includes(b.carte) ? 1 : b.t === 'porter' ? Math.min(b.n, portees(this.h).length) : 0))
    q.donne?.forEach(([o, n]) => recevoir(this.h, o, n, this.hasard))
    this.h.guide = q.id
    son('quete')
    this.dialogue = null
    this.annoncer(`Nouvelle quête : ${q.nom}`, 'or')
    this.marquer(); this.changer()
  }
  rendre() {
    const d = this.dialogue, q = d?.quete
    if (!q || !this.finie(q)) return
    for (const b of q.buts) if (b.t === 'donner' && !retirer(this.h, b.o, b.n)) return
    delete this.h.quetes[q.id]
    if (this.h.guide === q.id) delete this.h.guide
    this.h.finies.push(q.id)
    this.h.lunes += q.gain.lunes
    q.gain.objets?.forEach(([o, n]) => recevoir(this.h, o, n, this.hasard))
    const m = gagnerXp(this.h, q.gain.xp)
    son(m ? 'niveau' : 'quete')
    if (m) { this.feter(); this.annoncer(`Niveau ${this.h.niveau} ! ${m * 5} points à répartir`, 'or') }
    this.annoncer(`Quête finie : ${q.nom}`, 'or')
    this.dialogue = null
    this.marquer(); this.changer()
    if (QUETES.some((x) => x.de === d!.a && dispo(this.h, x))) this.parler(d!.a)
  }
  /* ---------- La boussole ---------- */
  /** Allume ou éteint la route vers la prochaine étape d'une quête. */
  suivre(id: string) { if (this.h.guide === id) delete this.h.guide; else this.h.guide = id; son('magie'); this.changer() }
  /** Recalcule la route : d'où l'on est jusqu'à l'étape, ou jusqu'à la bonne sortie. */
  private orienter() {
    const s = this.scene, e = this.h.guide && !this.combat ? etape(this.h, this.h.guide) : null
    this.boussole = null
    if (s) { s.route = null; s.but = null }
    if (!e || !s) return
    const dit = (route: string) => { this.boussole = { quete: this.h.guide!, texte: e.texte, route } }
    if (this.carte.salle) {
      const libre = this.battues.has(this.carte.salle)
      if (e.lieu?.quoi !== 'porte' && e.lieu?.cartes) dit('Quitte d’abord le Terrier')
      else { dit(libre ? 'Avance vers la porte' : 'Bats les gardiens de la salle'); this.tracer(libre ? this.carte.porte! : this.groupesIci[0]?.c, false) }
      return
    }
    if (!e.lieu) { dit(''); return }
    const r = versCarte(this.carte.id, e.lieu.cartes)
    if (!r) { dit(''); return }
    if (r.cote) { dit(`${{ d: 'Sors à droite', g: 'Sors à gauche', h: 'Sors en haut', b: 'Sors en bas' }[r.cote]}, vers ${r.suivante!.nom}${r.pas > 1 ? ` (à ${r.pas} cartes d’ici)` : ''}`); this.tracer(passage(r.cote), false); return }
    const { quoi, id } = e.lieu, C = this.carte
    const pres = (l: number[]) => l.sort((a, b) => distance(a, this.h.case) - distance(b, this.h.case))[0]
    const but = quoi === 'pnj' ? C.pnj.find((p) => p.id === id)?.c : quoi === 'atelier' ? C.ateliers.find((a) => a.metier === id)?.c : quoi === 'porte' ? C.porte
      : quoi === 'recolte' ? pres(C.recoltes.filter((x) => x.o === id && (this.cueilli[x.id] ?? 0) < Date.now()).map((x) => x.c)) : quoi === 'bete' ? pres(this.groupesIci.filter((g) => g.qui.includes(id)).map((g) => g.c)) : undefined
    dit(but !== undefined ? 'C’est ici : suis les lumières' : quoi === 'recolte' ? 'Ça repousse, patiente un peu' : quoi === 'bete' ? 'Il n’y en a plus ici : change de carte et reviens' : 'Tu y es !')
    this.tracer(but, quoi !== 'porte')
  }
  private tracer(but: number | undefined, contact: boolean) {
    const s = this.scene
    if (!s || but === undefined) return
    let l: number[] | null = null
    if (contact) for (const k of VOISINES[but]) { if (k !== this.h.case && !this.libre(k)) continue; const x = k === this.h.case ? [] : chemin(this.h.case, k, this.libre, true); if (x && (!l || x.length < l.length)) l = x }
    else l = chemin(this.h.case, but, this.libre, true, true)
    s.route = l; s.but = but
  }
  soigner() { this.h.pv = stats(this.h).vie!; son('soin'); this.dialogue = null; this.changer() }
  private feter() { const e = this.scene?.etres.get('moi'); if (e) { e.joie = true; setTimeout(() => { e.joie = false }, 1700) } }

  /* ---------- Le Terrier ---------- */
  async entrerTerrier(suivre = false) {
    if (!suivre && !retirer(this.h, 'cle_terrier', 1)) { son('refus'); this.annoncer('La grille est fermée. Il faut une clé du terrier.'); return }
    this.grille = false
    this.battues.clear()
    if (!suivre) this.reseau?.envoyer('reel', { m: 'terrier' })
    await this.arriver('terrier1')
  }
  private async salleSuivante() {
    const s = this.carte.salle!
    if (!this.battues.has(s)) { this.annoncer('Quelqu’un garde la sortie !'); return }
    if (s < 4) await this.arriver(`terrier${s + 1}`); else await this.quitterTerrier()
  }
  async quitterTerrier() { if (this.combat) return; this.battues.clear(); await this.arriver('eboulis', CARTE.eboulis.porte) }

  /* ---------- Combat : entrée ---------- */
  async attaquer() {
    const g = this.groupe
    if (!g || this.combat) return
    this.groupe = null
    this.dire()
    // On s'approche d'abord : le combat commence quand on arrive sur eux.
    if (this.carte.sol[g.c] === LIBRE && g.c !== this.h.case) await this.aller(g.c, true)
    if (this.combat || this.detruit || !this.groupesIci.some((x) => x.id === g.id)) return
    this.enCours = { groupe: g, salle: this.carte.salle, patience: this.carte.salle ? 0 : patience(g, Date.now()) }
    this.invite = false
    this.moi = 1
    const c = creer(this.carte.sol, [versCombat(this.h, 0)], g.qui, this.h.case, (Math.random() * 2 ** 31) | 0, true)
    this.ouvrirCombat(c)
    this.diffuser(c, [])
  }
  /** Frapper l'épouvantail : on commence tout de suite, à trois cases, en pleine forme. */
  entrainer() {
    if (this.combat || !this.scene) return
    const la = this.carte.pnj.find((p) => HABITANTS[p.id].entraine)
    if (!la) return
    const moi = versCombat(this.h, 0)
    moi.pv = moi.pvMax
    const c = creer(this.carte.sol, [moi], ['mannequin'], this.h.case, (Math.random() * 2 ** 31) | 0, false)
    const place = [...portee(la.c, 6, this.libre)].filter(([k, d]) => d === 3 && distance(k, la.c) === 3).map(([k]) => k)
    c.gens[1].case = la.c
    if (place.length) c.gens[0].case = place.sort((a, b) => distance(a, this.h.case) - distance(b, this.h.case))[0]
    this.enCours = null; this.invite = false; this.moi = 1; this.entrainement = true
    this.ouvrirCombat(c)
    this.pret()
  }
  arreterEntrainement() {
    if (!this.entrainement) return
    this.entrainement = false; this.combat = null; this.anime = false
    this.visee = null; this.choix = null; this.inspecte = null
    this.installer(); this.position()
  }
  /** Mode tactique : le décor s'efface, il ne reste que les cases. Le choix est gardé d'un combat à l'autre. */
  tactique = (() => { try { return localStorage.getItem('nido.ambrelune.tactique') === '1' } catch { return false } })()
  basculerTactique() {
    this.tactique = !this.tactique
    try { localStorage.setItem('nido.ambrelune.tactique', this.tactique ? '1' : '0') } catch { /* sans stockage */ }
    if (this.scene) this.scene.tactique = this.tactique
    this.dire()
  }
  private ouvrirCombat(c: Combat) {
    son('combat')
    this.fenetre = null; this.dialogue = null; this.boutique = null; this.atelier = null; this.voyage = false; this.grille = false; this.visee = null; this.choix = null; this.inspecte = null
    const moi = this.scene?.etres.get('moi')
    if (moi) { moi.auBout = undefined; moi.route = []; moi.pas = null }
    this.combat = c
    this.montrer(c, true)
    this.dire()
  }
  /** Recale toute la scène sur l'état du combat. */
  private montrer(c: Combat, neuf = false) {
    const s = this.scene
    if (!s) return
    if (neuf) { s.viderEtres(); s.solCombat = c.sol; s.tactique = this.tactique; s.suivi = null }
    for (const g of c.gens) {
      let e = s.etres.get(`c:${g.id}`)
      if (g.mort) { s.retirer(`c:${g.id}`); continue }
      e ??= this.poser(g)
      if (!e.route.length) { e.x = px(g.case); e.y = py(g.case) }
      e.cap = CAPS[g.dir]
      e.vie = { pv: g.pv, max: g.pvMax, bouclier: g.boucliers.reduce((a, b) => a + b.v, 0), camp: g.camp, moi: g.id === this.moi }
      e.actif = courant(c)?.id === g.id
    }
    this.cadrer(c)
    this.teinter()
  }
  private poser(g: Combattant): Etre {
    const l = g.look as LookMonde
    const modele: Etre['modele'] = g.heros ? { g: 'perso', a: allure(g.modele as ClasseId, l) } : { g: 'bete', id: g.modele }
    return this.scene!.ajouter({ cle: `c:${g.id}`, x: px(g.case), y: py(g.case), taille: g.taille ?? 1, haut: g.heros ? 94 : HAUT[g.modele], modele })
  }
  private cadrer(c: Combat) {
    const l = c.phase === 'place' ? [...c.places[0], ...c.places[1]] : c.gens.filter((g) => !g.mort).map((g) => g.case)
    if (!l.length) return
    const X = l.map(px), Y = l.map(py)
    this.scene!.cadre = { x0: Math.min(...X) - 210, x1: Math.max(...X) + 210, y0: Math.min(...Y) - 125, y1: Math.max(...Y) + 55 }
  }

  /* ---------- Combat : mon tour ---------- */
  get acteur(): Combattant | null { return this.combat ? this.combat.gens.find((g) => g.id === this.moi) ?? null : null }
  get aMoi() { return !!this.combat && !this.anime && courant(this.combat)?.id === this.moi }
  choisir(sort: string | null) {
    const c = this.combat, g = this.acteur
    this.choix = null
    if (sort && c && g) { const s = sortDe(g, sort); const non = s && empeche(c, g, s); if (non) { son('refus'); this.annoncer(non); sort = null } }
    this.visee = this.visee === sort ? null : sort
    // Un sort sur soi se confirme d'un second toucher sur son icône ou sur le héros.
    this.inspecte = null
    this.teinter(); this.dire()
  }
  /** Appui long : ce qu'on sait de celui qui est là, sans jouer. */
  private lire(a: Appui) {
    if (this.combat) { const x = a.etre ? sur(this.combat, this.caseEtre(a.etre)) : sur(this.combat, a.case); this.inspecte = x?.id ?? null; this.teinter(); this.dire(); return }
    const e = a.etre
    if (!e) return
    this.annoncer(e.nom ?? (e.modele.g === 'bete' ? MONSTRE[e.modele.id].nom : this.h.nom))
  }
  /** Clic droit, Échap ou bouton Annuler : la visée, puis la fiche, puis les fenêtres. Rend faux s'il n'y avait rien à fermer. */
  renoncer(): boolean {
    if (this.visee || this.choix !== null || this.inspecte !== null) { this.visee = null; this.choix = null; this.inspecte = null; this.teinter(); this.dire(); return true }
    if (this.combat || !(this.fenetre || this.dialogue || this.boutique || this.atelier || this.voyage || this.grille || this.groupe)) return false
    this.fenetre = null; this.dialogue = null; this.boutique = null; this.atelier = null; this.voyage = false; this.grille = false; this.groupe = null; this.dire(); return true
  }
  private survoler(k: number) {
    if (!this.combat || this.tactile) return
    this.choix = k >= 0 ? k : null
    const x = k >= 0 ? sur(this.combat, k) : undefined
    this.inspecte = x?.id ?? null
    this.teinter(); this.dire()
  }
  private teinter() {
    const s = this.scene, c = this.combat, g = this.acteur
    if (!s || !c) return
    const t: [Teinte, number[]][] = []
    for (const y of c.glyphes) t.push(['glyphe', cases(y.z, y.case, y.case).filter((k) => c.sol[k] === LIBRE)])
    if (c.phase === 'place') t.push(['allies', c.places[0]], ['ennemis', c.places[1]])
    else if (this.aMoi && g) {
      const sort = this.visee ? sortDe(g, this.visee) : null
      if (sort) {
        const l = casesAPortee(c, g, sort), oui = l.filter((k) => ciblable(c, g, sort, k))
        t.push(['cache', l.filter((k) => !oui.includes(k))], ['portee', oui])
        if (this.choix !== null && oui.includes(this.choix)) t.push(['zone', cases(sort.zone, g.case, this.choix).filter((k) => c.sol[k] === LIBRE)])
      } else {
        const pm = g.pm - tacle(c, g), l = pm > 0 ? [...portee(g.case, pm, libre(c)).keys()].filter((k) => k !== g.case) : []
        t.push(['marche', l])
        if (this.choix !== null && l.includes(this.choix)) t.push(['chemin', chemin(g.case, this.choix, libre(c)) ?? []])
      }
    }
    // La menace d'une créature : jusqu'où elle peut marcher.
    if (this.inspecte !== null && !this.visee) { const x = c.gens.find((y) => y.id === this.inspecte); if (x && !x.mort && x.camp === 1) t.push(['danger', [...portee(x.case, stat(x, 'pm'), libre(c)).keys()]]) }
    s.teintes = t
    // Qui peut-on toucher avec le sort choisi ? Marqué sur la carte et sur les fiches.
    const v = this.visee && this.aMoi && g ? sortDe(g, this.visee) : null
    for (const x of c.gens) { const e = s.etres.get(`c:${x.id}`); if (e) e.cible = v && g ? ciblable(c, g, v, x.case) && (x.id !== g.id || v.portee[0] === 0) : undefined }
  }
  /** Peut-on viser cette fiche avec le sort choisi ? null si rien n'est choisi. */
  aCible(id: number): boolean | null {
    const c = this.combat, g = this.acteur, v = this.visee && g ? sortDe(g, this.visee) : null, x = c?.gens.find((y) => y.id === id)
    return c && g && v && x && this.aMoi ? ciblable(c, g, v, x.case) && (x.id !== g.id || v.portee[0] === 0) : null
  }
  /** Toucher la fiche de quelqu'un, en haut de l'écran : le viser, ou lire ce qu'on sait de lui. */
  toucherFiche(id: number, doigt = this.tactile) {
    this.tactile = doigt
    const x = this.combat?.gens.find((y) => y.id === id)
    if (!x) return
    if (this.visee && this.aMoi) this.lancerSur(x.case); else { this.inspecte = this.inspecte === id ? null : id; this.teinter(); this.dire() }
  }
  private lancerSur(k: number) {
    const c = this.combat!, g = this.acteur!, v = sortDe(g, this.visee!)!
    if (!ciblable(c, g, v, k)) { son('refus'); this.annoncer(casesAPortee(c, g, v).includes(k) ? 'Quelque chose bloque la vue' : 'Trop loin : rapproche-toi'); return }
    if (this.tactile && this.choix !== k) { this.apercevoir(k); return }
    this.choix = null; this.inspecte = null
    this.demander({ t: 'sort', id: this.moi, sort: v.id, case: k })
  }
  /** Au doigt, le premier toucher montre le coup, le second le lance. */
  private apercevoir(k: number) { this.choix = k; this.inspecte = sur(this.combat!, k)?.id ?? null; son('pas'); this.teinter(); this.dire() }
  private viser(a: Appui) {
    const c = this.combat!, g = this.acteur
    const k = a.etre && !this.visee ? this.caseEtre(a.etre) : a.case
    if (k < 0) return
    if (c.phase === 'place') { if (g && !g.pret && c.places[0].includes(k)) this.demander({ t: 'place', id: this.moi, case: k }); else { this.inspecte = sur(c, k)?.id ?? null; this.dire() } return }
    if (!this.aMoi || !g) { this.inspecte = sur(c, k)?.id ?? null; this.teinter(); this.dire(); return }
    const sort = this.visee ? sortDe(g, this.visee) : null
    if (sort) {
      if (a.cible) { this.lancerSur(this.caseEtre(a.cible)); return }
      // Toucher le corps d'une cible vaut sa case, même si le doigt est au-dessus.
      const vise = a.etre && !ciblable(c, g, sort, k) ? this.caseEtre(a.etre) : k
      if (!ciblable(c, g, sort, vise)) {
        // Hors de portée : au doigt, un appui à côté annule la visée ; sur quelqu'un, on explique.
        if (sur(c, vise)) { this.lancerSur(vise); return }
        this.visee = null
        this.choix = null; this.teinter(); this.dire(); return
      }
      if (this.tactile && this.choix !== vise) { this.apercevoir(vise); return }
      this.choix = null; this.inspecte = null
      this.demander({ t: 'sort', id: this.moi, sort: sort.id, case: vise })
      return
    }
    const x = sur(c, k)
    if (x) { this.inspecte = this.inspecte === x.id ? null : x.id; this.choix = null; this.teinter(); this.dire(); return }
    this.inspecte = null
    this.choix = null
    this.demander({ t: 'bouge', id: this.moi, case: k })
  }
  private caseEtre(e: Etre) { return this.combat!.gens.find((g) => `c:${g.id}` === e.cle)?.case ?? -1 }
  pret() { this.demander({ t: 'pret', id: this.moi }) }
  passer_() { if (this.aMoi) this.demander({ t: 'passe', id: this.moi }) }
  abandonner() { this.demander({ t: 'abandon', id: this.moi }) }
  /** Mes actions : appliquées ici si je mène le combat, envoyées à l'autre sinon. */
  private demander(a: Action) {
    if (this.invite) { this.reseau?.envoyer('action', { m: 'agir', a }); return }
    this.enfiler(a)
  }
  private enfiler(a: Action) {
    this.file = this.file.then(async () => {
      if (!this.combat || this.detruit) return
      const r = agir(this.combat, a)
      if (!r) return
      this.diffuser(r.c, r.ev)
      await this.jouer(r.c, r.ev)
      if (!this.combat) return
      this.suite()
    }).catch((e) => { console.error(e); this.anime = false; if (this.combat) this.montrer(this.combat); this.dire() })
  }
  private suite() {
    const c = this.combat, g = c && courant(c)
    if (!c || this.invite || this.detruit) return
    if (c.phase === 'fin') return
    const parti = g?.joueur === 1 && !this.ami?.la && Date.now() - this.absent > 12_000
    if (g && (g.joueur === null || parti)) setTimeout(() => { if (this.combat === c) this.enfiler(penser(c)) }, 230)
  }
  private async jouer(c: Combat, ev: Evt[]) {
    if (ev.length) { this.anime = true; this.scene!.teintes = this.scene!.teintes.filter(([n]) => n === 'glyphe'); this.dire() }
    const libre = this.entrainement
    await this.animer(c, ev)
    if (this.detruit || (libre && !this.entrainement)) return
    this.anime = false
    this.combat = c
    const g = this.acteur, s = this.visee && g ? sortDe(g, this.visee) : null
    if (!this.aMoi || (s && g && empeche(c, g, s))) this.visee = null
    this.choix = null
    if (this.inspecte !== null && c.gens.find((x) => x.id === this.inspecte)?.mort) this.inspecte = null
    this.montrer(c)
    this.dire()
    if (c.phase === 'fin') { await attendre(650); if (this.entrainement) this.arreterEntrainement(); else this.conclure(c) }
  }
  private async animer(c: Combat, ev: Evt[]) {
    const s = this.scene!, E = (id: number) => s.etres.get(`c:${id}`)
    const G = (id: number) => qui(c, id)
    let coup = 0
    for (const e of ev) {
      if (this.detruit) return
      switch (e.k) {
        case 'tour': {
          if (coup) { await attendre(260); coup = 0 }
          for (const [k, x] of s.etres) x.actif = k === `c:${e.id}`
          if (e.id === this.moi) { son('tour'); this.annoncer('À toi de jouer !', 'tour') }
          break
        }
        case 'bouge': { const x = E(e.id); if (x) await s.marcher(x, e.chemin, 0.27, () => son('pas')); break }
        case 'tacle': { const x = E(e.id); if (x) { s.texte(x.x, x.y - 90, `Retenu ! −${e.n} PM`, '#ffb27a', 20); await attendre(300) } break }
        case 'sort': {
          if (coup) { await attendre(200); coup = 0 }
          const x = E(e.id), g = G(e.id)
          if (!x) break
          const S = SORT[e.sort]
          if (g.camp === 1 || g.id !== this.moi) s.texte(x.x, x.y - x.haut * x.taille - 22, S.nom, '#fff3cf', 18)
          const geste = gesteDe(e.sort, g.modele)
          son(geste)
          await lancerSort(s, x, e.sort, e.case, e.zone, e.crit, g.modele, attendre)
          const t = S.effets[0].t
          son(e.crit ? 'critique' : t === 'soin' ? 'soin' : t === 'bouclier' ? 'bouclier' : ['degats', 'vol'].includes(t) ? 'impact' : 'magie')
          coup = 1
          break
        }
        case 'pv': {
          const x = E(e.id)
          if (!x?.vie) break
          x.vie.pv = Math.max(0, x.vie.pv + e.v)
          if (e.v < 0) { x.toucheT = performance.now(); if (!coup) son('impact') }
          s.texte(x.x, x.y - x.haut * x.taille * 0.8, `${e.v > 0 ? '+' : ''}${e.v}`, e.v > 0 ? '#8df0a0' : e.e ? lumiere(COULEUR_ELT[e.e]) : '#fff', 28)
          if (!coup) await attendre(330); else await attendre(45)
          break
        }
        case 'bouclier': { const x = E(e.id); if (x?.vie) { x.vie.bouclier = Math.max(0, x.vie.bouclier + e.v); s.texte(x.x + 14, x.y - x.haut * x.taille * 0.7, `${e.v > 0 ? '+' : ''}${e.v}`, '#9fd8ff', 22, 90) } break }
        case 'glisse': { const x = E(e.id); if (x) { await s.projeter(x, e.a, 210); if (e.choc) { s.secouer(5); son('frappe') } } break }
        case 'saut': { const x = E(e.id); if (x) await s.projeter(x, e.a, 380, 70); break }
        case 'invoque': { const x = this.poser(e.g); x.vie = { pv: e.g.pv, max: e.g.pvMax, bouclier: 0, camp: e.g.camp }; x.cap = CAPS[e.g.dir]; await attendre(200); break }
        case 'effet': { const x = E(e.id); if (x) s.texte(x.x, x.y - x.haut * x.taille * 0.55, e.x, e.bon ? '#ffe08a' : '#ffb27a', 18, 170); break }
        case 'mort': { const x = E(e.id); if (x) { await attendre(160); son('mort'); x.mortT = performance.now(); x.vie = undefined; await attendre(480); disparaitre(s, x); s.retirer(`c:${e.id}`); await attendre(180) } break }
        case 'glyphes': break
        case 'fin': break
      }
    }
    if (coup) await attendre(230)
  }

  /* ---------- Combat : la suite ---------- */
  private conclure(c: Combat) {
    const gagne = c.gagnant === 0, moi = c.gens.find((g) => g.id === this.moi)!, n = this.enCours
    this.h.pv = Math.max(1, Math.min(moi.pv, stats(this.h).vie!))
    const b: Bilan = { gagne, tours: c.tour, xp: 0, lunes: 0, objets: [], pieces: [], montes: 0, defi: c.defi ? { nom: DEFIS[c.defi.id].nom, reussi: !c.defi.rate, bonus: DEFIS[c.defi.id].bonus } : null, salle: n?.salle }
    if (gagne) {
      const vaincus = c.gens.filter((g) => g.camp === 1 && !g.pere), s = stats(this.h)
      const plus = 1 + (n?.patience ?? 0) * 0.1 + (b.defi?.reussi ? b.defi.bonus / 100 : 0)
      const ecart = this.h.niveau - Math.max(...vaincus.map((g) => g.niveau))
      b.xp = Math.round(vaincus.reduce((t, g) => t + MONSTRE[g.modele].xp * (1 + 0.08 * (g.niveau - MONSTRE[g.modele].niveau)), 0) * (1 + 0.12 * (vaincus.length - 1)) * plus * (1 + (s.savoir ?? 0) / 100) * (ecart > 4 ? Math.max(0.2, 1 - (ecart - 4) * 0.15) : 1))
      const o: Record<string, number> = {}, avant = this.h.pieces.length
      for (const g of vaincus) {
        const m = MONSTRE[g.modele]
        b.lunes += Math.round((m.lunes[0] + tirer(this.hasard) * (m.lunes[1] - m.lunes[0])) * plus)
        for (const [id, p] of m.butin) if (tirer(this.hasard) * 100 < p * plus * (s.butin! / 100)) o[id] = (o[id] ?? 0) + 1
        this.h.tues[g.modele] = (this.h.tues[g.modele] ?? 0) + 1
      }
      for (const [id, q] of Object.entries(o)) recevoir(this.h, id, q, this.hasard)
      b.objets = Object.entries(o).filter(([id]) => OBJET[id].genre !== 'equipement')
      b.pieces = this.h.pieces.slice(avant)
      this.h.lunes += b.lunes
      b.montes = gagnerXp(this.h, b.xp)
      if (n?.salle) this.battues.add(n.salle)
      if (n?.groupe && !n.salle) { const l = this.groupes.get(this.carte.id) ?? []; this.groupes.set(this.carte.id, l.filter((g) => g.id !== n.groupe!.id)) }
      son(b.montes ? 'niveau' : 'victoire')
      vaincus.forEach((g) => this.progresMuet((x) => x.t === 'tuer' && x.m === g.modele))
    } else son('defaite')
    this.bilan = b
    this.enCours = null
    this.amiCombat = null
    // Si le héros est tombé mais que l'équipe a gagné, il se relève avec un peu de vie.
    if (gagne && moi.mort) this.h.pv = Math.max(1, Math.round(stats(this.h).vie! * 0.2))
    this.changer()
  }
  private progresMuet(ok: (b: But) => boolean) { this.progres(ok) }
  async fermerBilan() {
    const b = this.bilan
    if (!b || !this.scene) return
    this.bilan = null
    this.combat = null
    this.visee = null; this.choix = null; this.inspecte = null
    if (b.gagne) {
      this.installer()
      if (b.montes) this.feter()
      if (this.carte.salle === 4) this.annoncer('Le Terrier est libéré ! La sortie est ouverte.', 'or')
      else if (this.carte.salle) this.annoncer('La voie est libre : avance vers la lumière.', 'or')
      this.position(); this.changer()
      return
    }
    this.h.pv = Math.max(1, Math.round(stats(this.h).vie! * 0.35))
    this.battues.clear()
    if (this.carte.salle) await this.arriver('eboulis', CARTE.eboulis.arrivee)
    else await this.arriver(this.h.phare)
    this.annoncer('Tu te réveilles un peu sonné.')
  }

  /* ---------- À deux ---------- */
  relier(r: Reseau, nom: string) {
    this.reseau = r
    r.presence((_s, la) => {
      if (la && !this.ami?.la) { this.position(); if (this.combat && !this.invite) this.diffuser(this.combat, []) }
      if (this.ami) { if (this.ami.la && !la) { this.absent = Date.now(); this.annoncer(`${nom} est parti`) } this.ami = { ...this.ami, la } }
      if (!la) { this.amiCombat = null; this.poserAmi(); if (this.combat && !this.invite) setTimeout(() => this.suite(), 13_000) }
      this.dire()
    })
    r.ecouter((_g, d) => this.recevoir(d))
    this.position()
  }
  private fiche(): Fiche { return { nom: this.h.nom, classe: this.h.classe, look: { ...this.h.look, porte: tenueDe(this.h) }, niveau: this.h.niveau } }
  private position(l?: number[]) { this.reseau?.envoyer('reel', { m: 'pos', carte: this.carte.id, case: l?.length ? l[l.length - 1] : this.h.case, fiche: this.fiche(), combat: !!this.combat && !this.entrainement } satisfies Pos) }
  private diffuser(c: Combat, ev: Evt[]) { if (!this.invite && !this.entrainement) this.reseau?.envoyer('etat', { m: 'combat', carte: this.carte.id, c: { ...c, sol: [] }, ev }) }
  private poserAmi() {
    const s = this.scene, a = this.ami
    if (!s || this.combat) return
    const e = s.etres.get('ami')
    if (!a?.la || a.carte !== this.carte.id || a.combat) { s.retirer('ami'); return }
    if (!e) { s.ajouter({ cle: 'ami', x: px(a.case), y: py(a.case), nom: a.fiche.nom, modele: { g: 'perso', a: allure(a.fiche.classe, a.fiche.look) } }); return }
    e.modele = { g: 'perso', a: allure(a.fiche.classe, a.fiche.look) }
    const l = chemin(this.caseDe(e), a.case, this.libre, true)
    if (l?.length) void s.marcher(e, l, 0.25)
  }
  /** Ce que l'autre envoie est contrôlé avant usage : les règles tournent sur l'appareil qui mène. */
  private recevoir(d: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!d || typeof d !== 'object' || this.detruit) return
    if (d.m === 'pos') {
      if (!CARTE[d.carte] || !(d.case >= 0 && d.case < 392) || !CLASSE[d.fiche?.classe as ClasseId]) return
      const nouveau = !this.ami?.la
      this.ami = { ...(d as Pos), la: true }
      if (nouveau) { this.annoncer(`${d.fiche.nom} est là !`, 'or'); this.position() }
      if (!d.combat) this.amiCombat = null
      this.poserAmi(); this.dire()
    } else if (d.m === 'combat') {
      const c = { ...d.c, sol: CARTE[d.carte]?.sol } as Combat
      if (!c.sol || !Array.isArray(c.gens)) return
      if (this.combat && this.invite) { this.file = this.file.then(() => (this.combat && this.invite ? this.jouer(c, d.ev ?? []) : undefined)); return }
      if (!this.combat) {
        const g = c.gens.find((x) => x.joueur === 1)
        // Ma demande a été acceptée : j'entre dans le combat de l'autre.
        if (g && this.attente && c.phase !== 'fin') { this.attente = false; this.invite = true; this.moi = g.id; this.enCours = { salle: CARTE[d.carte].salle, patience: 0 }; this.amiCombat = null; this.ouvrirCombat(c); return }
        this.amiCombat = c.phase === 'place' && d.carte === this.carte.id && !g ? { c, carte: d.carte } : null
        this.dire()
      }
    } else if (d.m === 'rejoindre') {
      const c = this.combat
      if (!c || this.invite || c.phase !== 'place' || c.gens.some((g) => g.joueur === 1)) return
      const e = d.e as Entree
      if (!CLASSE[e?.modele as ClasseId] || !(e.pvMax > 0 && e.pvMax < 100_000) || !Array.isArray(e.sorts) || !e.sorts.every((s) => SORT[s.id])) return
      this.file = this.file.then(() => {
        const n = structuredClone(this.combat!)
        const place = n.places[0].find((k) => !sur(n, k))
        if (n.phase !== 'place' || place === undefined) return
        ajouter(n, { ...e, camp: 0, joueur: 1, heros: true, pret: false }, place)
        // Un joueur de plus, des créatures plus solides ; et chacun redit qu'il est prêt.
        for (const g of n.gens) { if (g.camp === 1) g.pv = g.pvMax = Math.round(g.pvMax * 1.3); g.pret = false }
        this.combat = n
        this.montrer(n); this.dire(); this.diffuser(n, [])
        this.annoncer(`${e.nom} rejoint le combat !`, 'or')
      })
    } else if (d.m === 'agir') {
      const c = this.combat, a = d.a as Action
      if (!c || this.invite || !a || c.gens.find((g) => g.id === a.id)?.joueur !== 1) return
      this.enfiler(a)
    } else if (d.m === 'terrier') { this.invitTerrier = true; this.dire() }
  }
  invitTerrier = false
  private attente = false
  async suivreTerrier() { this.invitTerrier = false; if (!this.combat) await this.entrerTerrier(true) }
  rejoindre() { if (!this.amiCombat || this.combat) return; this.attente = true; this.reseau?.envoyer('action', { m: 'rejoindre', e: versCombat(this.h, 1) }); this.amiCombat = null; this.dire() }
}
const lumiere = (c: string) => ({ '#b9854a': '#f0c68a', '#ee6b3b': '#ff9d6a', '#3e9fd8': '#8fd0f8', '#58b368': '#a5eba0' })[c] ?? c
