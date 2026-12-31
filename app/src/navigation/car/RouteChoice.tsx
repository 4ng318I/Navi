import { LoaderCircle, Navigation, X } from "lucide-react";
import { useNav } from "../strings";
import type { CarNavSession } from "./useCarNavigation";
import { useBackClose } from "../../hooks/useBackClose";
import { choiceDetail, durationLabel, withMargin } from "./carLabels";
import { fastestProposal } from "./proposals";

// ---------------------------------------------------------------------------
// Le choix d'itinéraire, avant de démarrer.
//
// **Le choix se fait sur la carte, pas dans ce composant.** Les parcours y sont
// tracés côte à côte — celui qu'on regarde en plein, les autres en gris — et
// chacun porte sa bulle, posée là où il s'écarte des autres : la durée, puis le
// péage. On touche la bulle pour retenir le parcours (voir `NavChoice` dans
// `useNavigation.ts`, et le rendu dans `MapView`).
//
// C'est le contraire de ce qui existait ici : une fenêtre au centre, sur un
// voile, qui listait trois propositions en chiffres. Elle avait deux défauts,
// et ils tenaient au même principe. Elle **masquait la carte**, alors que
// choisir entre deux itinéraires, c'est précisément vouloir regarder par où ils
// passent — et le voile interdisait même de déplacer la vue pour aller voir.
// Et elle **redisait les mêmes choses** : un libellé « Sans péage » au-dessus
// d'un « Aucun péage », faute de savoir quoi mettre dans deux lignes quand une
// seule a quelque chose à dire.
//
// Ne reste donc ici qu'une barre : ce qu'on attend de l'utilisateur, et de quoi
// renoncer. Elle est volontairement basse et étroite — tout le reste de l'écran
// est la carte, qui est l'outil du choix.
// ---------------------------------------------------------------------------

export function RouteChoice({ session }: { session: CarNavSession }) {
  const { nav } = useNav();
  // Le geste retour annule le choix, comme « Annuler » : ce n'est pas encore
  // une navigation.
  useBackClose(session.active && session.status === "choosing", session.stop);
  if (!session.active || session.status !== "choosing") return null;

  const count = session.proposals?.length ?? 0;
  // Une seule proposition ne passe plus par ici : la session part d'elle-même
  // (voir `useCarNavigation`). Le gros bouton n'a donc de sens qu'à plusieurs.
  const fastest = count > 1 && session.proposals ? fastestProposal(session.proposals) : null;

  return (
    <div className={fastest ? "car-choice-bar has-go" : "car-choice-bar"}>
      <div className="car-choice-row">
        <span className="car-choice-text">
          {!session.proposals && !session.error && (
            <>
              <LoaderCircle size={15} className="nav-spin" />
              {nav("car.computingChoices")}
            </>
          )}
          {session.error && <span className="car-choice-failed">{session.error}</span>}
          {/* Une seule proposition n'est pas un choix : on le dit autrement, sinon
              « touchez une bulle pour partir » invite à comparer ce qui n'a pas
              d'alternative. */}
          {count > 0 && nav(count > 1 ? "car.pickOnMap" : "car.pickOnMapSingle")}
        </span>

        {/* **L'avertissement « sans clé TomTom » a quitté cet écran.** Il ne
            s'affichait qu'à une seule proposition sans trafic — or sans clé il
            n'y en a jamais plus d'une, et depuis le départ direct à une seule
            proposition cet écran ne paraît plus dans ce cas : l'avertissement
            ne pouvait littéralement plus être lu. Il est désormais dans le
            bandeau de guidage, où il reste tout le trajet (`trafficHealth.ts`
            et `TrafficNote` dans `CarNavigationPanel`). */}

        <button className="car-choice-cancel" onClick={session.stop}>
          <X size={15} />
          {nav("car.cancel")}
        </button>
      </div>

      {/* Le gros bouton de départ, **sous** le texte : c'est le geste qu'on
          fait le plus souvent, et au volant il doit être large et bas, à portée
          du pouce. Il annonce la durée et le péage de ce qu'il va lancer —
          partir sans savoir ce qu'on prend serait pire que de viser une bulle. */}
      {fastest && (
        <button className="car-choice-go" onClick={session.startFastest} aria-label={nav("car.goFastestAria")}>
          <Navigation size={20} fill="currentColor" />
          <span className="car-choice-go-text">
            <span className="car-choice-go-title">{nav("car.goFastest")}</span>
            <span className="car-choice-go-detail">
              {durationLabel(withMargin(fastest.route.durationSeconds))} ·{" "}
              {choiceDetail(fastest.toll, fastest.route.trafficDelaySeconds)}
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
