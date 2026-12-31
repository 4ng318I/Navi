import { afterEach, expect, it, vi } from "vitest";
import { CONFIG } from "../src/config";
import { getCarRoutes } from "../src/navigation/car/carRoute";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

for (const [status, text] of [[401, /401.*Menú › API/], [403, /403/], [503, /503/]] as const) {
  it(`TomTom ${status} : le message dit quoi faire`, async () => {
    vi.spyOn(CONFIG, "TOMTOM_KEY", "get").mockReturnValue("x");
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status })));
    await expect(getCarRoutes([{ lon: 8, lat: 51 }, { lon: 8.1, lat: 51 }])).rejects.toThrow(text);
  });
}
