import { hue, toneTable, Triple, wheelTable } from './color';
export const identity = [100, 0, 0, 0, 100, 0, 0, 0, 100];
export const neutral = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  whites: 0,
  blacks: 0,
  temp: 0,
  tint: 0,
  saturation: 0,
  vibrance: 0,
  vignette: 0,
  hue: 0,
};
export type Key = keyof typeof neutral;
export type Look = Partial<typeof neutral> & {
  mixer?: Triple[];
  grading?: Triple[];
  matrix?: number[];
  curve?: number[];
  mono?: boolean;
};
export interface Preset {
  name: string;
  look: Look;
  group?: string;
}
export const swap = [0, 0, 100, 0, 100, 0, 100, 0, 0];
export const presets: Preset[] = [
  { name: 'Original', look: {} },
  { name: 'Aerochrome', look: { hue: 28, contrast: 19, saturation: 32, temp: 22 } },
  { name: 'Blue Ice', look: { saturation: -57, temp: -58, shadows: 32, hue: -24 } },
  { name: 'IR Mono', look: { mono: true, contrast: 37, shadows: 18 } },
  { name: 'Golden IR', look: { matrix: [100, 0, 0, 73, 27, 0, 0, 85, 15], temp: 20, saturation: 48 } },
  { name: 'Ultraviolet', look: { hue: -53, saturation: 30, tint: 32 } },
  { name: 'Snow White', look: { saturation: -82, contrast: -12, exposure: 0.45 } },
  { name: 'Red Velvet', look: { hue: 41, saturation: 45, vignette: 46 } },
  { name: 'Kanaltausch', look: { matrix: swap } },
];
export function initial() {
  return {
    values: { ...neutral },
    matrix: [...identity],
    gain: [1, 1, 1],
    preset: presets[0],
    amount: 100,
    turn: 0,
    flip: false,
    ratio: 0,
    size: 100,
    x: 50,
    y: 50,
    border: 0,
    color: '#ffffff',
  };
}
export type Edit = ReturnType<typeof initial>;
export function geometry(w: number, h: number, e: Edit) {
  const [width, height] = e.turn % 2 ? [h, w] : [w, h],
    ratio = e.ratio || width / height;
  const cw = Math.max(1, Math.round((Math.min(width, height * ratio) * e.size) / 100)),
    ch = Math.max(1, Math.round((Math.min(height, width / ratio) * e.size) / 100));
  const pad = Math.round((Math.min(cw, ch) * e.border) / 100);
  return {
    width,
    height,
    cw,
    ch,
    pad,
    left: Math.round(((width - cw) * e.x) / 100),
    top: Math.round(((height - ch) * e.y) / 100),
  };
}
function paint(
  source: HTMLImageElement,
  target: HTMLCanvasElement,
  e: Edit,
  max: number,
  original = false,
  jpeg = false,
  exporting = false,
) {
  const w = source.naturalWidth,
    h = source.naturalHeight,
    g = geometry(w, h, e),
    s = Math.min(1, max / Math.max(g.cw + 2 * g.pad, g.ch + 2 * g.pad));
  target.width = Math.max(1, Math.round((g.cw + 2 * g.pad) * s));
  target.height = Math.max(1, Math.round((g.ch + 2 * g.pad) * s));
  const ctx = target.getContext('2d', { willReadFrequently: true })!;
  if (jpeg) {
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, target.width, target.height);
  }
  ctx.save();
  ctx.scale(s, s);
  ctx.translate(g.width / 2 - g.left + g.pad, g.height / 2 - g.top + g.pad);
  ctx.scale(e.flip ? -1 : 1, 1);
  ctx.rotate((e.turn * Math.PI) / 2);
  ctx.drawImage(source, -w / 2, -h / 2);
  ctx.restore();
  // Limit extra export memory to about a million pixels even on large camera images.
  const rows = exporting ? Math.max(1, Math.floor(1048576 / target.width)) : target.height;
  let img: ImageData | undefined;
  for (let y = 0; y < target.height; y += rows) {
    img = ctx.getImageData(0, y, target.width, Math.min(rows, target.height - y));
    if (!original) {
      processPixels(img, e, y, target.height);
      ctx.putImageData(img, 0, y);
    }
  }
  if (g.pad) {
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2 * Math.round(g.pad * s);
    ctx.strokeRect(0, 0, target.width, target.height);
  }
  if (!img) throw Error('Keine Bilddaten');
  return img;
}
export function draw(
  source: HTMLImageElement,
  target: HTMLCanvasElement,
  e: Edit,
  max: number,
  original = false,
) {
  return paint(source, target, e, max, original);
}
export function renderExport(source: HTMLImageElement, e: Edit, max: number, jpeg: boolean) {
  const target = document.createElement('canvas');
  paint(source, target, e, max, false, jpeg, true);
  return target;
}
export function processPixels(img: ImageData, e: Edit, offset = 0, height = img.height) {
  const p = e.preset.look,
    k = e.amount / 100,
    v = { ...e.values };
  for (const key of Object.keys(v) as Key[]) v[key] += (p[key] || 0) * k;
  const { data: d, width: w } = img,
    m = e.matrix,
    pm = p.matrix || identity;
  const a = identity.map((id, i) => id + (pm[i] - id) * k);
  const t = m.map((_, i) => {
    const j = i - (i % 3),
      c = i % 3;
    return ((a[j] * m[c] + a[j + 1] * m[c + 3] + a[j + 2] * m[c + 6]) * e.gain[c]) / 10000;
  });
  const ev = 2 ** (v.exposure / 2.2),
    red = ev * 2 ** ((v.temp + v.tint * 0.35) / 130),
    green = ev * 2 ** (-v.tint / 170),
    blue = ev * 2 ** ((-v.temp + v.tint * 0.35) / 130);
  const angle = (v.hue * Math.PI) / 180,
    cos = Math.cos(angle),
    sin = Math.sin(angle) / Math.sqrt(3),
    contrast = 2 ** (v.contrast / 100);
  const mix = p.mixer && wheelTable(p.mixer, k),
    grades = p.grading && toneTable(p.grading, k);
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const l = i / 255,
      q = 1 - l;
    lut[i] =
      (i - 127.5) * (contrast - 1) +
      v.shadows * 3 * l * q * q +
      v.highlights * 3 * q * l * l +
      v.blacks * 0.75 * q ** 4 +
      v.whites * 0.75 * l ** 4 +
      ((p.curve?.[i] ?? i) - i) * k;
  }
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2];
    const x = (t[0] * r + t[1] * g + t[2] * b) * red,
      y = (t[3] * r + t[4] * g + t[5] * b) * green,
      z = (t[6] * r + t[7] * g + t[8] * b) * blue;
    const l = 0.299 * x + 0.587 * y + 0.114 * z,
      avg = (x + y + z) / 3;
    const band = mix?.[hue(x, y, z)],
      idx = Math.max(0, Math.min(255, Math.round(l))),
      grade = grades?.[idx];
    const co = band ? cos * band[0] - 3 * sin * band[1] : cos,
      si = band ? sin * band[0] + cos * band[1] : sin;
    const sat =
      Math.max(0, band?.[2] ?? 1) *
      Math.max(
        0,
        1 +
          v.saturation / 100 +
          (v.vibrance / 100) * Math.max(0, 1 - (Math.max(x, y, z) - Math.min(x, y, z)) / 255),
      ) *
      (p.mono ? 1 - k : 1);
    const fade = v.vignette
      ? 1 -
        (v.vignette / 200) *
          (((((i / 4) % w) / w) * 2 - 1) ** 2 + (((offset + Math.floor(i / 4 / w)) / height) * 2 - 1) ** 2)
      : 1;
    const base =
      l +
      lut[idx] +
      (band ? band[3] * Math.min(1, (Math.max(x, y, z) - Math.min(x, y, z)) / 50) : 0) +
      (avg - l) * sat;
    d[i] = (base + (grade?.[0] ?? 0) + sat * ((x - avg) * co + (z - y) * si)) * fade;
    d[i + 1] = (base + (grade?.[1] ?? 0) + sat * ((y - avg) * co + (x - z) * si)) * fade;
    d[i + 2] = (base + (grade?.[2] ?? 0) + sat * ((z - avg) * co + (y - x) * si)) * fade;
  }
}
export function histogram(img: ImageData, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!,
    bins = [new Float32Array(256), new Float32Array(256), new Float32Array(256)];
  for (let i = 0; i < img.data.length; i += 16) for (let c = 0; c < 3; c++) bins[c][img.data[i + c]]++;
  ctx.clearRect(0, 0, 256, 80);
  ctx.globalCompositeOperation = 'screen';
  const peak = Math.max(1, ...bins.map((b) => Math.max(...b.slice(3, 252))));
  bins.forEach((b, c) => {
    ctx.beginPath();
    ctx.moveTo(0, 80);
    b.forEach((n, i) => ctx.lineTo(i, 80 - 73 * (n / peak) ** 0.55));
    ctx.lineTo(256, 80);
    ctx.fillStyle = ['#f44665bb', '#31cd8caa', '#408bffcc'][c];
    ctx.fill();
  });
}
