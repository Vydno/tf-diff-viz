/**
 * The order names are listed in: `localeCompare`, in the locale of the machine
 * that renders.
 *
 * A browser takes that locale from its visitor's language, where some sort even
 * plain ASCII differently (Lithuanian puts `y` before `k`), so the same plan
 * would read in another order there than from the CLI. The browser bundle
 * therefore fixes the locale when it is built (scripts/build-browser.mjs);
 * everywhere else it is left to the machine, as it always was.
 */
declare const TF_DIFF_VIZ_LOCALE: string | undefined;

const LOCALE = typeof TF_DIFF_VIZ_LOCALE === "undefined" ? undefined : TF_DIFF_VIZ_LOCALE;

export function compareText(a: string, b: string): number {
  return a.localeCompare(b, LOCALE);
}
