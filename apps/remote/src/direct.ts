/** L'écran de la box en direct, par WebRTC dans le Wi-Fi de la maison. La box envoie, le navigateur vient à elle. */

/** Ce que la box répond à « regarder ». `souci` : elle ne peut pas. */
export type Reponse = { id: string; souci?: 'plein' | 'image' | 'son' | 'veille'; lecture?: Lecture; nom?: string; mdp?: string; empreinte?: string; ou?: string[]; port?: number; ssrc?: number[] }
/** Où en est le programme, en millisecondes. Vide si l'appli ouverte sur la box ne le dit pas. `sourd` : elle n'a pas obéi à la pause. */
export type Lecture = { joue?: boolean; ou?: number; duree?: number; glisse?: boolean; sourd?: boolean }
export type Ordre = { q: 'lecture'; id: string; v?: 'jouer' | 'pause' | 'aller'; ms?: number }
export type Demande = { q: 'regarder'; id: string; empreinte: string; video: number; son: number }
export type EtatDirect = 'ouverture' | 'lecture' | 'coupe'

const lignes = (sdp: string) => sdp.split(/\r?\n/).filter(Boolean)

/** Ce qu'il faut à la box dans la proposition du navigateur : son empreinte, et ses numéros pour H.264 et Opus. */
export function lireOffre(sdp: string): { empreinte: string; video: number; son: number } | null {
  const l = lignes(sdp)
  const empreinte = l.find((x) => /^a=fingerprint:sha-256 /i.test(x))?.split(' ')[1]
  const son = l.find((x) => /^a=rtpmap:\d+ opus\/48000/i.test(x))?.match(/\d+/)?.[0]
  const h264 = l.filter((x) => /^a=rtpmap:\d+ H264\/90000/i.test(x)).map((x) => x.match(/\d+/)![0])
  const reglages = (n: string) => l.find((x) => x.startsWith(`a=fmtp:${n} `)) ?? ''
  // « 42e0 » : le profil que tous savent lire ; à défaut, n'importe quel H.264 découpé de la même façon.
  const decoupes = h264.filter((n) => reglages(n).includes('packetization-mode=1'))
  const video = decoupes.find((n) => /profile-level-id=42e0/i.test(reglages(n))) ?? decoupes[0]
  return empreinte && son && video ? { empreinte, video: +video, son: +son } : null
}

/** La réponse de la box, écrite comme le navigateur l'attend. */
export function ecrireReponse(offre: string, d: { video: number; son: number }, r: Reponse): string {
  const sections = lignes(offre).join('\r\n').split(/\r\n(?=m=)/).slice(1)
  const mid = (s: string) => s.match(/^a=mid:(.+)$/m)?.[1].trim() ?? ''
  const tete = ['v=0', 'o=- 1 1 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=ice-lite', `a=group:BUNDLE ${sections.map(mid).join(' ')}`, 'a=msid-semantic: WMS nido']
  const corps = sections.flatMap((s) => {
    const video = s.startsWith('m=video')
    const n = video ? d.video : d.son
    const ssrc = r.ssrc![video ? 0 : 1]
    const fmtp = s.match(new RegExp(`^a=fmtp:${n} .+$`, 'm'))?.[0].trim()
    return [
      `m=${video ? 'video' : 'audio'} 9 UDP/TLS/RTP/SAVPF ${n}`, 'c=IN IP4 0.0.0.0', 'a=rtcp:9 IN IP4 0.0.0.0',
      `a=ice-ufrag:${r.nom}`, `a=ice-pwd:${r.mdp}`, `a=fingerprint:sha-256 ${r.empreinte}`, 'a=setup:passive', `a=mid:${mid(s)}`, 'a=sendonly', 'a=rtcp-mux',
      ...(video
        ? [`a=rtpmap:${n} H264/90000`, ...(fmtp ? [fmtp] : []), `a=rtcp-fb:${n} nack`, `a=rtcp-fb:${n} nack pli`, `a=rtcp-fb:${n} ccm fir`]
        : [`a=rtpmap:${n} opus/48000/2`, `a=fmtp:${n} minptime=10;useinbandfec=1;stereo=1`]),
      `a=msid:nido ${video ? 'image' : 'son'}`, `a=ssrc:${ssrc} cname:nido`,
      ...r.ou!.map((ip, i) => `a=candidate:${i + 1} 1 udp ${2130706431 - i} ${ip} ${r.port} typ host`), 'a=end-of-candidates',
    ]
  })
  return [...tete, ...corps, ''].join('\r\n')
}

/** Ouvre le direct. `demander` envoie à la box ; ses réponses reviennent par `repondre`. */
export function ouvrirDirect({ demander, montrer, dire }: {
  demander: (d: Demande) => void; montrer: (flux: MediaStream) => void; dire: (e: EtatDirect, souci?: string) => void
}) {
  const id = crypto.randomUUID()
  const pc = new RTCPeerConnection()
  let fini = false
  const finir = (souci?: string) => {
    if (fini) return
    fini = true
    clearInterval(insister)
    clearTimeout(patience)
    pc.close()
    if (souci !== undefined) dire('coupe', souci)
  }
  let offre = ''
  let voulu: { empreinte: string; video: number; son: number } | null = null
  let repondu = false
  const envoyer = () => { if (voulu && !repondu) demander({ q: 'regarder', id, ...voulu }) }
  // Un message peut se perdre en route : on redemande tant que la box n'a rien dit.
  const insister = setInterval(envoyer, 4000)
  const patience = setTimeout(() => finir(repondu ? SOUCIS.loin : SOUCIS.muette), 25_000)
  const flux = new MediaStream()
  pc.ontrack = (e) => {
    flux.addTrack(e.track)
    // Un peu d'avance dans la mémoire : l'image reste fluide quand le Wi-Fi hésite. Ce n'est pas un jeu, le retard ne gêne pas.
    if ('jitterBufferTarget' in e.receiver) (e.receiver as { jitterBufferTarget: number | null }).jitterBufferTarget = 500
    montrer(flux)
  }
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') { clearTimeout(patience); dire('lecture') }
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') finir(SOUCIS.perdue)
  }
  void (async () => {
    try {
      pc.addTransceiver('video', { direction: 'recvonly' })
      pc.addTransceiver('audio', { direction: 'recvonly' })
      const o = await pc.createOffer()
      // Sans ce mot, le navigateur ne lit le son qu'en mono.
      offre = o.sdp!.replace(/(a=fmtp:\d+ [^\r\n]*useinbandfec=1)/, '$1;stereo=1')
      voulu = lireOffre(offre)
      if (!voulu) { finir(SOUCIS.navigateur); return }
      await pc.setLocalDescription({ type: 'offer', sdp: offre })
      if (!fini) envoyer()
    } catch { finir(SOUCIS.navigateur) }
  })()
  return {
    id,
    async repondre(r: Reponse) {
      if (fini || r.id !== id) return
      if (r.souci === 'son') { dire('lecture', SOUCIS.son); return }
      if (r.souci) { finir(SOUCIS[r.souci]); return }
      if (repondu || !voulu) return
      repondu = true
      try { await pc.setRemoteDescription({ type: 'answer', sdp: ecrireReponse(offre, voulu, r) }) } catch { finir(SOUCIS.navigateur) }
    },
    /** Vrai tant que l'image peut encore revenir seule. */
    vivant: () => !fini && pc.connectionState !== 'disconnected',
    fermer: () => finir(),
  }
}

const SOUCIS = {
  plein: 'Trois appareils regardent déjà. Arrête sur l’un d’eux, puis réessaie.',
  image: 'La box n’a pas pu filmer son écran. Si la télé pose une question, accepte-la, puis réessaie.',
  son: 'L’image arrive, mais la box n’a pas pu prendre le son.',
  veille: 'La box s’est mise en veille. Rallume-la, puis réessaie.',
  muette: 'La box n’a pas répondu. Vérifie qu’elle est allumée, puis réessaie.',
  loin: 'Impossible de joindre la box. Il faut être sur le Wi-Fi de la maison.',
  perdue: 'La connexion avec la box est coupée.',
  navigateur: 'Ce navigateur ne sait pas lire cette vidéo.',
}
