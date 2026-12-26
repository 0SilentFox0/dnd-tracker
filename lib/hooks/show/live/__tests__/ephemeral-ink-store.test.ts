import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createEphemeralInkStore } from '../ephemeral-ink-store';

import type { ShowEphemeral } from '@/types/media/show-layers';

const ink = (
    over: Partial<Extract<ShowEphemeral, { type: 'ink' }>> = {}
): ShowEphemeral => ({
    type: 'ink',
    slideId: 's1',
    strokeId: 'stroke1',
    i: 0,
    mode: 'laser',
    color: 'ember',
    width: 'm',
    pts: [0.1, 0.1, 0.2, 0.2],
    ...over,
});

describe('createEphemeralInkStore', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => vi.useRealTimers());

    it('notifies on a chunk but not on a wrong-slide or own-echo no-op', () => {
        const store = createEphemeralInkStore();

        const l = vi.fn();

        store.setSlide('s1');
        store.subscribe(l);

        store.receive(ink({ slideId: 'other' }));
        expect(l).not.toHaveBeenCalled();

        store.receive(ink());
        expect(l).toHaveBeenCalledTimes(1);

        store.local(ink({ strokeId: 'mine' }) as never);
        l.mockClear();
        store.receive(ink({ strokeId: 'mine', i: 1 }));
        expect(l).not.toHaveBeenCalled();
    });

    it('keeps the snapshot ref when nothing changed', () => {
        const store = createEphemeralInkStore();

        store.setSlide('s1');

        const before = store.getSnapshot();

        store.syncStored([]);
        store.setSlide('s1');
        expect(store.getSnapshot()).toBe(before);
    });

    it('expires a laser stroke through its own timer', () => {
        const store = createEphemeralInkStore();

        store.setSlide('s1');
        store.receive(ink());
        expect(store.getSnapshot().strokes).toHaveLength(1);

        vi.advanceTimersByTime(1500);
        expect(store.getSnapshot().strokes).toHaveLength(0);
    });

    it('dispose clears the timer and the listeners', () => {
        const store = createEphemeralInkStore();

        const l = vi.fn();

        store.setSlide('s1');
        store.subscribe(l);
        store.receive(ink());
        l.mockClear();

        store.dispose();
        vi.advanceTimersByTime(5000);
        expect(l).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('ignores events after dispose without leaving timers', () => {
        const store = createEphemeralInkStore();

        store.setSlide('s1');
        store.dispose();
        store.receive(ink());
        expect(store.getSnapshot().strokes).toHaveLength(0);
        expect(vi.getTimerCount()).toBe(0);
    });
});
