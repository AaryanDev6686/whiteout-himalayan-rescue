import { clamp } from '../systems/model.ts';
const fract = (n: number) => n - Math.floor(n);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function hash(x: number, z: number) { return fract(Math.sin(x * 127.1 + z * 311.7 + 17.13) * 43758.5453); }
export function noise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
export function fbm(x: number, z: number) {
  return noise(x, z) * .57 + noise(x * 2.07 + 7, z * 2.07) * .27 +
    noise(x * 4.19, z * 4.19 + 11) * .11 + noise(x * 8.3, z * 8.3) * .05;
}
export function riverX(z: number) { return 48 + 17 * Math.sin(z * .018); }
export function trailX(z: number) {
  const points = [[-60, 0], [0, -3], [52, -18], [125, -55], [180, -35], [230, 26], [280, 48], [327, 75], [388, 20], [470, 15]];
  for (let i = 1; i < points.length; i++) {
    if (z <= points[i][0]) {
      const t = clamp((z - points[i - 1][0]) / (points[i][0] - points[i - 1][0]), 0, 1);
      const s = t * t * (3 - 2 * t);
      return points[i - 1][1] * (1 - s) + points[i][1] * s;
    }
  }
  return 15;
}
export function heightAt(x: number, z: number): number {
  const warp = (fbm(x * .003 + 20, z * .003) - .5) * 125;
  const side = smooth(110, 480, Math.abs(x + warp));
  const far = smooth(480, 950, z + warp);
  const back = smooth(220, 650, -z + warp);
  const ridge = 1 - Math.abs(2 * fbm(x * .006 + 8, z * .005) - 1);
  const gullies = 1 - Math.abs(2 * noise(x * .034 + z * .009, z * .022) - 1);
  const peaks = 140 + 450 * Math.pow(ridge, 2.1) + 75 * fbm(x * .019, z * .018) - 24 * gullies;
  const valley = Math.max(-3, z * .028) + (fbm(x * .035, z * .035) - .5) * 2.5 +
    (fbm(x * .009, z * .009) - .5) * 5;
  const river = (1 - smooth(4, 10, Math.abs(x - riverX(z)))) * (1 - smooth(470, 550, z));
  return valley + Math.max(side, far, back) * peaks - river * 1.8;
}
export function randomSource(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
