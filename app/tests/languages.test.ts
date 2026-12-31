import { describe, expect, it } from "vitest";
import { de } from "../src/i18n/de";
import { es } from "../src/i18n/es";
import { fr } from "../src/i18n/fr";
import { currentLang, currentLocale, setLang, t } from "../src/i18n";
import { de as navDe } from "../src/navigation/strings.de";
import { es as navEs } from "../src/navigation/strings.es";
import { MAP_DARK_STYLE, MAP_LIGHT_STYLE } from "../src/styles/localNames";

// Espagnol et allemand seulement (demande explicite, 31 décembre 2026). Une clé
// oubliée casse déjà la compilation ; ici, une phrase vide, une variable perdue
// ou un reste de français.

const vars = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("traductions", () => {
  it.each([["es", es], ["de", de]] as const)("%s : complète, avec les mêmes variables", (_, dict) => {
    for (const [key, text] of Object.entries(fr)) {
      const translated = dict[key as keyof typeof fr];
      expect(translated.trim(), key).not.toBe("");
      expect(vars(translated), key).toEqual(vars(text));
    }
  });

  it("guidage : mêmes clés et mêmes variables dans les deux langues", () => {
    expect(Object.keys(navDe).sort()).toEqual(Object.keys(navEs).sort());
    for (const [key, text] of Object.entries(navEs)) {
      expect(text.trim(), key).not.toBe("");
      expect(vars(navDe[key as keyof typeof navEs]), key).toEqual(vars(text));
    }
  });

  it("aucun mot français courant n'est resté", () => {
    const leftovers = /\b(vous|votre|avec|depuis|aucune?|itinéraire|téléphone|carte hors|the|your|with|from)\b/i;
    for (const dict of [es, de, navEs, navDe]) {
      for (const [key, text] of Object.entries(dict)) {
        // Les cases à cocher d'OpenStreetMap, citées telles que son site les écrit.
        if (key.startsWith("osm.api.")) continue;
        expect(leftovers.test(text.replace(/\{\w+\}/g, "")), `${key} : ${text}`).toBe(false);
      }
    }
  });

  it("change la langue et les nombres avec elle", () => {
    setLang("de");
    expect([currentLang(), currentLocale(), t("search.clear")]).toEqual(["de", "de-DE", de["search.clear"]]);
    setLang("es");
    expect([currentLang(), currentLocale(), t("search.clear")]).toEqual(["es", "es-ES", es["search.clear"]]);
  });

  it("la carte écrit les noms comme sur place, pas en anglais", () => {
    for (const style of [MAP_DARK_STYLE, MAP_LIGHT_STYLE]) {
      const text = JSON.stringify(style.layers);
      expect(text).not.toContain("name_en");
      expect(text).toContain('["get","name"]');
    }
  });
});
