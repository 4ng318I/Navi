import { useEffect, useMemo, useState } from "react";
import type { LonLat } from "../../types";
import type { NavChoice } from "../useNavigation";
import { hasLiveEngine } from "./carRoute";
import { proposalChoices } from "./proposalChoices";
import { fastestProposal, getCarProposals, type CarProposal, type ProposalId } from "./proposals";

/** Les parcours que le panneau d'itinéraire donne à comparer (`RouteOptions.tsx`). */
export interface PanelProposals {
  proposals: CarProposal[];
  selected: CarProposal;
  select: (id: ProposalId) => void;
  /** À dessiner sur la carte ; `null` quand il n'y a qu'un chemin. */
  choices: NavChoice[] | null;
}

/** `active` : panneau ouvert, en voiture, pour partir maintenant. */
export function useCarProposals(points: LonLat[] | null, active: boolean): PanelProposals | null {
  const key = points && active && hasLiveEngine() ? points.map((p) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(";") : null;
  const [found, setFound] = useState<{ key: string; proposals: CarProposal[] } | null>(null);
  const [picked, setPicked] = useState<{ to: string; id: ProposalId } | null>(null);
  // Figés sur la clé, qui les encode entièrement (même patron que `useCarEta`).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stable = useMemo(() => points, [key]);

  useEffect(() => {
    if (!key || !stable) return;
    let cancelled = false;
    getCarProposals(stable)
      .then((proposals) => {
        if (!cancelled) setFound({ key, proposals });
      })
      .catch(() => {
        // Le panneau garde son trajet, et dit lui-même que TomTom manque (`useCarEta`).
      });
    return () => {
      cancelled = true;
    };
  }, [key, stable]);

  const proposals = key && found?.key === key ? found.proposals : null;
  // Le choix tient à la destination : un départ relevé trois mètres plus loin ne l'efface pas.
  const to = key?.split(";").pop() ?? "";
  const pickedId = picked?.to === to ? picked.id : undefined;
  return useMemo(() => {
    if (!proposals) return null;
    const selected = proposals.find((p) => p.id === pickedId) ?? fastestProposal(proposals);
    if (!selected) return null;
    const select = (id: ProposalId) => setPicked({ to, id });
    const choices =
      proposals.length > 1
        ? proposalChoices(proposals, selected.id).map((choice) => ({ ...choice, onPick: () => select(choice.id) }))
        : null;
    return { proposals, selected, select, choices };
  }, [to, proposals, pickedId]);
}
