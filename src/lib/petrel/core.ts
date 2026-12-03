// Petrel Studio — shared field frame, seeded RNG and base types.
// Every synthetic dataset is generated inside this one frame so any
// combination of inputs lines up spatially (same extent, same CRS).

export const FRAME = {
  name: 'Sintetik Sahə A',
  crs: 'UTM 39N (sintetik)',
  xMin: 0,
  xMax: 5000,
  yMin: 0,
  yMax: 4000,
  dx: 100,
  dy: 100,
  nx: 51, // nodes along X
  ny: 41, // nodes along Y
  kb: 25, // kelly bushing elevation (m) — TVDSS = TVD - kb
} as const;

/** Deterministic PRNG (mulberry32): same seed → same data, always. */
export function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth low-amplitude noise field built from a few seeded sinusoids. */
export function makeNoise(seed: number, amplitude: number) {
  const r = makeRng(seed);
  const waves = Array.from({ length: 4 }, () => ({
    kx: (0.0006 + r() * 0.0014) * (r() > 0.5 ? 1 : -1),
    ky: (0.0006 + r() * 0.0014) * (r() > 0.5 ? 1 : -1),
    ph: r() * Math.PI * 2,
  }));
  return (x: number, y: number) =>
    (waves.reduce((s, w) => s + Math.sin(w.kx * x + w.ky * y + w.ph), 0) / waves.length) * amplitude;
}

export interface Fault {
  id: string;
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  throwM: number;
  sealing: boolean;
}

/** Which side of a fault line a point is on (>0 or <0). */
export function faultSide(f: Fault, x: number, y: number) {
  return (f.x2 - f.x1) * (y - f.y1) - (f.y2 - f.y1) * (x - f.x1);
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
