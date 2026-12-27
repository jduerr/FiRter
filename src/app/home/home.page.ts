import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
} from '@angular/core';
import {
  draw,
  renderExport,
  geometry,
  histogram,
  identity,
  initial,
  Key,
  Preset,
  presets,
  swap,
} from './engine';
import { readPresets } from './import';
import { android, save } from './save';
import { install } from '../../install';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  standalone: false,
})
export class HomePage implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') view!: ElementRef<HTMLCanvasElement>;
  @ViewChild('graph') graph!: ElementRef<HTMLCanvasElement>;
  @ViewChild('modal') modal!: ElementRef<HTMLDialogElement>;
  @ViewChild('strip') strip!: ElementRef<HTMLElement>;
  private cd = inject(ChangeDetectorRef);
  readonly android = android;
  install = install;
  readonly tabs = [
    ['Entwickeln', 'SlidersHorizontal'],
    ['Infrarot', 'Orbit'],
    ['Zuschnitt', 'Crop'],
    ['Rahmen', 'Frame'],
  ] as const;
  readonly sections: [string, Key[]][] = [
    ['Licht', ['exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks']],
    ['Farbe', ['temp', 'tint', 'vibrance', 'saturation', 'hue', 'vignette']],
  ];
  readonly labels: Record<Key, string> = {
    exposure: 'Belichtung',
    contrast: 'Kontrast',
    highlights: 'Lichter',
    shadows: 'Tiefen',
    whites: 'Weiß',
    blacks: 'Schwarz',
    temp: 'Temperatur',
    tint: 'Tönung',
    vibrance: 'Dynamik',
    saturation: 'Sättigung',
    hue: 'Farbton',
    vignette: 'Vignette',
  };
  readonly channels = ['Rot', 'Grün', 'Blau'];
  readonly swap = swap;
  readonly identity = identity;
  readonly ratios = [
    ['Original', 0],
    ['1:1', 1],
    ['4:3', 4 / 3],
    ['3:2', 1.5],
    ['16:9', 16 / 9],
    ['4:5', 0.8],
    ['2:3', 2 / 3],
    ['9:16', 9 / 16],
  ] as const;
  e = initial();
  tab = 0;
  closed = [false, false];
  full = false;
  compare = false;
  pick = false;
  busy = false;
  message = '';
  dialog = '';
  licenses = '';

  async showLicenses() {
    this.dialog = 'Lizenzen';
    try {
      const response = await fetch('assets/THIRD_PARTY_NOTICES.txt');
      if (!response.ok) throw new Error();
      this.licenses = await response.text();
    } catch {
      this.licenses = 'Lizenztexte nicht verfügbar. Siehe github.com/jduerr/FiRter.';
    }
    this.cd.markForCheck();
  }
  mobilePresets = false;
  photo = new Image();
  filename = 'Pragser-See.jpg';
  zoom = 1;
  dx = 0;
  dy = 0;
  drag?: number[];
  history = [JSON.stringify(this.e)];
  index = 0;
  custom: Preset[] = [];
  collection = 'Alle';
  thumbs = new Map<Preset, string>();
  built = presets;
  quality = 95;
  mime = 'image/jpeg';
  exportName = '';
  max = 0;
  private frame = 0;
  private timer = 0;
  private generation = 0;
  private nextThumb = 0;
  get looks() {
    return this.collection === 'Eigene'
      ? this.custom
      : this.collection === 'FiRter'
        ? presets
        : [...presets, ...this.custom];
  }
  get output() {
    const g = geometry(this.photo.naturalWidth, this.photo.naturalHeight, this.e),
      w = g.cw + 2 * g.pad,
      h = g.ch + 2 * g.pad,
      s = this.max ? Math.min(1, this.max / Math.max(w, h)) : 1;
    return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))];
  }
  ngAfterViewInit() {
    try {
      this.custom = JSON.parse(localStorage.getItem('fir-presets') || '[]');
    } catch {
      this.notify('Lokaler Speicher nicht verfügbar');
    }
    this.load();
  }
  ngOnDestroy() {
    this.generation++;
    cancelAnimationFrame(this.nextThumb);
    cancelAnimationFrame(this.frame);
    clearTimeout(this.timer);
    URL.revokeObjectURL(this.photo.src);
  }
  @HostListener('rangehint')
  rangeHint() {
    this.notify('Zum Ändern kurz halten, bis der Regler rosa wird, dann ziehen.');
  }

  notify(text: string) {
    this.message = text;
    this.cd.markForCheck();
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.message = '';
      this.cd.markForCheck();
    }, 3500);
  }
  async load(file?: File) {
    const id = ++this.generation,
      img = new Image();
    img.src = file ? URL.createObjectURL(file) : 'assets/Pragser-See.jpg';
    try {
      await img.decode();
      if (id !== this.generation) {
        URL.revokeObjectURL(img.src);
        return;
      }
      URL.revokeObjectURL(this.photo.src);
      this.photo = img;
      this.filename = file?.name || 'Pragser-See.jpg';
      this.e = initial();
      this.history = [JSON.stringify(this.e)];
      this.index = 0;
      this.fit();
      this.pick = this.compare = false;
      this.refresh();
      this.preview();
      this.cd.markForCheck();
    } catch {
      URL.revokeObjectURL(img.src);
      this.notify('Bild konnte nicht geladen werden. Bitte JPG oder PNG wählen.');
    }
  }
  drop(event: DragEvent) {
    event.preventDefault();
    const files = Array.from(event.dataTransfer?.files || []);
    if (files.length) {
      if (/\.(xmp|lrtemplate|lcpreset|zip)$/i.test(files[0].name)) this.import(files);
      else this.load(files[0]);
    }
  }
  refresh() {
    cancelAnimationFrame(this.nextThumb);
    this.thumbs.clear();
    if (!this.photo.naturalWidth) return;
    const c = document.createElement('canvas'),
      queue = [...presets, ...this.custom];
    const batch = () => {
      for (const p of queue.splice(0, 10)) {
        draw(this.photo, c, { ...initial(), preset: p }, 190);
        this.thumbs.set(p, c.toDataURL('image/jpeg', 0.85));
      }
      this.cd.markForCheck();
      if (queue.length) this.nextThumb = requestAnimationFrame(batch);
    };
    batch();
  }
  preview(interactive = false) {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      if (!this.photo.naturalWidth) return;
      const image = draw(
        this.photo,
        this.view.nativeElement,
        this.e,
        interactive ? 850 : this.zoom > 1 ? 2200 : 1440,
        this.compare,
      );
      histogram(image, this.graph.nativeElement);
    });
  }
  commit() {
    const state = JSON.stringify(this.e);
    if (this.history[this.index] !== state) {
      this.history.splice(this.index + 1);
      this.history.push(state);
      if (this.history.length > 60) this.history.shift();
      this.index = this.history.length - 1;
    }
    this.compare = false;
    this.preview();
  }
  move(n: number) {
    if (this.history[this.index + n]) {
      this.index += n;
      this.e = JSON.parse(this.history[this.index]);
      this.compare = false;
      this.preview();
    }
  }
  reset() {
    this.e = initial();
    this.pick = false;
    this.fit();
    this.commit();
  }
  setLook(p: Preset) {
    this.e.preset = p;
    this.e.amount = 100;
    this.commit();
  }
  setMatrix(m: number[]) {
    this.e.matrix = [...m];
    this.commit();
  }
  fit() {
    this.zoom = 1;
    this.dx = this.dy = 0;
    this.preview();
  }
  scale(n: number) {
    this.zoom = Math.min(6, Math.max(1, this.zoom + n));
    if (this.zoom === 1) this.fit();
    else this.preview();
  }
  start(event: PointerEvent) {
    const c = this.view.nativeElement;
    if (this.pick) {
      const box = c.getBoundingClientRect(),
        x = Math.floor(((event.clientX - box.left) * c.width) / box.width),
        y = Math.floor(((event.clientY - box.top) * c.height) / box.height);
      const raw = document.createElement('canvas');
      draw(this.photo, raw, this.e, Math.max(c.width, c.height), true);
      const px = raw.getContext('2d')!.getImageData(x - 2, y - 2, 5, 5).data;
      const rgb = [0, 0, 0];
      for (let i = 0; i < px.length; i += 4) for (let j = 0; j < 3; j++) rgb[j] += px[i + j];
      const avg = (rgb[0] + rgb[1] + rgb[2]) / 3;
      this.e.gain = rgb.map((v) => Math.max(0.05, Math.min(12, avg / Math.max(1, v))));
      this.e.values.temp = this.e.values.tint = 0;
      this.pick = false;
      this.commit();
      return;
    }
    if (this.zoom > 1) {
      c.setPointerCapture(event.pointerId);
      this.drag = [event.clientX - this.dx, event.clientY - this.dy];
    }
  }
  pan(event: PointerEvent) {
    if (this.drag) {
      this.dx = event.clientX - this.drag[0];
      this.dy = event.clientY - this.drag[1];
    }
  }
  @HostListener('window:keydown', ['$event']) key(ev: KeyboardEvent) {
    if (this.modal.nativeElement.open || ev.target instanceof HTMLInputElement) return;
    if (ev.key === 'Escape') {
      this.full = this.pick = this.compare = false;
      this.preview();
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
      ev.preventDefault();
      this.move(ev.shiftKey ? 1 : -1);
    }
  }
  open(title: string) {
    this.dialog = title;
    this.exportName = this.filename.replace(/\.[^.]*$/, '') + '-FiRter';
    this.modal.nativeElement.showModal();
  }
  store(next: Preset[]) {
    try {
      localStorage.setItem('fir-presets', JSON.stringify(next));
      this.custom = next;
      this.refresh();
      this.cd.markForCheck();
      return true;
    } catch {
      this.notify('Speichern fehlgeschlagen. Speicherplatz prüfen.');
      return false;
    }
  }
  async import(files: File[] | FileList | null) {
    if (!files?.length) return;
    const { list, failed } = await readPresets(Array.from(files));
    if (list.length && this.store([...list, ...this.custom])) {
      this.collection = 'Eigene';
      this.mobilePresets = true;
      this.strip.nativeElement.scrollLeft = 0;
      this.modal.nativeElement.close();
    } else if (list.length) return;
    this.notify(`${list.length} Presets importiert${failed ? ' · ' + failed + ' nicht unterstützt' : ''}`);
  }
  rename(p: Preset, name: string) {
    if (!name.trim()) return;
    const renamed = { ...p, name: name.trim() };
    if (this.store(this.custom.map((item) => (item === p ? renamed : item))) && this.e.preset === p) {
      this.e.preset = renamed;
      this.history[this.index] = JSON.stringify(this.e);
    }
  }
  remove(p: Preset) {
    if (this.store(this.custom.filter((item) => item !== p)) && !this.custom.length) this.collection = 'Alle';
  }
  async export(gallery = false) {
    this.busy = true;
    const name =
      (this.exportName.trim() || 'FiRter').replace(/[/\\:*?"<>|]/g, '_') +
      (this.mime === 'image/png' ? '.png' : '.jpg');
    try {
      const [w, h] = this.output;
      if (w * h > 50000000) throw Error();
      await save(
        () => renderExport(this.photo, this.e, this.max || Infinity, this.mime === 'image/jpeg'),
        name,
        this.mime,
        this.quality / 100,
        gallery,
      );
      this.modal.nativeElement.close();
      this.notify('Bild exportiert');
    } catch (err) {
      if ((err as Error).name !== 'AbortError' && (err as Error).message !== 'cancel')
        this.notify('Export fehlgeschlagen. Kleinere Größe oder anderen Speicherort wählen.');
    } finally {
      this.busy = false;
      this.cd.markForCheck();
    }
  }
}
