import { beforeEach, describe, expect, it, vi } from "vitest";

// Le moteur est remplacé : ces tests portent sur **ce qu'on propose et comment
// on part**, pas sur ce que TomTom répond.
vi.mock("../src/navigation/car/carRoute", () => ({
  getCarRoutes: vi.fn(),
  hasLiveEngine: vi.fn(() => true),
}));
vi.mock("../src/navigation/car/tolls", () => ({
  priceRoute: vi.fn(),
  formatPrice: (cents: number) => `${(cents / 100).toFixed(2)} €`,
}));

import { fastestProposal, getCarProposals, type CarProposal } from "../src/navigation/car/proposals";
import { drivingCenter } from "../src/navigation/car/carCamera";
import { getCarRoutes, hasLiveEngine, type CarRoute } from "../src/navigation/car/carRoute";
import { priceRoute } from "../src/navigation/car/tolls";
import type { LonLat } from "../src/types";

// ---------------------------------------------------------------------------
// Ce que ces tests protègent : **le chemin qui mène de « Démarrer » à la carte
// qui suit la voiture.**
//
// Le défaut d'origine, relevé sur le téléphone le 31 décembre 2026 : après
// « Démarrer », la carte ne s'approchait pas et il fallait zoomer aux doigts.
// Deux causes, chacune gardée ici par ce qu'on peut en éprouver sans voiture :
//
//   1. « Démarrer » ouvrait l'écran de choix **même quand il n'y avait qu'un
//      seul itinéraire**, et tant qu'on n'avait pas touché sa bulle, la session
//      ne rendait aucune caméra. D'où le départ direct à une proposition — et
//      les cas de `proposals.ts` qui n'en rendent qu'une, vérifiés ici pour que
//      « une seule proposition » veuille bien dire « un seul chemin ».
//   2. La caméra attendait le **premier relevé** du suivi de navigation. D'où
//      `drivingCenter`, qui se rabat sur la dernière position connue.
// ---------------------------------------------------------------------------

const AT: LonLat[] = [
  { lon: 2.33, lat: 48.86 },
  { lon: 4.84, lat: 45.76 },
];

/** Un itinéraire réduit à ce que ces tests regardent : sa durée. */
const route = (seconds: number, name = ""): CarRoute =>
  ({ durationSeconds: seconds, points: [], name }) as unknown as CarRoute;

const proposal = (id: CarProposal["id"], seconds: number): CarProposal =>
  ({ id, route: route(seconds), toll: { kind: "free" } }) as CarProposal;

beforeEach(() => {
  vi.mocked(getCarRoutes).mockReset();
  vi.mocked(priceRoute).mockReset();
  vi.mocked(hasLiveEngine).mockReturnValue(true);
});

describe("fastestProposal", () => {
  it("rend la proposition la plus rapide, et non celle qui porte l'étiquette « fast »", () => {
    // Le cas n'arrive pas avec TomTom, qui classe par durée — mais le gros
    // bouton promet « le plus rapide », et cette promesse ne doit pas dépendre
    // de l'ordre d'une liste ni d'un identifiant.
    const list = [proposal("free", 7200), proposal("fast", 5400), proposal("cheap", 8600)];
    expect(fastestProposal(list)?.id).toBe("fast");
    expect(fastestProposal([proposal("cheap", 3000), proposal("fast", 4000)])?.id).toBe("cheap");
  });

  it("rend la seule proposition quand il n'y en a qu'une", () => {
    expect(fastestProposal([proposal("free", 900)])?.id).toBe("free");
  });

  it("ne rend rien d'une liste vide", () => {
    expect(fastestProposal([])).toBeNull();
  });
});

describe("une seule proposition veut dire un seul chemin", () => {
  // C'est la condition du départ direct : la session part d'elle-même dès que
  // `getCarProposals` n'en rend qu'une. Si l'un de ces cas rendait une
  // proposition alors qu'un autre chemin existait, on partirait sans l'avoir
  // montré.

  it("sans clé TomTom : un seul itinéraire, et rien d'autre à comparer", async () => {
    vi.mocked(hasLiveEngine).mockReturnValue(false);
    vi.mocked(getCarRoutes).mockResolvedValue([route(3600, "osrm")]);

    const found = await getCarProposals(AT);

    expect(found).toHaveLength(1);
    expect(found[0].id).toBe("fast");
    // Un seul appel : OSRM ne sait pas éviter les péages, il n'y a pas de
    // second parcours à demander.
    expect(getCarRoutes).toHaveBeenCalledTimes(1);
  });

  it("le plus rapide sans péage : « sans péage » est le seul chemin, pas une variante", async () => {
    // Le piège que `docs/ESTADO.md` signalait : ne pas prendre une proposition
    // étiquetée « sans péage » pour un choix unique sans avoir vérifié.
    // `proposals.ts` ne la rend seule que lorsque le trajet **le plus rapide**
    // ne croise aucun péage — il n'y a alors rien à opposer.
    vi.mocked(getCarRoutes).mockResolvedValue([route(1800, "direct")]);
    vi.mocked(priceRoute).mockResolvedValue({ kind: "free" });

    const found = await getCarProposals(AT);

    expect(found).toHaveLength(1);
    expect(found[0].id).toBe("free");
    expect(found[0].route.name).toBe("direct");
  });

  it("avec un péage et un contournement gratuit, deux propositions : on ne part pas seul", async () => {
    vi.mocked(getCarRoutes).mockImplementation(((_points: LonLat[], options?: { avoidTolls?: boolean }) =>
      Promise.resolve(options?.avoidTolls ? [route(9000, "gratuit")] : [route(5400, "péage")])) as never);
    vi.mocked(priceRoute).mockImplementation(((r: CarRoute) =>
      Promise.resolve(r.name === "gratuit" ? { kind: "free" } : { kind: "priced", cents: 4130 })) as never);

    const found = await getCarProposals(AT);

    expect(found.map((p) => p.id)).toEqual(["free", "fast"]);
    // Et c'est bien le payant qui est le plus rapide : le gros bouton partira
    // par lui, en l'annonçant.
    expect(fastestProposal(found)?.id).toBe("fast");
  });
});

describe("drivingCenter", () => {
  const tracked = { lon: 2.3, lat: 48.8 };
  const known = { lon: 2.1, lat: 48.9 };

  it("suit le relevé du guidage dès qu'il y en a un", () => {
    expect(drivingCenter(tracked, true, known)).toEqual({ center: tracked, fresh: true });
  });

  it("se pose sur la dernière position connue tant que le relevé n'est pas arrivé", () => {
    // C'est la seconde cause du défaut : sans ce repli, la carte restait au
    // cadrage du panneau d'itinéraire le temps que le GPS réponde.
    expect(drivingCenter(null, false, known)).toEqual({ center: known, fresh: false });
    // Un relevé sans centre encore calculé compte pareil : ce qui décide est
    // d'avoir un centre, pas d'avoir un relevé.
    expect(drivingCenter(null, true, known)).toEqual({ center: known, fresh: false });
  });

  it("ne cadre rien quand aucune position n'est connue", () => {
    // La carte reste où elle est : la poser au hasard serait pire.
    expect(drivingCenter(null, false, null)).toBeNull();
    expect(drivingCenter(null, false, undefined)).toBeNull();
  });
});
