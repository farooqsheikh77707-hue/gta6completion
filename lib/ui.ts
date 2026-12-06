import glossaryFile from "@/content/es/glossary.json";
import uiFile from "@/content/es/ui.json";

/**
 * Interface copy, and the game's own menu labels.
 *
 * Two files, because they carry different risks. `ui.json` is our writing and
 * we are free to change it. `glossary.json` claims to name a menu inside the
 * game, and we have not seen GTA 6 in Spanish — so every term there is marked
 * unconfirmed and the site says so out loud.
 *
 * Imported statically rather than through the `getDictionary()` dynamic-import
 * pattern in Next's internationalisation guide. That pattern exists to keep
 * the unused locale out of the bundle; with one locale there is no unused
 * locale, and a static import keeps these usable from client components, which
 * an async loader does not. When English lands, this file is the seam that
 * changes — not the components that import from it.
 */

export const ui = uiFile;
export type Ui = typeof uiFile;

export type GlossaryId = keyof typeof glossaryFile.terms;

type GlossaryTerm = {
  en: string;
  es: string;
  confirmed: boolean;
  keepEnglish?: boolean;
};

const TERMS: Record<GlossaryId, GlossaryTerm> = glossaryFile.terms;

/** Fill `{name}` placeholders. Missing keys are left visible, not blanked. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in values ? values[key] : whole,
  );
}

/** The Spanish term on its own. */
export function term(id: GlossaryId): string {
  return TERMS[id].es;
}

/**
 * The Spanish term, with the English menu label after it while the Spanish one
 * is unconfirmed: "Progreso (Progress)".
 *
 * Use this on a page's first mention and `term()` afterwards. It is explicit
 * rather than automatic on purpose — tracking "first use on this page" would
 * need state that survives across server components, and a helper that
 * silently behaves differently depending on render order is worse than one you
 * have to choose. When a term is confirmed this stops adding the bracket
 * everywhere at once, with no page edits.
 */
export function termWithGloss(id: GlossaryId): string {
  const entry = TERMS[id];
  if (entry.confirmed || entry.keepEnglish || entry.es === entry.en) {
    return entry.es;
  }
  return `${entry.es} (${entry.en})`;
}

/** Every term still waiting on a screenshot of the Spanish menu. */
export function unconfirmedTerms(): GlossaryId[] {
  return (Object.keys(TERMS) as GlossaryId[]).filter(
    (id) => !TERMS[id].confirmed,
  );
}
