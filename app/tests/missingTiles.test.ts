import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as maplibregl from "maplibre-gl";
import { RETRY_MAX_MS, RETRY_MAX_TILES, createTileRetry, retryDelay } from "../src/services/tileRetry";
import { t } from "../src/i18n";
import { retryMissingTiles } from "../src/components/map/missingTiles";

// Zones noires (signalé le 31 décembre 2026) : MapLibre ne redemande jamais une
// tuile en échec tant qu'elle reste à l'écran.

const tile = { z: 14, x: 8650, y: 5650 };

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("tuiles en échec", () => {
  it("les redemande à intervalles qui s'allongent, jusqu'à ce qu'elles arrivent", () => {
    const refresh = vi.fn();
    const retry = createTileRetry(refresh);
    retry.failed("osm", tile);
    vi.advanceTimersByTime(1_900);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(refresh).toHaveBeenLastCalledWith("osm", [tile]);
    retry.failed("osm", tile); // encore ratée
    vi.advanceTimersByTime(3_800);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledTimes(2);
    retry.loaded("osm", tile);
    vi.advanceTimersByTime(10 * RETRY_MAX_MS);
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(retry.size()).toBe(0);
  });

  it("ne dépasse ni le délai ni le nombre prévus, et repart tout de suite au retour du réseau", () => {
    expect(retryDelay(50)).toBe(RETRY_MAX_MS);
    const refresh = vi.fn();
    const retry = createTileRetry(refresh);
    for (let x = 0; x < RETRY_MAX_TILES + 20; x++) retry.failed("osm", { z: 14, x, y: 1 });
    expect(retry.size()).toBe(RETRY_MAX_TILES);
    retry.now();
    expect(refresh).toHaveBeenCalledTimes(1);
    retry.stop();
    vi.advanceTimersByTime(RETRY_MAX_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe("branchement sur la carte", () => {
  function fakeMap() {
    const listeners = new Map<string, (event: unknown) => void>();
    const source = { url: "https://tuiles/planet", setUrl: vi.fn() };
    const map = {
      on: (type: string, listener: (event: unknown) => void) => void listeners.set(type, listener),
      getSource: (id: string) => (id === "osm" ? source : undefined),
      refreshTiles: vi.fn(),
    };
    return { map, source, fire: (type: string, event: unknown) => listeners.get(type)!(event) };
  }

  it("redemande la tuile sans afficher d'erreur, et la description de la source en l'affichant", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
    vi.stubGlobal("document", { addEventListener: () => {}, removeEventListener: () => {}, visibilityState: "visible" });
    const { map, source, fire } = fakeMap();
    const onError = vi.fn();
    const stop = retryMissingTiles(map as unknown as maplibregl.Map, { current: onError });

    fire("error", { sourceId: "osm", tile: { tileID: { canonical: tile } }, error: { message: "réseau" } });
    expect(onError).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2_100);
    expect(map.refreshTiles).toHaveBeenCalledWith("osm", [tile]);

    fire("error", { sourceId: "osm", error: { message: "réseau" } });
    expect(onError).toHaveBeenLastCalledWith(t("map.loadError"));
    vi.advanceTimersByTime(2_100);
    expect(source.setUrl).toHaveBeenCalledWith(source.url);
    fire("sourcedata", { sourceId: "osm", sourceDataType: "metadata" });
    expect(onError).toHaveBeenLastCalledWith(null);
    stop();
  });

  it("n'insiste pas sur un refus, et dit celui du trafic une seule fois", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
    vi.stubGlobal("document", { addEventListener: () => {}, removeEventListener: () => {}, visibilityState: "visible" });
    const { map, fire } = fakeMap();
    const onError = vi.fn();
    const stop = retryMissingTiles(map as unknown as maplibregl.Map, { current: onError });
    const refused = { sourceId: "traffic-flow-source", tile: { tileID: { canonical: tile } }, error: { message: "403", status: 403 } };
    fire("error", refused);
    fire("error", refused);
    vi.advanceTimersByTime(60_000);
    expect(map.refreshTiles).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(t("traffic.flowRefused", { status: 403 }));
    // Trop de demandes, ou le serveur en panne : cela, si.
    fire("error", { ...refused, sourceId: "osm", error: { message: "429", status: 429 } });
    vi.advanceTimersByTime(2_100);
    expect(map.refreshTiles).toHaveBeenCalledTimes(1);
    stop();
  });
});
