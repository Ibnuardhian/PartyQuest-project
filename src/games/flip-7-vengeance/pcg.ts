/** Server shuffle randomness: PCG32 (XSH RR 64/32), seeded from the platform CSPRNG for every shuffle. */

const MASK_64 = (1n << 64n) - 1n;
const MULTIPLIER = 6364136223846793005n;

/** The reference `pcg32_srandom_r` / `pcg32_random_r` pair: returns a generator of unsigned 32-bit integers. */
export function pcg32(seed: bigint, stream: bigint): () => number {
  const increment = ((stream << 1n) | 1n) & MASK_64;
  let state = 0n;
  const next = () => {
    const old = state;
    state = (old * MULTIPLIER + increment) & MASK_64;
    const shifted = Number((((old >> 18n) ^ old) >> 27n) & 0xffff_ffffn);
    const rotation = Number(old >> 59n);
    return ((shifted >>> rotation) | (shifted << (-rotation & 31))) >>> 0;
  };
  next();
  state = (state + seed) & MASK_64;
  next();
  return next;
}

/** A `[0, 1)` source for one shuffle. A fresh CSPRNG seed each time, so one shuffle reveals nothing about the next. */
export function secureRandom(): () => number {
  const [seed, stream] = globalThis.crypto.getRandomValues(new BigUint64Array(2));
  const next = pcg32(seed!, stream!);
  return () => next() / 0x1_0000_0000;
}
