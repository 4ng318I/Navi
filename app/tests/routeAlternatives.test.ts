import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/navigation/car/carRoute", () => ({ getCarRoutes: vi.fn(), hasLiveEngine: vi.fn(() => true) }));
vi.mock("../src/navigation/car/tolls", () => ({
  priceRoute: vi.fn(async () => ({ kind: "free" })),
  formatPrice: (cents: number) => `${cents}`,
}));
vi.mock("../src/navigation/car/data/stopsDe", () => ({
  COVERED: { 47: [9] },
  // Rangée 40, colonne 580 : 47,40° N, 10,80° E ; deux feux à dix mètres, un autre à 500 m.
  SIGNALS: `${(40 * 2000 + 580).toString(36)},${[0, 10_000, 500_000].map((n) => n.toString(36).padStart(4, "0")).join("")}`,
  CROSSINGS: "",
}));

import { getCarRoutes, type CarRoute } from "../src/navigation/car/carRoute";
import { closestToKept, gainToLeave, guidedRoute, sharedShare } from "../src/navigation/car/keepRoute";
import { pathThrough } from "../src/navigation/car/incidents";
import { alternates, getCarProposals } from "../src/navigation/car/proposals";
import { proposalFacts, proposalName } from "../src/navigation/car/proposalChoices";
import { countStops, type RouteStops } from "../src/navigation/car/stops";
import type { LonLat } from "../src/types";

// ---------------------------------------------------------------------------
// Demande du 31 décembre 2026 : montrer au moins deux chemins — le normal et un
// plus court ou avec moins d'arrêts — et rester sur celui qu'on a choisi.
// ---------------------------------------------------------------------------

const from: LonLat = { lon: 10.8, lat: 47.4 };
const to: LonLat = { lon: 10.9, lat: 47.4 };
/** Un trajet qui s'écarte vers le nord de `bow` degrés : chaque écart est une autre route. */
const route = (seconds: number, bow: number, meters = 8000 + bow * 100_000): CarRoute => {
  const { points, measures } = pathThrough([from, { lon: 10.85, lat: 47.4 + bow }, to]);
  return { points, measures, durationSeconds: seconds, distanceMeters: meters, trafficDelaySeconds: 0, live: true } as unknown as CarRoute;
};
const candidate = (r: CarRoute, stops: RouteStops | null = null) => ({ route: r, toll: { kind: "free" } as const, stops });

beforeEach(() => vi.mocked(getCarRoutes).mockReset());

describe("les parcours proposés", () => {
  it("sans péage, ne jette plus les rechanges de TomTom, et demande le plus court", async () => {
    const [fast, other, short] = [route(1200, 0.05), route(1300, 0.08), route(1500, 0)];
    vi.mocked(getCarRoutes).mockImplementation(async (_, options) => (options?.shortest ? [short] : [fast, other]));
    const found = await getCarProposals([from, to]);
    expect(found.map((p) => p.route)).toEqual([fast, short, other]);
    expect(found.map((p) => proposalName(p, found))).toEqual(["Schnellste", "Kürzeste", "Alternative"]);
    // Aucun péage croisé : le calcul « sans péage » n'est pas payé.
    expect(vi.mocked(getCarRoutes).mock.calls.some(([, options]) => options?.avoidTolls)).toBe(false);
  });

  it("le plus court en échec n'empêche pas les autres", async () => {
    const far: LonLat = { lon: 10.91, lat: 47.4 };
    vi.mocked(getCarRoutes).mockImplementation(async (_, options) => {
      if (options?.shortest) throw new Error("expiré");
      return [route(1200, 0.05), route(1300, 0.08)];
    });
    expect((await getCarProposals([from, far])).map((p) => p.id)).toEqual(["free", "other"]);
  });

  it("n'étiquette que ce qui est vrai, sans doublon ni détour absurde", () => {
    const fast = candidate(route(1200, 0.05), { signals: 12, crossings: 1 });
    const same = candidate(route(1250, 0.05, 5000));
    const absurd = candidate(route(4000, 0, 4000));
    const calm = candidate(route(1400, 0.09), { signals: 5, crossings: 0 });
    const almost = candidate(route(1350, 0.12), { signals: 11, crossings: 0 });
    const found = alternates(fast, [fast.route], [same, absurd, calm, almost], 2);
    expect(found.map((p) => [p.id, p.route])).toEqual([
      ["calm", calm.route],
      ["other", almost.route],
    ]);
  });

  it("dit la longueur, le trafic, les feux et les trains", () => {
    const one = { ...candidate(route(1200, 0, 9234), { signals: 8, crossings: 1 }), id: "free" as const };
    expect(proposalFacts(one, [one])).toEqual(["9.2 km", "ohne Stau", "~8 Ampeln", "1 Bahnübergang"]);
  });
});

describe("les feux du parcours", () => {
  it("compte un carrefour une fois, et se tait hors d'Allemagne", async () => {
    // Deux feux au départ, le troisième à cinq cents mètres au nord.
    const north = pathThrough([{ lon: 10.8, lat: 47.399 }, { lon: 10.8, lat: 47.41 }]);
    expect(await countStops(north)).toEqual({ signals: 2, crossings: 0 });
    expect(await countStops(pathThrough([{ lon: 2.3, lat: 48.8 }, { lon: 2.4, lat: 48.8 }]))).toBeNull();
  });
});

describe("rester sur le parcours choisi", () => {
  const chosen = route(1500, 0);
  const kept = { path: chosen, extraSeconds: 300 };

  it("reconnaît une même route", () => {
    expect(sharedShare(chosen.points, chosen.points)).toBe(1);
    expect(sharedShare(chosen.points, route(1200, 0.05).points)).toBeLessThan(0.2);
  });

  it("au départ, l'épingle ; refusée, part par le plus rapide et le dit", async () => {
    vi.mocked(getCarRoutes).mockResolvedValue([chosen]);
    expect(await guidedRoute([from, to], { guidance: true }, kept, false)).toMatchObject({ route: chosen, lost: false });
    const options = vi.mocked(getCarRoutes).mock.calls[0][1];
    expect(options?.following?.length).toBeGreaterThan(1);
    expect(options?.guidance).toBe(true);

    const fast = route(1200, 0.05);
    vi.mocked(getCarRoutes).mockImplementation(async (_, o) => {
      if (o?.following) throw new Error("400");
      return [fast];
    });
    expect(await guidedRoute([from, to], {}, kept, false)).toEqual({ route: fast, kept: null, lost: true });
    // Un moteur qui répond, mais par une autre route : pareil.
    vi.mocked(getCarRoutes).mockResolvedValue([fast]);
    expect(await guidedRoute([from, to], {}, kept, false)).toMatchObject({ lost: true });
  });

  it("après un écart, préfère la rechange qui le rejoint, si elle ne coûte pas trop", () => {
    const fast = route(1200, 0.05);
    expect(closestToKept([fast, route(1550, 0)], kept).durationSeconds).toBe(1550);
    expect(closestToKept([fast, route(1700, 0)], kept)).toBe(fast);
  });

  it("le trafic ne l'annule que pour un gain au-delà du retard accepté", () => {
    expect(gainToLeave(120, null, 1)).toBe(120);
    expect(gainToLeave(120, kept, 1)).toBe(420);
    expect(gainToLeave(120, kept, 0.5)).toBe(270);
  });
});
