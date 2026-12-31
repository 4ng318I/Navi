import { useNav } from "../strings";
import { durationLabel, withMargin } from "./carLabels";
import { proposalFacts, proposalName } from "./proposalChoices";
import type { PanelProposals } from "./useCarProposals";

// ---------------------------------------------------------------------------
// Les parcours possibles, **dès que la destination est mise** (demande de
// l'utilisateur, 31 décembre 2026) : une liste dans le panneau d'itinéraire et
// tous les tracés sur la carte. Toucher l'un ou l'autre choisit ; « Start »
// part sur le parcours choisi, sans autre question.
//
// Les calculs sont ceux du départ, partagés par `cachedCarRoutes`.
// ---------------------------------------------------------------------------

/** `options` nul : les calculs sont en cours. */
export function RouteOptions({ options }: { options: PanelProposals | null }) {
  const { nav } = useNav();
  if (!options) return <p className="route-options-single">{nav("car.computingChoices")}</p>;
  const { proposals, selected, select } = options;
  if (proposals.length < 2) return <p className="route-options-single">{nav("car.route.only")}</p>;
  return (
    <div className="route-options" role="radiogroup" aria-label={nav("car.route.choose")}>
      {proposals.map((proposal) => (
        <button
          key={proposal.id}
          type="button"
          role="radio"
          aria-checked={proposal === selected}
          className={proposal === selected ? "route-option is-selected" : "route-option"}
          onClick={() => select(proposal.id)}
        >
          <span className="route-option-head">
            <strong>{durationLabel(withMargin(proposal.route.durationSeconds))}</strong>
            {proposalName(proposal, proposals)}
          </span>
          <span className="route-option-facts">{proposalFacts(proposal, proposals).join(" · ")}</span>
        </button>
      ))}
    </div>
  );
}
