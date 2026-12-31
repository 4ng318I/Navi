import { describe, expect, it } from "vitest";
import { missingHouseNumber, typedHouseNumber } from "../src/search/houseNumber";
import { rankResults } from "../src/search/rank";
import { nominatimToPlace } from "../src/services/geocode";
import type { Place } from "../src/types";

// Un point d'arrivée à côté de la porte (signalé le 31 décembre 2026) : la rue
// rendue à la place du numéro, sans le dire.

describe("numéro de rue", () => {
  it("se lit dans la saisie, sans prendre le code postal", () => {
    expect(typedHouseNumber("Hauptstraße 12, 86150 Augsburg")).toBe("12");
    expect(typedHouseNumber("Hauptstr. 12 a Augsburg")).toBe("12a");
    expect(typedHouseNumber("86150 Augsburg")).toBeNull();
    expect(typedHouseNumber("112")).toBeNull();
  });

  it("dit ce qui manque, et rien de plus", () => {
    const street = { isAddress: true, street: "Hauptstraße" };
    expect(missingHouseNumber("Hauptstraße 12", street)).toBe("12");
    expect(missingHouseNumber("Hauptstraße 12", { ...street, number: "14" })).toBe("12");
    expect(missingHouseNumber("Hauptstraße 12", { ...street, number: "12" })).toBeUndefined();
    expect(missingHouseNumber("Hauptstraße 13", { ...street, number: "12-14" })).toBeUndefined();
    expect(missingHouseNumber("Hauptstraße", street)).toBeUndefined();
    expect(missingHouseNumber("Edeka Hauptstraße 12", { isAddress: false })).toBeUndefined();
    expect(missingHouseNumber("Straße des 17. Juni", { isAddress: true, street: "Straße des 17. Juni" })).toBeUndefined();
  });

  it("est posé sur la rue que Nominatim rend à la place de la porte", () => {
    const item = { lon: "10.9", lat: "48.37", osm_type: "way", osm_id: 1, category: "highway", type: "residential", name: "Hauptstraße", address: { road: "Hauptstraße", city: "Augsburg" } };
    const read = (query: string) => nominatimToPlace(item as unknown as Parameters<typeof nominatimToPlace>[0], query);
    expect(read("Hauptstraße 12 Augsburg").missingNumber).toBe("12");
    expect(read("Hauptstraße Augsburg").missingNumber).toBeUndefined();
  });
});

describe("classement des adresses", () => {
  const place = (id: string, extra: Partial<Place>) => ({ id, name: "Hauptstraße 12", group: null, lon: 11.5, lat: 48.1, ...extra }) as Place;
  const rank = (query: string, remote: Place[]) =>
    rankResults({ query, focus: { lon: 11.5, lat: 48.1 }, zoom: 14, local: [], remote, category: null } as unknown as Parameters<typeof rankResults>[0]).map((p) => p.id);

  it("la ville tapée passe devant la même adresse plus proche", () => {
    const near = place("munich", { address: "Hauptstraße 12, 80331 München" });
    const far = place("augsburg", { address: "Hauptstraße 12, 86150 Augsburg", lon: 10.9, lat: 48.37 });
    expect(rank("Hauptstraße 12 Augsburg", [near, far])[0]).toBe("augsburg");
  });

  it("la porte passe devant la rue qui ne la connaît pas", () => {
    const street = place("rue", { name: "Hauptstraße", missingNumber: "12" });
    expect(rank("Hauptstraße 12", [street, place("porte", {})])[0]).toBe("porte");
  });
});
