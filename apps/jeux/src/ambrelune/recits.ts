import type { Quete } from './quetes'

/**
 * Ce qui se dit en Ambrelune. Le fil : le phare n'éclairait pas la mer, il éclairait la lune.
 * La nuit où il s'est éteint, elle a pris froid et s'est brisée. Et sous terre, quelqu'un en mange les morceaux parce qu'il a peur du noir.
 *
 * Une réplique : [qui parle, ce qu'il dit]. « moi » est le personnage du joueur. Un choix : chaque réponse, et ce qu'elle entraîne.
 */
export type Replique = [qui: string, texte: string]
/** `cle` : on retient la réponse choisie, pour qu'on en reparle plus tard. */
export type Choix = { cle?: string; choix: [reponse: string, suite: Replique[]][] }
export type Ligne = Replique | Choix
export type Recit = { avant?: Ligne[]; apres?: Ligne[]; /** Ce que dit quelqu'un qu'on va voir en cours de route. */ chez?: Record<string, Ligne[]> }

export const SERIES: Record<string, { nom: string; resume: string }> = {
  lune: { nom: 'La lune cassée', resume: 'Le phare s’est éteint, la lune est tombée en morceaux. Il faut quelqu’un pour rallumer tout ça.' },
  treize: { nom: 'Le secret de Pistache', resume: 'Un gamin, une collection de grelots, et une petite boîte qu’il ne veut pas ouvrir.' },
  lettres: { nom: 'Les lettres sans timbre', resume: 'Quelqu’un écrit au village depuis trente ans et n’a jamais osé poster.' },
  moulin: { nom: 'Le moulin qui chuchote', resume: 'Gaspard dit que son moulin parle la nuit. Le moulin n’a pas démenti.' },
  remedes: { nom: 'La fièvre d’ambre', resume: 'Ceux qui ramassent l’ambre font tous le même rêve. Odette n’aime pas ça.' },
  racines: { nom: 'Rancunes et racines', resume: 'Un bûcheron, une forêt vexée, et trois cents ans de retard sur les excuses.' },
  mare: { nom: 'La touche du siècle', resume: 'Nénesse attend un poisson depuis mardi. Il ne dit pas quel mardi.' },
  enclume: { nom: 'Le fer et le fil', resume: 'Basile et Perrine travaillent dans la même rue et ne se parlent plus. À cause d’un rideau.' },
  eleve: { nom: 'L’élève de Tilleul', resume: 'Le vieux maître d’armes n’a eu qu’une élève. Elle est partie en claquant une porte qui n’existait pas.' },
  vent: { nom: 'L’horizon pas fini', resume: 'Rosalie a un bateau, une mer et une idée. Il lui manque le vent.' },
  veillee: { nom: 'La veillée', resume: 'La lumière est revenue. Reste à la partager.' },
}

export const RECITS: Record<string, Recit> = {
  /* ---------- La lune cassée ---------- */
  m1: {
    avant: [['loupiote', 'Reste assis. Tu saignes un peu, rien de grave. Compte jusqu’à dix pour moi.'], ['moi', 'Qu’est-ce qui s’est passé ?'], ['loupiote', 'La lune s’est brisée cette nuit. Trois maisons sont tombées avec. On a sorti tout le monde, sauf deux.'],
      { cle: 'reveil', choix: [['Dites-moi quoi faire.', [['loupiote', 'Tu ne demandes pas ce que tu y gagnes. Méfie-toi de ça, ici. Des gens s’en serviront. Moi la première, sans doute.']]], ['C’est fini, au moins ?', [['loupiote', 'Non. L’ambre est encore chaude, et ceux qui la touchent ne dorment plus. Les bêtes, c’est pire. Elles, elles la mangent.']]], ['Pourquoi moi ?', [['loupiote', 'J’ai demandé à six personnes avant toi. Quatre ont dit non.'], ['moi', 'Et les deux autres ?'], ['loupiote', 'Elles ont dit oui.']]]] }],
    apres: [['tilleul', 'Encore un. Elle les choisit de plus en plus jeunes, ou c’est moi qui vieillis.'], ['moi', 'Loupiote dit que vous formez les Veilleurs.'], ['tilleul', 'Je les formais. Ensuite, j’ai surtout écrit aux familles.']],
  },
  m2: { avant: [['tilleul', 'J’ai enseigné quarante ans. J’ai eu une élève. Une seule, mais bruyante.'], ['moi', 'Et elle est devenue quoi ?'], ['tilleul', 'Partie. On parlait de Toupins, je crois.']], apres: [['tilleul', 'Le troisième coup était presque volontaire. C’est rare, au début.']] },
  m3: { apres: [['tilleul', 'Tourne-toi. Encore. La couture tient, le pli tombe bien. Perrine a serré les dents ou elle a souri ?'], ['moi', 'Les deux, je crois.'], ['tilleul', 'Alors elle t’aime bien.']] },
  m4: {
    avant: [['tilleul', 'Tu sens ? Ça sent la tartine. Or personne ne fait de tartine.']],
    chez: { gaspard: [['gaspard', 'Ah ! Du renfort ! Attention où tu marches, la moitié du champ est vivante.'], ['moi', 'Laquelle ?'], ['gaspard', 'C’est bien le problème.']] },
    apres: [['gaspard', 'J’ai recompté mes gerbes : elles sont toutes immobiles. Je n’ai jamais été aussi ému par de la paille.']],
  },
  m5: { apres: [['loupiote', 'Donne. Doucement. …Tu sais, cette lentille, je l’ai polie tous les soirs pendant trente et un ans.'], ['moi', 'Tous les soirs ?'], ['loupiote', 'Presque tous.']] },
  m6: {
    avant: [['loupiote', 'On croit que ce phare éclaire la mer. Tout le monde le croit. Même la mer.'], ['moi', 'Et ce n’est pas le cas ?'], ['loupiote', 'Va donc me chercher des ailes. On causera quand il fera moins sombre.']],
    apres: [['loupiote', 'Approche. Je vais te dire une chose, et tu ne la répètes pas à Zélie : elle la vendrait.'], ['loupiote', 'Le phare n’a jamais éclairé la mer. Il éclaire la lune. Elle ne brille pas toute seule, la pauvre. On lui prête de la lumière, et elle la rend aux autres.'], ['moi', 'Alors quand il s’est éteint…'], ['loupiote', 'Elle a eu froid. Et ce qui a froid se fend.']],
  },
  m7: { apres: [['basile', 'Pose ça là. Pas là, c’est chaud. Pas là non plus. Bon, garde-les dans la main.'], ['basile', 'J’ai travaillé le cuivre, le fer, l’étain. Jamais un caillou qui ronronne.']] },
  m8: {
    chez: { bertille: [['bertille', 'Quelqu’un ! Avec des jambes et tout !'], ['moi', 'Ça va ? Vous êtes blessée ?'], ['bertille', 'Vexée. Je suis exploratrice, et je suis coincée depuis six jours devant une porte.'], { cle: 'bertille', choix: [['On va vous sortir de là.', [['bertille', 'Me sortir ? Je ne suis pas dedans ! C’est tout le drame !']]], ['Vous avez essayé de frapper ?', [['bertille', 'Le premier jour. Ça a répondu « y a personne ». Depuis, je réfléchis.']]]] }] },
    apres: [['bertille', 'Tu as vu leurs lampions ? Des dizaines, partout, jusque dans les coins. Des bêtes qui vivent sous terre, et qui allument chaque recoin. Moi, ça m’intrigue.']],
  },
  m9: {
    avant: [['bertille', 'Écoute. Il ronfle. Pose ta main sur la pierre.'], ['moi', 'On dirait qu’il parle.'], ['bertille', 'Toujours le même mot. J’ai mis quatre jours à le comprendre. Il dit : « lumière ».']],
    apres: [['moi', 'Il n’était pas méchant, je crois. Il en avait partout autour de lui, des petits bouts qui brillaient. Il dormait en les serrant.'], ['bertille', 'Un géant qui vit sous la terre et qui a peur du noir.'],
      { cle: 'avalelune', choix: [['Il fallait quand même l’arrêter.', [['bertille', 'Oui. On peut avoir raison et trouver ça triste. C’est même assez fréquent.']]], ['Il faudra qu’on lui trouve une lampe.', [['bertille', 'Toi, je t’aime bien. Garde cette idée. On en reparlera.']]]] }],
  },
  m10: {
    apres: [['loupiote', 'Pose-le là, sous la lentille. Attends. Avant, il faut que je te dise.'], ['loupiote', 'Cette nuit-là, le phare n’est pas tombé en panne. Je me suis endormie. Trente et un ans sans fermer l’œil, et une fois, une seule, je me suis assise.'],
      { cle: 'pardon', choix: [['Ce n’est pas votre faute.', [['loupiote', 'Si, un peu. Mais c’est gentil de porter l’autre bout.']]], ['Il fallait demander de l’aide.', [['loupiote', 'Trente et un ans que j’attendais que quelqu’un me le dise. Tu commences demain soir. Je prends le premier quart, tu prends le second.']]], ['Vous avez le droit de dormir.', [['loupiote', '…Tu sais que personne n’y avait pensé ? Pas même moi.']]]] },
      ['loupiote', 'Allez. À trois. Un… deux…']],
  },

  /* ---------- Le secret de Pistache ---------- */
  s1: { avant: [['pistache', 'Halte-là ! Mot de passe !'], { choix: [['Euh… grelot ?', [['pistache', 'Comment t’as su ?!']]], ['Il n’y a pas de mot de passe.', [['pistache', 'C’était ça ! « Il n’y a pas de mot de passe » ! T’es trop fort.']]]] }], apres: [['pistache', 'Écoute, ils font tous un bruit différent. Celui-là il fait « ding ». Celui-là aussi, mais plus gentil.'], ['moi', 'Et la petite boîte, là ?'], ['pistache', 'Quelle boîte ? Y a pas de boîte.'], ['moi', 'Elle vient d’éternuer.'], ['pistache', '…Reviens plus tard.']] },
  p2: {
    avant: [['pistache', 'Bon. Tu sais garder un secret ? Un vrai, pas un petit.'], ['pistache', 'Voilà. C’est Treize. C’est un Toupin. Il est tombé du nid le soir de la lune et depuis il tourne plus.'], ['moi', 'Pourquoi « Treize » ?'], ['pistache', 'Parce que j’en ai vu douze. Et après, lui.']],
    apres: [['pistache', 'Regarde, il se roule dedans ! Il a fait un demi-tour. Un DEMI-TOUR !'], ['moi', 'C’est un début.'], ['pistache', 'C’est la moitié d’un tour. C’est énorme.']],
  },
  p3: {
    avant: [['pistache', 'Il mange, il dort, il ricane un peu. Mais il tourne pas. J’ai demandé à Mamie, elle a dit « demande à ceux qui savent réparer ».']],
    chez: {
      perrine: [['perrine', 'Un Toupin qui ne tourne plus ? Montre. …Rien n’est décousu. Le rembourrage est bon.'], ['perrine', 'Ce n’est pas le fil, mon petit. C’est l’envie. Va voir Odette, elle s’y connaît en choses qui ne se voient pas.']],
      odette: [['odette', 'Pose-le sur ma main. Oh, comme il est léger.'], ['odette', 'Il n’est pas malade. Il écoute. Les Toupins tournent en rond autour d’un bruit qu’ils aiment. Il a perdu le sien.'], ['moi', 'Un bruit ? Quel bruit ?'], ['odette', 'Un grelot. Mais pas n’importe lequel. Celui de quelqu’un.']],
    },
    apres: [['moi', 'Il cherche un grelot. Celui de quelqu’un.'], ['pistache', '…'], ['pistache', 'J’en ai un que j’ai pas mis dans la collection.'], ['pistache', 'C’est celui de mon papa. Il l’avait sur son sac. Il est parti en mer avec un bateau de pêche quand j’étais petit petit.']],
  },
  p4: {
    avant: [['pistache', 'Si je l’attache à Treize, je l’aurai plus. Si je l’attache pas, il tournera plus jamais.'],
      { cle: 'treize', choix: [['Garde-le. Treize comprendra.', [['pistache', 'Il comprend rien, c’est un Toupin. C’est pour ça que je l’aime.'], ['pistache', 'Non. Je vais lui donner. Mais faut que la dame du bateau voie, d’abord.']]], ['Un grelot, c’est fait pour sonner.', [['pistache', 'C’est ce que disait papa. Tu l’as connu ?'], ['moi', 'Non. Mais je crois que je l’aurais bien aimé.']]]] }],
    chez: { rosalie: [['rosalie', 'Ce grelot… Je le connais. J’ai entendu le même au large, une nuit de brume, il y a six ans.'], ['rosalie', 'Un petit bateau à voile rouge. L’homme chantait faux, mais avec une conviction rare. Il cherchait un passage vers les îles.'], ['moi', 'Vous croyez qu’il y est encore ?'], ['rosalie', 'On ne chante pas aussi fort quand on compte se perdre. Dis au petit que j’ai une place pour lui à bord. Le jour où il y aura du vent.']] },
    apres: [['moi', 'Rosalie l’a entendu, une nuit, au large. Un bateau à voile rouge. Il chantait.'], ['pistache', 'Faux ?'], ['moi', 'Très.'], ['pistache', 'C’EST LUI !'], ['pistache', 'Regarde… Treize ! Il tourne ! Il tourne, il tourne, il… il est tombé. Il se relève ! IL TOURNE !']],
  },

  /* ---------- Les lettres sans timbre ---------- */
  z1: {
    avant: [['zelie', 'Dis donc, toi qui marches gratuitement. J’ai un paquet de lettres dans mon stock. Pas de timbre, pas de nom, juste « Pour celui qui pêche ».'], ['moi', 'Vous ne les avez pas lues ?'], ['zelie', 'Moi ? Jamais ! …L’écriture est très belle.']],
    apres: [['nenesse', 'Pour moi ? Personne ne m’écrit. Les poissons, à la rigueur, mais ils ne signent pas.'], ['nenesse', '« Je te vois, le soir, au bord de l’eau. Tu tiens ta ligne comme on tient une main. »'], ['nenesse', '…Il y a du vent, non ? J’ai quelque chose dans l’œil. Les deux.']],
  },
  z2: {
    avant: [['nenesse', 'Il faut que je réponde. Mais à qui ? D’où peut-on me voir pêcher, le soir ?'], ['moi', 'D’assez haut, je dirais.'], ['nenesse', 'Cherche pour moi. Moi, je n’ose pas lever les yeux.']],
    chez: {
      tilleul: [['tilleul', 'Voir la mare depuis le pré ? Avec mes yeux ? Je ne vois déjà pas la mare depuis la mare.']],
      odette: [['odette', 'Une encre violette ? C’est du jus d’orchis. Je n’en donne qu’à une personne, pour ses yeux fatigués.'], ['moi', 'À qui ?'], ['odette', 'À quelqu’un qui ne dort jamais. Je t’en ai déjà trop dit, et j’en suis ravie.']],
    },
    apres: [['zelie', 'Quelqu’un qui ne dort jamais, qui voit la mare de haut…'], ['zelie', 'Oh.'], ['zelie', 'Oh, OH ! Et moi qui lui vends des bougies depuis dix ans !']],
  },
  z3: {
    avant: [['zelie', 'Tiens, la réponse de Nénesse. Il a mis trois jours et quatre brouillons. Il y a une écaille dans l’enveloppe, je crois que c’est un compliment.'], ['zelie', 'Porte-la-lui. Et regarde bien sa tête, je veux tous les détails.']],
    apres: [['loupiote', 'Qu’est-ce que c’est que ce… Oh.'], ['loupiote', '« Chère lumière. Je n’ai jamais rien pris, dans cette mare. J’y retournais pour que tu me voies. »'], ['loupiote', 'Trente et un ans ! L’imbécile. Le magnifique imbécile.'],
      { choix: [['Vous allez lui répondre ?', [['loupiote', 'Lui répondre ? À mon âge ? …Où ai-je mis mon encre ?']]], ['Allez donc le voir.', [['loupiote', 'Descendre du phare ? En pleine journée ? Comme tout le monde ? …Donne-moi mon châle.']]]] }],
  },

  /* ---------- Le moulin qui chuchote ---------- */
  s2: { avant: [['gaspard', 'Tu as déjà fait du pain ? Pas acheté. Fait.'], ['moi', 'Je l’ai déjà mangé.'], ['gaspard', 'C’est la dernière étape. On va reprendre du début.']] },
  g2: {
    avant: [['gaspard', 'Approche. Plus près. Mon moulin parle.'], ['moi', 'Il dit quoi ?'], ['gaspard', '« Chhh ». Toutes les nuits. Je lui ai répondu « chhh » aussi. On n’avance pas.'], ['gaspard', 'Et ce matin, des Radichefs ont fait une ronde autour en criant des ordres. Occupe-t’en, je n’ai plus d’autorité sur mes légumes.']],
    apres: [['gaspard', 'Merci. L’un d’eux m’avait traité de « garniture ».'], ['moi', 'Et le moulin ?'], ['gaspard', 'Toujours « chhh ». Mais plus doucement. Comme si quelqu’un dormait.']],
  },
  g3: {
    avant: [['gaspard', 'J’ai compris ! C’est coincé dans les engrenages. Ça brille et ça s’excuse.'], ['gaspard', 'Il faudrait de quoi l’attirer dehors. Odette dit que ces petites bêtes-là raffolent de la menthe.']],
    apres: [['moi', 'Elle sort ! C’est une Lumiole. Toute petite.'], ['gaspard', 'Et tout ce temps, elle me demandait de faire moins de bruit.'], ['gaspard', 'Reste, va. Mais on fait un marché : tu éclaires, je mouds, et personne ne dit « chhh » avant neuf heures.']],
  },

  /* ---------- La fièvre d'ambre ---------- */
  s4: { avant: [['odette', 'Assieds-toi. Tire la langue. Non, rien de grave, c’est pour voir si tu obéis.']], apres: [['odette', 'Tu sais que Firmin en boit trois bols, en cachette ? Il dit que c’est pour les arbres.']] },
  o2: {
    avant: [['odette', 'J’ai quatre malades. Aucun n’a de fièvre, et tous ont chaud aux mains. Tous ont touché l’ambre.'], ['odette', 'Et la nuit, ils rêvent la même chose. Une grande pièce noire. Quelqu’un qui compte ses lumières, et il en manque toujours une.'], ['odette', 'L’orchis de lune calme les rêves. Il en pousse au Bois Moussu.']],
    apres: [['odette', 'Parfait. Une goutte sous l’oreiller, et la nuit redevient une nuit.'], ['moi', 'Et celui qui compte, dans le rêve ?'], ['odette', 'Lui, je ne sais pas encore où est son oreiller.']],
  },
  o3: {
    avant: [['odette', 'Un seul ne guérit pas : Firmin. Têtu comme une souche, et c’est lui qui les coupe.'], ['odette', 'Va lui parler. Et goûte ce qu’il cache dans sa gourde.']],
    chez: { firmin: [['firmin', 'Je ne suis pas malade.'], ['moi', 'Vous parlez à un arbre.'], ['firmin', 'C’est lui qui a commencé.'], ['firmin', '…Bon. J’ai gardé un éclat. Un petit. Il me rappelle la lune que je regardais avec ma fille. Je ne veux pas le rendre.'], { cle: 'firmin', choix: [['Gardez-le. Mais dormez.', [['firmin', 'Tu es plus malin que tu n’en as l’air. Je prendrai la potion. Dis à Odette qu’elle est trop amère, ça lui fera plaisir.']]], ['La vraie va revenir.', [['firmin', 'Tu me le promets ? …Alors je prendrai la potion. On ne fait pas attendre une lune.']]]] }] },
    apres: [['odette', 'Il l’a bue ? Et il a râlé ?'], ['moi', 'Beaucoup.'], ['odette', 'Alors il est sauvé.']],
  },

  /* ---------- Rancunes et racines ---------- */
  s5: { avant: [['firmin', 'Chut. Ils nous entendent.'], ['moi', 'Qui ça ?'], ['firmin', 'Les souches. Il y en a cinq qui se sont levées ce matin. Avant leur café.']] },
  f2: {
    avant: [['firmin', 'J’ai repensé à mon histoire d’excuses. Si on plante, il faut du bon terreau. De la mousse. Beaucoup.'], ['firmin', 'Et ce sont les Souchards qui la portent. Je sais. Je m’entends parler.']],
    apres: [['firmin', 'Elle est douce. Ça sent mon grand-père.'], ['moi', 'Il était bûcheron aussi ?'], ['firmin', 'Le premier. C’est lui qui leur a promis de replanter. Trois cents ans qu’on remet à demain.']],
  },
  f3: {
    avant: [['firmin', 'Il y a un vieux, au Bois Moussu. L’aîné. S’il dit oui, les autres suivront. Va voir comment c’est, là-bas, et rapporte-moi du bois tombé. TOMBÉ, hein. Pas de blague.']],
    apres: [['firmin', 'Alors ? C’était comment ?'], ['moi', 'Calme. J’ai eu l’impression qu’on me regardait. Pas méchamment.'], ['firmin', 'Avec ce bois, je vais faire un panneau. « Ici, on replante. » Et en dessous, plus petit : « Pardon pour le retard. »']],
  },

  /* ---------- La touche du siècle ---------- */
  s3: { avant: [['nenesse', 'Marche doucement. Respire moins. Pense à autre chose qu’à un poisson, ils le sentent.']], apres: [['nenesse', 'Tu as vu, l’eau est redevenue plate. On y voit le ciel. Avec le trou au milieu, là où il y avait la lune.']] },
  n2: {
    avant: [['nenesse', 'Je vais t’avouer. Je n’ai jamais rien pêché, ici. Jamais.'], ['moi', 'Mais vous venez tous les jours !'], ['nenesse', 'Justement. Si je réussis, je n’ai plus de raison de revenir. Mais ce soir, j’ai une invitée. Il me faudrait deux belles carpes. Tu ne diras rien ?']],
    apres: [['nenesse', 'Magnifiques. Je dirai que je les ai prises à la main.'], ['loupiote', 'Et moi, je ferai semblant de le croire.'], ['nenesse', '…Depuis quand es-tu derrière moi ?'], ['loupiote', 'Trente et un ans, à peu près.']],
  },

  /* ---------- Le fer et le fil ---------- */
  b1: {
    avant: [['perrine', 'Tu vas voir l’autre, à la forge ? Dis-lui que son rideau est prêt. Depuis huit ans.'], ['moi', 'Pourquoi ne pas lui dire vous-même ? Il est à quinze pas.'], ['perrine', 'Quatorze. J’ai compté.']],
    apres: [['basile', 'Mon rideau ? Elle a dit « mon rideau » ?'], ['basile', 'Je lui en avais demandé un rouge. Elle l’a fait bleu. J’ai dit « il est bleu ». C’est tout ! Elle ne m’a plus adressé la parole.'], ['basile', 'Il était très beau, en plus.']],
  },
  b2: {
    avant: [['basile', 'Je lui forgerais bien des ciseaux. Des vrais, qui chantent quand on coupe. Mais il me faut du bon cuivre, et je n’ose pas quitter la forge. Des fois qu’elle passe.']],
    apres: [['basile', 'Écoute ça. *cling* Tu entends la note ? C’est un sol. Elle fredonne toujours en sol.'], ['moi', 'Vous l’écoutez fredonner ?'], ['basile', 'Quatorze pas, ça s’entend très bien.']],
  },
  b3: {
    avant: [['basile', 'Tiens, les ciseaux. Dis-lui que… Dis-lui… Non, ne dis rien. Dis que le bleu, c’était mieux.']],
    apres: [['perrine', 'Il a gravé une petite aiguille sur la lame. Avec ses grosses mains.'], ['moi', 'Il dit que le bleu, c’était mieux.'], ['perrine', 'Huit ans ! Il lui a fallu huit ans !'], ['perrine', '…Tiens-moi ça, je vais poser un rideau.']],
  },

  /* ---------- L'élève de Tilleul ---------- */
  t1: {
    avant: [['tilleul', 'Bertille. Tu as dit Bertille ? Cheveux en bataille, parle avant de réfléchir, réfléchit avant de dormir ?'], ['moi', 'C’est exactement ça.'], ['tilleul', 'C’était mon élève. Je lui ai dit un jour : « Tu n’es pas prête. » Elle est partie le prouver. J’aurais dû dire : « J’ai peur pour toi. » C’est plus court, en plus.']],
    chez: { bertille: [['bertille', 'Tilleul ? Le vieux Tilleul ? Il est vivant ?'], ['moi', 'Il s’inquiète.'], ['bertille', 'Lui ? Il ne s’inquiète que de ses pieds !'], ['bertille', '…Il a dit qu’il avait peur pour moi ? Avec ces mots-là ?'], ['bertille', 'Donne-lui ça. C’est la première chose que j’ai trouvée, le premier jour. Un caillou. Il comprendra. Ou pas. C’est un caillou.']] },
    apres: [['tilleul', 'Un caillou.'], ['moi', 'Elle a dit que vous comprendriez.'], ['tilleul', 'La première leçon. « Ramasse un caillou, garde-le jusqu’à savoir pourquoi. » Elle l’a gardé onze ans.']],
  },
  t2: {
    avant: [['tilleul', 'Je ne peux plus marcher jusque là-bas. Mes genoux ont pris leur retraite avant moi. Mais je peux encore t’apprendre ce que je lui aurais montré.'], ['tilleul', 'Les Ventrillons, aux Falaises. Ils poussent. Alors on apprend à choisir où l’on tombe. C’est la dernière leçon : on tombe toujours. Il faut juste le décider un peu avant.']],
    apres: [['tilleul', 'Tu es tombé ?'], ['moi', 'Deux fois.'], ['tilleul', 'Et tu t’es relevé ?'], ['moi', 'Deux fois.'], ['tilleul', 'Le compte est bon. Tu diras à Bertille qu’elle a eu un excellent maître. Et moi, une excellente élève. Deux, maintenant.']],
  },

  /* ---------- L'horizon pas fini ---------- */
  s6: { avant: [['rosalie', 'Monte à bord ! Enfin, monte sur le ponton. Le bord est en réparation.']], apres: [['rosalie', 'Regarde l’horizon. Tu vois, là, ce petit bout qui manque ? Ce n’est pas une panne. C’est une île qui n’a pas encore décidé si elle existait.']] },
  r2: {
    avant: [['rosalie', 'Tu as vu le ciel ? La lune tire de nouveau sur la mer. J’ai senti le ponton respirer, ce matin.'], ['rosalie', 'Mais il me manque de quoi calfater la coque. De l’écorce de Souchard : ça flotte et ça boude, l’eau n’ose pas entrer.']],
    apres: [['rosalie', 'Elle est étanche ! J’ai versé un seau dedans, il a refusé de couler.'], ['moi', 'On part quand ?'], ['rosalie', 'Quand le vent aura fini de réfléchir. Prépare ton sac, dis au revoir comme il faut, et dors un peu. Les îles ne vont pas s’envoler.'], ['rosalie', '…Enfin, si, une. Mais on commencera par les autres.']],
  },

  /* ---------- La veillée ---------- */
  e1: {
    avant: [['bertille', 'Tu sais, le gros, en bas… Je suis redescendue. Il est réveillé. Il est assis dans un coin, tout éteint. Il ne mange plus rien.'], ['bertille', 'Les Taupinots se serrent contre lui. Ils n’étaient pas ses ouvriers. Ils lui tenaient compagnie.'], ['bertille', 'Basile pourrait lui faire une lampe. Une vraie, qui ne se mange pas. De l’ambre, du cuivre. Porte-lui ce qu’il faut.']],
    apres: [['basile', 'Une lampe pour la bête qui a mangé la lune ? Tu te moques de moi ?'], ['moi', 'Il a peur du noir.'], ['basile', '…'], ['basile', 'Moi aussi, j’en ai une, à côté du lit. Tu ne le répètes pas. Donne-moi ça.']],
  },
  e2: {
    avant: [['basile', 'Voilà. Le verre est épais, il peut la mordiller. Porte-la à Bertille, elle sait par où descendre sans se faire asseoir dessus.']],
    apres: [['bertille', 'Viens voir par la fente. Doucement.'], ['bertille', 'Il la tient à deux pattes. Il souffle dessus, pour vérifier qu’elle ne s’éteint pas. Elle ne s’éteint pas.'], ['moi', 'Il sourit ?'], ['bertille', 'Je crois. C’est difficile à dire, avec toutes ces dents.']],
  },
  e3: {
    avant: [['loupiote', 'Ce soir, on fait une veillée. Une vraie. J’ai de la place, un phare qui marche, et quelqu’un qui apporte le poisson.'], ['loupiote', 'Va inviter tout le monde. Et ne laisse pas Zélie vendre les chaises.']],
    chez: {
      pistache: [['pistache', 'Une veillée ? On se couche à quelle heure ?'], ['moi', 'Tard.'], ['pistache', 'TREIZE ! ON SE COUCHE TARD !']],
      gaspard: [['gaspard', 'J’apporte le pain. Et la Lumiole, si elle promet de ne pas dire « chhh » pendant les histoires.']],
      perrine: [['perrine', 'On viendra. Enfin, je viendrai. Et Basile viendra. En même temps. Par la même porte. Ne fais pas cette tête.']],
      tilleul: [['tilleul', 'Bertille y sera ? …Aide-moi à trouver mon autre botte.']],
    },
    apres: [['loupiote', 'Écoute-les. Pistache qui rit, Basile qui chante en sol, Tilleul qui raconte sa bataille pour la quatrième fois.'], ['loupiote', 'Tu sais ce que je me suis dit, la nuit où tout s’est éteint ? Que j’étais seule à veiller. Et j’avais tort depuis trente et un ans.'], ['moi', 'Vous voulez que je prenne le premier quart ?'], ['loupiote', 'Prends-le. Moi, je vais m’asseoir. Et si je m’endors, laisse-moi donc.']],
  },
}

/** Ce que les habitants disent quand ils n'ont rien à demander, selon ce qui s'est passé. Le plus récent d'abord. */
export const ECHOS: Record<string, [apres: string, ...textes: string[]][]> = {
  loupiote: [['e3', 'J’ai dormi neuf heures. NEUF. J’ai rêvé d’un poisson en cravate.', 'Le premier quart est à toi, ce soir. J’ai rendez-vous à la mare.'], ['m10', 'Tu vois cette lumière ? Elle est un peu à toi, maintenant.'], ['z3', 'Il paraît que j’ai rougi. C’est la lanterne. C’est forcément la lanterne.'], ['m6', 'La lune ne brille pas toute seule. Personne, d’ailleurs.'], ['m1', 'Tilleul a mauvais caractère et de bons conseils. Prends les conseils.']],
  tilleul: [['e3', 'Bertille m’a battu trois fois hier. J’en ai laissé passer une. Une seule.'], ['t1', 'J’ai posé son caillou sur la cheminée. Il fait très bien, là. C’est un excellent caillou.'], ['m3', 'Tu tiens mieux debout. C’est l’essentiel du métier.']],
  pistache: [['e3', 'Treize a tourné toute la nuit ! Après il a vomi. Mais content.'], ['p4', 'Quand le vent sera fini de réfléchir, je pars avec Rosalie. Treize sera le capitaine. Moi, le reste.'], ['p2', 'Chut. Il dort. Il ricane en dormant, c’est normal.'], ['s1', 'J’ai pas de boîte.']],
  zelie: [['z3', 'Je me lance dans le timbre. Avec ces deux-là, je vais faire fortune.'], ['z1', 'Je ne lis JAMAIS le courrier. Je le regarde longtemps, c’est différent.'], ['m1', 'Un Veilleur ! Il te faudra des bottes. Et une remise. Bon, des bottes.']],
  gaspard: [['g3', 'On ne s’entend plus moudre, ici. C’est merveilleux.', 'La Lumiole a appris à compter les sacs. Elle triche un peu.'], ['g2', '« Chhh ». Oui, oui, je chuchote.'], ['m4', 'Mes hérissons sont redevenus des hérissons. On s’est serré la patte. Une fois.']],
  nenesse: [['n2', 'J’ai une touche ! Non. J’ai mieux : j’ai quelqu’un à côté de moi.'], ['z1', 'Je relis la lettre entre deux bouchons. Le bouchon attendra.'], ['s3', 'Le silence, c’est comme le poisson : meilleur frais.']],
  odette: [['o3', 'Plus de rêves noirs au village. J’ai presque hâte qu’on me rapporte un rhume.'], ['o2', 'Celui qui compte ses lumières… Je crois qu’il a surtout besoin qu’on compte avec lui.'], ['p3', 'Comment va le petit rond ? Il a retrouvé son bruit ?']],
  firmin: [['f3', 'Il y a une pousse, derrière le panneau. Petite comme ça. Je lui dis bonjour tous les matins. Ne ris pas.'], ['o3', 'Trop amère, sa potion. Je n’en reprendrai pas avant demain.'], ['s5', 'La forêt me parle de nouveau. Des reproches, surtout. Mais elle me parle.']],
  basile: [['e2', 'Une lampe pour un monstre. Ma plus belle pièce. Je ne pourrai la montrer à personne.'], ['b3', 'Tu as vu mon rideau ? Il est BLEU. Quelle merveille.'], ['b1', 'Quatorze pas. Certains jours, ça fait loin.']],
  perrine: [['b3', 'Ces ciseaux chantent en sol. Il n’y a que lui pour avoir remarqué.'], ['p3', 'Dis au petit que je lui couds un sac pour son Toupin. Avec des trous. Il faut que ça ricane.'], ['m3', 'Tu le portes bien. Ne t’assieds pas dans l’herbe. Tu t’es assis dans l’herbe.']],
  bertille: [['e2', 'Il a donné un nom à sa lampe. Il l’appelle « Lune ». Évidemment.'], ['t1', 'Onze ans que je répète ce que je lui dirais. Et j’ai envoyé un caillou.'], ['m9', 'Ça fait drôle, ce silence. Je m’étais habituée au ronflement.']],
  rosalie: [['r2', 'Le vent réfléchit encore. Je le sens hésiter. C’est très encourageant.'], ['m10', 'Tu as vu la mer, cette nuit ? Elle brillait jusqu’au bout. Enfin, jusqu’au bout qui existe.'], ['p4', 'Dis au petit moussaillon que son hamac est prêt. Et un tout petit, à côté.']],
}
/** Ce qu'on a répondu un jour peut revenir dans la conversation. */
export const SOUVENIRS: [qui: string, cle: string, reponse: number, apres: string, texte: string][] = [
  ['loupiote', 'reveil', 1, 'm5', 'Tu es encore là, malgré le danger. C’est le pain, avoue.'],
  ['loupiote', 'reveil', 0, 'm5', 'Le premier jour, tu n’as même pas demandé si c’était dangereux. J’y repense souvent.'],
  ['loupiote', 'pardon', 2, 'm10', 'J’ai pris une sieste. Sur tes conseils. J’ai adoré ça, c’est affreux.'],
  ['bertille', 'avalelune', 1, 'm9', 'Ton idée de lampe, pour le gros… Je n’arrive pas à me la sortir de la tête.'],
  ['bertille', 'bertille', 1, 'm8', '« Vous avez essayé de frapper ? » J’en ris encore. Jaune, mais j’en ris.'],
  ['firmin', 'firmin', 1, 'm10', 'Tu avais promis qu’elle reviendrait. Je l’ai montrée à ma fille, dans une lettre. Je l’ai dessinée très mal.'],
  ['pistache', 'treize', 0, 'p4', 'T’avais dit de le garder, le grelot. Mais tu sais, il est toujours là. Il est juste sur Treize.'],
]

const Q = (id: string, serie: string, nom: string, de: string, rend: string, niveau: number, apres: string[], textes: [string, string, string], buts: Quete['buts'], xp: number, lunes: number, objets?: [string, number][], donne?: [string, number][]): Quete =>
  ({ id, serie, nom, de, rend, niveau, apres, debut: textes[0], pendant: textes[1], fin: textes[2], buts, gain: { xp, lunes, objets }, donne })

/** Les suites : chaque habitant a son histoire, en plusieurs chapitres. */
export const SUITES: Quete[] = [
  Q('p2', 'treize', 'Numéro Treize', 'pistache', 'pistache', 2, ['s1'], ['Faut lui faire un nid. Avec de la peluche, mais de la peluche trouvée par terre, hein. Et de la menthe, il adore l’odeur.', 'Il a encore éternué. C’est mignon mais c’est inquiétant.', 'Merci. T’es la première grande personne qui rigole pas.'], [{ t: 'donner', o: 'peluche', n: 4, a: 'pistache' }, { t: 'donner', o: 'menthe', n: 2, a: 'pistache' }], 40, 10, [['pain', 2]]),
  Q('p3', 'treize', 'Ceux qui savent réparer', 'pistache', 'pistache', 3, ['p2'], ['Tu peux demander à Perrine ? Elle répare tout ce qui est mou. Et à Odette, au Verger. Elle répare tout ce qui est triste.', 'Perrine est rue des Ateliers. Odette est au Verger, après les Ateliers.', 'Je l’ai gardé dans ma poche. Tout ce temps. Je voulais pas qu’il s’use.'], [{ t: 'parler', a: 'perrine' }, { t: 'parler', a: 'odette' }], 60, 15),
  Q('p4', 'treize', 'Le grelot de papa', 'pistache', 'pistache', 5, ['p3'], ['La capitaine, au Ponton, elle connaît tous les bateaux. Montre-lui le grelot. Et après tu me le ramènes. Tu me le ramènes, hein ?', 'Le Ponton est à l’est du Verger. Fais attention au grelot.', 'Tu crois qu’il l’entend, de là-bas ?'], [{ t: 'parler', a: 'rosalie' }], 110, 30, [['tisane', 4]]),

  Q('z1', 'lettres', 'Pour celui qui pêche', 'zelie', 'nenesse', 3, ['m3'], ['À mon avis, celui qui pêche, il n’y en a qu’un. Porte-lui la première, à la Mare, on verra bien s’il mord.', 'Nénesse est à la Mare aux Reflets, au sud du Pré.', 'C’est sûrement une erreur. Tu crois que c’est une erreur ? Ne me dis pas que c’est une erreur.'], [{ t: 'donner', o: 'lettre', n: 1, a: 'nenesse' }], 60, 20, undefined, [['lettre', 1]]),
  Q('z2', 'lettres', 'L’encre violette', 'nenesse', 'zelie', 4, ['z1'], ['Demande à Tilleul, il voit tout. Demande à Odette, elle sait tout. Et finis par Zélie, elle répète tout.', 'Tilleul est au Pré. Odette est au Verger.', 'Pas un mot à personne ! …Je le dis à qui, alors ?'], [{ t: 'parler', a: 'tilleul' }, { t: 'parler', a: 'odette' }], 80, 20, [['friture', 2]]),
  Q('z3', 'lettres', 'Chère lumière', 'zelie', 'loupiote', 5, ['z2'], ['Va, va, va ! Livraison gratuite, c’est ma tournée. Note la date, ça n’arrivera plus.', 'Elle est au pied du phare, comme toujours.', 'Tu n’as rien vu. Une gardienne de phare ne pleure pas, elle condense.'], [{ t: 'donner', o: 'reponse', n: 1, a: 'loupiote' }], 120, 30, [['elixir', 1]], [['reponse', 1]]),

  Q('g2', 'moulin', 'Une ronde de Radichefs', 'gaspard', 'gaspard', 4, ['s2', 'm4'], ['Trois, ça devrait suffire. Les autres comprendront. Ce sont des radis, mais ce sont des chefs.', 'Ils aiment donner des ordres. Coupe-leur la parole.', 'Le calme est revenu. Enfin, presque.'], [{ t: 'tuer', m: 'radichef', n: 3 }], 90, 25, [['pain', 4]]),
  Q('g3', 'moulin', 'Chhh', 'gaspard', 'gaspard', 5, ['g2'], ['Trois brins de menthe grelotte, bien frais. Et on parle tout bas.', '*tout bas* La menthe pousse au Pré, à la Mare et au Verger.', '*tout bas* Merci. …Pourquoi est-ce que je chuchote encore ?'], [{ t: 'donner', o: 'menthe', n: 3, a: 'gaspard' }], 110, 30, [['galette', 2]]),

  Q('o2', 'remedes', 'Le même rêve', 'odette', 'odette', 6, ['s4', 'm6'], ['Rapporte-m’en trois. Si tu n’as pas encore la main pour le cueillir, entraîne-toi sur la menthe : c’est le même geste, en moins poétique.', 'Le Bois Moussu est au nord du Pré.', 'Dors bien, toi aussi. Et si tu rêves d’une pièce noire, laisse la porte ouverte.'], [{ t: 'donner', o: 'orchis', n: 3, a: 'odette' }], 170, 40, [['elixir', 2]]),
  Q('o3', 'remedes', 'Têtu comme une souche', 'odette', 'odette', 7, ['o2'], ['Il est au Sentier des Pins, au nord du village. S’il te dit qu’il va très bien, c’est que c’est grave.', 'Firmin est au Sentier des Pins.', 'On soigne les gens comme on soigne les plantes. Un peu d’eau, un peu d’ombre, et on leur parle.'], [{ t: 'parler', a: 'firmin' }], 160, 35, [['tisane', 5]]),

  Q('f2', 'racines', 'Un bon terreau', 'firmin', 'firmin', 7, ['s5'], ['Cinq poignées de mousse. Et si l’un d’eux te demande pourquoi, dis-lui la vérité. Ils ont horreur des mensonges, ça leur fait des nœuds.', 'La mousse pousse sur les Souchards. Demande gentiment, puis cogne.', 'Demain, je creuse. Non. Aujourd’hui. On a dit « demain » assez longtemps.'], [{ t: 'donner', o: 'mousse', n: 5, a: 'firmin' }], 190, 40, [['galette', 2]]),
  Q('f3', 'racines', 'Pardon pour le retard', 'firmin', 'firmin', 8, ['f2'], ['Quatre bûches de pin feront l’affaire. Et prends ton temps, au Bois. Ils aiment les gens qui prennent leur temps.', 'Le Bois Moussu est à l’ouest d’ici.', 'Viens dans trente ans, tu verras. Enfin, viens avant aussi.'], [{ t: 'voir', carte: 'mousse', nom: 'le Bois Moussu' }, { t: 'donner', o: 'bois', n: 4, a: 'firmin' }], 230, 50, [['elixir', 2]]),

  Q('n2', 'mare', 'Un dîner au bord de l’eau', 'nenesse', 'nenesse', 6, ['s3', 'z3'], ['Des carpes lanternes. Elles éclairent la table, c’est très romantique. Enfin, il paraît.', 'Il faut un peu de métier pour les prendre. Commence par les ablettes.', 'Tu restes ? Non, ne reste pas. Merci. File.'], [{ t: 'donner', o: 'carpe', n: 2, a: 'nenesse' }], 170, 45, [['carpe_roti', 1]]),

  Q('b1', 'enclume', 'Quatorze pas', 'perrine', 'basile', 3, ['m3'], ['Dis-lui aussi que je ne suis pas fâchée. Dis-le-lui d’un ton fâché.', 'C’est le grand, à la forge, en face. Tu ne peux pas le rater, il fait semblant de ne pas regarder.', 'Tu crois qu’elle l’a encore ? Le bleu ?'], [{ t: 'parler', a: 'basile' }], 45, 10),
  Q('b2', 'enclume', 'Des ciseaux qui chantent', 'basile', 'basile', 4, ['b1'], ['Quatre morceaux de minerai, de la Carrière ou des Falaises. Et si elle demande ce que je fabrique, dis que c’est une pelle.', 'Le cuivre se mine à la Carrière, au nord des Ateliers. C’est un coin rude : cours, au besoin.', 'Ils sont finis. Je les ai refaits quatre fois. Ne lui dis pas.'], [{ t: 'donner', o: 'cuivre', n: 4, a: 'basile' }], 100, 25, [['pain', 4]]),
  Q('b3', 'enclume', 'Le bleu, c’était mieux', 'basile', 'perrine', 4, ['b2'], ['Va, avant que je les refonde.', 'Quatorze pas, tout droit.', 'Quinze pas, finalement. J’ai fait un détour pour me recoiffer.'], [{ t: 'donner', o: 'ciseaux', n: 1, a: 'perrine' }], 80, 30, [['peluche', 5]], [['ciseaux', 1]]),

  Q('t1', 'eleve', 'La première leçon', 'tilleul', 'tilleul', 8, ['m8'], ['Va lui dire. Tourne-le comme tu veux, mais garde le mot « peur ». C’est celui qui compte.', 'Bertille est aux Éboulis, devant la gueule de pierre.', 'Assieds-toi un instant. Regarde ce caillou avec moi.'], [{ t: 'parler', a: 'bertille' }], 230, 40),
  Q('t2', 'eleve', 'Choisir où l’on tombe', 'tilleul', 'tilleul', 9, ['t1'], ['Trois Ventrillons, aux Falaises du Levant. Garde un rocher dans ton dos, et le sourire si tu peux.', 'Ils repoussent. Sers-t’en.', 'C’était la dernière leçon. Il y en aura d’autres.'], [{ t: 'tuer', m: 'ventrillon', n: 3 }], 330, 60, [['elixir', 3]]),

  Q('r2', 'vent', 'Une coque qui boude', 'rosalie', 'rosalie', 10, ['s6', 'm10'], ['Six belles écorces. Les plus ridées. Ce sont les plus têtues, et j’ai besoin d’un bateau têtu.', 'Les Souchards en perdent, au Bois Moussu et au Sentier des Pins.', 'Elle est prête. Je l’ai appelée la *Peut-Être*.'], [{ t: 'donner', o: 'ecorce', n: 6, a: 'rosalie' }], 400, 80, [['carpe_roti', 2]]),

  Q('e1', 'veillee', 'Quelqu’un a peur du noir', 'bertille', 'basile', 10, ['m10'], ['Deux ambres bruts et trois cuivres. Dis à Basile que c’est pour quelqu’un de grand.', 'La forge est rue des Ateliers.', 'Reviens tout de suite. Je m’y mets. Je ne dors pas de toute façon, elle chante.'], [{ t: 'donner', o: 'ambre_brut', n: 2, a: 'basile' }, { t: 'donner', o: 'cuivre', n: 3, a: 'basile' }], 350, 60),
  Q('e2', 'veillee', 'Une lampe pour le Terrier', 'basile', 'bertille', 10, ['e1'], ['Et dis-lui d’en prendre soin. À la bête, pas à Bertille.', 'Bertille t’attend aux Éboulis.', 'On a cassé un monstre et on a gagné un voisin. Drôle de métier, le tien.'], [{ t: 'donner', o: 'lampe', n: 1, a: 'bertille' }], 350, 80, [['elixir', 3]], [['lampe', 1]]),
  Q('e3', 'veillee', 'La veillée', 'loupiote', 'loupiote', 10, ['e2'], ['Pistache, Gaspard, Perrine et Tilleul. Les autres suivront, l’odeur du pain fera le reste.', 'Pistache est sur la place. Perrine aux Ateliers, Tilleul au Pré, Gaspard aux Champs.', 'Bonne nuit, Veilleur.'], [{ t: 'parler', a: 'pistache' }, { t: 'parler', a: 'gaspard' }, { t: 'parler', a: 'perrine' }, { t: 'parler', a: 'tilleul' }], 500, 150, [['carpe_roti', 3], ['galette', 5]]),
]
/** Ce qu'on entend en passant. Quelques mots, jamais une consigne. */
export const MURMURES: Record<string, string[]> = {
  loupiote: ['Trente et un ans…', 'Encore une nuit sans elle.'], zelie: ['Je rachète l’ambre. Discrètement.', 'Tout se vend. Surtout maintenant.'], pistache: ['Papa rentrera avec la marée.', 'J’ai pas peur du noir. J’ai pas peur.'],
  tilleul: ['Gauche, droite… l’autre gauche.', 'Mes pauvres genoux.'], basile: ['*cling* Un sol.', 'Chaud devant !'], perrine: ['Un point, deux points…', 'Quatorze pas.'], gaspard: ['Le vent tourne. Enfin.', 'Chhh toi-même.'],
  nenesse: ['Là ! …Non.', 'Chut.'], odette: ['Toi, tu as besoin d’eau.', 'Pousse, pousse…'], firmin: ['Pardon, monsieur le pin.', 'Demain, je replante.'], bertille: ['Y a quelqu’un ?', '« Y a personne. » Bien sûr.'], rosalie: ['Allez, souffle un peu !', 'Cap sur… quelque part.'],
}
