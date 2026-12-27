import { bands, zones, triple, Triple } from './color';
import { unzipSync, strFromU8 } from 'fflate';
import { identity, Key, Look, Preset } from './engine';
const fields: Record<string, Key> = {
  Exposure: 'exposure',
  Contrast: 'contrast',
  Highlights: 'highlights',
  Shadows: 'shadows',
  Whites: 'whites',
  Blacks: 'blacks',
  Temperature: 'temp',
  IncrementalTemperature: 'temp',
  Tint: 'tint',
  IncrementalTint: 'tint',
  Saturation: 'saturation',
  Vibrance: 'vibrance',
  PostCropVignetteAmount: 'vignette',
  VignetteAmount: 'vignette',
};
function adjust(look: Look, key: Key, raw: unknown) {
  let value = Number(raw);
  if (!Number.isFinite(value) || raw == null) return;
  if (key === 'temp' && value > 500) value = (value - 5500) / 45;
  if (key === 'vignette') value = -value;
  const limit = key === 'exposure' ? 5 : 100;
  look[key] = Math.max(-limit, Math.min(limit, value));
}
function addClarity(look: Look, clarity: unknown, dehaze: unknown) {
  const contribution = (Number(clarity) || 0) * 0.25 + (Number(dehaze) || 0) * 0.4;
  if (contribution) adjust(look, 'contrast', (look.contrast || 0) + contribution);
}
function extras(look: Look, mix: Triple[], grading: Triple[], points: number[]) {
  if (mix.flat().some(Boolean)) look.mixer = mix;
  if (grading.some((row) => row[1] || row[2])) look.grading = grading;
  if (
    points.length >= 4 &&
    points.length <= 1024 &&
    points.length % 2 === 0 &&
    points.every((n) => n >= 0 && n <= 255)
  ) {
    look.curve = Array.from({ length: 256 }, (_, x) => {
      let j = 2;
      while (j < points.length - 2 && points[j] < x) j += 2;
      const f = Math.max(0, Math.min(1, (x - points[j - 2]) / Math.max(1, points[j] - points[j - 2])));
      return points[j - 1] * (1 - f) + points[j + 1] * f;
    });
  }
}
function adobe(text: string, file: string): Preset {
  const look: Look = {},
    values = new Map<string, string>();
  let name = '',
    group = '',
    points: number[] = [];
  if (text.trimStart().startsWith('<')) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.querySelector('parsererror')) throw Error();
    for (const node of Array.from(doc.getElementsByTagName('*'))) {
      for (const a of Array.from(node.attributes))
        if (a.prefix === 'crs' || a.namespaceURI?.includes('camera-raw-settings'))
          values.set(a.localName, a.value);
      if (node.prefix !== 'crs' && !node.namespaceURI?.includes('camera-raw-settings')) continue;
      const val = node.textContent?.trim() || '';
      if (node.localName === 'Name') name = val;
      else if (node.localName === 'Group') group = val;
      else if (/^ToneCurve(PV2012)?$/.test(node.localName))
        points = Array.from(node.getElementsByTagNameNS('*', 'li')).flatMap((li) =>
          (li.textContent || '').split(',').map(Number),
        );
      else values.set(node.localName, val);
    }
  } else {
    name = text.match(/\btitle\s*=\s*"([^"]+)"/)?.[1] || '';
    for (const [, key, value] of text.matchAll(/\b(\w+)\s*=\s*"?([+\-.\w]+)/g)) values.set(key, value);
    points =
      text
        .match(/ToneCurve(?:PV2012)?\s*=\s*\{([^}]*)/)?.[1]
        .match(/\d+/g)
        ?.map(Number) || [];
  }
  for (const [field, val] of values) {
    const key = fields[field.replace(/2012$/, '')];
    if (key && Object.hasOwn(fields, field.replace(/2012$/, ''))) adjust(look, key, val);
  }
  addClarity(look, values.get('Clarity2012') ?? values.get('Clarity'), values.get('Dehaze'));
  if (values.get('ConvertToGrayscale')?.toLowerCase() === 'true') look.mono = true;
  const mix = bands.map((b) => {
    const suffix = b[0].toUpperCase() + b.slice(1);
    return triple(
      values.get('HueAdjustment' + suffix),
      values.get('SaturationAdjustment' + suffix),
      values.get('LuminanceAdjustment' + suffix),
    );
  });
  const grading = ['SplitToningShadow', 'ColorGradeMidtone', 'SplitToningHighlight', 'ColorGradeGlobal'].map(
    (z) =>
      triple(
        values.get(z + 'Hue'),
        values.get(z + 'Saturation') ?? values.get(z + 'Sat'),
        values.get(z + 'Lum'),
      ),
  );
  extras(look, mix, grading, points);
  return { name: name || file, group, look };
}
function parse(text: string, file: string): Preset[] {
  if (!text.trimStart().startsWith('{')) return [adobe(text, file.replace(/\.[^.]+$/, ''))];
  const data = JSON.parse(text);
  if (data.format !== 'lightcraft.preset' || !Array.isArray(data.presets)) throw Error();
  return data.presets.map(
    (entry: { name: string; group: string; settings: Record<string, Record<string, unknown> | string> }) => {
      const s = entry.settings,
        look: Look = {};
      for (const section of ['light', 'color', 'wb', 'effects', 'vignette'])
        for (const [field, val] of Object.entries(s[section] || {})) {
          const key =
            section === 'vignette' && field === 'amount'
              ? 'vignette'
              : field === 'temp'
                ? 'temp'
                : fields[field[0]?.toUpperCase() + field.slice(1)];
          if (typeof key === 'string') adjust(look, key, val);
        }
      const effects = s['effects'] as Record<string, unknown>;
      addClarity(look, effects?.['clarity'], effects?.['dehaze']);
      const read = (key: string, names: string[]) =>
        names.map((name) => {
          const section = s[key] as Record<string, { hue: number; sat: number; lum: number }>;
          const band = section?.[name];
          return triple(band?.hue, band?.sat, band?.lum);
        });
      const curve = s['curve'] as { master?: { x: number; y: number }[] };
      extras(
        look,
        read('mixer', bands),
        read('grading', zones),
        Array.isArray(curve?.master) ? curve.master.flatMap((pt) => [pt.x * 255, pt.y * 255]) : [],
      );
      if (s['treatment'] === 'bw') look.mono = true;
      const mixer = s['channel_mixer'] || s['channelMixer'];
      if (mixer && typeof mixer === 'object') {
        const rgb = ['red', 'green', 'blue'];
        look.matrix = identity.map((v, i) => {
          const row = mixer[rgb[Math.floor(i / 3)]] as Record<string, number>;
          const n = row?.[rgb[i % 3]];
          return Number.isFinite(n) ? Math.min(200, Math.max(-200, n)) : v;
        });
      }
      return { name: String(entry.name || file), group: String(entry.group || ''), look };
    },
  );
}
export async function readPresets(files: File[]) {
  const list: Preset[] = [];
  let failed = 0;
  function add(text: string, name: string) {
    try {
      for (const p of parse(text, name)) {
        if (Object.keys(p.look).length && list.length < 500) list.push(p);
        else failed++;
      }
    } catch {
      failed++;
    }
  }
  for (const file of files)
    try {
      if (file.size > 16e6) throw Error();
      if (/\.zip$/i.test(file.name)) {
        let total = 0;
        const archive = unzipSync(new Uint8Array(await file.arrayBuffer()), {
          filter: (f) => {
            if (!/\.(xmp|lrtemplate|lcpreset)$/i.test(f.name)) return false;
            total += f.originalSize;
            if (total > 24e6) throw Error();
            return true;
          },
        });
        if (!Object.keys(archive).length) failed++;
        for (const [name, data] of Object.entries(archive)) add(strFromU8(data), name);
      } else add(await file.text(), file.name);
    } catch {
      failed++;
    }
  return { list, failed };
}
