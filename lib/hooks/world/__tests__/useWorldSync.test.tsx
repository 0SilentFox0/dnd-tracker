// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { worldKeys } from '../keys';
import { useWorldSync } from '../useWorldSync';

import type {
    WorldMarker,
    WorldNote,
    WorldView,
    WorldViewEvent,
} from '@/types/campaign/world';

const channel = vi.hoisted(() => ({
    name: null as string | null,
    handlers: {} as Record<string, (d: unknown) => void>,
    callbacks: {} as { onSubscribed?: () => void },
}));

vi.mock('@/lib/hooks/auth', () => ({ useSessionUser: () => ({ id: 'u1' }) }));
vi.mock('@/lib/hooks/common', () => ({
    usePusherChannel: (
        name: string | null,
        handlers: Record<string, (d: unknown) => void>,
        callbacks: { onSubscribed?: () => void }
    ) => Object.assign(channel, { name, handlers, callbacks }),
}));

const marker = (id: string, over: Partial<WorldMarker> = {}) =>
    ({ id, sortOrder: 0, name: id, ...over }) as WorldMarker;

const note = (id: string, markerId: string, createdAt: string) =>
    ({ id, markerId, createdAt, text: id }) as WorldNote;

const VIEW = {
    markers: [marker('a', { sortOrder: 1 }), marker('c', { sortOrder: 3 })],
    heroes: [],
    notes: [note('n2', 'a', '2026-01-02'), note('n3', 'c', '2026-01-03')],
    reveals: [{ t: 'p', x: 0, y: 0 }],
} as unknown as WorldView;

const KEY = worldKeys.view('c1', 'm1');

const ONE_MAP = [worldKeys.viewsOf('c1', 'm1'), worldKeys.map('c1', 'm1')];

const EVERYTHING = [
    worldKeys.viewAll('c1'),
    worldKeys.mapAll('c1'),
    worldKeys.maps('c1'),
];

const JOURNAL = [worldKeys.log('c1'), worldKeys.trailAll('c1')];

function setup(view: WorldView | null = VIEW) {
    const queryClient = new QueryClient();

    if (view) queryClient.setQueryData(KEY, view);

    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    const { result, unmount } = renderHook(() => useWorldSync('c1', true), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={queryClient}>
                {children}
            </QueryClientProvider>
        ),
    });

    return {
        queryClient,
        sync: result.current,
        unmount,
        view: () => queryClient.getQueryData<WorldView>(KEY),
        invalidated: () => {
            vi.advanceTimersByTime(1000);

            return invalidate.mock.calls.map((c) => c[0]?.queryKey);
        },
    };
}

const emit = (event: Partial<WorldViewEvent>) =>
    channel.handlers['world-changed']({ campaignId: 'c1', seq: 1, ...event });

const move = (seq: number, x: number) =>
    emit({
        seq,
        view: { mapId: 'm1', patch: { markers: [marker('a', { x })] } },
    });

describe('useWorldSync', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => vi.useRealTimers());

    it('listens to the private channel of the viewer', () => {
        setup();

        expect(channel.name).toBe('private-notify-u1');
    });

    it('a patch goes into the view without a request', () => {
        const { view, invalidated } = setup();

        emit({
            view: {
                mapId: 'm1',
                patch: {
                    markers: [marker('b', { sortOrder: 2 })],
                    goneMarkers: ['c'],
                    notes: [note('n1', 'b', '2026-01-01')],
                    reveals: [
                        { t: 'p', x: 0, y: 0 },
                        { t: 'p', x: 1, y: 1 },
                    ],
                },
            },
        });

        expect(view()?.markers.map((k) => k.id)).toEqual(['a', 'b']);
        expect(view()?.notes.map((n) => n.id)).toEqual(['n1', 'n2']);
        expect(view()?.reveals).toHaveLength(2);
        expect(invalidated()).toEqual([]);
    });

    it('an event that came out of order makes the map read again', () => {
        const { view, invalidated } = setup();

        move(5, 0.5);
        move(4, 0.4);

        expect(view()?.markers[0].x).toBe(0.5);
        expect(invalidated()).toEqual(ONE_MAP);
    });

    it('a patch that meets a request on its way does not get lost', () => {
        const { queryClient, view, invalidated } = setup();

        void queryClient.fetchQuery({
            queryKey: KEY,
            queryFn: () => new Promise<WorldView>(() => {}),
        });
        move(1, 0.5);

        expect(view()).toEqual(VIEW);
        expect(invalidated()).toEqual(ONE_MAP);
    });

    it('a patch does not make a stale view look fresh', () => {
        const { queryClient, view } = setup();

        void queryClient.invalidateQueries({ queryKey: KEY });
        move(1, 0.5);

        expect(view()).toEqual(VIEW);
        expect(queryClient.getQueryState(KEY)?.isInvalidated).toBe(true);
    });

    it('without a patch reads only the named map, once per series', () => {
        const { invalidated } = setup();

        emit({ seq: 1, view: { mapId: 'm1' } });
        emit({ seq: 2, view: { mapId: 'm1' } });

        expect(invalidated()).toEqual(ONE_MAP);
    });

    it('every map swallows a single one; the log is read only for a journey', () => {
        const { invalidated } = setup();

        emit({ seq: 1, view: { mapId: 'm1' } });
        emit({ seq: 2, view: { mapId: null }, journal: true });

        expect(invalidated()).toEqual([...EVERYTHING, ...JOURNAL]);
    });

    it('a session or a rest re-reads the log and the trail, never the view', () => {
        const { view, invalidated } = setup();

        emit({ journal: true });

        expect(invalidated()).toEqual(JOURNAL);
        expect(view()).toEqual(VIEW);
    });

    it('ignores another campaign and garbage', () => {
        const { invalidated } = setup();

        emit({ campaignId: 'c2', view: { mapId: null } });
        channel.handlers['world-changed'](null);
        channel.handlers['world-changed']({ campaignId: 'c1' });

        expect(invalidated()).toEqual([]);
    });

    it('the shared signal is for older tabs, unless an older server sent it', () => {
        const { sync, invalidated } = setup();

        const signal = { campaignId: 'c1', mapId: null, seq: 1 };

        sync.onSharedEvent({ ...signal, targeted: true });

        expect(invalidated()).toEqual([]);

        sync.onSharedEvent(signal);

        expect(invalidated()).toEqual([...EVERYTHING, ...JOURNAL]);
    });

    it('two channels subscribing one after another catch up once', () => {
        const { sync, invalidated } = setup();

        channel.callbacks.onSubscribed?.();
        sync.catchUp();

        expect(invalidated()).toEqual([worldKeys.viewAll('c1')]);
    });

    it('unmount drops the pending refetch', () => {
        const { unmount, invalidated } = setup();

        emit({ view: { mapId: null } });
        unmount();

        expect(invalidated()).toEqual([]);
    });
});
