// ---------------------------------------------------------------------------
// Le cadrage de la navigation voiture : zoom selon la manœuvre à venir, place
// du conducteur dans l'écran, zone morte à l'arrêt, recul toléré de la flèche.
// Sorti de `useCarNavigation` sans rien changer.
// ---------------------------------------------------------------------------

/** La carte reste vue de dessus, pour les raisons dites dans `useNavigation`. */
export const NAV_PITCH = 0;

/**
 * Mètres par pixel au zoom 0, à l'équateur, **pour les tuiles de 512 pixels de
 * MapLibre**. C'était la valeur des tuiles de 256 (156 543) : tout le cadrage
 * était un cran de zoom trop serré — la manœuvre calculée pour tenir dans
 * l'écran tombait au ras du haut, sous le bandeau, et la vue ne montrait plus
 * que cent mètres de rue (signalé le 31 décembre 2026).
 */
export const GROUND_RESOLUTION = 78271.51696;

/**
 * Bornes du cadrage, plus larges qu'à pied (15,5 – 18,5).
 *
 * Une voiture couvre en dix secondes ce qu'un marcheur met trois minutes à
 * faire : à zoom de marche, la prochaine manœuvre serait hors de l'écran en
 * permanence sur route, et le conducteur ne verrait jamais venir un échangeur.
 * Le plafond reste haut pour les carrefours de ville, où l'on tourne dans une
 * rue et non dans une bretelle.
 */
export const ZOOM_MIN = 12;
export const ZOOM_MAX = 16.5;
export const ZOOM_DEFAULT = 15.5;

/** Où le conducteur se tient dans la hauteur de l'écran. */
export const DRIVER_AT = 0.72;

/**
 * Part de la hauteur d'écran séparant le conducteur de la manœuvre à venir.
 *
 * Un peu moins qu'à pied (0,42) parce que le bandeau voiture est plus haut : il
 * porte l'action **et** la direction, et parfois la bande des voies en dessous.
 */
export const LOOK_AHEAD_SHARE = 0.36;

/**
 * Déplacement en deçà duquel la caméra ne bouge pas, en mètres.
 *
 * À l'arrêt, le relevé GPS tremble et sa projection sur le tracé **glisse le
 * long de la route** : la carte dérive alors doucement alors que la voiture ne
 * bouge pas — constaté sur un vrai téléphone. Cinq mètres de zone morte suffisent
 * à l'immobiliser sans qu'on perçoive de retard une fois en mouvement, où l'on
 * parcourt bien plus que cela entre deux relevés.
 */
export const CAMERA_DEAD_ZONE = 5;

/**
 * Recul toléré de la flèche, en mètres.
 *
 * Sur le parcours, la flèche est **aimantée au trait bleu** (demande explicite :
 * elle tremblait de part et d'autre de la ligne) et **n'avance que vers
 * l'avant** : un relevé qui la ramène de quelques mètres en arrière n'est que
 * du bruit, et on la laisse où elle est. Au-delà de cette distance, ce n'est
 * plus du bruit — demi-tour sur le parcours, boucle — et on la suit.
 */
export const ARROW_BACKTRACK_METERS = 30;

export function paddingTop(): number {
  return Math.max(0, (2 * DRIVER_AT - 1) * window.innerHeight);
}

/** Le zoom qui fait tenir une manœuvre à `distance` mètres dans l'écran. */
export function zoomFor(distanceMeters: number, lat: number): number {
  const pixels = Math.max(200, window.innerHeight * LOOK_AHEAD_SHARE);
  const metersPerPixel = Math.max(20, distanceMeters) / pixels;
  const zoom = Math.log2((GROUND_RESOLUTION * Math.cos((lat * Math.PI) / 180)) / metersPerPixel);
  // Arrondi au dixième : le zoom suit une distance qui change à chaque relevé,
  // et une valeur au millième relancerait une animation pour rien.
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(zoom * 10) / 10));
}

/**
 * Où la caméra se pose, et si elle le sait de première main.
 *
 * Trois cas, et le deuxième est celui qui manquait : tant que le suivi de
 * navigation n'avait pas rendu son premier relevé, la session ne donnait
 * **aucune** caméra. La carte gardait alors le cadrage du panneau
 * d'itinéraire — tout le trajet à l'écran — et il fallait zoomer aux doigts
 * pour se retrouver. Le GPS met quelques secondes à répondre au mieux, et la
 * session lui en laisse quarante-cinq.
 *
 * - un relevé est arrivé et la session tient son centre : c'est lui, `fresh` ;
 * - rien encore, mais l'application connaît une position : on s'y pose, le
 *   temps que le premier relevé arrive. Pas de flèche dans ce cas — un repère
 *   posé sur une position périmée serait pire que pas de repère ;
 * - on ne sait rien du tout : la carte reste où elle est.
 */
export function drivingCenter(
  tracked: { lon: number; lat: number } | null,
  hasFix: boolean,
  lastKnown: { lon: number; lat: number } | null | undefined
): { center: { lon: number; lat: number }; fresh: boolean } | null {
  if (hasFix && tracked) return { center: tracked, fresh: true };
  return lastKnown ? { center: lastKnown, fresh: false } : null;
}
