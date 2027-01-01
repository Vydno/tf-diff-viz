/**
 * Loaded before the CLI (`node --import`) when it renders a report for a
 * picture. The CLI writes the time of the run into the report, which would make
 * every picture new. The time is given to the CLI from outside, so the file it
 * writes needs no editing afterwards.
 */
const NOW = Date.parse(process.env.MEDIA_NOW);

const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...args) {
    super(...(args.length === 0 ? [NOW] : args));
  }
  static now() {
    return NOW;
  }
};
