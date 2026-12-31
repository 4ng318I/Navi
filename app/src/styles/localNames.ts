import type { StyleSpecification } from "maplibre-gl";
import { APPLE_DARK_STYLE } from "./appleDark";
import { APPLE_LIGHT_STYLE } from "./appleLight";

// ---------------------------------------------------------------------------
// Les noms de la carte **tels qu'ils sont écrits sur place**. Le style d'origine
// les veut en anglais d'abord (`name_en`) : « Munich » sur la carte, « München »
// sur le panneau (demande du 31 décembre 2026 : plus d'anglais). Les styles sont
// générés : on les lit, on ne les édite pas.
// ---------------------------------------------------------------------------

export function withLocalNames(style: StyleSpecification): StyleSpecification {
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.length === 2 && value[0] === "get" && value[1] === "name_en" ? ["get", "name"] : value.map(walk);
    }
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, walk(inner)]));
    }
    return value;
  };
  return { ...style, layers: walk(style.layers) as StyleSpecification["layers"] };
}

export const MAP_DARK_STYLE = withLocalNames(APPLE_DARK_STYLE as unknown as StyleSpecification);
export const MAP_LIGHT_STYLE = withLocalNames(APPLE_LIGHT_STYLE as unknown as StyleSpecification);
