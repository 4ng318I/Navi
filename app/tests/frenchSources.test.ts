import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Navi se construit sans les sources françaises ni la synchronisation. Les
// autres tests les rallument (`vitest.config.ts`) ; ici, on charge
// l'application telle qu'elle est livrée et on regarde ce qui part.

const requests: string[] = [];

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_FRENCH_SOURCES", "");
  vi.stubEnv("VITE_SYNC", "");
  requests.length = 0;
  vi.stubGlobal("fetch", async (url: string | URL) => {
    requests.push(String(url));
    return new Response("{}", { status: 503 });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const FRENCH = /gouv\.fr|geopf\.fr|meteofrance|\/api\/traffic/;
const augsburg = { lon: 10.9, lat: 48.36 };

describe("les sources françaises, éteintes", () => {
  it("ni l'adresse, ni la position, ni la zone ne partent vers la France", async () => {
    const { geocodeAddress, reverseGeocode, searchPlaces } = await import("../src/services/geocode");
    const { getArea } = await import("../src/services/weather");
    const { loadFuelStations } = await import("../src/live/fuel");
    const { countAddresses } = await import("../src/services/offline/addresses");
    const { getTrafficEvents } = await import("../src/services/traffic");

    await searchPlaces("Maximilianstraße 1, 86150 Augsburg", augsburg).catch(() => []);
    await geocodeAddress("Maximilianstraße 1, 86150 Augsburg");
    expect(await reverseGeocode(augsburg.lon, augsburg.lat)).toBeNull();
    expect(await getArea(augsburg)).toEqual({});
    await loadFuelStations([10.8, 48.3, 10.9, 48.4], "e10");
    expect(await countAddresses([10.8, 48.3, 10.9, 48.4])).toBe(0);
    expect(await getTrafficEvents()).toEqual([]);

    // Le témoin : les sources qui servent en Allemagne, elles, sont interrogées.
    expect(requests.some((url) => url.includes("photon"))).toBe(true);
    expect(requests.filter((url) => FRENCH.test(url))).toEqual([]);
  });

  it("aucune tuile de l'IGN, même dans l'ouest de l'Allemagne", async () => {
    const { CONFIG } = await import("../src/config");
    expect(CONFIG.SATELLITE_IGN_AREAS).toEqual([]);
    expect(CONFIG.SATELLITE_ATTRIBUTION).not.toContain("IGN");
  });

  it("le lien de synchronisation d'une page web n'ouvre rien", async () => {
    const { resolveIncoming } = await import("../src/services/incoming");
    const action = await resolveIncoming("myosm-sync://lier?url=https%3A%2F%2Fexemple.de&code=ABCD-2345");
    expect(action?.kind).not.toBe("sync");
  });
});
