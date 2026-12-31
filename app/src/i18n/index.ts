import { useSyncExternalStore } from "react";
import type { Dict, PluralKey, TranslationKey } from "./fr";
import { de } from "./de";
import { es } from "./es";

// ---------------------------------------------------------------------------
// Langue de l'interface : **espagnol et allemand, et rien d'autre** (demande
// explicite, 31 décembre 2026). L'espagnol est servi par défaut ; « Système »
// suit l'appareil, et donne l'espagnol à un téléphone qui n'est pas en allemand.
//
// Ce n'est **pas** un hook comme les autres réglages persistés, et c'est
// délibéré : la langue est lue par une quarantaine de composants, dont
// certains très loin d'`App`. La faire descendre en prop traverserait toute
// l'application pour une valeur qui change une fois par an ; un contexte
// remonterait le même mur (`App` n'en a aucun, par choix d'architecture).
//
// D'où un magasin minuscule au niveau du module, lu par `useSyncExternalStore` :
// chaque composant qui affiche du texte appelle `useI18n()`, s'abonne, et se
// redessine quand la langue change. Les services et utilitaires, eux, appellent
// `t()` directement — la fonction lit la langue en vigueur au moment de
// l'appel.
//
// Deux règles à respecter en y touchant :
//
// - **`fr` n'est que la référence** : ses clés définissent le type `Dict`, et le
//   fichier n'entre pas dans l'application (`import type`). Il est gardé tel que
//   le projet d'origine l'écrit : une phrase ajoutée là-bas casse le build ici
//   tant qu'elle n'est pas traduite dans `es` et `de`.
// - **Un composant qui affiche du texte appelle `useI18n()`**, même s'il ne se
//   sert que de `t` : sans l'abonnement, il garderait l'ancienne langue jusqu'à
//   son prochain rendu pour une autre raison. Et une valeur textuelle calculée
//   par `useMemo` doit prendre `lang` dans ses dépendances.
// ---------------------------------------------------------------------------

export type Lang = "es" | "de";
export type { PluralKey, TranslationKey };

const STORAGE_KEY = "osm-local:lang";

const DICTS: Record<Lang, Dict> = { es, de };

export function isLang(value: string | null): value is Lang {
  return value === "es" || value === "de";
}

/** Locale de formatage des dates, heures et nombres. */
const LOCALES: Record<Lang, string> = { es: "es-ES", de: "de-DE" };

/** Ce que l'application sert quand personne n'a rien choisi. */
const DEFAULT_LANG: Lang = "es";

function systemLang(): Lang {
  const tags = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of tags) {
    const base = tag.toLowerCase().split("-")[0];
    if (isLang(base)) return base;
  }
  // Ni espagnol ni allemand : on sert la langue par défaut de l'application
  // plutôt qu'une traduction que l'appareil ne réclamait pas.
  return DEFAULT_LANG;
}

/**
 * Le choix enregistré, `"system"` compris.
 *
 * **« Système » s'écrit, il ne se déduit plus d'une absence.** Tant que
 * l'absence de valeur signifiait « suivre l'appareil », les deux se
 * confondaient sans dommage. Depuis que l'absence signifie « espagnol », les
 * distinguer est indispensable : sans cela, choisir « Système » puis rouvrir
 * l'application rendrait l'espagnol, et l'option ne marcherait tout simplement
 * pas. Un ancien choix (`fr`, `en`) ne vaut plus rien : langue par défaut.
 */
function readStored(): Lang | "system" | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isLang(stored) || stored === "system" ? stored : null;
  } catch {
    return null; // localStorage indisponible (mode privé, etc.)
  }
}

interface LangState {
  lang: Lang;
  /** Vrai quand l'utilisateur a demandé de suivre la langue de l'appareil. */
  followSystem: boolean;
}

function initialState(): LangState {
  const stored = readStored();
  if (stored === "system") return { lang: systemLang(), followSystem: true };
  return { lang: stored ?? DEFAULT_LANG, followSystem: false };
}

let state: LangState = initialState();

const listeners = new Set<() => void>();

function setState(next: LangState) {
  state = next;
  document.documentElement.lang = next.lang;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Le navigateur peut changer de langue en cours de route ; tant que
// l'utilisateur n'a rien choisi, on le suit, comme `useTheme` suit
// `prefers-color-scheme`.
if (typeof window !== "undefined") {
  document.documentElement.lang = state.lang;
  window.addEventListener("languagechange", () => {
    if (state.followSystem) setState({ lang: systemLang(), followSystem: true });
  });
}

/** Choisit une langue et la mémorise. */
export function setLang(lang: Lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* ignore : le choix restera simplement non persisté */
  }
  setState({ lang, followSystem: false });
}

/**
 * Suit la langue de l'appareil, et **l'enregistre comme tel**.
 *
 * Ce choix s'écrivait autrefois en effaçant la clé, l'absence valant « suivre
 * l'appareil ». Ce n'est plus possible : l'absence vaut désormais « espagnol »,
 * et effacer reviendrait à annuler le choix qu'on vient de faire.
 */
export function followSystemLang() {
  try {
    localStorage.setItem(STORAGE_KEY, "system");
  } catch {
    /* ignore : le choix restera simplement non persisté */
  }
  setState({ lang: systemLang(), followSystem: true });
}

/** La langue en vigueur, hors de tout composant. */
export function currentLang(): Lang {
  return state.lang;
}

/** La locale de formatage en vigueur (`es-ES`, `de-DE`). */
export function currentLocale(): string {
  return LOCALES[state.lang];
}

export type Vars = Record<string, string | number>;

/**
 * Traduit une clé. Les variables se notent `{nom}` dans le dictionnaire.
 *
 * Utilisable partout, y compris hors de React : la langue est lue à l'appel.
 * Dans un composant, passer par `useI18n()` — sinon rien ne le redessinera au
 * changement de langue.
 */
export function t(key: TranslationKey, vars?: Vars): string {
  const template = DICTS[state.lang][key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match
  );
}

/**
 * Traduit une clé au pluriel, à partir des variantes `<clé>_one` et
 * `<clé>_other`. Le nombre est disponible dans le libellé sous `{count}`.
 *
 * L'espagnol et l'allemand coupent au même endroit : un seul est au singulier.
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
  /** Locale de formatage (`es-ES`, `de-DE`), pour `toLocaleDateString` & co. */
  locale: string;
}

/**
 * Ce dont un composant a besoin pour afficher du texte, et l'abonnement qui le
 * redessine au changement de langue.
 */
export function useI18n(): I18n {
  // Le troisième argument est l'instantané « serveur », comme en ont déjà la
  // plupart des magasins du projet (`navigation/settings.ts`, `voice.ts`…) :
  // c'est le même état, l'application n'étant rendue que côté client. Sans
  // lui, un rendu hors navigateur — celui des tests du panneau de guidage —
  // s'arrête sur « Missing getServerSnapshot ».
  const snapshot = useSyncExternalStore(subscribe, () => state, () => state);
  return { t, tp, tParts, lang: snapshot.lang, locale: LOCALES[snapshot.lang] };
}

/** Le réglage lui-même, pour la fenêtre des paramètres. */
export function useLangSetting() {
  const snapshot = useSyncExternalStore(subscribe, () => state, () => state);
  return { lang: snapshot.lang, followSystem: snapshot.followSystem, setLang, followSystemLang };
}
