/**
 * How a piece of work's time grows with its size, for tests that guard
 * against quadratic behaviour without depending on how fast or how busy the
 * machine is. `prepare(n)` builds the input for size n, untimed, and returns
 * the work to time.
 *
 * The two samples last about as long, so that a busy machine slows both
 * alike: `factor` runs at size n in a row, against one run at `factor` times
 * n. Each sample is taken once to warm up, then `runs` times, the two taking
 * turns, and the best of each is kept. `ratio` is the large sample's time
 * over the small one's (raised to `floor` ms, so a near-zero time cannot make
 * it large): about 1 for work linear in n, about `factor` for quadratic work.
 */
export interface Growth {
  small: number;
  large: number;
  ratio: number;
}

export function growth(prepare: (n: number) => () => unknown, n: number, factor: number, { runs = 5, floor = 5 } = {}): Growth {
  const one = prepare(n);
  const small = () => {
    for (let i = 0; i < factor; i++) one();
  };
  const large = prepare(n * factor);
  small();
  large();
  let best = { small: Infinity, large: Infinity };
  for (let i = 0; i < runs; i++) {
    best = { small: Math.min(best.small, time(small)), large: Math.min(best.large, time(large)) };
  }
  return { ...best, ratio: best.large / Math.max(best.small, floor) };
}

function time(work: () => unknown): number {
  const started = performance.now();
  work();
  return performance.now() - started;
}
