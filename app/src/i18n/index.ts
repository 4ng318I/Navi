import type { Dict, PluralKey, TranslationKey } from "./fr";
import { de } from "./de";

// ---------------------------------------------------------------------------
// Langue de l'interface : **l'allemand, et rien d'autre** (demande explicite,
// 31 décembre 2026). Plus de réglage de langue ni de suivi du système : un
// ancien choix enregistré est ignoré.
//
// - **`fr` n'est que la référence** : ses clés définissent le type `Dict`, et le
//   fichier n'entre pas dans l'application (`import type`). Il est gardé tel que
//   le projet d'origine l'écrit : une phrase ajoutée là-bas casse le build ici
//   tant qu'elle n'est pas traduite dans `de`.
// - **L'interface d'origine est gardée** (`useI18n`, `currentLang`…) : les
//   composants n'ont pas changé, et une fusion du projet d'origine reste simple.
// ---------------------------------------------------------------------------

export type Lang = "de";
export type { PluralKey, TranslationKey };

const LANG: Lang = "de";
/** Locale de formatage des dates, heures et nombres. */
const LOCALE = "de-DE";

export function isLang(value: string | null): value is Lang {
  return value === LANG;
}

if (typeof document !== "undefined") document.documentElement.lang = LANG;

/** La langue en vigueur, hors de tout composant. */
export function currentLang(): Lang {
  return LANG;
}

/** La locale de formatage en vigueur. */
export function currentLocale(): string {
  return LOCALE;
}

export type Vars = Record<string, string | number>;

/**
 * Traduit une clé. Les variables se notent `{nom}` dans le dictionnaire.
 */
export function t(key: TranslationKey, vars?: Vars): string {
  const template = (de as Dict)[key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match
  );
}

/**
 * Traduit une clé au pluriel, à partir des variantes `<clé>_one` et
 * `<clé>_other`. Le nombre est disponible dans le libellé sous `{count}`.
 */
export function tp(key: PluralKey, count: number, vars?: Vars): string {
  const one = Math.abs(count) === 1;
  return t(`${key}_${one ? "one" : "other"}` as TranslationKey, { count, ...vars });
}

/**
 * Le modèle coupé autour d'une variable, pour l'entourer d'un élément JSX
 * (`<code>`, `<strong>`) : la phrase reste **une seule clé**, et le traducteur
 * garde la liberté de placer la variable où sa langue l'exige — ce qu'une
 * phrase coupée en deux clés lui interdirait.
 */
export function tParts(key: TranslationKey, slot = "{name}", vars?: Vars): [string, string] {
  const [before, after] = t(key, vars).split(slot);
  return [before ?? "", after ?? ""];
}

export interface I18n {
  t: typeof t;
  tp: typeof tp;
  tParts: typeof tParts;
  lang: Lang;
  /** Locale de formatage (`de-DE`), pour `toLocaleDateString` & co. */
  locale: string;
}

const I18N: I18n = { t, tp, tParts, lang: LANG, locale: LOCALE };

/** Ce dont un composant a besoin pour afficher du texte. */
export function useI18n(): I18n {
  return I18N;
}
