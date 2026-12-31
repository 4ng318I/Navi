import { describe, expect, it, vi } from "vitest";
import type { LayerSpecification } from "maplibre-gl";
import { HYBRID_GROUND, HYBRID_LAYERS, MAP_DARK_STYLE } from "../src/styles/localNames";
import { DRIVER_AT, ZOOM_MAX, zoomFor } from "../src/navigation/car/carCamera";

// « Quand il zoome, la carte devient noire » (signalé le 31 décembre 2026).

const paint = (id: string) => (MAP_DARK_STYLE.layers.find((layer) => layer.id === id) as LayerSpecification).paint as Record<string, unknown>;

/** Contraste de deux teintes (`#rrggbb`), à la manière de WCAG : 1 = identiques. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** La teinte d'une couche au zoom de conduite : la dernière d'une interpolation. */
const colorOf = (value: unknown) => String(Array.isArray(value) ? value[value.length - 1] : value);

describe("carte sombre", () => {
  const ground = colorOf(paint("background")["background-color"]);

  it("les rues se détachent du sol, les plus petites aussi", () => {
    for (const id of ["road_minor", "road_secondary_tertiary", "road_trunk_primary", "road_motorway", "bridge_street", "tunnel_minor"]) {
      expect(contrast(colorOf(paint(id)["line-color"]), ground), id).toBeGreaterThan(3);
    }
  });

  it("les noms de rue se lisent", () => {
    expect(contrast(colorOf(paint("highway-name-minor")["text-color"]), ground)).toBeGreaterThan(8);
  });

  it("l'imagerie porte les rues, leurs noms et un sol qui n'est pas noir", () => {
    expect(HYBRID_LAYERS.map((layer) => layer.id)).toEqual(expect.arrayContaining(["road_minor", "road_motorway", "highway-name-minor", "highway-name-major"]));
    expect(HYBRID_GROUND.type).toBe("background");
  });
});

describe("cadrage en voiture", () => {
  it("la manœuvre tient dans l'écran, sous le bandeau", () => {
    vi.stubGlobal("window", { innerHeight: 900 });
    for (const meters of [250, 600, 2000]) {
      const zoom = zoomFor(meters, 48);
      // MapLibre : 512 pixels pour la Terre entière au zoom 0.
      const metersPerPixel = (40_075_016.686 * Math.cos((48 * Math.PI) / 180)) / (512 * 2 ** zoom);
      expect(meters / metersPerPixel, `${meters} m`).toBeLessThan(900 * (DRIVER_AT - 0.2));
    }
    expect(zoomFor(20, 48)).toBe(ZOOM_MAX);
    vi.unstubAllGlobals();
  });
});
