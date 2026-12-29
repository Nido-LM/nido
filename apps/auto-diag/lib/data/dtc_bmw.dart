// Codes défaut propres à BMW et Mini, en français.
//
// Une BMW ou une Mini donne deux sortes de codes : des codes P ou U (dont
// certains, P1xxx, P3xxx et U1xxx, n'ont de sens que chez BMW) et des numéros
// internes à 6 caractères. Sources publiques, traduites et reformulées :
// - liste des codes OBD BMW 2012 (ricksfreeautorepairadvice.com) : calculateurs
//   moteur MEVD17, la famille de celui des Mini essence de 2014 et après ;
// - codes P des Mini de 2e génération (minimania.com) ;
// - bulletins techniques Mini F54 à F60 publiés par la NHTSA (static.nhtsa.gov),
//   qui confirment plusieurs numéros sur ces Mini.
// La base complète de BMW n'est pas publique : elle n'est pas reprise ici.
//
// Format : « @nom avec article|intitulé|pièces » choisit la pièce ; puis une
// ligne par défaut : numéro, codes P ou U, et un type (+ - o x h l f n) ou
// « intitulé|phrase ». « . » : pas de numéro connu, ou pas de code P.

import 'dtc_model.dart';

const _kinds = <String, (String, String)>{
  '+': ('Court-circuit au plus', '{N} est en court-circuit avec le plus de la batterie : fil abîmé, connecteur ou pièce en panne.'),
  '-': ('Court-circuit à la masse', '{N} est en court-circuit avec la masse : fil abîmé, connecteur ou pièce en panne.'),
  'o': ('Circuit ouvert', 'Fil coupé ou connecteur débranché sur {n}.'),
  'x': ('Signal incohérent', '{N} donne une valeur qui ne colle pas avec les autres mesures.'),
  'h': ('Valeur trop haute', '{N} indique une valeur trop haute par rapport à ce qui est attendu.'),
  'l': ('Valeur trop basse', '{N} indique une valeur trop basse par rapport à ce qui est attendu.'),
  'f': ('Signal figé', '{N} envoie une valeur qui ne bouge plus.'),
  'n': ('Aucun signal', '{N} n\'envoie plus aucun signal.'),
};

const _table = '''
@le papillon des gaz|Papillon des gaz|Boîtier papillon;Connecteur du boîtier papillon
100001 P1638 Bloqué un court instant|Le papillon des gaz s'est bloqué un court instant, puis s'est libéré.
100101 P1639 Bloqué en permanence|Le papillon des gaz est bloqué : le moteur manque de puissance.
100201 P11AA Mouvement trop lent|Le papillon des gaz bouge trop lentement : il est souvent encrassé.
100210 P1637 Écart de position|Le papillon des gaz n'est pas à la position demandée.
101401 P1632 Apprentissage : conditions non remplies|Le papillon n'a pas pu réapprendre ses positions : conditions non remplies.
101402 P1633 Apprentissage : position de secours non apprise|Le papillon n'a pas pu réapprendre sa position de secours.
101408 P16BC Premier apprentissage : butée basse non apprise|Le papillon n'a pas pu apprendre sa position fermée.
101410 P16E6 Apprentissage interrompu, tension trop basse|La batterie était trop faible pour que le papillon réapprenne ses positions.
107A50 P169F Mode secours|Le papillon est en mode secours : la puissance est limitée.
107A70 P2103 Commande en court-circuit|La commande du papillon est en court-circuit.
107A71 P2118 Commande : surchauffe ou courant trop fort|La commande du papillon chauffe ou consomme trop : papillon qui force ou pièce en panne.
107A72 P061F Commande : défaut interne du calculateur|Le calculateur moteur ne communique plus avec sa commande de papillon.
107A73 P2100 Commande : circuit ouvert|Fil coupé ou connecteur débranché sur la commande du papillon.
107A80 P1634 Test du ressort de fermeture interrompu|Le test du ressort de fermeture du papillon n'a pas pu finir.
107A81 P1631 Ressort de fermeture en défaut|Le ressort qui referme le papillon ne le ramène pas correctement.
107A90 P1629 Test du ressort d'ouverture interrompu|Le test du ressort d'ouverture du papillon n'a pas pu finir.
107A91 P1628 Ressort d'ouverture en défaut|Le ressort qui remet le papillon en position de secours ne fonctionne pas correctement.
107AE0 P1644 Réapprentissage : butée basse non apprise|Le papillon n'a pas pu réapprendre sa position fermée.
107AF0 P1643 Réglage de l'amplificateur impossible|Le calculateur n'arrive pas à régler la mesure de position du papillon.
@le capteur de position 1 du papillon|Capteur de position 1 du papillon|Boîtier papillon;Connecteur du boîtier papillon
100C08 P1141 x
101001 P0123 +
101002 P0122 -
107A22 P0121 x
@le capteur de position 2 du papillon|Capteur de position 2 du papillon|Boîtier papillon;Connecteur du boîtier papillon
100E08 P1162 x
101201 P0223 +
101202 P0222 -
107A30 P0223 +
107A31 P0222 -
107A32 P0221 x
@la position du papillon|Position du papillon|Boîtier papillon;Prise d'air à l'admission;Capteur de pression d'admission
100A02 P110D Deux capteurs en défaut|Les deux capteurs de position du papillon sont en défaut en même temps.
107A40 P110D Capteur 1 ou 2 en défaut|Un des deux capteurs de position du papillon ne fonctionne pas correctement.
101C08 P115F Capteurs non synchronisés|Les deux capteurs de position du papillon ne sont pas d'accord entre eux.
101F01 P112F Pression d'admission trop haute pour l'ouverture|La pression dans l'admission est trop haute pour l'ouverture du papillon : souvent une prise d'air.
101F02 P112E Pression d'admission trop basse pour l'ouverture|La pression dans l'admission est trop basse pour l'ouverture du papillon : admission bouchée ou capteur en défaut.
. P1497 Prise d'air après le papillon|De l'air non mesuré entre après le papillon : durite ou joint d'admission qui fuit.
@le débitmètre d'air|Débitmètre d'air|Débitmètre d'air;Prise d'air à l'admission;Filtre à air
102001 P00BD,P115D h
102002 P00BC,P115C l
102010 P115D h
102011 P115C l
102610 P0103 Signal instable, fréquence trop basse|Le débitmètre d'air envoie un signal instable : souvent un faux contact.
102611 P0102 Signal instable, fréquence trop haute|Le débitmètre d'air envoie un signal instable : souvent un faux contact.
102612 P0100 Court-circuit ou circuit ouvert|Le débitmètre d'air ne donne plus de signal correct : fil, connecteur ou capteur.
102801 P0102 l
102A01 P0100 Défaut électrique|Le débitmètre d'air a un défaut électrique.
102A02 P0103 h
. P115A Maximum dépassé|Le débitmètre d'air mesure plus d'air que le maximum possible.
. P115B Sous le minimum|Le débitmètre d'air mesure moins d'air que le minimum possible.
. P116F Défaut électrique|Le débitmètre d'air a un défaut électrique.
. P111A Trop d'air mesuré par rapport à la sonde lambda|Le débitmètre d'air et la sonde lambda ne sont pas d'accord : air mesuré trop élevé.
. P111B Pas assez d'air mesuré par rapport à la sonde lambda|Le débitmètre d'air et la sonde lambda ne sont pas d'accord : air mesuré trop faible.
. P323D Correction en limite|La correction de la mesure d'air est arrivée à sa limite.
@la pédale d'accélérateur, capteur 1|Capteur 1 de la pédale d'accélérateur|Pédale d'accélérateur;Connecteur de la pédale
103001 P2123 +
103002 P2122 Court-circuit à la masse ou circuit ouvert|Le capteur 1 de la pédale d'accélérateur ne donne plus de signal : fil, connecteur ou pédale.
@la pédale d'accélérateur, capteur 2|Capteur 2 de la pédale d'accélérateur|Pédale d'accélérateur;Connecteur de la pédale
103101 P2128 +
103102 P2127 Court-circuit à la masse ou circuit ouvert|Le capteur 2 de la pédale d'accélérateur ne donne plus de signal : fil, connecteur ou pédale.
@la pédale d'accélérateur|Pédale d'accélérateur|Pédale d'accélérateur;Connecteur de la pédale
103308 P2138 Capteurs non synchronisés|Les deux capteurs de la pédale d'accélérateur ne sont pas d'accord entre eux.
10351C P11C8 Plusieurs défauts|La pédale d'accélérateur a plusieurs défauts à la fois.
@le capteur de pression d'admission|Capteur de pression d'admission|Capteur de pression d'admission;Prise d'air à l'admission
104301 P1250,P12A5 h
104302 P1255,P12A4 l
104401 P0108,P119A +
104402 P0107,P119B -
104610 P1250 h
104611 P1255 l
104A40 P119A +
. P129D Maximum incohérent|Le capteur de pression d'admission donne un maximum impossible.
. P129E Minimum incohérent|Le capteur de pression d'admission donne un minimum impossible.
@le capteur de pression atmosphérique|Capteur de pression atmosphérique|Calculateur moteur (capteur intégré)
105001 P2229 +
105002 P2228 -
105101 P11CB h
105102 P0129 l
105201 P12B9 h
105202 P12B8 l
105A30 P2227 x
105A40 P11CB h
105A41 P0129 l
105A42 P1247,P323C x
105A43 P1247,P323C x
. P321E h
. P321F l
. P322A x
@la sonde de température d'air d'admission|Température d'air d'admission|Sonde de température d'air;Connecteur de sonde
108001 P0113 +
108002 P0112 -
108010 P0111 x
10BA42 P10C9 h
10BA43 P105D l
10BA48 P0127 h
10BA49 P11C9 l
. P111E x
@la sonde de température d'air de suralimentation|Température d'air de suralimentation|Sonde de température d'air de suralimentation;Échangeur d'air;Connecteur de sonde
108A01 P007D +
108A02 P007C -
108A10 P007B x
108C01 P10B0 h
108C08 P10B8 f
10BA4A P10D0 h
10BA4B P10D1 l
10BA4F P10D2,P10B0 h
10C001 P007B x
10C004 P10D0 h
10C005 P10B4 Montée trop rapide|La température de l'air après le turbo monte trop vite.
@la sonde de température du liquide de refroidissement|Température du liquide de refroidissement|Sonde de température d'eau;Thermostat;Niveau de liquide de refroidissement
109001 P0118 +
109002 P0117 -
109208 P112B,P316B l
109308 P0116,P3198 Variation trop rapide|La température du liquide de refroidissement varie trop vite : sonde, connecteur ou manque de liquide.
10AA20 P10D5 h
10AA21 P10D4 l
10AA40 P0115 n
10AA50 P112A h
10AA51 P112B l
10AA52 P0116,P3199 x
@le thermostat piloté|Thermostat piloté|Thermostat;Connecteur du thermostat
1D2008 P0128 Bloqué ouvert|Le thermostat reste ouvert : le moteur chauffe mal et consomme plus.
1D2401 P0599 +
1D2402 P0598 -
1D2404 P0597 o
@la sonde de température extérieure|Température extérieure|Sonde de température extérieure
10B101 P0073 +
10B102 P0072 -
10B104 P110F Valeur reçue incorrecte|Le moteur reçoit une température extérieure incorrecte du tableau de bord.
10BA20 P0073 h
10BA21 P0072 l
10BA22 P110F Valeur reçue incorrecte|Le moteur reçoit une température extérieure incorrecte du tableau de bord.
10BA40 P0071,P10EA h
10BA41 P0071,P10EB l
@la richesse du mélange|Réglage du mélange|Prise d'air à l'admission;Sonde lambda amont;Débitmètre d'air;Injecteurs;Électrovanne de purge du réservoir
118001 P0171,P2177 Mélange trop pauvre|Le moteur reçoit trop d'air ou pas assez de carburant. Causes fréquentes : prise d'air ou électrovanne de purge.
118002 P0172,P2178 Mélange trop riche|Le moteur reçoit trop de carburant. Possible aussi après beaucoup de petits trajets par grand froid.
118401 P0171,P306D Mélange trop pauvre, écart important|Le moteur reçoit nettement trop d'air ou pas assez de carburant.
118402 P0172,P306E Mélange trop riche, écart important|Le moteur reçoit nettement trop de carburant.
118601 P2097 Correction après catalyseur trop riche|La sonde après le catalyseur voit un mélange trop riche.
118602 P2096 Correction après catalyseur trop pauvre|La sonde après le catalyseur voit un mélange trop pauvre.
118C02 P119D Injecteurs vieillissants, correction trop forte|Le calculateur compense trop l'usure des injecteurs.
118E01 P2187 Trop pauvre au ralenti|Au ralenti, le moteur reçoit trop d'air : cherche une prise d'air.
118E02 P2188 Trop riche au ralenti|Au ralenti, le moteur reçoit trop de carburant.
118F20 P2177 Trop pauvre à mi-régime|En roulant, le moteur manque de carburant ou reçoit trop d'air.
118F21 P2178 Trop riche à mi-régime|En roulant, le moteur reçoit trop de carburant.
. P3337 Consigne de richesse incohérente|Le calculateur trouve que la richesse demandée n'est pas logique.
@le capteur de pression de rampe|Capteur de pression de rampe d'injection|Capteur de pression de rampe;Pompe haute pression;Connecteur du capteur
119001 P0193 +
119002 P0192 -
119301 P10CE h
119302 P10CF l
119304 P0088 h
119308 P0087 l
119404 P10D9 f
@le capteur de basse pression de carburant|Capteur de basse pression de carburant|Capteur de basse pression;Pompe à carburant
119201 P2542 +
119202 P2541 -
@l'alimentation en carburant|Pression de carburant|Pompe haute pression;Pompe à carburant du réservoir;Capteur de pression de rampe;Filtre à carburant
110001 P306F Injection coupée, pression trop basse|La pression de carburant est tombée trop bas : le calculateur a coupé l'injection.
11A001 P0088,P302A Haute pression trop haute|La pression dans la rampe d'injection dépasse le maximum.
11A002 P0087,P302C Haute pression trop basse|La pression dans la rampe d'injection est trop basse. Si le code 160001 ou 160020 est aussi présent, commence par le capteur de vilebrequin.
11A201 P008B Basse pression trop haute|La pression entre le réservoir et la pompe haute pression est trop haute.
11A204 P008A Basse pression trop basse|La pression entre le réservoir et la pompe haute pression est trop basse : pompe du réservoir ou filtre.
11AA01 P306A Pression trop haute, mode basse pression|La pression de carburant est trop haute : le moteur roule en mode secours.
11AA02 P306B Pression trop haute, injection coupée|La pression de carburant est trop haute : le calculateur a coupé l'injection.
11AA04 P306C Pression trop haute un court instant|La pression de carburant a dépassé le maximum un court instant : le régime est limité.
11AC01 P15DE Trop haute au démarrage à froid|La pression de carburant est trop haute au démarrage à froid.
11AC02 P15DF Trop basse au démarrage à froid|La pression de carburant est trop basse au démarrage à froid.
11AD10 P306F Injection coupée, pression trop basse|La pression de carburant est tombée trop bas : le calculateur a coupé l'injection.
11AE01 P306D Correction de mélange au maximum|Le calculateur ajoute le maximum de carburant : alimentation trop faible ou prise d'air.
11AE02 P306E Correction de mélange au minimum|Le calculateur retire le maximum de carburant : mélange trop riche.
. P3007 Haute pression : maximum dépassé|La pression dans la rampe d'injection dépasse le maximum.
. P3091 Haute pression : sous le minimum|La pression dans la rampe d'injection est sous le minimum.
. P1216 Pompe à carburant en mode secours|La pompe à carburant fonctionne en mode secours.
. P213F Pompe à carburant coupée|La pompe à carburant a été coupée par sécurité, par exemple après un choc.
. P323E Surveillance du capteur de pression|Le contrôle du capteur de pression de carburant a échoué.
@la vanne de réglage de la haute pression|Vanne de réglage de la haute pression|Pompe haute pression;Connecteur de la vanne
11C401 P0004 +
11C402 P0003 -
11C404 P0001 o
@la commande des injecteurs|Commande des injecteurs|Calculateur moteur;Faisceau des injecteurs
111110 P16A5 Défaut interne|Le calculateur moteur ne communique plus avec sa commande des injecteurs.
111111 P16A5 Défaut interne|Le calculateur moteur ne communique plus avec sa commande des injecteurs.
111112 P16A5 Défaut interne|Le calculateur moteur reçoit une réponse incohérente de sa commande des injecteurs.
111113 P16A5 Défaut interne|Le calculateur moteur reçoit une réponse incohérente de sa commande des injecteurs.
111114 P16A5 Défaut interne|Le signal vers la commande des injecteurs est en erreur.
111115 P16A5 Défaut interne|Le signal vers la commande des injecteurs est en erreur.
. P301E Injecteur 1 ou 3 bloqué ouvert|L'injecteur du cylindre 1 ou 3 reste ouvert : trop de carburant.
. P301F Injecteur 2 ou 4 bloqué ouvert|L'injecteur du cylindre 2 ou 4 reste ouvert : trop de carburant.
@la pression de suralimentation|Pression de suralimentation (turbo)|Durites et colliers d'admission;Échangeur d'air;Soupape de décharge (wastegate);Turbo
120208 P0234 Pression trop haute|Le turbo souffle trop : la soupape de décharge ne s'ouvre pas assez.
120308 P0299 Pression trop basse|Le turbo ne souffle pas assez : cherche d'abord une durite percée ou débranchée.
120408 P1260 Suralimentation coupée|Le calculateur a coupé le turbo pour protéger le moteur : regarde les autres codes.
. P1296 Pression trop haute|Le turbo souffle trop par rapport à la demande.
. P1297 Pression trop basse|Le turbo ne souffle pas assez par rapport à la demande.
. P2885 Écart de régulation|La pression du turbo n'est pas celle demandée.
@le capteur de pression de suralimentation|Capteur de pression de suralimentation|Capteur de pression de suralimentation;Durites d'admission
121001 P0238 +
121002 P0237 -
121201 P12A9 h
121202 P12A8 l
121521 P0236 Plusieurs défauts|Le capteur de pression du turbo a plusieurs défauts à la fois.
121530 P0234,P12A0 h
121531 P0299,P12A1 l
121532 P10F2,P12DA Trop haute moteur arrêté|Moteur arrêté, le capteur devrait indiquer la pression de l'air extérieur : il indique plus.
121533 P10F3,P12DB Trop basse moteur arrêté|Moteur arrêté, le capteur devrait indiquer la pression de l'air extérieur : il indique moins.
121601 P0234,P12A9 h
121602 P0299,P12A8 l
. P12A2 Maximum incohérent|Le capteur de pression du turbo donne un maximum impossible.
. P12A3 Minimum incohérent|Le capteur de pression du turbo donne un minimum impossible.
@la soupape de recirculation du turbo|Soupape de recirculation du turbo|Soupape de recirculation (dump valve);Connecteur de la soupape
122001 P0035 +
122002 P0034 -
122004 P0033 o
@la soupape de décharge du turbo|Soupape de décharge (wastegate)|Commande de wastegate;Connecteur de la commande;Turbo
123001 P0246 +
123002 P0245 -
123004 P0243 o
@la sonde lambda avant|Sonde lambda avant le catalyseur|Sonde lambda amont;Connecteur de sonde;Joint d'échappement
128101 P2195 Signal bloqué pauvre|La sonde lambda avant reste bloquée sur « trop pauvre » : sonde ou fuite d'échappement.
128301 P2196 Signal bloqué riche|La sonde lambda avant reste bloquée sur « trop riche ».
128501 P2297 Hors plage en décélération|La sonde lambda avant donne une valeur anormale quand on lève le pied.
128901 P0133 Réponse trop lente|La sonde lambda avant réagit trop lentement : elle est probablement usée.
128B01 P2414 Sonde mal montée|La sonde lambda avant mesure de l'air : elle est démontée, mal serrée ou l'échappement fuit.
128E01 P2243 Fil de mesure coupé|Un fil de la sonde lambda avant est coupé.
128E08 P2626 Fil de compensation coupé|Un fil de la sonde lambda avant est coupé.
129001 P0132 +
129002 P0131 -
129201 P3024 Défaut interne du calculateur|Le calculateur n'arrive pas à démarrer la mesure de la sonde lambda avant.
129202 P3022 Défaut interne du calculateur|Le calculateur ne communique plus avec son circuit de sonde lambda.
129A20 P3012 Correction trop forte|La correction de la sonde lambda avant est trop forte.
129A21 P3014 Tension trop basse|Le circuit de la sonde lambda avant n'a pas assez de tension.
12BD20 P3026 Température non atteinte|La sonde lambda avant n'atteint pas sa température : chauffage de sonde ou fils.
12BD21 P0135 Sonde jamais prête|La sonde lambda avant ne devient pas prête : chauffage de sonde en défaut.
12BD22 P3016 Résistance trop haute|Le circuit de la sonde lambda avant a une résistance trop haute : connecteur ou sonde.
12BD50 P3018 Fil de pompage coupé|Un fil de la sonde lambda avant est coupé.
12BD51 P3020 Fil de pompage coupé|Un fil de la sonde lambda avant est coupé : tension trop basse en décélération.
12BD52 P2237 Fil de pompage coupé|Un fil de la sonde lambda avant est coupé.
12BD60 P2251 Masse virtuelle coupée|Un fil de la sonde lambda avant est coupé.
12BD70 P0130 x
12BD90 P2097 Mélange trop riche après catalyseur|Les deux sondes lambda ne sont pas d'accord : mélange trop riche après le catalyseur.
12BD91 P2096 Mélange trop pauvre après catalyseur|Les deux sondes lambda ne sont pas d'accord : mélange trop pauvre après le catalyseur.
12BD92 P2195 Signal bloqué pauvre|La sonde lambda avant reste bloquée sur « trop pauvre ».
12BD93 P2196 Signal bloqué riche|La sonde lambda avant reste bloquée sur « trop riche ».
@la sonde lambda arrière|Sonde lambda après le catalyseur|Sonde lambda aval;Connecteur de sonde
12A101 P2271 Signal bloqué riche|La sonde lambda arrière reste bloquée sur « trop riche ».
12A102 P2270 Signal bloqué pauvre|La sonde lambda arrière reste bloquée sur « trop pauvre ».
12A308 P013A Réponse trop lente|La sonde lambda arrière réagit trop lentement.
12A701 P0138 +
12A902 P0137 -
12AB04 P0136 o
12AF08 P013E Réponse tardive en décélération|La sonde lambda arrière réagit trop tard quand on lève le pied.
12BD33 P0139 Sonde vieillissante|La sonde lambda arrière est usée : son signal ne descend plus assez.
12BD40 P0138 +
12BD41 P0137 Court-circuit interne ou sonde polluée|La sonde lambda arrière est en court-circuit interne ou encrassée.
12BD43 P0136 o
@le chauffage de la sonde lambda avant|Chauffage de la sonde lambda avant|Sonde lambda amont;Fusible du chauffage de sonde
12B101 P0032 +
12B102 P0031 -
12B104 P0030 o
12B505 P102A Défaut de chauffage|Le chauffage de la sonde lambda avant ne fonctionne pas.
@le chauffage de la sonde lambda arrière|Chauffage de la sonde lambda arrière|Sonde lambda aval;Fusible du chauffage de sonde
12B301 P0038 +
12B302 P0037 -
12B304 P0036 o
12B701 P0141 Résistance trop haute|Le chauffage de la sonde lambda arrière chauffe mal.
@l'électrovanne VANOS d'admission|VANOS admission (calage variable)|Électrovanne VANOS admission;Huile moteur (niveau et qualité);Déphaseur d'arbre à cames
130001 P2089 +
130002 P2088 -
130004 P0010 o
130104 P13C0 Arbre à cames bloqué|Le calage de l'arbre à cames d'admission ne bouge plus.
130108 P0012 Position non atteinte|L'arbre à cames d'admission n'atteint pas la position demandée : souvent l'huile ou l'électrovanne.
131501 P052B Non réglable au démarrage à froid|Le calage d'admission ne se règle pas au démarrage à froid.
132508 P1323 Pas en position de verrouillage au démarrage|Le calage d'admission n'était pas à sa position de repos au démarrage.
@l'électrovanne VANOS d'échappement|VANOS échappement (calage variable)|Électrovanne VANOS échappement;Huile moteur (niveau et qualité);Déphaseur d'arbre à cames
130201 P2091 +
130202 P2090 -
130204 P0013 o
130304 P13C9 Arbre à cames bloqué|Le calage de l'arbre à cames d'échappement ne bouge plus.
130308 P0015 Position non atteinte|L'arbre à cames d'échappement n'atteint pas la position demandée : souvent l'huile ou l'électrovanne.
131401 P054B Non réglable au démarrage à froid|Le calage d'échappement ne se règle pas au démarrage à froid.
132408 P1325 Pas en position de verrouillage au démarrage|Le calage d'échappement n'était pas à sa position de repos au démarrage.
@les arbres à cames|Position des arbres à cames|Capteur d'arbre à cames;Chaîne de distribution;Déphaseur d'arbre à cames
130E11 P0341 Capteur d'admission : signal incohérent|Le capteur de l'arbre à cames d'admission donne un signal incohérent.
130E20 P1338 Admission : décalage hors tolérance|L'arbre à cames d'admission est décalé par rapport au vilebrequin. Fais contrôler la chaîne de distribution avant de rouler beaucoup.
130F11 P0366 Capteur d'échappement : signal incohérent|Le capteur de l'arbre à cames d'échappement donne un signal incohérent.
130F20 P1339 Échappement : décalage hors tolérance|L'arbre à cames d'échappement est décalé par rapport au vilebrequin. Fais contrôler la chaîne de distribution avant de rouler beaucoup.
. P13CA Échappement : défaut mécanique|L'arbre à cames d'échappement a un défaut mécanique.
. P13CB Échappement : mauvais montage|L'arbre à cames d'échappement semble mal monté.
@le relais Valvetronic|Relais Valvetronic|Relais Valvetronic;Fusible
133101 P10D8 +
133102 P10D7 -
133104 P10D6 o
1F0514 P10E3 -
1F0515 P10E4 o
@le moteur Valvetronic|Moteur Valvetronic (levée des soupapes)|Moteur Valvetronic;Connecteur du moteur Valvetronic;Arbre excentrique
133201 P1047 +
133202 P1048 -
133208 P1050 o
133304 P10DF Commande coupée|Le calculateur a coupé la commande Valvetronic par sécurité.
133B04 P1030 Écart de réglage trop grand|La levée des soupapes n'est pas celle demandée.
134A02 P10E8 Surcharge|Le moteur Valvetronic force trop : le calculateur le protège.
134F02 P101A Butées non apprises|Le système Valvetronic n'a pas pu apprendre ses butées.
134F04 P1023 Erreur de course|La course du système Valvetronic n'est pas normale.
134F08 P1023 Course différente de l'origine|La course du système Valvetronic a changé depuis son premier apprentissage.
135301 P10DF Commande coupée|Le calculateur a coupé la commande Valvetronic par sécurité.
135302 P10E0 Moteur coupé|Le calculateur a coupé le moteur Valvetronic par sécurité.
135401 P10E7 Commande surchargée|La commande du moteur Valvetronic est surchargée.
135402 P10E8 Surcharge|Le moteur Valvetronic force trop : le calculateur le protège.
135604 P1030 Écart de réglage trop grand|La levée des soupapes n'est pas celle demandée.
135608 P10E1 Aucun mouvement|Le moteur Valvetronic ne bouge pas.
135808 P10E2 Capteur de position en défaut|Le capteur de position du moteur Valvetronic est coupé ou en court-circuit.
135908 P10E6 Alimentation du capteur en défaut|Le capteur de position du moteur Valvetronic est mal alimenté.
135A08 P1017 Capteur de position incohérent|Le capteur de position du moteur Valvetronic donne une valeur incohérente.
135B10 P10F4 Phase V coupée|Un des trois fils du moteur Valvetronic est coupé.
135B11 P10F5 Phase U coupée|Un des trois fils du moteur Valvetronic est coupé.
135B12 P10F6 Phase W coupée|Un des trois fils du moteur Valvetronic est coupé.
1F0904 P10E5 Défaut de commande|Le calculateur ne commande pas correctement le système Valvetronic.
. P10DE Premier apprentissage hors tolérance|Le premier apprentissage du système Valvetronic est hors tolérance.
. P1000 Trop d'essais d'apprentissage|Le système Valvetronic a trop cherché ses butées.
. P101B Apprentissage non enregistré|Le calculateur n'a pas pu enregistrer les positions Valvetronic.
. P1024 Butée basse mal apprise|Le système Valvetronic a mal appris sa butée basse.
. P1025 Aucune position enregistrée|Le système Valvetronic n'a aucune position enregistrée.
. P1031 Sens de rotation incohérent|Le moteur Valvetronic tourne dans le mauvais sens.
. P105C Mouvement dur|Le moteur Valvetronic force.
. P1062 Mode secours, levée maximale|Le système Valvetronic est en mode secours, soupapes en levée maximale.
. P1077 Protection contre la surchauffe|Le moteur Valvetronic a trop chauffé.
. P1078 Courant trop fort|Le moteur Valvetronic consomme trop de courant.
@le volet d'échappement|Volet d'échappement|Volet d'échappement;Connecteur du volet
138101 P0478 +
138102 P0477 -
138104 P0475 o
@le volet de radiateur supérieur|Volet de radiateur supérieur|Volet de calandre;Moteur de volet
138201 P303E Alimentation en défaut|Le volet de radiateur est mal alimenté.
138301 P303F Surchauffe|Le moteur du volet de radiateur chauffe trop.
138401 P304A Défaut électrique interne|Le moteur du volet de radiateur est en défaut.
138501 P304B Butée basse non trouvée|Le volet de radiateur ne va pas jusqu'au bout : casse ou objet coincé.
138601 P304C Butée haute non trouvée|Le volet de radiateur ne va pas jusqu'au bout : casse ou objet coincé.
138701 P304D Butée atteinte trop tôt|Le volet de radiateur se bloque trop tôt : objet coincé ou pièce tordue.
@le volet de radiateur inférieur|Volet de radiateur inférieur|Volet de calandre;Moteur de volet
138901 P300D +
138902 P300E -
138904 P300F o
@l'allumage|Allumage|Bougies;Bobines
151001 P050B Avance incorrecte au ralenti à froid|Au ralenti à froid, l'allumage n'est pas réglé comme prévu.
151101 P13EA Avance incorrecte à mi-charge à froid|Moteur froid, l'allumage n'est pas réglé comme prévu.
@le cliquetis|Cliquetis (combustion anormale)|Carburant de mauvaise qualité;Bougies;Bobines;Capteur de cliquetis
152D08 P137F Très fort, injection coupée|Une combustion anormale très forte a été détectée : l'injection a été coupée pour protéger le moteur.
. P136C Très fort|Une combustion anormale très forte a été détectée.
. P137A Très fort, bobine en cause|Une combustion anormale vient probablement d'une bobine d'allumage.
. P137B Très fort, capteur en cause|Le capteur de cliquetis semble donner une fausse alerte.
. P137D Couple limité|La puissance est limitée après plusieurs combustions anormales.
. P137E Limite permanente|La puissance reste limitée après trop de combustions anormales.
@le capteur de cliquetis|Capteur de cliquetis|Capteur de cliquetis;Connecteur du capteur
. P13AE -
. P13AF +
. P13B8 -
. P13B9 +
@le capteur de vilebrequin|Capteur de vilebrequin|Capteur de vilebrequin;Connecteur du capteur
160001 P0335 Aucun signal|Le capteur de vilebrequin ne donne plus de signal : le moteur peut caler ou ne plus démarrer.
160020 P0336 Signal perturbé|Le capteur de vilebrequin envoie un signal perturbé : le moteur peut caler.
160510 P13CE Position à l'arrêt incohérente|La position du moteur à l'arrêt n'est pas logique.
@le catalyseur|Catalyseur|Catalyseur;Sonde lambda aval;Fuite d'échappement
180001 P0420 Efficacité trop faible|Le catalyseur ne nettoie plus assez les gaz. Répare d'abord les ratés et les défauts de mélange : ils l'abîment.
180101 . Catalyseur 2 : efficacité trop faible|Le deuxième catalyseur ne nettoie plus assez les gaz.
@l'électrovanne du test de fuite du réservoir|Test de fuite du réservoir (DMTL) : électrovanne|Module DMTL;Connecteur du module
190001 P2420 +
190002 P2419 -
190004 P2418 o
@le réservoir|Étanchéité du réservoir|Bouchon de réservoir;Durites de réservoir;Électrovanne de purge
190201 P0442 Petite fuite (plus de 1 mm)|Les vapeurs d'essence fuient un peu : vérifie d'abord le bouchon de réservoir.
190302 P0456 Très petite fuite (plus de 0,5 mm)|Les vapeurs d'essence fuient très légèrement : vérifie d'abord le bouchon de réservoir.
@la pompe du test de fuite du réservoir|Test de fuite du réservoir (DMTL) : pompe|Module DMTL;Connecteur du module
190401 P1449 Courant trop fort|La pompe du test de fuite consomme trop.
190402 P1448 Courant trop faible|La pompe du test de fuite ne consomme pas assez.
190404 P1434 Test interrompu|Le test de fuite du réservoir a été interrompu : courant instable.
190408 P1447 Courant en limite|La pompe du test de fuite atteint sa limite pendant le test de la vanne.
190601 P2402 +
190702 P2401 -
190704 P2400 o
@le chauffage du module de test de fuite|Test de fuite du réservoir (DMTL) : chauffage|Module DMTL;Connecteur du module
190501 P240C +
190502 P240B -
190504 P240A o
@la purge des vapeurs d'essence|Purge des vapeurs d'essence|Électrovanne de purge du réservoir;Durites de purge
190F08 . Ne fonctionne pas|Les vapeurs du réservoir ne sont pas aspirées correctement : l'électrovanne de purge est en cause sur certaines Mini de 2015 et 2016.
191C02 . Deuxième point d'aspiration en défaut|Les vapeurs du réservoir ne sont pas aspirées correctement par le deuxième circuit : électrovanne de purge.
195014 . Capteur de pression figé|Le capteur de pression du circuit de purge ne bouge plus : électrovanne de purge ou capteur.
@le ventilateur du radiateur|Ventilateur du radiateur|Ventilateur du radiateur;Relais ou fusible du ventilateur
1A2001 P0692 +
1A2002 P0691 -
1A2004 P0480 o
1A2108 P14C0 Défaut léger|Le ventilateur signale un défaut léger.
1A2308 P14C0 Risque de panne|Le ventilateur signale un risque de panne.
1A2408 P14C0 Fonctionnement limité|Le ventilateur tourne moins bien : surveille la température du moteur.
1A2508 P14C0 Défaut grave|Le ventilateur est en panne : le moteur peut chauffer. Évite de rouler.
@le relais du ventilateur|Relais du ventilateur|Relais du ventilateur;Fusible
1A2601 P144E +
1A2602 P144D -
1A2604 P144C o
@la vitesse du véhicule|Vitesse du véhicule|Capteurs de vitesse de roue;Faisceau des capteurs
1B0A20 P1518 Vitesse de roue trop haute|La vitesse d'une roue est anormalement haute.
1B0A21 P1517 Pas de vitesse de roue|Le moteur ne reçoit pas la vitesse des roues.
1B0A40 P0503 Signal trop haut|La vitesse reçue est trop haute.
1B0A60 P152A Vitesse trop basse en charge|La vitesse reçue est trop basse alors que le moteur pousse.
1B0A61 P152B Vitesse trop basse en décélération|La vitesse reçue est trop basse en décélération.
1B0A62 P0501 Signal incohérent|La vitesse reçue ne colle pas avec le régime du moteur.
1B0A64 P15DC Roue arrière gauche incohérente|Le capteur de la roue arrière gauche donne un signal incohérent.
1B0A65 P15DA Roue avant gauche incohérente|Le capteur de la roue avant gauche donne un signal incohérent.
1B0A66 P15DD Roue arrière droite incohérente|Le capteur de la roue arrière droite donne un signal incohérent.
1B0A67 P15DB Roue avant droite incohérente|Le capteur de la roue avant droite donne un signal incohérent.
@l'antidémarrage|Antidémarrage|Clé;Calculateur habitacle;Calculateur moteur
1B2002 P1667 Pas de code de départ|Le calculateur moteur n'a pas de code d'antidémarrage enregistré : souvent après un remplacement.
1B2008 P16CF Réponse incorrecte|Le moteur ne reconnaît pas la réponse de l'antidémarrage : il peut refuser de démarrer.
1B2101 P165A Liaison : défaut matériel|La liaison entre le moteur et l'antidémarrage est en panne.
1B2102 P1660 Liaison : message incorrect|La liaison entre le moteur et l'antidémarrage est perturbée.
1B2104 P1661 Liaison : pas de réponse|L'antidémarrage ne répond pas au moteur.
1B2201 P165C Mémoire indisponible|Le calculateur moteur n'accède pas à ses données d'antidémarrage.
1B2202 P165D Enregistrement impossible|Le calculateur moteur n'arrive pas à enregistrer ses données d'antidémarrage.
1B2208 P165E Données abîmées|Les données d'antidémarrage du calculateur moteur sont abîmées.
1B2302 U1166 Message incorrect|Le message de l'antidémarrage est incorrect.
1B2304 U0167 Pas de message|Le moteur ne reçoit plus de message de l'antidémarrage.
@l'alimentation du contact|Alimentation contact mis (borne 15)|Fusibles;Calculateur habitacle;Faisceau
1B5101 P15B0 +
1B5102 P15B1 Masse ou circuit ouvert|Le moteur ne reçoit plus le signal « contact mis ».
1B5202 P15D9 Ligne 1 : masse ou circuit ouvert|Une des alimentations « contact mis » du moteur manque : regarde les fusibles.
1B5302 P15ED Ligne 2 : masse ou circuit ouvert|Une des alimentations « contact mis » du moteur manque : regarde les fusibles.
1B5402 P15F8 Ligne 3 : masse ou circuit ouvert|Une des alimentations « contact mis » du moteur manque : regarde les fusibles.
@le contacteur de feux stop|Contacteur de feux stop|Contacteur de feux stop
1B6008 P0571 x
@la durée d'arrêt du moteur|Durée d'arrêt du moteur|Tableau de bord;Batterie
1B9508 P15E8 Trop courte pour le refroidissement|La durée d'arrêt donnée est trop courte : le moteur a trop refroidi.
1B9608 P15E9 Trop longue pour le refroidissement|La durée d'arrêt donnée est trop longue : le moteur est resté chaud.
1B9701 P15FA Horloge trop rapide|L'horloge qui mesure l'arrêt du moteur avance.
1B9702 P15FB Horloge trop lente|L'horloge qui mesure l'arrêt du moteur retarde.
1B9804 P15FE n
1B9A01 P15FC Horloge trop rapide après l'arrêt|L'horloge qui mesure l'arrêt du moteur avance.
1B9A02 P15FD Horloge trop lente après l'arrêt|L'horloge qui mesure l'arrêt du moteur retarde.
@la pression d'huile|Pression d'huile|Niveau d'huile;Capteur de pression d'huile;Pompe à huile;Filtre à huile
1C0001 P159E Pression instable|La pression d'huile varie trop. Vérifie le niveau d'huile avant de rouler.
1C0101 P159F Trop haute, mode secours|La pression d'huile est trop haute : le moteur est en mode secours.
1C0102 P15A0 Trop basse, mode secours|La pression d'huile est trop basse. Arrête le moteur et vérifie le niveau : risque de casse.
1C2001 P15A3 Pompe : pression trop haute|La pompe à huile donne une pression trop haute.
1C2002 P0524 Pompe : pression trop basse|La pression d'huile est trop basse. Arrête le moteur et vérifie le niveau : risque de casse.
@la vanne de pression d'huile|Vanne de réglage de la pression d'huile|Vanne de pression d'huile;Connecteur
1C0201 P15EC +
1C0202 P15EB -
1C0204 P15EA o
1C0301 P15A1 Bloquée, pression minimale|La vanne de pression d'huile est bloquée : la pression reste au minimum. Ne force pas le moteur.
1C0302 P15A2 Bloquée, pression maximale|La vanne de pression d'huile est bloquée : la pression reste au maximum.
@le capteur de pression d'huile|Capteur de pression d'huile|Capteur de pression d'huile;Connecteur
1C3001 P0523 +
1C3002 P0522 -
1C3108 P0521 f
@le capteur de niveau et d'état d'huile|Capteur de niveau d'huile|Niveau d'huile;Capteur de niveau d'huile
1C4002 P250F Niveau trop bas|Il manque de l'huile dans le moteur : complète vite, puis cherche une fuite ou une consommation.
1C4110 P252A Défaut électrique|Le capteur de niveau d'huile a un défaut électrique.
1C4111 P1587 Niveau incohérent|Le capteur de niveau d'huile donne une valeur incohérente : vérifie le niveau à la main.
1C4112 P1586 Température incohérente|Le capteur d'huile donne une température incohérente.
1C4113 P1587 Niveau incohérent|Le capteur de niveau d'huile donne une valeur incohérente : vérifie le niveau à la main.
1C4115 P1586 Température incohérente|Le capteur d'huile donne une température incohérente.
1C4116 P1587 Mesure de niveau en panne|Le capteur ne mesure plus le niveau d'huile : vérifie-le à la main.
1C4117 P1588 Mesure de qualité en panne|Le capteur ne mesure plus la qualité de l'huile.
1C4118 P1586 Mesure de température en panne|Le capteur ne mesure plus la température d'huile.
1C4119 P0195 Sonde de température : défaut électrique|La sonde de température d'huile a un défaut électrique.
1C4120 P0196 Température incohérente|La température d'huile donnée est incohérente.
1C5A20 P1521 n
@le ralenti|Régime de ralenti|Prise d'air à l'admission;Boîtier papillon;Bougies
1E0001 P0507 Trop haut|Le moteur tourne trop vite au ralenti : souvent une prise d'air.
1E0002 P0506 Trop bas|Le moteur tourne trop lentement au ralenti.
1E0101 P1562 Trop haut au démarrage à froid|Le moteur tourne trop vite après un démarrage à froid.
1E0102 P1561 Trop bas au démarrage à froid|Le moteur tourne trop lentement après un démarrage à froid.
@le calculateur moteur|Calculateur moteur (DME)|Alimentation et masses du calculateur;Calculateur moteur
1F0516 P326A Contrôle interne de la mesure|Le contrôle interne du calculateur moteur a échoué.
1F0517 P326A Contrôle interne de la tension|Le contrôle interne du calculateur moteur a échoué.
1F0518 P326B Contrôle de la quantité d'air|Le contrôle interne de la quantité d'air a échoué.
1F0519 P060D Contrôle de la pédale|Le contrôle interne du signal de la pédale d'accélérateur a échoué.
1F0520 P325C Contrôle du régime|Le contrôle interne du régime moteur a échoué.
1F0521 P3237 Contrôle de la correction du mélange|Le contrôle interne du mélange a échoué.
1F0522 P325D Injection limitée, niveau 1|Le calculateur a limité l'injection par sécurité.
1F0523 P325D Injection limitée, niveau 2|Le calculateur a limité l'injection par sécurité.
1F0524 P3337 Contrôle de la consigne lambda|Le contrôle interne de la richesse a échoué.
1F0525 P325F Contrôle de la masse de carburant|Le contrôle interne de la quantité de carburant a échoué.
1F0526 P061B Contrôle du couple|Le couple calculé n'est pas celui attendu.
1F0527 P326C Rapport de transmission incohérent|Le régime et la vitesse ne correspondent à aucun rapport.
1F0528 P3235 Mauvaise variante|Le calculateur moteur n'est pas codé pour cette voiture.
1F0529 P325E Contrôle de l'allumage|Le contrôle interne de l'avance à l'allumage a échoué.
1F0530 P326D Test de coupure échoué|Le test de coupure de sécurité du calculateur a échoué.
1F0531 P325F Contrôle de la masse de carburant|Le contrôle interne de la quantité de carburant a échoué.
1F0532 P1646 Défaut de communication interne|Deux composants du calculateur moteur ne communiquent plus.
1F0533 P1646 Défaut de communication interne|Deux composants du calculateur moteur ne communiquent plus.
1F1A50 P062F Effacement mémoire impossible|Le calculateur moteur n'arrive pas à effacer sa mémoire.
1F1A52 P062F Écriture mémoire impossible|Le calculateur moteur n'arrive pas à écrire dans sa mémoire.
1F1A60 P060A Module de surveillance en défaut|La surveillance interne du calculateur moteur est en défaut.
1F1A80 P16EA Surveillance : sortie en défaut|La surveillance interne du calculateur moteur est en défaut.
1F1A81 P16EB Surveillance : dialogue en défaut|La surveillance interne du calculateur moteur est en défaut.
1F1A82 P16EC Surveillance : surtension|Le calculateur moteur a reçu une tension trop haute.
1F1A90 P16E7 Alimentation 5 V des capteurs, ligne 1|L'alimentation 5 V des capteurs est anormale : un capteur en court-circuit peut en être la cause.
1F1A91 P16E8 Alimentation 5 V des capteurs, ligne 2|L'alimentation 5 V des capteurs est anormale : un capteur en court-circuit peut en être la cause.
1F1A92 P16E9 Alimentation 5 V des capteurs, ligne 3|L'alimentation 5 V des capteurs est anormale : un capteur en court-circuit peut en être la cause.
1F1B50 P0687 Relais principal : tension trop haute|La tension après le relais principal du moteur est trop haute.
1F2104 P3288 Données incorrectes : pas de réponse|Le calculateur moteur n'a pas reçu la variante de la voiture.
1F2108 P3289 Données incorrectes : mauvaise variante|Les données du calculateur moteur ne correspondent pas à la voiture.
1F5020 P0634 Température interne trop haute|Le calculateur moteur est trop chaud.
1F5021 P163A Température interne trop basse|La température donnée par le calculateur moteur est trop basse.
1F5101 P0634 Surchauffe|Le calculateur moteur est trop chaud.
201010 P10DC Réseau CAN : défaut matériel|Le calculateur moteur a un défaut sur sa liaison réseau.
201020 P10DD Réseau FlexRay : défaut matériel|Le calculateur moteur a un défaut sur sa liaison réseau.
. P3238 Composant interne en panne|Un composant du calculateur moteur est en panne.
. P3239 Pas de codage|Le calculateur moteur n'est pas codé.
@la commande du démarreur|Commande du démarreur|Démarreur;Relais de démarreur
1F1B40 P0617 +
1F1B41 P0616 -
1F1B42 P0615 o
@la pompe à eau électrique|Pompe à eau électrique|Pompe à eau électrique;Niveau de liquide de refroidissement;Connecteur de la pompe
20A701 P15D0 Vitesse incorrecte|La pompe à eau électrique ne tourne pas à la vitesse demandée : surveille la température.
20A801 P15D1 Arrêtée, trop chaude|La pompe à eau électrique s'est arrêtée car elle a trop chauffé. Ne roule pas : le moteur peut chauffer.
20A802 P15D2 Arrêtée, surtension|La pompe à eau électrique s'est arrêtée à cause d'une tension trop haute.
20A804 P15D3 Arrêtée, bloquée|La pompe à eau électrique est bloquée. Ne roule pas : le moteur peut chauffer.
20A901 P15D4 Tourne à sec|La pompe à eau électrique tourne sans liquide : vérifie le niveau, moteur froid.
20A902 P15D5 Puissance réduite, tension trop basse|La pompe à eau électrique manque de tension.
20A904 P15D6 Puissance réduite, chaude|La pompe à eau électrique chauffe et réduit sa puissance.
20A908 P15D7 Puissance réduite, très chaude|La pompe à eau électrique chauffe trop et réduit sa puissance.
20AA04 U1170 Ne répond plus|La pompe à eau électrique ne communique plus avec le moteur.
@la pompe à eau du turbo|Pompe à eau du turbo|Pompe à eau additionnelle du turbo;Connecteur de la pompe
20A503 . Signal incohérent|La petite pompe qui refroidit le turbo signale un défaut : c'est un défaut connu de Mini F56, traité par un bulletin du constructeur.
@l'alternateur|Alternateur|Alternateur;Courroie d'accessoires;Connecteur de l'alternateur
210201 P0620 Défaut électrique|L'alternateur a un défaut électrique : la batterie risque de ne plus se recharger.
210301 P325A Défaut électrique probable|L'alternateur ne charge pas comme prévu.
210401 P0A3B Surchauffe|L'alternateur chauffe trop.
210501 P324C Surchauffe probable|L'alternateur chauffe probablement trop.
210601 P3223,P3323 Défaut mécanique|L'alternateur a un défaut mécanique : regarde aussi la courroie.
210701 P324E Mauvais régulateur|Le régulateur de l'alternateur n'est pas le bon modèle.
210801 P324A Mauvais modèle|L'alternateur monté n'est pas le bon modèle.
. P3225 Ne communique plus|L'alternateur ne communique plus avec le moteur.
. U1132 Aucun message|Le moteur ne reçoit plus de message de l'alternateur.
@la batterie|Batterie et tension de bord|Batterie;Alternateur;Bornes et masses
213301 P160C Surtension|La tension de la voiture est trop haute : alternateur à contrôler.
213401 P160D Tension trop basse|La tension de la voiture est trop basse : batterie ou alternateur.
213501 P160A Batterie vide|La batterie s'est vidée complètement.
213604 P160F Consommation à l'arrêt|Quelque chose consomme trop de courant voiture arrêtée.
213701 P160E Tension instable|La tension de la voiture varie trop : alternateur ou mauvais contact.
213A20 P0563 Tension trop haute|La tension de la voiture est trop haute : alternateur à contrôler.
213A21 P0562 Tension trop basse|La tension de la voiture est trop basse : batterie ou alternateur.
213A22 P0560 Mesure de tension en défaut|Le calculateur moteur mesure mal la tension de la voiture.
@le capteur de batterie|Capteur de batterie (IBS)|Capteur de batterie sur la borne négative;Connecteur du capteur
215001 P150A Liaison en défaut|Le capteur de batterie ne communique plus : le Start & Stop peut se couper.
215101 P150D Température incohérente|Le capteur de batterie donne une température incohérente.
215104 P150E Tension incohérente|Le capteur de batterie donne une tension incohérente.
215108 P150F Courant incohérent|Le capteur de batterie donne un courant incohérent.
215801 P15CE Fil de réveil en court-circuit|Un fil du capteur de batterie est en court-circuit.
215901 P15CF,P150C Mauvaise version|Le capteur de batterie n'est pas de la bonne version.
215A01 P15C3 Fil de réveil coupé|Un fil du capteur de batterie est coupé.
. P150B Liaison en défaut|Le capteur de batterie ne communique plus.
@le support moteur piloté|Support moteur piloté|Support moteur;Connecteur du support
219001 P0A16 +
219002 P0A15 -
219004 P0A14 o
@le niveau de carburant|Niveau de carburant|Jauge de réservoir;Tableau de bord
. P1407 Jauge 1 incohérente|La première jauge du réservoir donne une valeur incohérente.
. P1408 Jauge 2 incohérente|La deuxième jauge du réservoir donne une valeur incohérente.
. P1409 Jauge 1 : message en erreur|Le moteur reçoit mal le niveau de la première jauge.
. P1433 Jauge 2 : message en erreur|Le moteur reçoit mal le niveau de la deuxième jauge.
. P144A Niveau impossible|Le niveau donné dépasse la taille du réservoir.
. P144B Consommation incohérente|Le niveau baisse trop ou pas assez par rapport à la consommation.
@le réseau de la voiture|Réseau entre les calculateurs|Batterie faible;Faisceau et connecteurs;Calculateur muet
1B8302 . Capteur du radiateur (EAC) absent|Le capteur posé sur le radiateur ne répond plus : c'est un défaut connu des Mini jusqu'à mi-2016, traité par un bulletin du constructeur.
231F04 U1190 Boîte automatique muette|Le moteur ne reçoit plus de message de la boîte automatique.
233004 U1169 Capteur OBD muet|Le moteur ne reçoit plus un message attendu.
CD840A U1185 Défaut du réseau moteur (CAN)|Le réseau entre le moteur et les autres calculateurs est en défaut.
CD8420 U119E Défaut du réseau FlexRay|Le réseau rapide entre les calculateurs est en défaut.
CD8486 U1184 Défaut du réseau moteur 2 (CAN)|Le deuxième réseau du moteur est en défaut.
CD0420 . Défaut du réseau FlexRay|Le calculateur habitacle signale un défaut du réseau rapide.
D91FF9 . Message de transmission absent|Le calculateur habitacle ne reçoit plus un message de la transmission.
CDA804 U1101 Pas d'heure relative|Le moteur ne reçoit plus l'heure de la voiture.
CDA904 U0137 Pas d'état de remorque|Le moteur ne reçoit plus l'état de la remorque.
CDAB04 U1129 Pas d'état de marche arrière|Le moteur ne sait plus si la marche arrière est mise.
CDAC04 U11A5 Pas d'état de boîte|Le moteur ne reçoit plus l'état de la boîte de vitesses.
CDAD04 U112D Pas de message de coupure en cas de choc|Le moteur ne reçoit plus le message qui coupe la pompe à carburant après un choc.
CDAE04 U113C Pas d'heure ni de date|Le moteur ne reçoit plus l'heure du tableau de bord.
CDAF04 U113A Pas d'état du verrouillage|Le moteur ne reçoit plus l'état du verrouillage des portes.
CDB204 U119B Pas de température extérieure|Le moteur ne reçoit plus la température extérieure.
CDB504 U111C Pas de kilométrage|Le moteur ne reçoit plus le kilométrage du tableau de bord.
CDB904 U11A7 Pas de diagnostic de boîte|Le moteur ne reçoit plus le diagnostic de la boîte.
CDBF04 U11A6 Pas d'état de boîte double embrayage|Le moteur ne reçoit plus l'état de la boîte à double embrayage.
CDC004 U11A4 Pas de diagnostic de boîte double embrayage|Le moteur ne reçoit plus le diagnostic de la boîte à double embrayage.
CDC304 U1128 Pas d'état de la pompe à carburant|Le moteur ne reçoit plus l'état de la pompe à carburant.
. U1001 Boîte automatique muette|Le moteur ne reçoit plus de message de la boîte automatique.
. U1115 Pas d'état de la voiture|Le moteur ne reçoit plus l'état de la voiture.
. U112B Tableau de bord muet|Le moteur ne reçoit plus de message du tableau de bord.
. U112E Pas de position de pédale|Le message de position de la pédale manque.
. U1134 Pas d'état des feux|Le message d'état des feux manque.
. U115E Pas de données moteur|Le message de données moteur manque.
. P3202 Réseau moteur coupé|Le calculateur moteur est coupé du réseau de la voiture.
@la direction, les freins et les pneus|Freins, stabilité et pneus|Capteurs de pression des pneus;Capteurs de vitesse de roue
480A46 . Surveillance de la pression des pneus|Le calculateur des freins signale un défaut dans la surveillance des pneus.
D35694 . Message absent|Le calculateur des freins ne reçoit plus un message attendu.
48069E . Pneus : apprentissage impossible|La voiture n'arrive pas à reconnaître ses capteurs de pression : relance l'initialisation, puis roule quelques minutes.
4806B8 . Capteur de pneu avant gauche muet|Le capteur de pression de la roue avant gauche ne répond plus : souvent sa pile.
4806DA . Capteur de pneu avant droit muet|Le capteur de pression de la roue avant droite ne répond plus : souvent sa pile.
4806F0 . Capteur de pneu arrière gauche muet|Le capteur de pression de la roue arrière gauche ne répond plus : souvent sa pile.
4806F4 . Capteur de pneu arrière droit muet|Le capteur de pression de la roue arrière droite ne répond plus : souvent sa pile.
4809EB . Capteur de pneu muet, roue inconnue|Un capteur de pression de roue ne répond plus : souvent sa pile.
@les phares|Réglage des phares|Phare;Capteur de hauteur;Faisceau
8041B6 . Système de réglage en panne|Le réglage automatique de la hauteur des phares ne fonctionne plus.
@le sélecteur de vitesse|Sélecteur de vitesse|Sélecteur de vitesse
802680 . Affichage en panne|L'affichage du sélecteur de vitesse ne fonctionne plus.
802681 . Éclairage en panne|L'éclairage du sélecteur de vitesse ne fonctionne plus.
80268E . Bouton Parking collé|Le bouton Parking reste enfoncé.
80268F . Bouton Parking en panne|Le bouton Parking ne fonctionne plus.
802691 . Bouton de déverrouillage en panne|Le bouton de déverrouillage du sélecteur ne fonctionne plus.
''';

/// Codes BMW et Mini : clé = numéro à 6 caractères, ou code P ou U.
final Map<String, DtcInfo> bmwCodes = _build();

Map<String, DtcInfo> _build() {
  final out = <String, DtcInfo>{};
  void put(String hex, String codes, String title, String phrase, List<String> parts) {
    for (final c in [hex, ...codes.split(',')]) {
      if (c != '.') out.putIfAbsent(c, () => DtcInfo(code: c, phrase: phrase, title: title, parts: parts));
    }
  }

  var noun = '', name = '';
  var parts = const <String>[];
  for (final line in _table.split('\n')) {
    if (line.isEmpty) continue;
    if (line.startsWith('@')) {
      final p = line.substring(1).split('|');
      noun = p[0];
      name = p[1];
      parts = p[2].split(';');
      continue;
    }
    final a = line.indexOf(' '), b = line.indexOf(' ', a + 1);
    final rest = line.substring(b + 1);
    final kind = _kinds[rest];
    final (title, phrase) = kind ?? (rest.split('|')[0], rest.split('|')[1]);
    put(line.substring(0, a), line.substring(a + 1, b), '$name – $title',
        phrase.replaceAll('{N}', noun[0].toUpperCase() + noun.substring(1)).replaceAll('{n}', noun), parts);
  }

  // Séries par cylindre.
  String p3(int n) => 'P$n';
  for (var c = 1; c <= 6; c++) {
    final spark = ['Bougie du cylindre $c', 'Bobine du cylindre $c', 'Injecteur du cylindre $c'];
    final inj = ['Injecteur du cylindre $c', 'Faisceau de l\'injecteur', 'Calculateur moteur'];
    void injector(String hex, int p, String title, String phrase) => put(hex, p3(p), 'Injecteur du cylindre $c – $title', phrase, inj);
    final low = 3100 + (c - 1) * 4, high = 3148 + (c - 1) * 3;
    injector('110${c}01', high + 1, 'Côté haut, court-circuit à la masse', 'L\'injecteur du cylindre $c est en court-circuit avec la masse.');
    injector('110${c}02', low + 2, 'Côté bas, court-circuit au plus', 'L\'injecteur du cylindre $c est en court-circuit avec le plus.');
    injector('110${c}04', high + 2, 'Côté haut, court-circuit au plus', 'L\'injecteur du cylindre $c est en court-circuit avec le plus.');
    injector('110${c}08', low + 1, 'Côté bas, court-circuit à la masse', 'L\'injecteur du cylindre $c est en court-circuit avec la masse.');
    injector('11102${c - 1}', high, 'Bobinage en court-circuit', 'L\'injecteur du cylindre $c est en court-circuit interne.');
    injector('11103${c - 1}', low + 3, 'Montée en tension anormale', 'L\'injecteur du cylindre $c ne s\'ouvre pas au bon moment.');
    injector('11104${c - 1}', low, 'Circuit ouvert', 'L\'injecteur du cylindre $c ne reçoit plus sa commande : fil coupé ou connecteur.');
    if (c <= 4) {
      put('.', 'P301${'ABCD'[c - 1]}', 'Injecteur du cylindre $c – Bloqué ouvert', 'L\'injecteur du cylindre $c reste ouvert : trop de carburant.', inj);
    }
    const misfire = {
      '01': ('Ratés, injection coupée', 'a des ratés : le calculateur a coupé son injection pour protéger le catalyseur.'),
      '02': ('Ratés après le démarrage', 'a des ratés juste après le démarrage : ils polluent et abîment le catalyseur.'),
      '04': ('Ratés', 'a des ratés : il brûle mal le mélange, le moteur peut trembler.'),
    };
    for (final m in misfire.entries) {
      put('140$c${m.key}', 'P030$c', 'Cylindre $c – ${m.value.$1}', 'Le cylindre $c ${m.value.$2}', spark);
      put('1400${m.key}', 'P0300', 'Plusieurs cylindres – ${m.value.$1}', 'Le moteur ${m.value.$2.replaceAll('son injection', 'une injection').replaceAll('il brûle mal le mélange, le moteur peut trembler', 'plusieurs cylindres brûlent mal le mélange')}',
          const ['Bougies', 'Bobines', 'Prise d\'air à l\'admission', 'Pression de carburant']);
    }
    put('150${c}02', 'P130$c', 'Allumage du cylindre $c – Étincelle trop courte', 'L\'étincelle du cylindre $c est trop courte : bougie ou bobine usée.', spark);
    put('152${c}08', 'P13A${c - 1}', 'Cliquetis du cylindre $c – Injection coupée',
        'Une combustion anormale très forte a été détectée dans le cylindre $c : son injection a été coupée.', ['Carburant de mauvaise qualité', ...spark]);
  }

  // Messages reçus des autres calculateurs : périmé, absent ou abîmé.
  const messages = <(String, String, List<(String, String)>)>[
    ('CD99', 'Vitesse de la voiture', [('02', 'U1117'), ('04', 'U1118'), ('08', 'U1119')]),
    ('CD99', 'Mouvement de lacet', [('32', 'U11C6'), ('33', 'U0123'), ('34', 'U11C7')]),
    ('CD9A', 'Couple de freinage', [('02', 'U1197'), ('04', 'U1198'), ('08', 'U1199')]),
    ('CD9B', 'Vitesse des roues', [('02', 'U1195'), ('04', 'U116D'), ('08', 'U1196')]),
    ('CD9F', 'Contrôle de stabilité', [('02', 'U1125'), ('04', 'U1126'), ('08', 'U1127')]),
    ('CDB6', 'État du contact', [('02', 'U111D'), ('04', 'U111E'), ('08', 'U111F')]),
    ('CDBB', 'Demande de couple', [('02', 'U11B3'), ('04', 'U11B4'), ('08', 'U11B5')]),
    ('CDC1', 'Données de transmission', [('02', 'U11A1'), ('04', 'U11A2'), ('08', 'U11A3')]),
    ('CDC2', 'Demande de couple (0x0B0)', [('02', 'U11AD'), ('04', 'U11AE'), ('08', 'U11AF')]),
  ];
  const states = [('Message périmé', 'n\'est plus mis à jour'), ('Message absent', 'n\'arrive plus'), ('Message abîmé', 'arrive abîmé')];
  const network = ['Batterie faible', 'Faisceau et connecteurs', 'Calculateur qui envoie le message'];
  for (final (prefix, what, codes) in messages) {
    for (var i = 0; i < 3; i++) {
      put('$prefix${codes[i].$1}', codes[i].$2, '$what – ${states[i].$1}', 'Le message « $what » ${states[i].$2} au calculateur moteur.', network);
    }
  }
  put('CD9935', 'U0122', 'Capteur de mouvement – Aucune donnée', 'Le moteur ne reçoit plus les mesures de mouvement de la voiture.', network);
  return out;
}
