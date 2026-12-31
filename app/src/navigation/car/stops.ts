import type { LonLat } from "../../types";
import type { Path } from "../progress";
import { pointsAlong } from "./radars";

// ---------------------------------------------------------------------------
// Les feux et les passages à niveau d'un parcours, pour comparer deux chemins.
//
// Demande de l'utilisateur (31 décembre 2026) : choisir une route « sin atasco,
// semáforos, trenes ». TomTom connaît les bouchons, mais ne dit rien des feux
// ni des trains : on les compte sur une liste d'OpenStreetMap embarquée
// (`scripts/build-stops-de.mjs`), sans envoyer le trajet à personne.
//
// C'est un **ordre de grandeur** (« ~ ») : un feu sous un pont compte comme
// s'il était sur la route, et OpenStreetMap peut en ignorer.
// ---------------------------------------------------------------------------

export interface RouteStops {
  signals: number;
  crossings: number;
}

/** Une liste de points rangée par case d'un centième de degré, encore en texte. */
export type PackedStops = Map<number, string>;

/** L'origine et la largeur de la grille : les mêmes que dans le script. */
const SOUTH = 4_700_000;
const WEST = 500_000;
const CELL = 1000;
const COLUMNS = 2000;

/** Distance au tracé : la largeur d'une grande rue, et l'écart entre les cartes de TomTom et d'OpenStreetMap. */
const RADIUS = 18;

/** Les feux d'un même carrefour — un par voie, un par passage piéton — n'arrêtent qu'une fois. */
const SAME_STOP_METERS = 70;

const cellOf = (y: number, x: number) => Math.floor(y / CELL) * COLUMNS + Math.floor(x / CELL);

export function readStops(text: string): PackedStops {
  const cells: PackedStops = new Map();
  let cell = 0;
  for (const entry of text.split(";")) {
    const comma = entry.indexOf(",");
    if (comma < 0) continue;
    cell += parseInt(entry.slice(0, comma), 36);
    cells.set(cell, entry.slice(comma + 1));
  }
  return cells;
}

/** Les points des cases que le tracé traverse, et de leurs voisines. */
function nearby(path: Path, cells: PackedStops): [number, number][] {
  const wanted = new Set<number>();
  for (let i = 0; i < path.points.length; i++) {
    const to = path.points[i];
    const from = path.points[Math.max(0, i - 1)];
    // Une longue ligne droite traverse des cases où aucun de ses sommets ne tombe.
    const parts = Math.max(1, Math.ceil((Math.max(Math.abs(to.lat - from.lat), Math.abs(to.lon - from.lon)) * 1e5) / CELL));
    for (let part = 1; part <= parts; part++) {
      const y = (from.lat + ((to.lat - from.lat) * part) / parts) * 1e5 - SOUTH;
      const x = (from.lon + ((to.lon - from.lon) * part) / parts) * 1e5 - WEST;
      const center = cellOf(y, x);
      for (const dy of [-COLUMNS, 0, COLUMNS]) for (const dx of [-1, 0, 1]) wanted.add(center + dy + dx);
    }
  }
  const found: [number, number][] = [];
  for (const cell of wanted) {
    const text = cells.get(cell);
    if (!text) continue;
    const south = Math.floor(cell / COLUMNS) * CELL + SOUTH;
    const west = (cell % COLUMNS) * CELL + WEST;
    for (let i = 0; i < text.length; i += 4) {
      const spot = parseInt(text.slice(i, i + 4), 36);
      found.push([(south + Math.floor(spot / 1000)) / 1e5, (west + (spot % 1000)) / 1e5]);
    }
  }
  return found;
}

/** Combien de fois ce tracé rencontre un point de la liste : pure, testée. */
export function stopsOnPath(path: Path, cells: PackedStops): number {
  let count = 0;
  let last = -Infinity;
  for (const { atMeters } of pointsAlong(path, nearby(path, cells), RADIUS)) {
    if (atMeters - last > SAME_STOP_METERS) count += 1;
    last = atMeters;
  }
  return count;
}

/** Vrai si tout le tracé est dans les carrés relevés : ailleurs, zéro voudrait dire « on ne sait pas ». */
export function isCovered(points: LonLat[], covered: Record<number, readonly number[]>): boolean {
  const start = (value: number) => Math.floor((value - 1) / 2) * 2 + 1;
  return points.length > 1 && points.every((p) => covered[start(p.lat)]?.includes(start(p.lon)) === true);
}

let lists: Promise<{ signals: PackedStops; crossings: PackedStops; covered: Record<number, readonly number[]> }> | null = null;

function load() {
  lists ??= import("./data/stopsDe").then(({ SIGNALS, CROSSINGS, COVERED }) => ({
    signals: readStops(SIGNALS),
    crossings: readStops(CROSSINGS),
    covered: COVERED,
  }));
  lists.catch(() => (lists = null));
  return lists;
}

/** Les feux et passages à niveau d'un parcours, `null` quand on ne sait pas. */
export async function countStops(path: Path): Promise<RouteStops | null> {
  try {
    const { signals, crossings, covered } = await load();
    if (!isCovered(path.points, covered)) return null;
    return { signals: stopsOnPath(path, signals), crossings: stopsOnPath(path, crossings) };
  } catch {
    return null;
  }
}
