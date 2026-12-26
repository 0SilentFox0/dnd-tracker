// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { usePusherShowSync } from '../usePusherShowSync';

import { showKeys } from '@/lib/hooks/show/keys';
import { worldKeys } from '@/lib/hooks/world/keys';

const captured = vi.hoisted(() => ({
    handlers: {} as Record<string, (d: unknown) => void>,
    callbacks: {} as { onSubscribed?: () => void },
}));

vi.mock('@/lib/hooks/auth', () => ({ useSessionUser: () => ({ id: 'u1' }) }));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    usePusherChannel: (
        _name: string | null,
        handlers: Record<string, (d: unknown) => void>,
        callbacks: { onSubscribed?: () => void }
    ) => {
        captured.handlers = handlers;
        captured.callbacks = callbacks;
    },
}));

const setup = (onEphemeral?: (e: unknown) => void) => {
    const queryClient = new QueryClient();

    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );

    const hook = renderHook(() => usePusherShowSync('c1', true, onEphemeral), {
        wrapper,
    });

    return { invalidate, queryClient, ...hook };
};

const keysOf = (spy: ReturnType<typeof setup>['invalidate']) =>
    spy.mock.calls.map((c) => c[0]?.queryKey);

const event = (seq: number) => ({ campaignId: 'c1', mapId: 'm1', seq });

describe('usePusherShowSync world-changed', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => vi.useRealTimers());

    it('3 події за 200 мс — одна інвалідація світу', () => {
        const { invalidate } = setup();

        for (const seq of [1, 2, 3]) {
            captured.handlers['world-changed'](event(seq));
            vi.advanceTimersByTime(60);
        }

        expect(invalidate).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1000);

        expect(keysOf(invalidate)).toEqual([
            worldKeys.viewAll('c1'),
            worldKeys.mapAll('c1'),
            worldKeys.maps('c1'),
            worldKeys.log('c1'),
            worldKeys.trailAll('c1'),
        ]);
    });

    it('повтор того ж seq ігнорується', () => {
        const { invalidate } = setup();

        captured.handlers['world-changed'](event(5));
        vi.advanceTimersByTime(1000);
        invalidate.mockClear();

        captured.handlers['world-changed'](event(5));
        vi.advanceTimersByTime(1000);

        expect(invalidate).not.toHaveBeenCalled();
    });

    it('сміття без seq ігнорується', () => {
        const { invalidate } = setup();

        captured.handlers['world-changed'](null);
        captured.handlers['world-changed']({ campaignId: 'c1' });
        vi.advanceTimersByTime(1000);

        expect(invalidate).not.toHaveBeenCalled();
    });

    it('unmount скасовує таймер', () => {
        const { invalidate, unmount } = setup();

        captured.handlers['world-changed'](event(1));
        unmount();
        vi.advanceTimersByTime(2000);

        expect(invalidate).not.toHaveBeenCalled();
    });

    it('onSubscribed інвалідовує і показ, і world view', () => {
        const { invalidate } = setup();

        captured.callbacks.onSubscribed?.();

        expect(keysOf(invalidate)).toContainEqual(worldKeys.viewAll('c1'));
        expect(invalidate).toHaveBeenCalledTimes(2);
    });
});

describe('usePusherShowSync show-state', () => {
    const full = {
        deckId: null,
        deckTitle: null,
        slide: null,
        nextImageUrl: null,
        audio: null,
        seq: 3,
    };

    it('повний стан лягає в кеш без перечитування', () => {
        const { invalidate, queryClient } = setup();

        captured.handlers['show-state']({
            campaignId: 'c1',
            show: full,
            seq: 3,
        });

        expect(
            queryClient.getQueryData<{ show: { seq: number } }>(
                showKeys.state('c1')
            )?.show.seq
        ).toBe(3);
        expect(invalidate).not.toHaveBeenCalled();
    });

    it('подія лише з seq перечитує вигляд, якщо seq новіший', () => {
        const { invalidate, queryClient } = setup();

        queryClient.setQueryData(showKeys.state('c1'), {
            show: full,
            clockOffsetMs: null,
        });

        captured.handlers['show-state']({ campaignId: 'c1', seq: 3 });

        expect(invalidate).not.toHaveBeenCalled();

        captured.handlers['show-state']({ campaignId: 'c1', seq: 4 });

        expect(keysOf(invalidate)).toEqual([showKeys.state('c1')]);
    });

    it('сміття ігнорується', () => {
        const { invalidate } = setup();

        captured.handlers['show-state'](null);
        captured.handlers['show-state']({ campaignId: 'c1' });

        expect(invalidate).not.toHaveBeenCalled();
    });
});

describe('usePusherShowSync live deltas', () => {
    const slide = { id: 'slide-aaaa', layers: [] };

    const base = {
        deckId: null,
        deckTitle: null,
        slide,
        nextImageUrl: null,
        audio: null,
        seq: 5,
    };

    const seed = (queryClient: ReturnType<typeof setup>['queryClient']) =>
        queryClient.setQueryData(showKeys.state('c1'), {
            show: base,
            clockOffsetMs: null,
        });

    const stroke = { id: 'stroke1', color: 'gold', width: 'm', pts: [0, 0, 1, 1] };

    const readShow = (qc: ReturnType<typeof setup>['queryClient']) =>
        qc.getQueryData<{ show: { seq: number; live?: { ink: unknown[] } } }>(
            showKeys.state('c1')
        )?.show;

    it('дельта з baseSeq == кеш лягає без запиту', () => {
        const { invalidate, queryClient } = setup();

        seed(queryClient);
        captured.handlers['show-state']({
            campaignId: 'c1',
            seq: 6,
            baseSeq: 5,
            delta: { type: 'ink', stroke },
        });

        expect(readShow(queryClient)?.seq).toBe(6);
        expect(readShow(queryClient)?.live?.ink).toHaveLength(1);
        expect(invalidate).not.toHaveBeenCalled();
    });

    it('розрив seq перечитує стан', () => {
        const { invalidate, queryClient } = setup();

        seed(queryClient);
        captured.handlers['show-state']({
            campaignId: 'c1',
            seq: 8,
            baseSeq: 7,
            delta: { type: 'inkClear' },
        });

        expect(readShow(queryClient)?.seq).toBe(5);
        expect(keysOf(invalidate)).toEqual([showKeys.state('c1')]);
    });

    it('застаріла дельта нічого не змінює', () => {
        const { invalidate, queryClient } = setup();

        seed(queryClient);
        captured.handlers['show-state']({
            campaignId: 'c1',
            seq: 5,
            baseSeq: 4,
            delta: { type: 'inkClear' },
        });

        expect(readShow(queryClient)?.seq).toBe(5);
        expect(invalidate).not.toHaveBeenCalled();
    });

    it('ефемерна подія доходить до onEphemeral лише валідна', () => {
        const onEphemeral = vi.fn();

        setup(onEphemeral);

        const strike = { type: 'strike', slideId: 'slide-aaaa', layerId: 'layer1' };

        captured.handlers['show-ephemeral'](strike);
        captured.handlers['show-ephemeral']({ type: 'strike' });
        captured.handlers['show-ephemeral'](null);

        expect(onEphemeral).toHaveBeenCalledTimes(1);
        expect(onEphemeral).toHaveBeenCalledWith(strike);
    });

    it('без onEphemeral подія не зв’язується', () => {
        setup();

        expect(captured.handlers['show-ephemeral']).toBeUndefined();
    });
});

describe('usePusherShowSync soundboard', () => {
    it('binds the soundboard-play handler', () => {
        setup();

        expect(captured.handlers['soundboard-play']).toBeTypeOf('function');
    });
});
