// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCallAutoLeave } from '../use-call-auto-leave';

const min = (n: number) => act(() => vi.advanceTimersByTimeAsync(n * 60_000));

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T10:00:00Z'));
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const setup = (initial: { participants: number; lastSpeechAt: number }) => {
    const onLeave = vi.fn();

    const hook = renderHook(
        (p: { participants: number; lastSpeechAt: number }) =>
            useCallAutoLeave({ connected: true, ...p }, onLeave),
        { initialProps: initial }
    );

    return { ...hook, onLeave };
};

describe('useCallAutoLeave', () => {
    it('leaves alone after 5 minutes', async () => {
        const { onLeave } = setup({ participants: 1, lastSpeechAt: Date.now() });

        await min(4);
        expect(onLeave).not.toHaveBeenCalled();

        await min(1);
        expect(onLeave).toHaveBeenCalledWith('alone');
    });

    it('another participant resets the alone timer', async () => {
        const { onLeave, rerender } = setup({
            participants: 1,
            lastSpeechAt: Date.now(),
        });

        await min(4);
        rerender({ participants: 2, lastSpeechAt: Date.now() });
        await min(2);
        rerender({ participants: 1, lastSpeechAt: Date.now() });
        await min(4);

        expect(onLeave).not.toHaveBeenCalledWith('alone');

        await min(1);
        expect(onLeave).toHaveBeenCalledWith('alone');
    });

    it('leaves after 30 minutes without speech', async () => {
        const { onLeave } = setup({ participants: 3, lastSpeechAt: Date.now() });

        await min(29);
        expect(onLeave).not.toHaveBeenCalled();

        await min(1);
        expect(onLeave).toHaveBeenCalledWith('silence');
    });

    it('new speech postpones the silence leave', async () => {
        const { onLeave, rerender } = setup({
            participants: 3,
            lastSpeechAt: Date.now(),
        });

        await min(20);
        rerender({ participants: 3, lastSpeechAt: Date.now() });
        await min(20);

        expect(onLeave).not.toHaveBeenCalled();
    });
});
