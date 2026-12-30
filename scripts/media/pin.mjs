/**
 * Loaded before the CLI (`node --import`) when it renders a report for a
 * picture. The CLI writes the time of the run and the absolute directory of
 * the plan into the report: the first would make every picture new, the second
 * would show where the repository is checked out. Both are given to the CLI
 * from outside, so the file it writes needs no editing afterwards.
 */
const NOW = Date.parse(process.env.MEDIA_NOW);
const DIR = process.env.MEDIA_DIR;

const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) {
    super(...(args.length === 0 ? [NOW] : args));
  }
  static now() {
    return NOW;
  }
};

// Only names resolve against this: files opened by a relative path are still
// found in the real working directory.
process.cwd = () => DIR;
