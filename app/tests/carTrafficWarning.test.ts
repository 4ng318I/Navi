import { beforeEach, describe, expect, it, vi } from "vitest";

// Le moteur est remplacé : ces tests portent sur **ce qu'on dit du trafic**,
// pas sur ce que TomTom répond.
vi.mock("../src/navigation/car/carRoute", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/navigation/car/carRoute")>();
  return { ...real, getCarRoutes: vi.fn(), hasLiveEngine: vi.fn(() => true) };
});
vi.mock("../src/navigation/car/tolls", () => ({
  priceRoute: vi.fn(async () => ({ kind: "free" })),
  formatPrice: (cents: number) => `${(cents / 100).toFixed(2)} €`,
}));

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CarNavigationPanel } from "../src/navigation/car/CarNavigationPanel";
import { getCarProposals } from "../src/navigation/car/proposals";
import { getCarRoutes, hasLiveEngine, type CarRoute } from "../src/navigation/car/carRoute";
import { TRAFFIC_STALE_MS, trafficCheckDelay, trafficWarning } from "../src/navigation/car/trafficHealth";
import type { CarNavSession } from "../src/navigation/car/useCarNavigation";
import type { LonLat } from "../src/types";

// ---------------------------------------------------------------------------
// **Ne jamais présenter un itinéraire sans trafic comme s'il en tenait compte.**
//
// Deux trous, tous deux invisibles au code, tous deux gardés ici :
//
//   1. Sans clé TomTom, le calcul retombe sur OSRM (`live: false`) et il n'y a
//      qu'une proposition — donc, depuis l'alpha.4, départ direct et plus
//      d'écran de choix. L'avertissement qui vivait là-bas ne pouvait plus être
//      lu. Il est désormais dans le bandeau, tout le trajet.
//   2. Avec clé, la réévaluation périodique échoue en silence. Au bout de dix
//      minutes, l'écran affiche des bouchons d'il y a un quart d'heure comme
//      s'ils étaient de maintenant.
//
// Le dernier bloc **rend vraiment le panneau** : la décision peut être juste et
// l'avertissement absent de l'écran — c'est exactement le défaut qu'on répare.
// Retirer `<TrafficNote>` de `CarNavigationPanel` fait échouer ces tests-là.
// ---------------------------------------------------------------------------

const AT: LonLat[] = [
  { lon: 2.33, lat: 48.86 },
  { lon: 4.84, lat: 45.76 },
];

/** Un itinéraire réduit à ce que ces tests regardent. */
const route = (live: boolean): CarRoute =>
  ({
    live,
    points: [],
    steps: [],
    traffic: [],
    distanceMeters: 42_000,
    durationSeconds: 2_400,
    trafficDelaySeconds: live ? 0 : null,
  }) as unknown as CarRoute;

const NOW = Date.UTC(2026, 11, 31, 10, 0, 0);

beforeEach(() => {
  vi.mocked(getCarRoutes).mockReset();
  vi.mocked(hasLiveEngine).mockReturnValue(true);
});

describe("ce qu'il faut dire du trafic", () => {
  it("sans clé et une seule route : il y a un avertissement", async () => {
    // Le cas complet, de bout en bout : pas de moteur en direct → une seule
    // proposition → `live: false` → avertissement. C'est le chemin par lequel
    // l'ancien message avait disparu de l'écran.
    vi.mocked(hasLiveEngine).mockReturnValue(false);
    vi.mocked(getCarRoutes).mockResolvedValue([route(false)]);

    const found = await getCarProposals(AT);
    expect(found).toHaveLength(1);
    expect(found[0].route.live).toBe(false);

    expect(
      trafficWarning({ arrived: false, live: found[0].route.live, lastTrafficAt: null, now: NOW })
    ).toEqual({ kind: "noLive" });
  });

  it("route avec trafic récent : aucun avertissement", () => {
    expect(
      trafficWarning({ arrived: false, live: true, lastTrafficAt: NOW - 2 * 60_000, now: NOW })
    ).toEqual({ kind: "none" });
    // Juste avant le seuil, on se tait encore : dix minutes laissent passer
    // trois réévaluations ratées, ce qui est le but.
    expect(
      trafficWarning({ arrived: false, live: true, lastTrafficAt: NOW - (TRAFFIC_STALE_MS - 1), now: NOW })
    ).toEqual({ kind: "none" });
  });

  it("plus de dix minutes sans données : on le dit, et on se tait dès qu'elles reviennent", () => {
    const stale = trafficWarning({
      arrived: false,
      live: true,
      lastTrafficAt: NOW - 12 * 60_000,
      now: NOW,
    });
    expect(stale).toEqual({ kind: "stale", minutes: 12 });

    // Une réévaluation réussie réécrit l'horodatage : l'avertissement disparaît
    // sans que rien d'autre ait à être remis à zéro.
    expect(trafficWarning({ arrived: false, live: true, lastTrafficAt: NOW, now: NOW })).toEqual({
      kind: "none",
    });
  });

  it("un recalcul qui rend une route sans trafic : il y a un avertissement", () => {
    // Le parcours précédent avait du trafic, et son horodatage était frais. Ce
    // qui compte est la **nature du parcours suivi**, pas l'âge de la dernière
    // mesure : sinon un recalcul tombé sur OSRM (réseau, 429) passerait pour un
    // trajet au trafic connu pendant dix minutes.
    expect(
      trafficWarning({ arrived: false, live: false, lastTrafficAt: NOW - 1000, now: NOW })
    ).toEqual({ kind: "noLive" });
  });

  it("destination atteinte : aucun avertissement, quel que soit le trafic", () => {
    expect(trafficWarning({ arrived: true, live: false, lastTrafficAt: null, now: NOW })).toEqual({
      kind: "none",
    });
    expect(
      trafficWarning({ arrived: true, live: true, lastTrafficAt: NOW - 40 * 60_000, now: NOW })
    ).toEqual({ kind: "none" });
  });

  it("un examen plus ancien que le trafic ne reproche rien", () => {
    // L'horloge de l'avertissement est l'instant du dernier examen, écrit par
    // son minuteur — jamais `Date.now()` lu pendant un rendu, même règle que
    // l'heure d'arrivée. Tant qu'aucun examen n'a eu lieu, cet instant vaut
    // zéro : la durée écoulée est négative, et il n'y a rien à dire.
    expect(trafficWarning({ arrived: false, live: true, lastTrafficAt: NOW, now: 0 })).toEqual({
      kind: "none",
    });
  });

  it("sans parcours, il n'y a rien à dire", () => {
    // Le bandeau annonce déjà « calcul de l'itinéraire » : un avertissement de
    // plus à cet instant ne décrirait rien.
    expect(trafficWarning({ arrived: false, live: null, lastTrafficAt: null, now: NOW })).toEqual({
      kind: "none",
    });
  });
});

describe("le minuteur qui fait apparaître l'avertissement sans relevé GPS", () => {
  it("se pose à l'instant exact où le trafic devient périmé", () => {
    expect(trafficCheckDelay(NOW - 4 * 60_000, NOW)).toBe(TRAFFIC_STALE_MS - 4 * 60_000);
  });

  it("puis à chaque minute entamée, puisque le nombre affiché change", () => {
    expect(trafficCheckDelay(NOW - (TRAFFIC_STALE_MS + 20_000), NOW)).toBe(40_000);
    expect(trafficCheckDelay(NOW - (TRAFFIC_STALE_MS + 90_000), NOW)).toBe(30_000);
  });

  it("jamais zéro : un minuteur nul se rejouerait en boucle dans le même instant", () => {
    expect(trafficCheckDelay(NOW - TRAFFIC_STALE_MS, NOW)).toBeGreaterThanOrEqual(250);
  });
});

// ---------------------------------------------------------------------------
// Le panneau lui-même. Rendu pour de bon (`react-dom/server`), sans navigateur :
// c'est la seule façon de prouver que l'avertissement **est à l'écran** et non
// seulement décidé quelque part. Les textes sortent en anglais, langue par
// défaut hors navigateur (`src/i18n`).
// ---------------------------------------------------------------------------

/** Une session de guidage réduite à ce que le panneau lit. */
function session(overrides: Partial<CarNavSession>): CarNavSession {
  return {
    active: true,
    status: "running",
    proposals: null,
    proposalsAt: null,
    chosen: null,
    route: route(true),
    progress: null,
    speed: { kmh: null, limitKmh: null, over: false, stale: false },
    alert: null,
    error: null,
    rerouting: false,
    trafficGainSeconds: null,
    eta: null,
    follow: true,
    trafficSpans: [],
    trafficWarning: { kind: "none" },
    destinationName: null,
    mapRoute: null,
    map: null,
    choose: () => {},
    start: () => {},
    startFastest: () => {},
    stop: () => {},
    recenter: () => {},
    notifyPan: () => {},
    simulating: false,
    toggleSimulation: () => {},
    ...overrides,
  } as CarNavSession;
}

const render = (overrides: Partial<CarNavSession>) =>
  renderToStaticMarkup(createElement(CarNavigationPanel, { session: session(overrides) }));

describe("le panneau de guidage affiche l'avertissement", () => {
  it("« sans trafic en direct » est écrit dans le bandeau", () => {
    const html = render({ trafficWarning: { kind: "noLive" } });
    expect(html).toContain("is-no-traffic");
    expect(html).toContain("Sin tráfico en directo");
    // **Sous la manœuvre, pas dessus** : la note est une enfant du bandeau,
    // placée après lui, et rien ne recouvre l'instruction.
    expect(html.indexOf("nav-banner")).toBeLessThan(html.indexOf("is-no-traffic"));
  });

  it("« trafic non rafraîchi » porte le nombre de minutes", () => {
    const html = render({ trafficWarning: { kind: "stale", minutes: 14 } });
    expect(html).toContain("is-no-traffic");
    expect(html).toContain("14 min");
  });

  it("rien n'est écrit quand le trafic est frais", () => {
    expect(render({ trafficWarning: { kind: "none" } })).not.toContain("is-no-traffic");
  });

  it("rien n'est écrit une fois arrivé", () => {
    // La session ne rend `none` qu'une fois arrivée (testé plus haut) ; on
    // vérifie ici que le panneau n'écrit alors rien de son côté non plus.
    const html = render({ status: "arrived", trafficWarning: { kind: "none" } });
    expect(html).not.toContain("is-no-traffic");
  });

  it("l'écran de choix, lui, n'en parle plus", () => {
    // L'avertissement « sans clé » a quitté `RouteChoice` : il ne pouvait plus
    // s'y voir, et le laisser aurait fait deux messages pour un seul fait.
    const html = renderToStaticMarkup(
      createElement(CarNavigationPanel, {
        session: session({ status: "choosing", proposals: null }),
      })
    );
    expect(html).not.toContain("car-choice-hint");
  });
});
