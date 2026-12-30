import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIG } from "../src/config";
import { DeadlineError, withDeadline } from "../src/services/deadline";
import { getRoute } from "../src/services/routing";
import { getCarRoutes } from "../src/navigation/car/carRoute";

const POINTS = [{ lon: 8.06, lat: 51.39 }, { lon: 7.46, lat: 51.51 }];
const never = () => new Promise<never>(() => {});

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("un service muet ne bloque plus le calcul", () => {
  it("abandonne au délai et interrompt la requête", async () => {
    let seen: AbortSignal | undefined;
    const result = expect(withDeadline(1000, undefined, (s) => ((seen = s), never()))).rejects.toBeInstanceOf(DeadlineError);
    await vi.advanceTimersByTimeAsync(1000);
    await result;
    expect(seen?.aborted).toBe(true);
  });

  it("une annulation reste une annulation", async () => {
    const outer = new AbortController();
    const result = expect(withDeadline(1000, outer.signal, never)).rejects.toMatchObject({ name: "AbortError" });
    outer.abort();
    await result;
  });

  it("rend une réponse à temps et ne laisse pas de minuterie", async () => {
    await expect(withDeadline(1000, undefined, async () => 7)).resolves.toBe(7);
    expect(vi.getTimerCount()).toBe(0);
  });

  for (const [name, run] of [
    ["panneau", () => getRoute("driving", POINTS)],
    ["voiture", () => getCarRoutes(POINTS)],
  ] as const) {
    it(`${name} : serveur muet`, async () => {
      vi.stubGlobal("navigator", { onLine: true });
      vi.stubGlobal("fetch", vi.fn(never));
      const result = expect(run()).rejects.toThrow(/ne répond pas|not answering/);
      await vi.advanceTimersByTimeAsync(CONFIG.ROUTE_TIMEOUT_MS);
      await result;
    });
    it(`${name} : muet après les en-têtes`, async () => {
      vi.stubGlobal("navigator", { onLine: true });
      vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: never })));
      const result = expect(run()).rejects.toThrow(/ne répond pas|not answering/);
      await vi.advanceTimersByTimeAsync(CONFIG.ROUTE_TIMEOUT_MS);
      await result;
    });
  }
});
