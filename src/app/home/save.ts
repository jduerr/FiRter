import { Capacitor, registerPlugin } from '@capacitor/core';
export const android = Capacitor.getPlatform() === 'android';
const storage = registerPlugin<{
  write(options: { name: string; mime: string; data: string; gallery: boolean }): Promise<void>;
}>('PhotoStorage');
export async function save(
  render: () => HTMLCanvasElement,
  name: string,
  mime: string,
  quality: number,
  gallery: boolean,
) {
  const picker = (
    window as Window & { showSaveFilePicker?: (opts: unknown) => Promise<FileSystemFileHandle> }
  ).showSaveFilePicker;
  const handle =
    !android && picker
      ? await picker.call(window, {
          suggestedName: name,
          types: [{ description: 'Bild', accept: { [mime]: [mime === 'image/png' ? '.png' : '.jpg'] } }],
        })
      : null;
  const canvas = render();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error())), mime, quality),
  );
  canvas.width = 1;
  if (android) {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    await storage.write({ name, mime, data, gallery });
  } else if (handle) {
    const stream = await handle.createWritable();
    await stream.write(blob);
    await stream.close();
  } else {
    const a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
}
