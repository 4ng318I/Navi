// ---------------------------------------------------------------------------
// Ce que vaut le trafic du parcours suivi, et ce qu'il faut en dire.
//
// **Une route sans trafic ne doit jamais passer pour une route avec trafic.**
// C'est la règle de fond du projet : ne pas présenter un itinéraire sans trafic
// comme s'il en tenait compte. Deux façons de la trahir, et l'écran de choix
// n'en couvrait aucune une fois le guidage parti :
//
//   1. **Aucun trafic depuis le début** — pas de clé TomTom, ou son refus : le
//      calcul retombe sur OSRM (`CarRoute.live === false`), qui ne connaît ni
//      les bouchons ni les coupures. L'écran de choix le disait
//      (`car.noKeyHint`), mais depuis que le départ est direct quand il n'y a
//      qu'un parcours — et sans clé il n'y en a **jamais** plus d'un — cet
//      écran ne s'affiche plus dans ce cas précis : l'avertissement ne pouvait
//      littéralement plus être lu.
//   2. **Le trafic a cessé de se rafraîchir** — réseau coupé, quota épuisé,
//      429. La réévaluation périodique échoue en silence (`car.reevaluate.error`,
//      noté au journal et rien de plus), par un choix délibéré : « un guidage
//      qui signale ses échecs de fond au conducteur ne l'aide en rien ». Ce
//      choix reste bon pour **un** échec ; il ne l'est plus au bout de dix
//      minutes, où l'écran continue d'afficher des bouchons d'il y a un quart
//      d'heure comme s'ils étaient de maintenant.
//
// La décision vit ici, pure et testée, et non dans le panneau : elle dépend de
// l'heure, de l'état du guidage et de la nature du parcours, et c'est
// exactement le genre de règle que `app/CLAUDE.md` demande de sortir d'un hook.
// ---------------------------------------------------------------------------

/**
 * Au-delà de ce délai sans trafic valable, on le dit. Dix minutes.
 *
 * La réévaluation tourne toutes les trois minutes (`TRAFFIC_CHECK_MS`) : dix
 * minutes laissent donc passer **trois** échecs d'affilée sans rien dire. Un
 * creux de réseau sous un pont, un 429 isolé, une reprise ratée : rien de tout
 * cela ne mérite un avertissement, et en avertir à chaque fois reviendrait à
 * apprendre au conducteur à ne plus les lire. Trois de suite, en revanche, ce
 * n'est plus un creux.
 */
export const TRAFFIC_STALE_MS = 10 * 60 * 1000;

/** Ce qu'il y a à dire du trafic, ou rien. */
export type TrafficWarning =
  /** Le trafic est frais, ou il n'y a rien à surveiller (pas encore de parcours, arrivé). */
  | { kind: "none" }
  /** Le parcours n'a jamais eu de trafic : il ignore bouchons et coupures. */
  | { kind: "noLive" }
  /** Le parcours en avait, mais il n'a plus été rafraîchi depuis `minutes`. */
  | { kind: "stale"; minutes: number };

const NONE: TrafficWarning = { kind: "none" };

export interface TrafficHealth {
  /** Vrai une fois la destination atteinte. */
  arrived: boolean;
  /**
   * `CarRoute.live` du parcours suivi : vrai si le calcul vient de TomTom.
   * `null` tant qu'aucun parcours n'est en place — il n'y a alors rien à dire.
   */
  live: boolean | null;
  /**
   * Quand le trafic a été connu pour la dernière fois, ou `null`.
   *
   * **Deux choses comptent, et seulement elles** : le calcul d'un parcours avec
   * trafic (départ et recalcul) et chaque réévaluation périodique réussie. Un
   * échec ne remet rien à jour — c'est tout l'objet de ce module.
   */
  lastTrafficAt: number | null;
  now: number;
}

/**
 * Ce qu'il faut afficher pendant la navigation, et rien de plus.
 *
 * L'ordre des cas n'est pas indifférent : **arrivé, on se tait**. Le trafic ne
 * sert plus à rien une fois garé, et un avertissement qui survit à sa raison
 * d'être est pire qu'une absence d'avertissement.
 */
export function trafficWarning({ arrived, live, lastTrafficAt, now }: TrafficHealth): TrafficWarning {
  if (arrived) return NONE;
  // Pas de parcours : le bandeau dit déjà « calcul de l'itinéraire ».
  if (live === null) return NONE;
  if (!live) return { kind: "noLive" };
  // Un parcours avec trafic sans date : on vient de l'obtenir et l'horodatage
  // n'est pas encore écrit. Rien à reprocher.
  if (lastTrafficAt === null) return NONE;
  const elapsed = now - lastTrafficAt;
  if (elapsed < TRAFFIC_STALE_MS) return NONE;
  return { kind: "stale", minutes: Math.floor(elapsed / 60000) };
}

/**
 * Dans combien de temps l'avertissement de péremption doit être réexaminé.
 *
 * **Tout le reste de l'écran est mû par les relevés de position, et ne saurait
 * donc pas remarquer leur absence** — ni celle du trafic. Même raison et même
 * patron que `staleCheck` du compteur de vitesse : un minuteur unique, réarmé,
 * plutôt qu'une horloge à la seconde qui redessinerait l'application pour rien
 * (voir « Performances » dans `app/CLAUDE.md`).
 *
 * Avant le seuil, il se pose à l'instant exact où le trafic devient périmé ; et
 * tant qu'il l'est, à chaque minute entamée, puisque le nombre affiché change.
 * Le trafic se rafraîchissant toutes les trois minutes, **en marche normale ce
 * minuteur ne se déclenche jamais** : chaque réévaluation réussie le repousse.
 */
export function trafficCheckDelay(lastTrafficAt: number, now: number): number {
  const elapsed = now - lastTrafficAt;
  const delay = elapsed < TRAFFIC_STALE_MS ? TRAFFIC_STALE_MS - elapsed : 60000 - ((elapsed - TRAFFIC_STALE_MS) % 60000);
  // Jamais zéro : un minuteur à zéro se rejouerait en boucle dans le même
  // instant, l'horloge n'ayant pas avancé entre deux rendus.
  return Math.max(250, delay);
}

/**
 * Dérive minimale, en secondes, pour corriger l'heure d'arrivée affichée.
 *
 * En dessous de deux minutes, l'écart relève du bruit de mesure du moteur et
 * non d'un embouteillage : le corriger ferait danser l'heure d'arrivée sans
 * rien apprendre.
 */
const ETA_DRIFT_SECONDS = 120;

/**
 * L'écart à ajouter au temps restant après une réévaluation.
 *
 * Sous le seuil, **zéro** et non « on garde l'ancien » : un bouchon de vingt
 * minutes qui se dissipait laissait sinon ses vingt minutes dans l'heure
 * d'arrivée jusqu'au recalcul suivant.
 */
export function etaDrift(pinnedSeconds: number, remainingSeconds: number): number {
  const drift = Math.round(pinnedSeconds - remainingSeconds);
  return Math.abs(drift) >= ETA_DRIFT_SECONDS ? drift : 0;
}
