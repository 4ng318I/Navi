import { normalizeText } from "./textMatch";

// ---------------------------------------------------------------------------
// Le numéro de rue demandé, et celui qu'on a trouvé.
//
// Quand OpenStreetMap ne connaît pas « Hauptstraße 12 », Photon et Nominatim
// rendent **la rue**, sans le dire : le point d'arrivée tombait alors au milieu
// d'elle, parfois à des centaines de mètres de la porte (signalé le 31 décembre
// 2026). On ne peut pas inventer la position : on le dit avant de partir.
// ---------------------------------------------------------------------------

/** Un numéro de rue : un à quatre chiffres, une lettre peut-être. Un code postal en a cinq. */
const NUMBER = /^\d{1,4}[a-z]?$/;

/** Le numéro de rue contenu dans la saisie, ou `null`. Le dernier : « Straße des 17. Juni 135 ». */
export function typedHouseNumber(query: string): string | null {
  // « 12 a » s'écrit aussi « 12a » : la lettre seule est recollée au nombre.
  const words = normalizeText(query).replace(/\b(\d{1,4}) ([a-z])\b/g, "$1$2").split(" ");
  // Sans une rue à côté, un nombre n'est pas un numéro de rue.
  if (!words.some((word) => /\p{L}{3,}/u.test(word))) return null;
  return words.findLast((word) => NUMBER.test(word)) ?? null;
}

/**
 * Le numéro tapé que ce résultat n'a pas, ou `undefined` s'il n'y a rien à
 * dire. Ne concerne que les **adresses** (une rue, une porte) : un commerce
 * trouvé par son nom est bien là où il est.
 */
export function missingHouseNumber(
  query: string,
  found: { isAddress: boolean; street?: string; number?: string },
): string | undefined {
  const typed = typedHouseNumber(query);
  if (!typed || !found.isAddress) return undefined;
  if (found.number) {
    // « 12-14 » et « 12;14 » couvrent le 12.
    const numbers = normalizeText(found.number).replace(/\b(\d+) ([a-z])\b/g, "$1$2").split(" ");
    if (numbers.includes(typed)) return undefined;
    const ends = numbers.map(Number);
    if (ends.length === 2 && ends[0] <= Number(typed) && Number(typed) <= ends[1]) return undefined;
    return typed;
  }
  // Le nombre fait partie du nom de la rue (« Straße des 17. Juni »).
  return normalizeText(found.street ?? "").split(" ").includes(typed) ? undefined : typed;
}
