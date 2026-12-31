import type { LonLat } from "../../types";
import { pathThrough } from "./incidents";
import { getCarRoutes, type CarRoute, type CarRouteOptions } from "./carRoute";
import { locateOnPath, type Path } from "../progress";
import { interpolate } from "../geo";

// ---------------------------------------------------------------------------
// **Garder le parcours choisi** quand ce n'est pas le plus rapide.
//
// Le guidage recalcule toujours son trajet : au départ (avec les manœuvres), à
// chaque écart, et toutes les trois minutes selon le trafic. Livré à lui-même,
// chacun de ces calculs rend le plus rapide — et qui a choisi le plus court se
// retrouvait ailleurs dès le premier virage. Ce module dit à chacun ce qui a été
// choisi, et combien de temps l'utilisateur a accepté d'y perdre.
// ---------------------------------------------------------------------------

export interface KeptRoute {
  path: Path;
  /** Ce que ce choix coûte face au plus rapide, en secondes, accepté en le choisissant. */
  extraSeconds: number;
}

/** Interdit en pratique au moteur de quitter les points d'appui (`PIN_GAIN_SECONDS`). */
const PINNED_SECONDS = 100_000;

/** Part commune à partir de laquelle le trajet rendu est bien celui qu'on a choisi. */
const KEPT_SHARE = 0.8;

/** Temps de plus qu'un recalcul peut coûter, au-delà de ce qui était déjà accepté. */
const REROUTE_SLACK_SECONDS = 120;

/** Écart en deçà duquel deux tracés suivent la même rue. */
const SAME_STREET_METERS = 40;

/** Quelle part de `points`, de 0 à 1, passe par les rues de `other`. */
export function sharedShare(points: LonLat[], other: LonLat[]): number {
  if (points.length < 2 || other.length < 2) return 0;
  const mine = pathThrough(points);
  const total = mine.measures[mine.measures.length - 1];
  const theirs = pathThrough(other);
  const samples = 60;
  let shared = 0;
  let segment = 1;
  for (let i = 0; i <= samples; i++) {
    // À distances égales, et non par sommets : une ligne droite n'en a que deux.
    const at = (total * i) / samples;
    while (segment < points.length - 1 && mine.measures[segment] < at) segment += 1;
    const span = mine.measures[segment] - mine.measures[segment - 1];
    const t = span > 0 ? (at - mine.measures[segment - 1]) / span : 0;
    if (locateOnPath(theirs, interpolate(points[segment - 1], points[segment], t)).offset <= SAME_STREET_METERS) shared += 1;
  }
  return shared / (samples + 1);
}

/** Au départ : le parcours choisi, épinglé, avec ses manœuvres. */
async function startOn(points: LonLat[], options: CarRouteOptions, kept: KeptRoute): Promise<CarRoute | null> {
  // On a pu avancer depuis le choix : les points déjà dépassés feraient revenir en arrière.
  const following = [points[0], ...kept.path.points.slice(locateOnPath(kept.path, points[0]).index + 1)];
  const [route] = await getCarRoutes(points, { ...options, following, minGainSeconds: PINNED_SECONDS });
  return route && sharedShare(route.points, following) >= KEPT_SHARE ? route : null;
}

/**
 * Après un écart : parmi le plus rapide et ses rechanges, celui qui rejoint le
 * mieux le parcours choisi, sans coûter plus que ce qui avait été accepté. Pas
 * d'épingle ici : elle imposerait un demi-tour vers la rue manquée. Pure, testée.
 */
export function closestToKept(routes: CarRoute[], kept: KeptRoute): CarRoute {
  const limit = routes[0].durationSeconds + kept.extraSeconds + REROUTE_SLACK_SECONDS;
  let best = routes[0];
  let bestShare = sharedShare(best.points, kept.path.points);
  for (const route of routes.slice(1)) {
    if (route.durationSeconds > limit) continue;
    const share = sharedShare(route.points, kept.path.points);
    if (share > bestShare + 0.1) [best, bestShare] = [route, share];
  }
  return best;
}

/**
 * Le gain à exiger pour quitter le parcours suivi. Le retard accepté en le
 * choisissant s'y ajoute — sans quoi la première vérification du trafic
 * annulerait le choix —, au prorata de ce qui reste à rouler.
 */
export function gainToLeave(baseSeconds: number, kept: KeptRoute | null, remainingShare: number): number {
  return baseSeconds + (kept ? kept.extraSeconds * Math.min(1, Math.max(0, remainingShare)) : 0);
}

export interface GuidedRoute {
  route: CarRoute;
  /** Ce qu'il reste à garder, `null` quand on suit le plus rapide. */
  kept: KeptRoute | null;
  /** Vrai quand le parcours choisi n'a pas pu être suivi au départ : à dire. */
  lost: boolean;
}

/** Le trajet à guider, en tenant compte du choix s'il y en a un. */
export async function guidedRoute(
  points: LonLat[],
  options: CarRouteOptions,
  kept: KeptRoute | null,
  reroute: boolean
): Promise<GuidedRoute | null> {
  if (kept && reroute) {
    const routes = await getCarRoutes(points, { ...options, alternatives: 2 });
    if (!routes.length) return null;
    const route = closestToKept(routes, kept);
    const extraSeconds = route.durationSeconds - routes[0].durationSeconds;
    return { route, kept: route === routes[0] ? null : { path: route, extraSeconds }, lost: false };
  }
  if (kept) {
    const route = await startOn(points, options, kept).catch((error: unknown) => {
      if (options.signal?.aborted) throw error;
      // Refusé : on part quand même, par le plus rapide, et on le dit.
      return null;
    });
    if (route) return { route, kept: { path: route, extraSeconds: kept.extraSeconds }, lost: false };
  }
  const [route] = await getCarRoutes(points, options);
  return route ? { route, kept: null, lost: kept !== null } : null;
}
