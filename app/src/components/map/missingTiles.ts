import type * as maplibregl from "maplibre-gl";
import { createTileRetry, retryDelay } from "../../services/tileRetry";
import { watchConnection } from "../../services/offline/network";
import { TRAFFIC_FLOW_SOURCE_ID } from "./layers";
import { t } from "../../i18n";

// ---------------------------------------------------------------------------
// Les erreurs de la carte, et ce qu'on en fait.
//
// - **Une tuile** : ce n'est pas une panne de carte, elle reste dans la console
//   (constaté le 30 septembre 2026 : un 400 passager de l'IGN posait un bandeau
//   d'erreur sur toute la vue satellite). Elle est notée et redemandée
//   (`services/tileRetry.ts`) : MapLibre ne le fait pas tant qu'elle reste à
//   l'écran, et la zone restait noire.
// - **La description d'une source** (TileJSON) : sans elle, aucune tuile n'est
//   demandée et *toute* la carte est vide. Elle est redemandée aussi ; le
//   message, lui, s'affiche, et part quand elle arrive.
// - Le reste (style refusé, contexte WebGL) : un message aussi.
//
// Le message est le nôtre : celui de MapLibre est en anglais et cite une adresse,
// il reste dans la console.
// ---------------------------------------------------------------------------

type TileLike = { state?: string; tileID?: { canonical?: { x: number; y: number; z: number } } };
type MapError = { error?: { message?: string; status?: number }; tile?: TileLike; sourceId?: string };
type SourceData = { sourceId?: string; sourceDataType?: string; tile?: TileLike };

/** Redemande ce que la carte n'a pas pu charger. Rend la fonction qui arrête tout. */
export function retryMissingTiles(map: maplibregl.Map, onMapError: { current: (message: string | null) => void }): () => void {
  const retry = createTileRetry((source, tiles) => {
    // La source a pu partir avec un changement de fond de carte.
    if (!map.getSource(source)) return;
    map.refreshTiles(source, tiles);
  });

  // Les sources dont la description n'est pas arrivée : combien d'essais, et le prochain.
  const undescribed = new Map<string, { attempts: number; timer: ReturnType<typeof setTimeout> }>();
  const describe = (id: string) => {
    const source = map.getSource(id) as Partial<maplibregl.VectorTileSource> | undefined;
    if (source?.url && source.setUrl) source.setUrl(source.url);
  };
  const sourceFailed = (id: string) => {
    const attempts = (undescribed.get(id)?.attempts ?? -1) + 1;
    clearTimeout(undescribed.get(id)?.timer);
    undescribed.set(id, { attempts, timer: setTimeout(() => describe(id), retryDelay(attempts)) });
  };

  let trafficRefused = false;
  map.on("error", (raw) => {
    const event = raw as MapError;
    const message = event.error?.message;
    if (event.tile) {
      const tile = event.tile.tileID?.canonical;
      const status = event.error?.status ?? 0;
      // Un refus (clé, quota, tuile qui n'existe pas) ne change pas en insistant.
      const refused = status >= 400 && status < 500 && status !== 408 && status !== 429;
      if (event.sourceId && tile && !refused) retry.failed(event.sourceId, tile);
      // Le trafic refusé se dit, une fois : sans cela, la carte reste sans
      // couleurs et rien n'explique pourquoi.
      if (event.sourceId === TRAFFIC_FLOW_SOURCE_ID && (status === 401 || status === 403) && !trafficRefused) {
        trafficRefused = true;
        onMapError.current(t("traffic.flowRefused", { status }));
      }
      if (message) console.warn("[carte] tuile non chargée :", message);
      return;
    }
    const source = event.sourceId ? (map.getSource(event.sourceId) as { url?: string } | undefined) : undefined;
    if (event.sourceId && source?.url) sourceFailed(event.sourceId);
    if (message) {
      console.warn("[carte]", message);
      onMapError.current(t("map.loadError"));
    }
  });

  map.on("sourcedata", (raw) => {
    const event = raw as SourceData;
    if (!event.sourceId) return;
    if (event.sourceDataType === "metadata" && undescribed.has(event.sourceId)) {
      clearTimeout(undescribed.get(event.sourceId)?.timer);
      undescribed.delete(event.sourceId);
      if (undescribed.size === 0) onMapError.current(null);
    }
    const tile = event.tile?.tileID?.canonical;
    if (tile && event.tile?.state === "loaded") retry.loaded(event.sourceId, tile);
  });

  // Le réseau change ou l'application revient devant : sans attendre le délai.
  const now = () => {
    retry.now();
    for (const id of undescribed.keys()) describe(id);
  };
  const stopWatching = watchConnection(() => navigator.onLine && now());
  const onVisible = () => {
    if (document.visibilityState === "visible") now();
  };
  document.addEventListener("visibilitychange", onVisible);

  return () => {
    retry.stop();
    for (const { timer } of undescribed.values()) clearTimeout(timer);
    stopWatching();
    document.removeEventListener("visibilitychange", onVisible);
  };
}
