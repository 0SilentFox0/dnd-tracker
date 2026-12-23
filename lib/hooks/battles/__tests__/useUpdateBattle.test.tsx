// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { battleKeys, battleQueryKey } from '../keys';
import { useUpdateBattle } from '../useBattles';

import type { BattleScene } from '@/types/api';

const { updateBattle } = vi.hoisted(() => ({ updateBattle: vi.fn() }));

vi.mock('@/lib/api/battles', async (orig) => ({
    ...(await orig<object>()),
    updateBattle,
}));

const key = battleQueryKey('c1', 'b1');

const zones = { ally: [], enemy: [{ x: 1, y: 1, w: 2, h: 2 }] };

const scene = {
    id: 'b1',
    name: 'Bridge',
    description: 'Day',
    status: 'prepared',
    participants: [{ id: 'h1' }],
    initiativeOrder: [],
    battleLog: [],
    turnTimerSeconds: 60,
    map: { cols: 20, rows: 10, terrain: { '1:1': { kind: 'hazard' } } },
    version: 5,
    isDM: true,
} as unknown as BattleScene;

async function save(answer: unknown, cached: BattleScene | null = scene) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    if (cached) client.setQueryData(key, cached);

    client.setQueryData(battleKeys.list('c1'), []);
    updateBattle.mockResolvedValue(answer);

    const { result } = renderHook(() => useUpdateBattle('c1', 'b1'), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        ),
    });

    await act(async () => {
        await result.current.mutateAsync({ name: 'Gate' });
    });

    return {
        battle: client.getQueryData<BattleScene>(key),
        isStale: client.getQueryState(key)?.isInvalidated,
        isListStale: client.getQueryState(battleKeys.list('c1'))?.isInvalidated,
    };
}

const patch = (version: number, changed: object) => ({
    id: 'b1',
    version,
    changed,
});

describe('useUpdateBattle', () => {
    beforeEach(() => vi.clearAllMocks());

    it('the next version: changed fields are merged, the rest of the scene stays', async () => {
        const { battle, isStale, isListStale } = await save(
            patch(6, {
                name: 'Gate',
                description: null,
                turnTimerSeconds: null,
                participants: [],
                startZones: zones,
            })
        );

        expect(battle).toEqual({
            ...scene,
            name: 'Gate',
            description: undefined,
            turnTimerSeconds: null,
            participants: [],
            map: { ...scene.map, startZones: zones },
            version: 6,
        });
        expect(isStale).toBe(false);
        expect(isListStale).toBe(true);
    });

    it('fields that are not in the answer keep their value, null zones are removed', async () => {
        const withZones = {
            ...scene,
            map: { ...scene.map, startZones: zones },
        } as BattleScene;

        const { battle } = await save(
            patch(6, { startZones: null }),
            withZones
        );

        expect(battle).toEqual({ ...scene, version: 6 });
    });

    it('a cache that already has this version keeps its data', async () => {
        const { battle, isStale } = await save(patch(5, { name: 'Gate' }));

        expect(battle).toBe(scene);
        expect(isStale).toBe(false);
    });

    it('a missed version: the scene is read again instead of merging', async () => {
        const { battle, isStale } = await save(patch(7, { name: 'Gate' }));

        expect(battle).toBe(scene);
        expect(isStale).toBe(true);
    });

    it('nothing in the cache: nothing is written', async () => {
        const { battle } = await save(patch(6, { name: 'Gate' }), null);

        expect(battle).toBeUndefined();
    });

    it('another map comes with the whole scene', async () => {
        const full = { ...scene, version: 6, map: null };

        expect((await save(full)).battle).toEqual(full);
        expect((await save({ ...full, version: 4 })).battle).toBe(scene);
    });
});
