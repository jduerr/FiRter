// Precompute 360 hue corrections and 256 split-tone values per preset.
export const bands = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'magenta'];
export const zones = ['shadows', 'midtones', 'highlights', 'global'];
const centers = [0, 30, 60, 120, 180, 225, 270, 315, 360];
export type Triple = [number, number, number];
export function triple(h: unknown, s: unknown, l: unknown): Triple {
  return [h, s, l].map((x) =>
    Number.isFinite(Number(x)) ? Math.max(-360, Math.min(360, Number(x))) : 0,
  ) as Triple;
}
export function wheelTable(values: Triple[], amount: number) {
  return Array.from({ length: 360 }, (_, h) => {
    const j = centers.findIndex((x) => x > h),
      weight = (h - centers[j - 1]) / (centers[j] - centers[j - 1]);
    const [shift, sat, lum] = values[j - 1].map((n, i) => (n + (values[j % 8][i] - n) * weight) * amount);
    return [
      Math.cos((shift * Math.PI) / 400),
      Math.sin((shift * Math.PI) / 400) / Math.sqrt(3),
      1 + sat / 100,
      lum * 0.65,
    ];
  });
}
export function toneTable(values: Triple[], amount: number) {
  return Array.from({ length: 256 }, (_, i) => {
    const l = i / 255,
      weights = [(1 - l) ** 2, 4 * l * (1 - l), l * l, 1];
    return [0, 120, 240].map(
      (a) =>
        values.reduce(
          (sum, [h, s, v], j) => sum + weights[j] * (s * Math.cos(((h - a) * Math.PI) / 180) * 0.75 + v),
          0,
        ) * amount,
    );
  });
}
export function hue(r: number, g: number, b: number) {
  const max = Math.max(r, g, b),
    delta = max - Math.min(r, g, b);
  return delta
    ? Math.round(
        360 + 60 * (max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta),
      ) % 360
    : 0;
}
