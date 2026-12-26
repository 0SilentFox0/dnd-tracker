// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { worldKeys } from '../keys';
import { useWorldEditor } from '../useWorldEditor';

import * as api from '@/lib/api/world';
import type { WorldMapDetail } from '@/types/campaign/world';

const notify = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api/world', () => ({
    createWorldMap: vi.fn(),
    updateWorldMap: vi.fn(),
    deleteWorldMap: vi.fn(),
    createWorldMarker: vi.fn(),
    updateWorldMarker: vi.fn(),
    deleteWorldMarker: vi.fn(),
    createWorldLayer: vi.fn(),
    updateWorldLayer: vi.fn(),
    setWorldLayerHeroes: vi.fn(),
    deleteWorldLayer: vi.fn(),
}));
vi.mock('@/lib/hooks/common/confirm/useNotify', () => ({ useOptionalNotify: () => notify }));

const MAP = worldKeys.map('c1', 'm1');

const MAPS = worldKeys.maps('c1');

const detail = {
    map: { id: 'm1' },
    markers: [
        { id: 'a', name: 'Gate' },
        { id: 'b', name: 'Keep' },
    ],
} as WorldMapDetail;

function setup(mapId: string | null = 'm1') {
    const client = new QueryClient();

    client.setQueryData(MAP, detail);

    const spy = vi.spyOn(client, 'invalidateQueries');

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const hook = renderHook(() => useWorldEditor('c1', mapId), { wrapper });

    return {
        ...hook,
        now: () => hook.result.current,
        names: () => client.getQueryData<WorldMapDetail>(MAP)?.markers.map((m) => m.name),
        invalidated: () => spy.mock.calls.map(([f]) => f?.queryKey),
    };
}

const deferred = <T,>() => {
    let settle!: { ok(v: T): void; fail(e: Error): void };

    const promise = new Promise<T>((ok, fail) => (settle = { ok, fail }));

    return { promise, ...settle };
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe('useWorldEditor: markers', () => {
    it.each([
        {
            what: 'an update',
            call: api.updateWorldMarker,
            run: (e: ReturnType<typeof useWorldEditor>) => e.marker.update.mutateOk({ id: 'a', data: { name: 'Gates' } }),
            shown: ['Gates', 'Keep'],
            keys: [MAP],
            error: 'world.errors.saveMarker',
        },
        {
            what: 'a removal',
            call: api.deleteWorldMarker,
            run: (e: ReturnType<typeof useWorldEditor>) => e.marker.remove.mutateOk('a'),
            shown: ['Keep'],
            keys: [MAPS, MAP],
            error: 'world.errors.deleteMarker',
        },
    ])('$what is shown before the answer, then refetched or taken back', async ({ call, run, shown, keys, error }) => {
        const h = setup();

        for (const fails of [true, false]) {
            const answer = deferred<never>();

            vi.mocked<(...args: never[]) => Promise<unknown>>(call).mockReturnValue(answer.promise);

            let done: Promise<boolean>;

            await act(async () => void (done = run(h.now())));
            await waitFor(() => expect(h.names()).toEqual(shown));
            expect(h.now().isPending).toBe(true);

            await act(async () => {
                if (fails) answer.fail(new Error('boom'));
                else answer.ok(undefined as never);

                expect(await done).toBe(!fails);
            });

            expect(h.names()).toEqual(fails ? ['Gate', 'Keep'] : shown);
            expect(h.invalidated()).toEqual(fails ? [] : keys);
            expect(notify.mock.calls).toEqual([[error]]);
        }
    });

    it('a new marker is not shown until the map is refetched', async () => {
        vi.mocked(api.createWorldMarker).mockResolvedValue({ id: 'n' } as never);

        const h = setup();

        await act(async () => void (await h.now().marker.create.mutateOk({ mapId: 'm1', name: 'New' } as never)));

        expect(h.names()).toEqual(['Gate', 'Keep']);
        expect(h.invalidated()).toEqual([MAP]);
    });
});

describe('useWorldEditor: maps', () => {
    it.each([
        ['m1', [MAPS, MAP]],
        [null, [MAPS]],
    ])('a new map refetches the list and the open map (%s)', async (mapId, keys) => {
        const h = setup(mapId);

        await act(async () => void (await h.now().map.create.mutateOk({} as never)));

        expect(h.invalidated()).toEqual(keys);
    });

    it('an update refetches the changed map, a removal every cached one', async () => {
        const h = setup();

        await act(async () => void (await h.now().map.update.mutateOk({ id: 'm2', data: { name: 'X' } })));
        await act(async () => void (await h.now().map.remove.mutateOk('m3')));

        expect(api.updateWorldMap).toHaveBeenCalledWith('c1', 'm2', { name: 'X' });
        expect(api.deleteWorldMap).toHaveBeenCalledWith('c1', 'm3');
        expect(h.invalidated()).toEqual([MAPS, worldKeys.map('c1', 'm2'), MAPS, worldKeys.mapAll('c1')]);
    });
});

describe('useWorldEditor: identity', () => {
    it('is the same object on a rerender, and only the running operation changes', async () => {
        const answer = deferred<never>();

        vi.mocked(api.updateWorldMap).mockReturnValue(answer.promise);

        const h = setup();

        const before = h.now();

        h.rerender();
        expect(h.now()).toBe(before);

        await act(async () => h.now().map.update.mutate({ id: 'm1', data: { name: 'X' } }));
        await waitFor(() => expect(h.now().isPending).toBe(true));

        const during = h.now();

        expect(during).not.toBe(before);
        expect(during.map.update).not.toBe(before.map.update);
        expect(during.map.update.mutateOk).toBe(before.map.update.mutateOk);
        expect(during.map.create).toBe(before.map.create);
        expect(during.map.move).toBe(before.map.move);
        expect(during.map.remove).toBe(before.map.remove);
        expect(during.marker.create).toBe(before.marker.create);
        expect(during.marker.update).toBe(before.marker.update);
        expect(during.marker.remove).toBe(before.marker.remove);
        expect(during.layers).toBe(before.layers);

        await act(async () => answer.ok(undefined as never));
        await waitFor(() => expect(h.now().isPending).toBe(false));
    });
});
