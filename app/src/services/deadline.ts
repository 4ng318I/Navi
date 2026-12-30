// ---------------------------------------------------------------------------
// Une limite de temps pour les calculs d'itinéraire.
//
// Ni `fetch` ni le greffon natif n'abandonnent vite un serveur qui accepte la
// connexion puis se tait : le natif attend jusqu'à vingt secondes pour se
// connecter et soixante pour lire. Pendant ce temps, le panneau affichait
// « Calcul de l'itinéraire… » sans fin apparente.
// ---------------------------------------------------------------------------

/** Le service n'a pas répondu dans le délai — à distinguer d'une annulation. */
export class DeadlineError extends Error {
  constructor() {
    super("deadline");
    this.name = "DeadlineError";
  }
}

/**
 * Lance `run` et rend la main au plus tard après `ms`, lecture de la réponse
 * comprise. Le signal passé à `run` s'arme au délai ou à l'annulation de
 * l'appelant ; celle-ci remonte telle quelle, jamais comme un délai dépassé.
 */
export async function withDeadline<T>(
  ms: number,
  outer: AbortSignal | undefined,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onOuter: (() => void) | undefined;
  const stopped = new Promise<never>((_, reject) => {
    onOuter = () => {
      reject(new DOMException("Annulé", "AbortError"));
      controller.abort();
    };
    if (outer?.aborted) onOuter();
    else outer?.addEventListener("abort", onOuter, { once: true });
    timer = setTimeout(() => {
      // Le refus d'abord : l'annulation ferait sinon échouer `run` la première.
      reject(new DeadlineError());
      controller.abort();
    }, ms);
  });
  try {
    return await Promise.race([stopped, run(controller.signal)]);
  } finally {
    clearTimeout(timer);
    if (onOuter) outer?.removeEventListener("abort", onOuter);
  }
}
