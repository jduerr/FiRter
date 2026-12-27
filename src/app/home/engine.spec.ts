import { geometry, initial, processPixels, swap } from './engine';
import { readPresets } from './import';
import { zipSync, strToU8 } from 'fflate';

function pixel(edit = initial()) {
  const img = { width: 1, height: 1, data: new Uint8ClampedArray([210, 124, 39, 88]) } as ImageData;
  processPixels(img, edit);
  return Array.from(img.data);
}
describe('Bildentwicklung', () => {
  it('erhält Original und Transparenz', () => expect(pixel()).toEqual([210, 124, 39, 88]));
  it('tauscht Rot und Blau', () => expect(pixel({ ...initial(), matrix: swap })).toEqual([39, 124, 210, 88]));
  it('berechnet Ausschnitt, Rotation und Rand', () =>
    expect(geometry(600, 400, { ...initial(), ratio: 1, turn: 1, border: 5 })).toMatchObject({
      cw: 400,
      ch: 400,
      top: 100,
      pad: 20,
    }));
  it('mischt Presets stufenlos', () => {
    const edit = { ...initial(), preset: { name: 'IR', look: { matrix: swap } }, amount: 0 };
    expect(pixel(edit)).toEqual(pixel());
    edit.amount = 50;
    expect(pixel(edit)[0]).toBe(pixel(edit)[2]);
  });
});
describe('Preset-Import', () => {
  it('liest LightCraft-Sammlungen und überspringt fremde Effekte', async () => {
    const data = {
      format: 'lightcraft.preset',
      version: 1,
      presets: [
        {
          name: 'Tausch',
          settings: { channel_mixer: { red: { red: 0, blue: 100 }, blue: { red: 100, blue: 0 } } },
        },
        { name: 'Mix', settings: { color: { vibrance: 23 }, mixer: { red: { hue: 40 } } } },
        { name: 'Maske', settings: { masks: [] } },
      ],
    };
    const { list, failed } = await readPresets([new File([JSON.stringify(data)], 'a.lcpreset')]);
    expect(failed).toBe(1);
    expect(list[0].look.matrix).toEqual(swap);
    expect(list[1].look.vibrance).toBe(23);
    expect(list[1].look.mixer?.[0][0]).toBe(40);
  });
  it('liest XMP und LRTemplate aus ZIP ohne Skriptausführung', async () => {
    const data = zipSync({
      'a.xmp': strToU8(
        '<x xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/" crs:Exposure2012="+1.50"><crs:Name>Warm</crs:Name></x>',
      ),
      'b.lrtemplate': strToU8(
        's = { title = "Portrait", settings = { Contrast2012 = 22, Saturation = -18 } }',
      ),
    });
    const { list } = await readPresets([new File([new Uint8Array(data)], 'a.zip')]);
    expect(list[0]).toMatchObject({ name: 'Warm', look: { exposure: 1.5 } });
    expect(list[1]).toMatchObject({ name: 'Portrait', look: { contrast: 22, saturation: -18 } });
  });
});
