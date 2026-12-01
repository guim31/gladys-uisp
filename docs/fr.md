# UISP

Amène votre réseau **Ubiquiti UISP** dans Gladys : chaque routeur, switch, radio airMAX ou airFiber et
ONU fibre que gère UISP, leur état en ligne, leur santé, les coupures en cours, et une commande de
redémarrage pour vos scènes.

Sans lien avec Ubiquiti. **Développée sans le matériel : vos retours sont les bienvenus** — l'intégration
est testée contre un vrai serveur UISP 3.1, mais qui ne gère aucun équipement : les valeurs des
équipements viennent d'un faux serveur construit d'après les schémas de l'API UISP.

## Vue d'ensemble

- **Équipements UISP** : un appareil Gladys par équipement géré par UISP : en ligne, utilisation du
  processeur et de la mémoire, temps de fonctionnement, version du firmware, la température quand UISP en
  donne une, le signal d'une radio, et les débits reçu et émis de son port WAN (ou de son interface
  radio).
- **Synthèse UISP** : un appareil avec les équipements en ligne et hors ligne et les coupures en cours sur
  les sites suivis.
- **Déclencheurs de scène** : un équipement UISP passe hors ligne, un équipement UISP revient en ligne
  (avec la durée de son absence).
- **Commande** (désactivée par défaut) : redémarrer un équipement UISP.
- **Widget de tableau de bord** : équipements en ligne et hors ligne, coupures, et la liste des
  équipements tombés.

Elle travaille au niveau du **contrôleur** : tous les équipements de tous les sites d'un coup, avec les
coupures qu'enregistre UISP. Pour parler directement à une radio airMAX sans UISP (état du lien, débits,
bruit, distance), utilisez plutôt l'intégration **gladys-airos** ; les deux peuvent cohabiter.

## Prérequis

- Un serveur **UISP** (auto-hébergé, l'installation Docker d'Ubiquiti ou l'UISP Console) ou **UISP
  Cloud**, joignable depuis Gladys.
- Un **jeton d'API** : dans UISP, ouvrez **Settings → Users → API tokens**, créez un jeton et copiez-le.
  Un jeton en lecture seule suffit ; la commande de redémarrage demande un jeton avec l'accès en écriture.

## Configuration

| Champ                              | Que saisir                                                                                            |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Adresse de UISP                    | L'adresse avec laquelle vous ouvrez UISP, par ex. `https://uisp.example.com` (port si pas 443).       |
| Jeton d'API                        | Le jeton créé dans UISP.                                                                              |
| Sites suivis                       | Noms ou identifiants de sites, séparés par des virgules. Vide : tous. Un site client suit son parent. |
| Accepter un certificat auto-signé  | Un UISP auto-hébergé a souvent un certificat auto-signé : à n'activer que pour votre serveur.         |
| Intervalle de rafraîchissement     | De 1 à 10 minutes. Un rafraîchissement coûte trois requêtes à UISP, quel que soit le parc.            |
| Autoriser les redémarrages         | Désactivé par défaut.                                                                                 |
| Langue des noms de fonctionnalités | Fixée à l'ajout d'un appareil dans Gladys ; sert aussi aux messages.                                  |

Puis utilisez **Tester la connexion** : elle donne la version de UISP, le nombre d'équipements suivis,
hors ligne, et les coupures en cours — ou la raison de l'échec.

## Appareils

Ouvrez l'onglet **Découverte** de l'intégration et ajoutez les appareils à suivre.

| Fonctionnalité            | Unité   | Remarques                                                               |
| ------------------------- | ------- | ----------------------------------------------------------------------- |
| En ligne                  | oui/non | Statut UISP « active ».                                                 |
| Utilisation du processeur | %       |                                                                         |
| Utilisation de la mémoire | %       |                                                                         |
| Temps de fonctionnement   | heures  |                                                                         |
| Température               | °C      | Seulement quand UISP en donne une pour l'équipement.                    |
| Signal (dBm)              | dBm     | Radios seulement (airMAX, airFiber...).                                 |
| Débit reçu                | Mbit/s  | Port WAN d'un routeur ; interface radio d'une radio en pont.            |
| Débit émis                | Mbit/s  | Même interface.                                                         |
| Version du firmware       | texte   |                                                                         |
| Équipements en ligne      | nombre  | Appareil de synthèse, sites suivis seulement.                           |
| Équipements hors ligne    | nombre  | Appareil de synthèse ; un équipement en attente d'adoption n'y est pas. |
| Coupures en cours         | nombre  | Appareil de synthèse, telles qu'UISP les enregistre.                    |

Quand un équipement est hors ligne, seul « En ligne » change : UISP garde les dernières valeurs d'un
équipement hors ligne, elles ne sont pas publiées comme de nouvelles mesures.

## Widget

Le widget **Réseau UISP** montre les équipements en ligne et hors ligne, les coupures en cours, et la
liste des équipements tombés, sous le nom que vous leur avez donné dans Gladys. Un réglage masque cette
liste.

## Déclencheurs de scène

- **Équipement UISP hors ligne** : tout équipement des sites suivis, ajouté à Gladys ou non. Variables :
  nom de l'équipement, modèle, site, adresse MAC.
- **Équipement UISP de retour en ligne** : mêmes variables, plus les minutes passées hors ligne.

Les deux peuvent être limités à un équipement. Ils ne se déclenchent que sur un changement : un
redémarrage de Gladys, de l'intégration ou de UISP ne les déclenche jamais.

## Commandes

**Redémarrer un équipement UISP**, un bouton de la page de l'intégration et une action de scène.
Désactivée par défaut : activez « Autoriser les redémarrages » et donnez au jeton l'accès en écriture. Un
redémarrage coupe le réseau derrière l'équipement pendant quelques minutes : redémarrer le routeur ou la
radio par lesquels Gladys joint UISP coupe aussi Gladys.

## Exemples de scènes

- Quand un équipement UISP passe hors ligne, envoyer un message : « {{device_name}} ({{site}}) est hors
  ligne ».
- Quand les « Coupures en cours » de la synthèse dépassent 0, prévenir la maison.
- Chaque lundi à 4 h, redémarrer une radio qui en a besoin.

## Dépannage

| Message                             | Que faire                                                                                            |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Jeton d'API refusé                  | Vérifiez le jeton ; créez-en un nouveau s'il a été supprimé ou a expiré.                             |
| Certificat refusé                   | Activez « Accepter un certificat auto-signé », ou donnez à UISP un certificat reconnu.               |
| Ne répond pas comme un serveur UISP | Vérifiez l'adresse : celle avec laquelle vous ouvrez UISP, sans `/nms`.                              |
| Pas de réponse                      | Vérifiez l'adresse et le port, et que Gladys joint le serveur UISP.                                  |
| Le jeton n'a pas ce droit           | Le redémarrage demande un jeton avec l'accès en écriture.                                            |
| Aucun équipement sur les sites      | Vérifiez les sites suivis : noms ou identifiants tels qu'UISP les affiche, séparés par des virgules. |

## Limites

- **Développée sans le matériel** : testée contre un vrai UISP 3.1.73 sans équipement, et un faux serveur
  pour les valeurs des équipements. Vos retours sont les bienvenus sur le forum.
- Le débit est celui d'une seule interface (WAN, sinon radio) : un switch n'en a pas.
- UISP Cloud devrait fonctionner comme un UISP auto-hébergé (même API), non testé.
- Les données viennent de UISP : un équipement que UISP voit en retard l'est aussi dans Gladys.
