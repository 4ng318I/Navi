import { describe, expect, it } from "vitest";
import { de } from "../src/i18n/de";
import { fr } from "../src/i18n/fr";
import { currentLang, currentLocale, isLang, t } from "../src/i18n";
import { de as navDe } from "../src/navigation/strings.de";
import { MAP_DARK_STYLE, MAP_LIGHT_STYLE } from "../src/styles/localNames";

// L'allemand seulement (demande explicite, 31 décembre 2026). Une clé oubliée
// casse déjà la compilation ; ici, une phrase vide, une variable perdue ou un
// reste d'une autre langue.

const vars = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("traductions", () => {
  it("complète, avec les mêmes variables", () => {
    for (const [key, text] of Object.entries(fr)) {
      const translated = de[key as keyof typeof fr];
      expect(translated.trim(), key).not.toBe("");
      expect(vars(translated), key).toEqual(vars(text));
    }
    for (const [key, text] of Object.entries(navDe)) expect(text.trim(), key).not.toBe("");
  });

  it("aucun mot espagnol, français ou anglais courant n'est resté", () => {
    const leftovers = /[ñ¿¡]|\b(el|para|con|una|ruta|vous|votre|avec|depuis|aucune?|itinéraire|téléphone|the|your|with|from)\b/i;
    for (const dict of [de, navDe]) {
      for (const [key, text] of Object.entries(dict)) {
        // Les cases à cocher d'OpenStreetMap, citées telles que son site les écrit.
        if (key.startsWith("osm.api.")) continue;
        expect(leftovers.test(text.replace(/\{\w+\}/g, "")), `${key} : ${text}`).toBe(false);
      }
    }
  });

  it("sert l'allemand quoi que le téléphone demande", () => {
    expect([currentLang(), currentLocale(), t("search.clear")]).toEqual(["de", "de-DE", de["search.clear"]]);
    expect([isLang("es"), isLang("system"), isLang("de")]).toEqual([false, false, true]);
  });

  it("la carte écrit les noms comme sur place, pas en anglais", () => {
    for (const style of [MAP_DARK_STYLE, MAP_LIGHT_STYLE]) {
      const text = JSON.stringify(style.layers);
      expect(text).not.toContain("name_en");
      expect(text).toContain('["get","name"]');
    }
  });
});
