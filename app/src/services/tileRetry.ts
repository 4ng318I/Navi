// ---------------------------------------------------------------------------
// Redemander les tuiles qui n'ont pas pu être chargées.
//
// **MapLibre ne le fait pas tant que la case reste à l'écran** (relu dans sa
// source, `tile_manager.ts` : une tuile `errored` n'est rechargée ni au
// déplacement ni au temps qui passe, seulement quand elle quitte la vue puis y
// revient). Un seul hoquet du réseau mobile — un tunnel, une bascule de
// cellule — laissait donc une zone vide, noire en thème sombre, sous la voiture
// à l'arrêt ou sur une carte qu'on ne déplace pas.
//
// Ici : chaque tuile en échec est notée, puis redemandée par l'API publique
// `refreshTiles`, à intervalles qui s'allongent (deux secondes, quatre… jusqu'à
// trente). Elle sort de la liste dès qu'elle arrive. Une tuile sortie de l'écran
// y reste sans rien coûter : `refreshTiles` l'ignore.
//
// Rien de MapLibre ici : `MapView` branche ses événements, les tests le leur.
// ---------------------------------------------------------------------------

export interface TileId {
  z: number;
  x: number;
  y: number;
}

export const RETRY_FIRST_MS = 2_000;
export const RETRY_MAX_MS = 30_000;
/** Au-delà, les plus anciens échecs sont oubliés : ils sont loin derrière. */
export const RETRY_MAX_TILES = 300;

/** L'attente avant le n-ième nouvel essai (à partir de zéro). */
export function retryDelay(attempts: number): number {
  return Math.min(RETRY_MAX_MS, RETRY_FIRST_MS * 2 ** Math.min(attempts, 10));
}

export interface TileRetry {
  /** Cette tuile n'a pas pu être chargée. */
  failed(source: string, tile: TileId): void;
  /** Cette tuile est arrivée. */
  loaded(source: string, tile: TileId): void;
  /** Tout redemander maintenant : le réseau est revenu, l'application aussi. */
  now(): void;
  /** Combien de tuiles manquent. */
  size(): number;
  stop(): void;
}

export function createTileRetry(refresh: (source: string, tiles: TileId[]) => void): TileRetry {
  const missing = new Map<string, { source: string; tile: TileId; attempts: number; at: number }>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const keyOf = (source: string, { z, x, y }: TileId) => `${source}/${z}/${x}/${y}`;

  function schedule() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (missing.size === 0) return;
    const next = Math.min(...[...missing.values()].map((entry) => entry.at));
    timer = setTimeout(run, Math.max(250, next - Date.now()));
  }

  function run() {
    timer = null;
    const bySource = new Map<string, TileId[]>();
    for (const entry of missing.values()) {
      if (entry.at > Date.now()) continue;
      entry.attempts += 1;
      entry.at = Date.now() + retryDelay(entry.attempts);
      const tiles = bySource.get(entry.source);
      if (tiles) tiles.push(entry.tile);
      else bySource.set(entry.source, [entry.tile]);
    }
    for (const [source, tiles] of bySource) refresh(source, tiles);
    schedule();
  }

  return {
    failed(source, tile) {
      const key = keyOf(source, tile);
      // Déjà notée : son prochain essai est prévu, l'échec n'y change rien.
      if (missing.has(key)) return;
      if (missing.size >= RETRY_MAX_TILES) missing.delete(missing.keys().next().value as string);
      missing.set(key, { source, tile: { z: tile.z, x: tile.x, y: tile.y }, attempts: 0, at: Date.now() + retryDelay(0) });
      schedule();
    },
    loaded(source, tile) {
      if (missing.delete(keyOf(source, tile))) schedule();
    },
    now() {
      for (const entry of missing.values()) {
        entry.attempts = 0;
        entry.at = Date.now();
      }
      if (missing.size) run();
    },
    size: () => missing.size,
    stop() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      missing.clear();
    },
  };
}
