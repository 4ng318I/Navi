import type { NavChoice } from "../useNavigation";
import { navText } from "../strings";
import { formatDistance } from "../../utils/format";
import { durationLabel, tollLabel, trafficDelayLabel, withMargin } from "./carLabels";
import { trafficSegments } from "./carTraffic";
import { bubbleAnchors, fastestProposal, type CarProposal, type ProposalId } from "./proposals";

// ---------------------------------------------------------------------------
// Ce que chaque proposition dit d'elle-même, sur sa bulle et dans la liste du
// panneau (`RouteOptions.tsx`) : les deux doivent employer les mêmes mots.
// ---------------------------------------------------------------------------

const NAMES = {
  free: "car.route.free",
  fast: "car.route.fast",
  cheap: "car.route.cheap",
  short: "car.route.short",
  calm: "car.route.calm",
  other: "car.route.other",
} as const;

/** « Schnellste », « Kürzeste »… Le plus rapide se nomme ainsi, quel que soit son identifiant. */
export function proposalName(proposal: CarProposal, all: CarProposal[]): string {
  return navText(proposal === fastestProposal(all) ? NAMES.fast : NAMES[proposal.id]);
}

/** Le péage ne se dit que s'il distingue : « sans péage » partout n'apprend rien. */
function toll(proposal: CarProposal, all: CarProposal[]): string | null {
  return all.some((p) => p.toll.kind !== "free") ? tollLabel(proposal.toll) : null;
}

/** Longueur, bouchons, feux, trains, péage : de quoi comparer deux chemins. */
export function proposalFacts(proposal: CarProposal, all: CarProposal[]): string[] {
  const { route, stops } = proposal;
  return [
    formatDistance(route.distanceMeters),
    // Plus court que sur la bulle : la ligne doit tenir sur un téléphone.
    trafficDelayLabel(route.trafficDelaySeconds, "car.route.jam") ?? (route.live ? navText("car.route.noJam") : null),
    stops && navText(stops.signals === 1 ? "car.route.signal" : "car.route.signals", { count: stops.signals }),
    stops && navText(stops.crossings === 1 ? "car.route.crossing" : "car.route.crossings", { count: stops.crossings }),
    toll(proposal, all),
  ].filter((fact): fact is string => !!fact);
}

/** Les propositions telles que la carte les dessine : un tracé et une bulle chacune ; à l'appelant de dire ce que toucher fait. */
export function proposalChoices(proposals: CarProposal[], front: ProposalId): (Omit<NavChoice, "onPick"> & { id: ProposalId })[] {
  const anchors = bubbleAnchors(proposals.map((p) => p.route.points));
  return proposals.map((proposal, index) => ({
    id: proposal.id,
    geometry: proposal.route.result.segments[0].geometry,
    traffic: trafficSegments(proposal.route),
    at: anchors[index],
    title: durationLabel(withMargin(proposal.route.durationSeconds)),
    detail: [proposalName(proposal, proposals), toll(proposal, proposals), trafficDelayLabel(proposal.route.trafficDelaySeconds)]
      .filter(Boolean)
      .join(" · "),
    active: proposal.id === front,
  }));
}
