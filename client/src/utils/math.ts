// Pure math functions for the Special Calculator app.
// All functions are side-effect free and operate in log-space where
// necessary to avoid numeric overflow (e.g. 2^(8x) for large x, or
// exp(-large) when computing collision probabilities).

const LN2 = Math.LN2;

/** Total space size N = 2^bits. Returns Infinity for bits > 1023 (overflow). */
export function spaceSizeForBits(bits: number): number {
  if (bits <= 0) return 1;
  if (bits > 1023) return Infinity;
  return Math.pow(2, bits);
}

/** crypto.randomBytes(x): bits = 8x, hex length = 2x. */
export function bitsForBytes(bytes: number): number {
  return bytes * 8;
}
export function hexLengthForBytes(bytes: number): number {
  return bytes * 2;
}

/** Space size for crypto.randomBytes(bytes): N = 2^(8*bytes). */
export function spaceSizeForBytes(bytes: number): number {
  return spaceSizeForBits(bitsForBytes(bytes));
}

/**
 * Probability of at least one collision among n generated IDs in a space of
 * size N (birthday paradox). Uses the standard approximation
 * P = 1 - exp(-n(n-1)/(2N)), computed in a numerically stable way:
 *  - for moderate n (<= 5e6) it sums log(1 - i/N) exactly via log1p,
 *  - for very large n it falls back to the closed-form approximation,
 *  - returns 1 when a collision is effectively certain (exp underflows).
 */
export function collisionProbability(N: number, n: number): number {
  if (n < 2) return 0;
  if (!isFinite(N) || N <= 0) return 1;

  if (n > 5_000_000) {
    const arg = (n * (n - 1)) / (2 * N);
    if (arg >= 700) return 1; // exp(-arg) -> 0 → P = 1
    return 1 - Math.exp(-arg);
  }

  let logPNo = 0;
  for (let i = 1; i < n; i++) {
    const t = i / N;
    if (t >= 1) return 1; // i exceeds N → collision guaranteed
    logPNo += Math.log1p(-t);
  }
  return 1 - Math.exp(logPNo);
}

/** Number of generated items needed for a 50% chance of collision: √(2N·ln2). */
export function halfCollisionCount(N: number): number {
  if (!isFinite(N)) return Infinity;
  return Math.sqrt(2 * N * Math.LN2);
}

/**
 * Required space size N so that n generated items yield collision
 * probability p: N ≈ n² / (2·(-ln(1-p))).
 */
export function requiredSpaceSize(n: number, p: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return Infinity;
  const denom = 2 * -Math.log(1 - p);
  if (denom <= 0) return Infinity;
  return (n * n) / denom;
}
export function requiredBits(n: number, p: number): number {
  const N = requiredSpaceSize(n, p);
  if (!isFinite(N) || N <= 0) return Infinity;
  return Math.log2(N);
}
export function requiredBytes(n: number, p: number): number {
  return requiredBits(n, p) / 8;
}
export function requiredHexLength(n: number, p: number): number {
  return requiredBits(n, p) / 4;
}

/** Aggregate info for crypto.randomBytes(x). */
export interface RandomBytesCollisionInfo {
  bytes: number;
  hexLength: number;
  bits: number;
  spaceSize: number; // N = 2^(8x)
  halfCollisionCount: number; // n for 50% collision
}
export function randomBytesCollisionInfo(bytes: number): RandomBytesCollisionInfo {
  const bits = bitsForBytes(bytes);
  const spaceSize = spaceSizeForBits(bits);
  return {
    bytes,
    hexLength: hexLengthForBytes(bytes),
    bits,
    spaceSize,
    halfCollisionCount: halfCollisionCount(spaceSize),
  };
}

// ---------------------------------------------------------------------------
// Bloom filter
// ---------------------------------------------------------------------------

export interface BloomOptimal {
  m: number; // optimal bit array size
  k: number; // optimal number of hash functions (integer)
  memoryBytes: number; // m / 8
  memoryKB: number;
  bitsPerElement: number; // m / n
}

/**
 * Optimal Bloom filter parameters for n elements and target false-positive p.
 *   m = -n·ln(p) / (ln2)²
 *   k = round(-ln(p) / ln2)
 */
export function optimalBloomFilter(n: number, p: number): BloomOptimal {
  const m = (-n * Math.log(p)) / (LN2 * LN2);
  const k = Math.max(1, Math.round(-Math.log(p) / LN2));
  return {
    m,
    k,
    memoryBytes: m / 8,
    memoryKB: m / 8 / 1024,
    bitsPerElement: m / n,
  };
}

/** Actual false-positive rate for a Bloom filter with m bits, n inserts, k hashes. */
export function bloomFalsePositive(m: number, n: number, k: number): number {
  if (m <= 0 || n <= 0 || k <= 0) return 1;
  const e = Math.exp((-k * n) / m);
  return Math.pow(1 - e, k);
}

/** Sample a function f over [0, max] into `points+1` evenly spaced samples. */
export function sampleSeries(
  f: (x: number) => number,
  max: number,
  points = 50,
): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i <= points; i++) {
    const x = (max * i) / points;
    out.push({ x, y: f(x) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Presentation helpers (pure, no side effects)
// ---------------------------------------------------------------------------

/** Format a (possibly huge) number: thousands separators when small, else scientific. */
export function formatCount(value: number): string {
  if (!isFinite(value)) return '∞';
  if (value === 0) return '0';
  if (value < 1e15 && Number.isInteger(value)) {
    return value.toLocaleString('en-US');
  }
  const exp = value.toExponential(3);
  return exp;
}

/** Format bytes into a human-readable string (B / KB / MB / GB). */
export function formatBytes(bytes: number): string {
  if (!isFinite(bytes)) return '∞';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 100 || i === 0 ? 0 : 2)} ${units[i]}`;
}

/** Format a probability as a percentage with sensible precision. */
export function formatPercent(p: number): string {
  if (p <= 0) return '0%';
  if (p >= 1) return '100%';
  if (p < 0.0001) return `${(p * 100).toExponential(2)}%`;
  return `${(p * 100).toFixed(4)}%`;
}
