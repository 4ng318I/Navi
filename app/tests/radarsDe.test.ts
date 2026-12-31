import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pathThrough } from "../src/navigation/car/incidents";
import { RADARS_DE, type PackedRadarDe } from "../src/navigation/car/data/radarsDe";
import { radarsOnPath } from "../src/navigation/car/radarsDe";

// Dix kilomètres plein nord, en deux sommets.
const north = pathThrough([
  { lon: 10.9, lat: 48.3 },
  { lon: 10.9, lat: 48.39 },
]);
const at = (lat: number, more: Partial<{ lon: number; kmh: number; heading: number; kind: "speed" | "light" }> = {}): PackedRadarDe => [
  lat, more.lon ?? 10.9001, more.kind ?? "speed", more.kmh ?? 80, "B17", "Königsbrunn", more.heading ?? -1,
];

describe("les radars d'Allemagne sur l'itinéraire", () => {
  it("les compte dans l'ordre du trajet, avec l'endroit", () => {
    const found = radarsOnPath(north, [at(48.35, { kind: "light" }), at(48.31)]);
    expect(found.map((r) => [Math.round(r.atMeters / 100), r.light, r.kmh, r.road, r.place])).toEqual([
      [11, false, 80, "B17", "Königsbrunn"],
      [56, true, 80, "B17", "Königsbrunn"],
    ]);
  });

  it("écarte la rue d'à côté et le sens opposé", () => {
    expect(radarsOnPath(north, [at(48.35, { lon: 10.901 })])).toEqual([]);
    expect(radarsOnPath(north, [at(48.35, { heading: 180 })])).toEqual([]);
    expect(radarsOnPath(north, [at(48.35, { heading: 10 })])).toHaveLength(1);
  });

  it("ne compte qu'une fois deux appareils du même endroit", () => {
    const found = radarsOnPath(north, [at(48.35, { kmh: 0 }), at(48.3503, { kmh: 100 })]);
    expect(found).toHaveLength(1);
    expect(found[0].kmh).toBe(100);
  });
});

describe("la liste engendrée", () => {
  it("est allemande, triée et plausible", () => {
    expect(RADARS_DE.length).toBeGreaterThan(2000);
    for (const [lat, lon, , kmh] of RADARS_DE) {
      expect(lat > 47.2 && lat < 55.1 && lon > 5.8 && lon < 15.1).toBe(true);
      expect(kmh >= 0 && kmh <= 130).toBe(true);
    }
  });
});

describe("au volant", () => {
  // § 23 al. 1c StVO : aucun avertissement de radar pendant la conduite.
  it("le guidage ne connaît pas la liste allemande", () => {
    for (const file of ["useCarNavigation.ts", "CarNavigationPanel.tsx", "radars.ts"]) {
      const code = readFileSync(new URL(`../src/navigation/car/${file}`, import.meta.url), "utf8");
      expect(code).not.toMatch(/(from|import\()\s*"[^"]*radarsDe"/);
    }
  });
});
