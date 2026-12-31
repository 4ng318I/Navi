import type { LayerSpecification, StyleSpecification } from "maplibre-gl";
import { APPLE_DARK_STYLE } from "./appleDark";
import { APPLE_LIGHT_STYLE } from "./appleLight";

// ---------------------------------------------------------------------------
// Ce que Navi change aux deux styles d'origine. Ils sont **générés** : on les
// lit, on ne les édite pas, et une fusion du projet d'origine reste simple.
//
// - **Les noms tels qu'ils sont écrits sur place**, comme les panneaux. Le style
//   d'origine les veut en anglais d'abord (`name_en`) : « Munich ».
// - **Un mode sombre qui se lit** (31 décembre 2026 : « quand il zoome, la carte
//   devient noire »). Au zoom de conduite, l'écran n'est plus que du sol et des
//   rues, et l'original les peint presque de la même teinte (`#494b54` sur
//   `#292b30`, contraste 1,6). Ici le sol est plus clair, les rues nettement
//   plus que lui, les noms presque blancs. Contrastes gardés par
//   `tests/mapStyle.test.ts`.
// - **Des rues et leurs noms sur l'imagerie** (`HYBRID_LAYERS`), pour conduire
//   avec.
// ---------------------------------------------------------------------------

/** Teinte d'origine → teinte de Navi. Une teinte absente d'ici reste telle quelle. */
const NIGHT: Record<string, string> = {
  // Sol et zones
  "#292b30": "#38404d",
  "#2e3036": "#3d4654",
  "#30333c": "#454e5d",
  "#322c34": "#50424f",
  "#343126": "#55503f",
  "#36332a": "#5e5745",
  "#353b42": "#5b6671",
  // Verts
  "#20402c": "#2f5b43",
  "#22432e": "#33664b",
  "#244630": "#36624b",
  "#284a30": "#3d6e53",
  "#283528": "#3b5247",
  "#325a40": "#4a7f61",
  "#213836": "#33575a",
  // Eau
  "#183352": "#2a6099",
  "#224a73": "#4384c2",
  // Bâtiments
  "#33353c": "#485161",
  "#383a42": "#4b5566",
  "#3f4149": "#616c7f",
  // Bords des rues
  "#1d1e22": "#232933",
  "#202126": "#252b35",
  "#34324a": "#33365c",
  // Rues, de la plus petite à la plus grande
  "#474952": "#74808f",
  "#494b54": "#8f99aa",
  "#474b57": "#76808f",
  "#42444c": "#8a94a5",
  "#595b65": "#b4bccb",
  "#4a4c55": "#a3acbc",
  "#666872": "#d3d9e4",
  "#66628a": "#969ce0",
  "#7d79a3": "#b3b8f5",
  "#54565f": "#76808f",
  // Noms
  "#a0a0aa": "#ffffff",
  "#8e8e99": "#d0d5de",
  "#9a9aa5": "#d0d5de",
  "#a8a8b2": "#eceff4",
  "#5b8fc9": "#a6d0fa",
};

function rewrite(value: unknown, change: (value: unknown) => unknown): unknown {
  const changed = change(value);
  if (changed !== value) return changed;
  if (Array.isArray(value)) return value.map((inner) => rewrite(inner, change));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, rewrite(inner, change)]));
  }
  return value;
}

const localName = (value: unknown) =>
  Array.isArray(value) && value.length === 2 && value[0] === "get" && value[1] === "name_en" ? ["get", "name"] : value;
const nightColor = (value: unknown) => (typeof value === "string" ? (NIGHT[value.toLowerCase()] ?? value) : value);

/** Les noms de rue, plus gros en approchant : on les lit d'un coup d'œil, au volant. */
function readableStreetNames(layer: LayerSpecification): LayerSpecification {
  if (layer.type !== "symbol" || !/^highway-name-(minor|major)$/.test(layer.id)) return layer;
  return { ...layer, layout: { ...layer.layout, "text-size": ["interpolate", ["linear"], ["zoom"], 13, 12, 15, 14, 17, 17] } };
}

function adapt(style: StyleSpecification, ...changes: ((value: unknown) => unknown)[]): StyleSpecification {
  const layers = changes.reduce<unknown>((value, change) => rewrite(value, change), style.layers) as LayerSpecification[];
  return { ...style, layers: layers.map(readableStreetNames) };
}

export const MAP_DARK_STYLE = adapt(APPLE_DARK_STYLE as unknown as StyleSpecification, localName, nightColor);
export const MAP_LIGHT_STYLE = adapt(APPLE_LIGHT_STYLE as unknown as StyleSpecification, localName);

/** Le sol sous l'imagerie : une photo qui n'est pas encore arrivée n'est plus un trou noir. */
export const HYBRID_GROUND: LayerSpecification = {
  id: "satellite-ground",
  type: "background",
  paint: { "background-color": NIGHT["#292b30"] },
};

const HYBRID_ROAD = /^(road|bridge|tunnel)_(minor|street|link|secondary_tertiary|trunk_primary|motorway|motorway_link)$/;

/** Rues et noms de rue par-dessus l'imagerie, lus dans les mêmes tuiles que le plan. */
export const HYBRID_LAYERS: LayerSpecification[] = MAP_DARK_STYLE.layers.flatMap((layer): LayerSpecification[] => {
  if (layer.type === "line" && HYBRID_ROAD.test(layer.id)) {
    return [{ ...layer, minzoom: Math.max(12, layer.minzoom ?? 0), paint: { ...layer.paint, "line-color": "#ffffff", "line-opacity": 0.38 } }];
  }
  return layer.type === "symbol" && /^highway-name-(minor|major)$/.test(layer.id) ? [layer] : [];
});
