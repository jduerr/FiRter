import { afterEach, beforeEach, vi } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TouchRangeDirective } from './touch-range';

@Component({
  imports: [TouchRangeDirective],
  template: `<span appRange
    ><input type="range" min="-100" max="100" value="20" (change)="changes = changes + 1"
  /></span>`,
})
class FixtureComponent {
  changes = 0;
}

describe('TouchRangeDirective', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  function setup() {
    const fixture = TestBed.createComponent(FixtureComponent);
    fixture.detectChanges();
    const track: HTMLElement = fixture.nativeElement.querySelector('span');
    const input = track.querySelector('input')!;
    track.setPointerCapture = () => undefined;
    input.getBoundingClientRect = () => new DOMRect(0, 0, 218, 38);
    const send = (type: string, dx = 0, dy = 0) =>
      track.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
          clientX: 30 + dx,
          clientY: 15 + dy,
        }),
      );
    send('pointerdown');
    return { send, input, state: fixture.componentInstance };
  }

  it('ignores jitter and keeps a vertical gesture locked to scrolling', () => {
    const { send, input, state } = setup();
    send('pointermove', 7, 2);
    send('pointermove', 8, 10);
    vi.advanceTimersByTime(500);
    send('pointermove', 55, 16);
    send('pointerup');
    expect(input.valueAsNumber).toBe(20);
    expect(state.changes).toBe(0);
  });

  it('ignores a quick horizontal swipe and a short tap', () => {
    const { send, input, state } = setup();
    vi.advanceTimersByTime(250);
    send('pointermove', 60, 0);
    send('pointerup');
    send('pointerdown');
    send('pointerup');
    vi.advanceTimersByTime(500);
    expect(input.valueAsNumber).toBe(20);
    expect(state.changes).toBe(0);
  });

  it('drags relative to the initial value and commits only once', () => {
    const { send, input, state } = setup();
    vi.advanceTimersByTime(350);
    send('pointermove', 10, 1);
    expect(input.valueAsNumber).toBe(30);
    send('pointermove', 20, 1);
    send('pointerup');
    send('lostpointercapture');
    expect(input.valueAsNumber).toBe(40);
    expect(state.changes).toBe(1);
  });

  it('rolls back a cancelled gesture', () => {
    const { send, input } = setup();
    vi.advanceTimersByTime(350);
    send('pointermove', -20, 1);
    expect(input.valueAsNumber).toBe(0);
    send('pointercancel');
    expect(input.valueAsNumber).toBe(20);
  });
});
