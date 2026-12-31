import { describe, expect, it } from "vitest";
import { carManeuverAction, carManeuverSide } from "../src/navigation/car/carManeuver";
import { isDoubtfulFix, type CarProgress } from "../src/navigation/car/carProgress";
import { tomtomManeuver, type CarManeuver } from "../src/navigation/car/carRoute";
import { etaDrift } from "../src/navigation/car/trafficHealth";

const say = (code: string, exitName?: string) => {
  const maneuver: CarManeuver = { kind: tomtomManeuver(code), street: "", road: "", exit: null, exitName, waypoint: null };
  return `${carManeuverAction(maneuver)} (${carManeuverSide(maneuver)})`;
};

describe("ce que dit chaque code publié par TomTom", () => {
  // La liste de docs.tomtom.com, « Guidance instructions », lue le 31 décembre 2026.
  it.each([
    ["TAKE_EXIT", "Ausfahrt nehmen (right)"],
    ["MOTORWAY_EXIT_RIGHT", "Ausfahrt nehmen (right)"],
    ["MOTORWAY_EXIT_LEFT", "Ausfahrt links nehmen (left)"],
    ["ENTRANCE_RAMP", "Auffahrt nehmen (straight)"],
    ["ENTER_MOTORWAY", "Auf die Autobahn fahren (straight)"],
    ["ENTER_FREEWAY", "Auf die Autobahn fahren (straight)"],
    ["ENTER_HIGHWAY", "Auf die Autobahn fahren (straight)"],
    ["BEAR_LEFT", "Leicht links halten (left)"],
    ["BEAR_RIGHT", "Leicht rechts halten (right)"],
    ["KEEP_LEFT", "Links halten (left)"],
    ["KEEP_RIGHT", "Rechts halten (right)"],
    ["TURN_LEFT", "Links abbiegen (left)"],
    ["TURN_RIGHT", "Rechts abbiegen (right)"],
    ["SHARP_LEFT", "Scharf links abbiegen (left)"],
    ["SHARP_RIGHT", "Scharf rechts abbiegen (right)"],
    ["MAKE_UTURN", "Bitte wenden (uturn)"],
    ["TRY_MAKE_UTURN", "Bitte wenden (uturn)"],
    ["ROUNDABOUT_CROSS", "Am Kreisverkehr (straight)"],
    ["ROUNDABOUT_LEFT", "Am Kreisverkehr (straight)"],
    ["TAKE_FERRY", "Fähre nehmen (straight)"],
    ["SWITCH_PARALLEL_ROAD", "Auf die Parallelfahrbahn wechseln (straight)"],
    ["SWITCH_MAIN_ROAD", "Auf die Hauptfahrbahn wechseln (straight)"],
    ["STRAIGHT", "Geradeaus weiterfahren (straight)"],
    ["FOLLOW", "Geradeaus weiterfahren (straight)"],
    ["ARRIVE_RIGHT", "Sie haben Ihr Ziel erreicht (straight)"],
  ])("%s", (code, text) => expect(say(code)).toBe(text));

  it("garde la lettre d'une sortie", () => {
    expect(say("TAKE_EXIT", "73b")).toBe("Ausfahrt 73b (right)");
    expect(say("MOTORWAY_EXIT_LEFT", "10, 13-15")).toBe("Ausfahrt 10, 13-15 links nehmen (left)");
  });
});

describe("l'heure d'arrivée", () => {
  it("compte un bouchon, puis l'oublie quand il se dissipe", () => {
    expect(etaDrift(2400, 1200)).toBe(1200);
    expect(etaDrift(1190, 1100)).toBe(0);
    expect(etaDrift(900, 1100)).toBe(-200);
  });
});

describe("un relevé GPS imprécis", () => {
  const off = (offsetMeters: number) => ({ offsetMeters }) as CarProgress;
  it("ne prouve pas qu'on a quitté la route", () => {
    expect(isDoubtfulFix(off(300), 800)).toBe(true);
  });
  it("laisse recalculer dès que l'écart dépasse son imprécision", () => {
    expect(isDoubtfulFix(off(300), 60)).toBe(false);
    expect(isDoubtfulFix(off(60), 10)).toBe(false);
  });
  it("ne gêne pas quand on est sur la route", () => {
    expect(isDoubtfulFix(off(10), 800)).toBe(false);
  });
});
