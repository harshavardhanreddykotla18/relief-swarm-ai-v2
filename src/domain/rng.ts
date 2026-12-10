/**
 * Deterministic seeded PRNG (Mulberry32) so agent swarm ticks and telemetry
 * simulations are 100% reproducible across unit and integration tests.
 */
export interface SeededRng {
  /** Returns a deterministic pseudo-random float in [0, 1). */
  next: () => number;
  /** Returns a deterministic integer in [min, max] inclusive. */
  nextInt: (min: number, max: number) => number;
  /** Returns a deterministic float in [min, max). */
  nextRange: (min: number, max: number) => number;
}

/**
 * Creates a Mulberry32 seeded random number generator.
 */
export function createSeededRng(seed: number): SeededRng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const nextInt = (min: number, max: number): number => {
    const low = Math.ceil(min);
    const high = Math.floor(max);
    return Math.floor(next() * (high - low + 1)) + low;
  };

  const nextRange = (min: number, max: number): number => {
    return min + next() * (max - min);
  };

  return { next, nextInt, nextRange };
}
