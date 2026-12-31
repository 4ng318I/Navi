import { currentLang, currentLocale, isLang, useI18n, type Lang } from "../i18n";
import { de } from "./strings.de";

// ---------------------------------------------------------------------------
// Les phrases du guidage.
//
// Elles vivent ici et non dans `src/i18n/`, et c'est **la seule entorse** du
// module à la règle du projet. Elle est le prix de ce qui a été demandé :
// pouvoir retirer la navigation en supprimant un dossier. Une clé posée dans
// `fr.ts` doit l'être aussi dans `en.ts` — c'est ce qui garantit qu'aucune
// traduction ne manque — et la suppression obligerait donc à repasser dans les
// deux dictionnaires pour y retrouver une trentaine de lignes mêlées au reste.
//
// Le patron du projet est respecté par ailleurs :
//
// - **le français ci-dessous n'est que la référence** : ses clés définissent le
//   type, il n'entre pas dans l'application. Navi parle allemand
//   (`strings.de.ts`), typé dessus : une
//   traduction manquante ou en trop casse le build ;
// - **la langue en vigueur est celle du magasin de `src/i18n`** : le guidage
//   suit donc le réglage des paramètres, sans en tenir un second ;
// - **un composant appelle `useNav()`**, qui s'abonne à ce magasin et le
//   redessine au changement de langue.
// ---------------------------------------------------------------------------

// oxlint-disable-next-line no-unused-vars -- lu par le type seulement
const fr = {
  // Bouton de départ, dans le panneau d'itinéraire
  "nav.start": "Démarrer",
  "nav.startAria": "Démarrer la navigation à pied",
  "bike.startAria": "Démarrer la navigation à vélo",
  "bike.shareTitle": "Trajet à vélo",
  "bike.errorNoRoute": "Aucun itinéraire à vélo entre ces points.",
  "bike.fast": "Plus rapide",
  "bike.safe": "Plus sûr",
  "bike.fastAndSafe": "Rapide et sûr",
  "bike.share": "{percent} % sur pistes",

  // Bandeau de manœuvre et barre du bas
  // Les trois chiffres de la barre du bas ne portent pas de libellé à l'écran —
  // un temps, une heure et une distance se reconnaissent à leur forme. Ces
  // clés servent d'infobulle et d'étiquette d'accessibilité : ce qui est
  // évident à l'œil ne l'est pas pour une synthèse vocale.
  "nav.remaining": "Temps restant",
  "nav.arrival": "Heure d'arrivée",
  "nav.distance": "Distance restante",
  "nav.minutes": "min",
  "nav.recenter": "Recentrer",
  "nav.stop": "Terminer",
  "nav.details": "Détail du parcours",
  "nav.locating": "Recherche de votre position…",
  "nav.rerouting": "Recalcul de l'itinéraire…",
  "nav.computing": "Calcul de l'itinéraire…",
  "nav.arrived": "Vous êtes arrivé",
  "nav.arrivedAt": "Vous êtes arrivé à {name}",
  "nav.offRoute": "Vous vous êtes écarté du parcours",

  // Erreurs
  "nav.errorNoRoute": "Aucun itinéraire à pied entre ces points.",
  "nav.errorService": "Service d'itinéraire indisponible ({status}).",
  "nav.errorPosition": "Position indisponible : la navigation a besoin de la géolocalisation.",
  "nav.errorDenied": "Géolocalisation refusée — autorisez-la pour être guidé.",
  // Le calcul d'itinéraire est distant, y compris pour la voiture : hors ligne
  // il n'y a rien à rendre, et le dire vaut mieux que de laisser remonter le
  // « Failed to fetch » du navigateur.
  "nav.errorOffline": "Le calcul d'itinéraire demande une connexion. Les cartes téléchargées restent consultables.",

  // Ce que la navigation ne sait pas faire, dit dans les paramètres plutôt que
  // découvert au volant. Sans service Android — écarté : il faudrait une
  // notification permanente et la permission de position en arrière-plan — la
  // WebView est bridée puis déchargée dès que l'écran s'éteint.
  "settings.background.hint":
    "La navigation s'arrête si l'écran s'éteint ou si vous passez à une autre application : gardez Navi au premier plan. L'écran est maintenu allumé pendant tout le trajet.",

  // Manœuvres. `{name}` est la voie où l'on arrive ; les variantes « …Named »
  // ne servent que lorsqu'elle en porte une.
  "step.depart": "Prenez la direction indiquée",
  "step.departNamed": "Prenez {name}",
  "step.continue": "Continuez tout droit",
  "step.continueNamed": "Continuez sur {name}",
  "step.left": "Tournez à gauche",
  "step.leftNamed": "Tournez à gauche sur {name}",
  "step.right": "Tournez à droite",
  "step.rightNamed": "Tournez à droite sur {name}",
  "step.slightLeft": "Serrez à gauche",
  "step.slightLeftNamed": "Serrez à gauche sur {name}",
  "step.slightRight": "Serrez à droite",
  "step.slightRightNamed": "Serrez à droite sur {name}",
  "step.sharpLeft": "Tournez franchement à gauche",
  "step.sharpLeftNamed": "Tournez franchement à gauche sur {name}",
  "step.sharpRight": "Tournez franchement à droite",
  "step.sharpRightNamed": "Tournez franchement à droite sur {name}",
  "step.uturn": "Faites demi-tour",
  "step.uturnNamed": "Faites demi-tour sur {name}",
  "step.roundabout": "Prenez le rond-point",
  "step.roundaboutNamed": "Au rond-point, prenez {name}",
  "step.roundaboutExit": "Au rond-point, prenez la {exit}e sortie",
  "step.roundaboutExitNamed": "Au rond-point, prenez la {exit}e sortie sur {name}",
  "step.roundaboutFirst": "Au rond-point, prenez la 1re sortie",
  "step.roundaboutFirstNamed": "Au rond-point, prenez la 1re sortie sur {name}",
  "step.arrive": "Vous êtes arrivé",
  "step.arriveNamed": "Vous êtes arrivé, {name}",
  "step.waypoint": "Étape {index} atteinte",

  // Détail : le profil du dénivelé
  "profile.title": "Dénivelé",
  "profile.loading": "Lecture du relief…",
  "profile.error": "Relief indisponible ici.",
  "profile.ascent": "D+",
  "profile.descent": "D−",
  "profile.done": "{percent} % parcourus",
  "profile.steps": "≈ {count} pas",
  "profile.stepsHint": "estimation, {length} m par pas",
  "profile.axisStart": "départ",
  "profile.axisEnd": "arrivée",

  // Section « Navigation » de la fenêtre des paramètres
  "settings.section": "Navigation",
  "settings.voice": "Voix des annonces",
  "settings.voice.default": "Voix par défaut du téléphone",
  "settings.voice.language": "Langue de la voix",
  "settings.voice.item": "Voix {n}",
  "settings.voice.foreign": "Les annonces ne sont pas traduites dans cette langue : cette voix lira celles de l'application, avec son accent.",
  "settings.voice.listen": "Écouter",
  "settings.voice.sample": "Dans 300 mètres, tournez à gauche.",
  "settings.voice.download": "Télécharger des voix",
  "settings.voice.hint": "Seules les langues déjà téléchargées sont proposées. Les annonces sont dites dans la langue de la voix choisie. Android ne dit pas si une voix est masculine ou féminine : écoutez-les.",
  "settings.voice.hint.web": "Les voix sont celles du navigateur.",
  "settings.voice.none": "Aucune synthèse vocale sur cet appareil.",
  "settings.camera": "Caméra navigation piéton",
  "settings.camera.adaptive": "Adaptatif",
  "settings.camera.fixed": "Fixe",
  "settings.camera.hint.adaptive":
    "Le zoom suit la distance au prochain changement de direction : la carte s'écarte pour montrer où vous tournez, puis se resserre à l'approche.",
  "settings.camera.hint.fixed": "La carte garde toujours la même échelle pendant la navigation.",

  // Fiche de fin de trajet
  "trip.title": "Trajet terminé",
  "trip.titleArrived": "Vous êtes arrivé",
  "trip.route": "{from} → {to}",
  "trip.elapsed": "Temps",
  "trip.announced": "annoncé {time}",
  "trip.ahead": "{time} d'avance",
  "trip.late": "{time} de retard",
  "trip.onTime": "à l'heure",
  "trip.distance": "Distance",
  "trip.steps": "Pas",
  "trip.stepsCounted": "comptés",
  "trip.stepsEstimated": "estimés",
  "trip.stepsDevice": "podomètre",
  "trip.speed": "Vitesse",
  "trip.pace": "Allure",
  "trip.paceUnit": "/km",
  "trip.close": "Fermer",
  "trip.saved": "Enregistré dans l'historique",
  "trip.notSaved": "Non enregistré — l'historique est désactivé",
  "trip.interrupted": "Trajet interrompu avant l'arrivée",

  // Historique
  "menu.history": "Historique",
  "menu.modes": "Modes",
  "modes.title": "Modes",
  "modes.run": "Mode course",
  "modes.run.hint": "Affiche le bouton orange sous le menu pour lancer une course.",
  "modes.walkSummary": "Résumé après une marche",
  "modes.walkSummary.hint": "La fiche de fin s'ouvre au terme d'une navigation à pied. Désactivé, le trajet est enregistré sans rien afficher.",
  "modes.transitStations": "Liste des stations en transports",
  "modes.transitStations.hint": "Pendant un trajet en transports, affiche les stations qui restent sur la ligne en cours.",
  "modes.getOff": "Alerte de descente",
  "modes.getOff.hint": "En transports, le téléphone vibre fort quand le train quitte l'avant-dernière station, même écran éteint.",
  "modes.getOff.exact": "Android peut retarder l'alerte quand le téléphone dort. Touchez pour autoriser « Alarmes et rappels ».",
  "modes.getOff.notifications": "Notifications coupées : le téléphone vibrera sans dire où descendre.",
  "modes.music": "Lecteur de musique",
  "modes.music.hint": "Touchez une navigation pour y afficher ou masquer l'encart de la musique en cours.",
  "modes.music.walking": "À pied",
  "modes.music.cycling": "Vélo",
  "modes.music.car": "Voiture",
  "modes.music.transit": "Transports",
  "modes.music.running": "Course",
  "transit.stations": "Stations sur la ligne",
  "transit.stationGetOff": "Descendre ici",
  "modes.runSummary": "Résumé après une course",
  "modes.runSummary.hint": "La fiche de fin, avec le graphe de l'allure, s'ouvre quand on termine une course. Désactivé, la course est enregistrée sans rien afficher.",
  "history.title": "Historique",
  "history.empty": "Aucun trajet enregistré pour l'instant.",
  "history.disabled": "L'enregistrement est désactivé dans les paramètres.",
  "history.loading": "Lecture de l'historique…",
  "history.share": "Partager",
  "history.delete": "Supprimer",
  "history.confirmDelete": "Supprimer ce trajet ? Il ne sera pas récupérable.",
  "history.confirmYes": "Supprimer",
  "history.confirmNo": "Annuler",
  "history.preparing": "Préparation…",
  "history.copied": "Image copiée — collez-la où vous voulez.",
  "history.downloaded": "Copie impossible sur ce navigateur : l'image a été enregistrée.",
  "history.noProfile": "Relief non enregistré pour ce trajet.",
  "history.previous": "Trajet précédent",
  "history.next": "Trajet suivant",
  "history.position": "{index} sur {total}",
  "history.shareTitle": "Trajet à pied",

  // Conservation de l'historique
  "settings.retention": "Conserver l'historique",
  "settings.retention.never": "Sans limite",
  "settings.retention.year": "1 an",
  "settings.retention.6months": "6 mois",
  "settings.retention.3months": "3 mois",
  "settings.retention.month": "1 mois",
  "settings.retention.week": "1 semaine",
  "settings.retention.day": "1 jour",
  "settings.retention.off": "Ne rien enregistrer",
  "settings.retention.hint.never": "Les trajets sont gardés indéfiniment.",
  "settings.retention.hint.span": "Un trajet est effacé passé ce délai. La vérification a lieu à l'ouverture de l'historique et à la fin de chaque trajet.",
  "settings.retention.hint.off": "Aucun trajet n'est enregistré, et l'historique existant est effacé.",

  // Musique en cours, pendant la navigation (`music/`)
  "music.label": "Musique en cours",
  "music.play": "Lecture",
  "music.pause": "Pause",
  "music.previous": "Titre précédent",
  "music.next": "Titre suivant",
  "music.noAccess": "Pour contrôler votre musique pendant la navigation, activez l'accès dans Paramètres › Navigation.",
  "music.dismiss": "Masquer",
  "music.open": "Ouvrir le lecteur",

  // Mode course (`running/`)
  "run.button": "Démarrer une course",
  "run.confirmTitle": "Démarrer une course ?",
  "run.confirmText": "Le chronomètre part tout de suite et l'écran reste allumé jusqu'à la fin.",
  "run.confirmNo": "Annuler",
  "run.confirmYes": "Démarrer",
  "run.title": "Course",
  "run.active": "En course",
  "run.pausedLabel": "En pause",
  "run.waiting": "Recherche du signal GPS…",
  "run.pause": "Mettre en pause",
  "run.resume": "Reprendre",
  "run.stop": "Terminer",
  "run.recenter": "Recentrer",
  "run.distance": "Distance",
  "run.pace": "Allure",
  "run.avgPace": "Allure moy.",
  "run.from": "Départ : {from}",
  "run.summaryTitle": "Course terminée",
  "run.duration": "Durée",
  "run.pausedFor": "dont {time} de pause",
  "run.avgPaceLong": "Allure moyenne",
  "run.avgSpeed": "{speed} de moyenne",
  "run.elevation": "Dénivelé",
  "run.elevationPending": "calcul en cours…",
  "run.elevationMissing": "indisponible",
  "run.paceChart": "Allure au fil de la course",
  "run.paceChartHint": "Plus haut, plus rapide. Pointillés : allure moyenne.",
  "run.chartTooShort": "Course trop courte pour tracer l'allure.",
  "run.regularity.high": "Très régulière",
  "run.regularity.good": "Régulière",
  "run.regularity.fair": "Assez irrégulière",
  "run.regularity.low": "Irrégulière",
  "run.regularityDetail": "±{seconds} s/km",
  "settings.music": "Musique pendant la navigation",
  "settings.music.grant": "Autoriser l'accès",
  "settings.music.granted": "Accès autorisé",
  "settings.music.manage": "Gérer ou retirer l'accès",
  "settings.music.hint.missing":
    "Sert uniquement à afficher et contrôler votre musique pendant la navigation. Android demande pour cela d'autoriser Navi dans « Accès aux notifications ». Aucune donnée n'est collectée.",
  "settings.music.hint.granted":
    "Sert uniquement à afficher et contrôler votre musique pendant la navigation. Aucune donnée n'est collectée.",
  "settings.music.edition": "Télécharger la version avec musique",
  "settings.music.hint.edition":
    "Cette version n'a pas la commande de la musique. L'autre version l'ajoute : elle demande l'accès aux notifications, qu'Android exige pour voir les lecteurs, et Play Protect peut la bloquer dans certains pays. Elle s'installe par-dessus celle-ci, sans rien effacer.",
  "settings.music.hint.web": "Disponible dans l'application Android seulement.",

  // Guidage en transports en commun
  "transit.startAria": "Démarrer la navigation de ce trajet",
  "transit.walkTo": "Marcher {minutes} min jusqu'à {place}",
  "transit.walk": "Marcher {minutes} min",
  "transit.board": "Prendre {line} à {place}",
  "transit.boardPlain": "Monter à {place}",
  "transit.direction": "direction {direction}",
  "transit.departsAt": "départ à {time}",
  "transit.alight": "Descendre à {place}",
  "transit.arriveAt": "arrivée à {time}",
  "transit.stopsLeft_one": "{count} arrêt",
  "transit.stopsLeft_other": "{count} arrêts",
  "transit.getOffTitle": "Descendez au prochain arrêt",
  "transit.getOffAlert": "Vibrer avant de descendre",
  "transit.exit": "Sortie {number} — {name}",
  "transit.exitUnnumbered": "Sortie « {name} »",
  "transit.connection": "Suivre « Correspondance » {line}",
  "transit.arrived": "Vous êtes arrivé",
  "transit.arrivedAt": "Vous êtes arrivé à {place}",
  "transit.remaining": "La suite",
  "transit.done": "Fin du trajet",
  "transit.next": "Étape suivante",
  "transit.previous": "Étape précédente",
  "transit.viewingAhead": "Étape à venir",
  "transit.viewingBehind": "Étape passée",
  "transit.resync": "Revenir à maintenant",
  "transit.collapse": "Réduire le panneau",
  "transit.expand": "Agrandir le panneau",
  "transit.holdWaiting": "L'heure du départ est passée — en attente de votre montée",
  "transit.holdWalking": "L'heure du départ est passée — vous n'êtes pas encore à l'arrêt",
  "transit.replanning": "Recalcul du trajet depuis votre position…",
  "transit.replanned": "Trajet recalculé depuis votre position",

  // Simulation (développement seulement)
  "sim.start": "Simuler la marche",
  "sim.stop": "Arrêter la simulation",

  // -------------------------------------------------------------------------
  // Navigation voiture (`src/navigation/car/`)
  // -------------------------------------------------------------------------

  // Bouton de départ, puis l'écran de choix d'itinéraire
  "car.start": "Démarrer",
  "car.startAria": "Choisir un itinéraire et démarrer la navigation",
  "car.pickOnMap": "Touchez un itinéraire pour le voir, une seconde fois pour partir",
  "car.pickOnMapSingle": "Touchez l'itinéraire pour partir",
  // Le gros bouton du bas de l'écran de choix. Au volant, viser une bulle
  // posée sur un tracé demande deux contacts et une visée précise, alors que
  // la plupart du temps on veut simplement partir. Les bulles restent : on
  // compare si on le veut, on ne le doit plus.
  "car.goFastest": "Partir par le plus rapide",
  "car.goFastestAria": "Démarrer la navigation par l'itinéraire le plus rapide",
  "car.computingChoices": "Recherche des itinéraires…",
  "car.cancel": "Annuler",
  "car.incident.roadworks": "Travaux",
  "car.incident.closure": "Route fermée",
  "car.incident.accident": "Accident",
  "car.incident.other": "Incident",
  "car.arrivalAt": "Heure d'arrivée",
  "car.tollFree": "Sans péage",
  // La bulle d'un itinéraire porte une seule ligne de péage : elle ne redit
  // donc pas le nom de la proposition. Et le montant n'est affiché que
  // lorsqu'il est officiel — seules APRR et AREA publient leur grille ;
  // ailleurs on dit qu'on ne sait pas plutôt que d'estimer.
  "car.tollUnpriced": "Péage, tarif non publié",
  "car.tollAtLeast": "au moins {price}",
  // Ce que la circulation ajoute au temps de trajet, sur la bulle d'une
  // proposition. Sans lui, la durée de TomTom paraissait fausse à côté de celle
  // d'OSRM, qui ignore le trafic.
  "car.trafficDelay": "+{minutes} min de trafic",

  // Les parcours proposés (`proposalChoices.ts`) : leur nom, puis ce qui les distingue
  "car.route.free": "Sans péage",
  "car.route.fast": "Le plus rapide",
  "car.route.cheap": "Moins cher",
  "car.route.short": "Le plus court",
  "car.route.calm": "Moins de feux",
  "car.route.other": "Autre route",
  "car.route.jam": "+{minutes} min de bouchon",
  "car.route.noJam": "sans bouchon",
  "car.route.signal": "~1 feu",
  "car.route.signals": "~{count} feux",
  "car.route.crossing": "1 passage à niveau",
  "car.route.crossings": "{count} passages à niveau",
  "car.route.choose": "Choisir l'itinéraire",
  "car.route.only": "TomTom ne trouve pas d'autre route raisonnable",
  "car.route.lost": "L'itinéraire choisi n'est pas possible : le plus rapide est suivi",

  // Bandeau de manœuvre
  //
  // Les deux avertissements sur le trafic restent affichés tout le trajet
  // (`trafficHealth.ts`) : ce sont des états, pas des nouvelles. Phrases
  // **courtes** — elles se lisent au volant, d'un coup d'œil, et une ligne de
  // plus dans le bandeau pousse la manœuvre vers le bas.
  "car.noLiveTraffic": "Sans trafic en direct : ni bouchons ni coupures",
  "car.gpsLost": "Pas de signal GPS précis",
  "car.trafficStale": "Trafic non rafraîchi depuis {minutes} min",
  "car.then": "puis",
  "car.lanes": "Voies à emprunter",
  "car.computing": "Calcul de l'itinéraire…",
  "car.locating": "Recherche de votre position…",
  "car.rerouting": "Recalcul de l'itinéraire…",
  "car.trafficRerouted": "Itinéraire modifié — {minutes} min gagnées sur le trafic",
  "car.offRoute": "Vous vous êtes écarté du parcours",
  "car.arrived": "Vous êtes arrivé",
  "car.arrivedAt": "Vous êtes arrivé à {name}",

  // Barre du bas et compteur
  "car.remaining": "Temps restant",
  "car.distance": "Distance restante",
  "car.recenter": "Recentrer",
  "voice.mode.all": "Toutes les annonces",
  "voice.mode.alerts": "Alertes seulement",
  "voice.mode.off": "Annonces coupées",
  "voice.unavailable": "Pas de voix sur cet appareil",
  "voice.meters": "{n} mètres",
  "voice.km1": "1 kilomètre",
  "voice.km": "{n} kilomètres",
  "voice.in": "Dans {distance}, {action}",
  "voice.ahead": "{what} dans {distance}",
  "voice.limit": "{what}, limité à {kmh}",
  "voice.jam": "Bouchon dans {distance}",
  "voice.jamDelay": "Bouchon dans {distance}, {minutes} minutes de retard",
  "voice.rerouted": "Itinéraire modifié, {minutes} minutes gagnées",
  "voice.arrived": "Vous êtes arrivé",
  "voice.arrival": "Arrivée",
  "car.incident.breakdown": "Véhicule en panne",
  "car.gauge": "Bouchons sur le trajet",
  "car.jamAhead": "Bouchon dans {distance}",
  "car.jamInside": "Bouchon : encore {distance}",
  "car.slowAhead": "Ralentissement dans {distance}",
  "car.slowInside": "Ralentissement : encore {distance}",
  "resume.question": "Reprendre la navigation vers {name} ?",
  "resume.questionUnnamed": "Reprendre la navigation interrompue ?",
  "resume.yes": "Reprendre",
  "resume.no": "Non",
  "car.gaugeInside": "encore",
  "car.gaugeAhead": "dans",
  "car.jamDelay": "+{minutes} min",
  "car.stop": "Terminer",
  "car.kmh": "km/h",
  "car.limit": "Vitesse autorisée",
  "car.speedStale": "Signal perdu — dernière vitesse connue",

  // Radars — le seul son de l'application
  "car.radarFixed": "Radar fixe",
  "car.radarTower": "Radar tourelle",
  "car.radarAverage": "Radar de vitesse moyenne",
  "car.radarLight": "Radar de feu rouge",
  "car.radarCrossing": "Radar de passage à niveau",

  // Manœuvres. L'action seule : la route où elle mène est écrite en dessous,
  // sur sa propre ligne, et n'a donc pas à figurer dans la phrase.
  "car.depart": "Partez",
  "car.arrive": "Vous êtes arrivé",
  "car.waypoint": "Étape {index} atteinte",
  "car.straight": "Tout droit",
  "car.left": "Tournez à gauche",
  "car.right": "Tournez à droite",
  "car.slightLeft": "Serrez à gauche",
  "car.slightRight": "Serrez à droite",
  "car.sharpLeft": "Tournez franchement à gauche",
  "car.sharpRight": "Tournez franchement à droite",
  "car.keepLeft": "Tenez la gauche",
  "car.keepRight": "Tenez la droite",
  "car.uturn": "Faites demi-tour",
  "car.roundabout": "Au rond-point",
  "car.roundaboutExit": "Rond-point, {exit}e sortie",
  "car.merge": "Insérez-vous",
  "car.fork": "À l'embranchement",
  "car.enterMotorway": "Prenez l'autoroute",
  "car.exit": "Prenez la sortie",
  "car.exitNumbered": "Sortie {exit}",
  "car.exitLeft": "Prenez la sortie à gauche",
  "car.exitLeftNumbered": "Sortie {exit} à gauche",
  "car.ramp": "Prenez la bretelle",
  "car.ferry": "Prenez le ferry",
  "car.parallelRoad": "Passez sur la voie parallèle",
  "car.mainRoad": "Rejoignez la chaussée principale",

  // Erreurs
  "car.errorNoRoute": "Aucun itinéraire routier entre ces points.",
  "car.errorService": "Service d'itinéraire indisponible ({status}).",
  "car.errorKeyRejected": "TomTom ne reconnaît pas votre clé (401). Vérifiez-la dans Menu › API.",
  "car.errorKeyForbidden": "TomTom refuse ce service à votre clé, ou son quota est épuisé (403). Vérifiez ses produits sur le site de TomTom.",
  "car.errorTimeout": "Le service d'itinéraire ne répond pas. Réessayez dans un instant.",

  "sim.startDrive": "Simuler la conduite",
  "sim.stopDrive": "Arrêter la simulation",
} as const;

export type NavDict = Record<keyof typeof fr, string>;
export type NavKey = keyof typeof fr;

const DICTS: Record<Lang, NavDict> = { de };

/**
 * Traduit une clé du guidage. Utilisable partout, y compris hors de React :
 * la langue est lue à l'appel, comme le `t()` du projet.
 */
/** La langue imposée le temps d'une phrase prononcée (`inLanguage`), sinon celle de l'interface. */
let spoken: string | null = null;

/**
 * Compose dans une autre langue que celle de l'interface : **la voix parle sa
 * langue**, et Navi ne parle plus qu'allemand. `navText` et tout ce qui l'appelle — les
 * libellés de manœuvre, de radar — suivent `lang` le temps de `compose`.
 * Synchrone, donc sans fuite : la langue est rendue avant de sortir.
 */
export function inLanguage<T>(lang: string | null, compose: () => T): T {
  const previous = spoken;
  spoken = lang;
  try {
    return compose();
  } finally {
    spoken = previous;
  }
}

function templateFor(key: NavKey): string {
  return DICTS[spoken !== null && isLang(spoken) ? spoken : currentLang()][key];
}

export function navText(key: NavKey, vars?: Record<string, string | number>): string {
  const template = templateFor(key);
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match
  );
}

/**
 * Ce dont un composant du guidage a besoin, **et l'abonnement** qui le
 * redessine au changement de langue : `useI18n()` est appelé pour lui seul,
 * c'est lui qui porte l'abonnement au magasin de langue du projet.
 */
export function useNav(): { nav: typeof navText; locale: string } {
  const { locale } = useI18n();
  return { nav: navText, locale };
}

/** L'heure d'arrivée, dans la locale de l'interface. */
export function formatClock(date: Date): string {
  return date.toLocaleTimeString(currentLocale(), { hour: "2-digit", minute: "2-digit" });
}

/**
 * Traduit une clé au pluriel, à partir des variantes `<clé>_one` et
 * `<clé>_other` — même règle que le `tp()` du projet.
 */
export function navPlural(
  key: string,
  count: number,
  vars?: Record<string, string | number>
): string {
  const one = Math.abs(count) === 1;
  return navText(`${key}_${one ? "one" : "other"}` as NavKey, { count, ...vars });
}

/**
 * Le temps restant, coupé en un nombre et son unité — c'est le nombre qui est
 * écrit en gros dans la barre, l'unité en petit dessous.
 *
 * Au-delà de l'heure il n'y a plus d'unité à mettre à part : `1h20` se lit
 * d'un bloc, et un « min » accroché dessous ne dirait rien de plus. Les minutes
 * y sont écrites sur deux chiffres, comme une heure — `1h05`, jamais `1h5`.
 */
export function splitDuration(seconds: number): { value: string; unit: string | null } {
  const totalMin = Math.max(0, Math.round(seconds / 60));
  if (totalMin < 60) return { value: String(totalMin), unit: navText("nav.minutes") };
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  return { value: `${hours}h${String(minutes).padStart(2, "0")}`, unit: null };
}

/**
 * Une distance de guidage, arrondie comme on l'annonce à voix haute : au mètre
 * jusqu'à dix, à la dizaine jusqu'à cent, à la cinquantaine ensuite. Annoncer
 * « dans 187 mètres » donnerait une précision que le GPS n'a pas.
 */
export function formatGuidanceDistance(meters: number): string {
  if (meters < 10) return `${Math.max(0, Math.round(meters))} m`;
  if (meters < 100) return `${Math.round(meters / 10) * 10} m`;
  if (meters < 1000) return `${Math.round(meters / 50) * 50} m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km`;
}
