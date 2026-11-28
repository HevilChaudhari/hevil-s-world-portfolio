import { afterEach, describe, expect, it } from 'vitest';
import { EventBus } from './EventBus';
import type { InputState } from './KeyboardInput';
import { VirtualInput } from './VirtualInput';

const idle: InputState = { left: false, right: false, up: false, down: false, interactPressed: false };
const press = (buttons: Partial<{ left: boolean; right: boolean; up: boolean; down: boolean }>) =>
  EventBus.emit('ui-virtual-input', { left: false, right: false, up: false, down: false, ...buttons });

describe('VirtualInput (touch pad -> game input)', () => {
  let input: VirtualInput;
  afterEach(() => input?.destroy());

  it('passes keyboard input through untouched when nothing is held', () => {
    input = new VirtualInput();
    const keys = { ...idle, left: true, interactPressed: true };
    expect(input.mergeInto(keys)).toEqual(keys);
  });

  it('merges held directions (including diagonals) with the keyboard', () => {
    input = new VirtualInput();
    press({ right: true, up: true });
    expect(input.mergeInto(idle)).toMatchObject({ right: true, up: true, left: false, down: false });
    expect(input.mergeInto({ ...idle, left: true })).toMatchObject({ right: true, left: true });
  });

  it('releases when the pad is let go', () => {
    input = new VirtualInput();
    press({ down: true });
    press({});
    expect(input.mergeInto(idle)).toEqual(idle);
  });

  it('stops listening when destroyed', () => {
    input = new VirtualInput();
    input.destroy();
    press({ left: true });
    expect(input.mergeInto(idle).left).toBe(false);
  });
});

describe('EventBus', () => {
  it('delivers payloads and unsubscribes', () => {
    const seen: boolean[] = [];
    const off = EventBus.on('ui-modal-changed', ({ open }) => seen.push(open));
    EventBus.emit('ui-modal-changed', { open: true });
    off();
    EventBus.emit('ui-modal-changed', { open: false });
    expect(seen).toEqual([true]);
  });

  it('lets a listener unsubscribe while being called without skipping others', () => {
    const calls: string[] = [];
    const offA = EventBus.on('ui-interact-request', () => {
      calls.push('a');
      offA();
    });
    const offB = EventBus.on('ui-interact-request', () => calls.push('b'));
    EventBus.emit('ui-interact-request', null);
    EventBus.emit('ui-interact-request', null);
    offB();
    expect(calls).toEqual(['a', 'b', 'b']);
  });
});
