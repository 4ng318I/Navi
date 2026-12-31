import { useEffect, useState } from "react";
import type { LonLat } from "../../types";
import { bearing } from "../geo";
import type { Path } from "../progress";
import type { PackedRadarDe } from "./data/radarsDe";
import { angleBetween } from "./heading";
import { pointsAlong } from "./radars";

// ---------------------------------------------------------------------------
// Les radars fixes d'Allemagne, **avant de partir et seulement avant**.
//
// Demande de l'utilisateur (31 décembre 2026) : « ojo, tienes en esta ruta X
// radares en tales sitios ». En Allemagne, le § 23 al. 1c StVO interdit au
// conducteur d'utiliser un appareil qui signale les contrôles pendant la
// conduite (75 €, un point), navigateur compris ; les regarder avant le trajet
// est permis. Donc : dans le panneau d'itinéraire et sur sa carte, jamais une
// fois le guidage lancé — ni repère, ni son, ni voix. Ne pas les brancher sur
// `useCarNavigation`.
//
// La source est OpenStreetMap, engendrée par `scripts/build-radars-de.mjs` :
// des bénévoles, donc une liste incomplète, et rien sur les contrôles mobiles.
// ---------------------------------------------------------------------------

export interface RouteRadarDe extends LonLat {
  atMeters: number;
  /** Vrai pour un radar de feu rouge. */
  light: boolean;
  kmh: number | null;
  /** « B17 », ou le nom de la rue ; vide si OpenStreetMap ne le dit pas. */
  road: string;
  /** La localité la plus proche. */
  place: string;
}

/** Plus serré que pour la liste française : OpenStreetMap pose le radar au bord de sa chaussée. */
const RADIUS = 35;

/** Au-delà de cet angle entre le sens contrôlé et le nôtre, le radar regarde l'autre sens. */
const OTHER_WAY_DEGREES = 100;

/** Deux appareils au même endroit — un par voie, un par portique — sont un seul radar pour qui conduit. */
const SAME_SPOT_METERS = 120;

function pathBearing(path: Path, meters: number): number {
  let i = 1;
  while (i < path.measures.length - 1 && path.measures[i] < meters) i++;
  return bearing(path.points[i - 1], path.points[i]);
}

/** Les radars d'une liste sur un tracé, sans ceux qui regardent l'autre sens : pure, testée. */
export function radarsOnPath(path: Path, all: readonly PackedRadarDe[]): RouteRadarDe[] {
  const found: RouteRadarDe[] = [];
  for (const { point, atMeters } of pointsAlong(path, all, RADIUS)) {
    const [lat, lon, kind, kmh, road, place, heading] = point;
    if (heading >= 0 && angleBetween(heading, pathBearing(path, atMeters)) > OTHER_WAY_DEGREES) continue;
    const last = found[found.length - 1];
    if (last && atMeters - last.atMeters < SAME_SPOT_METERS) {
      last.kmh ??= kmh || null;
      continue;
    }
    found.push({ lon, lat, atMeters, light: kind === "light", kmh: kmh || null, road, place });
  }
  return found;
}

const NONE: RouteRadarDe[] = [];

/** Les radars de l'itinéraire affiché. `path` est nul dès que le guidage prend la main. */
export function useRouteRadars(path: Path | null): RouteRadarDe[] {
  const [state, setState] = useState<{ path: Path; radars: RouteRadarDe[] } | null>(null);
  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    import("./data/radarsDe")
      .then(({ RADARS_DE }) => {
        if (!cancelled) setState({ path, radars: radarsOnPath(path, RADARS_DE) });
      })
      .catch(() => {
        // Fragment introuvable : le panneau ne dit rien, comme sans radar.
      });
    return () => {
      cancelled = true;
    };
  }, [path]);
  return path && state?.path === path ? state.radars : NONE;
}
