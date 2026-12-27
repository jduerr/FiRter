import { Directive, ElementRef, OnDestroy, inject, signal } from '@angular/core';

// Native range inputs seek before the browser knows whether a finger is
// scrolling. Keep the native control for keyboard, accessibility and mouse.
@Directive({
  selector: '[appRange]',
  host: {
    '(pointerover)': 'selectPointer($event)',
    '(pointerdown)': 'start($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'finish($event)',
    '(pointercancel)': 'finish($event, true)',
    '(lostpointercapture)': 'finish($event, true)',
    '(contextmenu)': 'suppressTouchMenu($event)',
    '(touchmove)': 'lockScroll($event)',
    '[class.adjusting]': 'active()',
  },
})
export class TouchRangeDirective implements OnDestroy {
  private host = inject(ElementRef<HTMLElement>).nativeElement;
  private gesture?: { id: number; x: number; y: number; initial: number; input: HTMLInputElement };
  private timer?: number;
  readonly active = signal(false);

  selectPointer(event: PointerEvent) {
    // Hybrid laptops can switch between mouse and touch on the same slider.
    if (!this.gesture) this.host.classList.toggle('mouse', event.pointerType === 'mouse');
  }

  start(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || event.pointerType === 'mouse') return;
    const input = this.host.querySelector('input');
    if (!input || input.disabled) return;
    event.preventDefault();
    this.host.setPointerCapture(event.pointerId);
    this.gesture = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      initial: input.valueAsNumber,
      input,
    };
    this.timer = window.setTimeout(() => this.active.set(true), 350);
  }

  move(event: PointerEvent) {
    const g = this.gesture;
    if (!g || g.id !== event.pointerId) return;
    const dx = event.clientX - g.x;
    if (!this.active()) {
      if (Math.hypot(dx, event.clientY - g.y) > 8) this.clear();
      return;
    }
    const { input } = g;
    const span = Number(input.max || 100) - Number(input.min || 0);
    const width = Math.max(input.getBoundingClientRect().width - 18, 60);
    this.setValue(input, g.initial + (dx / width) * span);
  }

  lockScroll(event: TouchEvent) {
    if (this.active() && event.cancelable && event.touches.length === 1) event.preventDefault();
  }

  suppressTouchMenu(event: Event) {
    if (this.gesture) event.preventDefault();
  }

  finish(event: PointerEvent, cancelled = false) {
    const g = this.gesture;
    if (!g || g.id !== event.pointerId) return;
    const active = this.active();
    this.clear();
    if (!active && !cancelled) {
      this.host.dispatchEvent(new CustomEvent('rangehint', { bubbles: true }));
    }
    if (!active) return;
    if (cancelled) this.setValue(g.input, g.initial);
    g.input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  private setValue(input: HTMLInputElement, value: number) {
    const before = input.value;
    input.valueAsNumber = value;
    if (input.value !== before) input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private clear() {
    window.clearTimeout(this.timer);
    this.gesture = undefined;
    this.active.set(false);
  }

  ngOnDestroy() {
    this.clear();
  }
}
