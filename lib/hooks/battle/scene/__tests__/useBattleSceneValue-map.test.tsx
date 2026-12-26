// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('@/lib/hooks/battle/scene/sync/usePusherBattleSync', () => ({
    usePusherBattleSync: () => ({ connectionState: 'connected' }),
}));
vi.mock('@/lib/api/battles', async (orig) => ({
    ...(await orig<typeof import('@/lib/api/battles')>()),
    getBattle: vi.fn(),
}));
vi.mock('@/lib/api/battle-maps', () => ({
    getBattleMapEdges: vi.fn(),
    getBattleMapTiles: vi.fn(),
}));

import { getBattleMapEdges, getBattleMapTiles } from '@/lib/api/battle-maps';
import { useBattleSceneValue } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { battleQueryKey } from '@/lib/hooks/battles';
import { writeBattleDelta } from '@/lib/hooks/battles/write-battle-delta';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { encodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import type { BattleScene, ClientBattleDelta } from '@/types/api';
import type { BattleMapConfig } from '@/types/battle/grid';

enableRealIntl();

afterEach(() => {
    cleanup();
    vi.mocked(getBattleMapEdges).mockReset();
    vi.mocked(getBattleMapTiles).mockReset();
});

beforeEach(() => {
    vi.mocked(getBattleMapTiles).mockResolvedValue({ version: 1, chunks: {} });
});

const header = { cols: 8, rows: 8 } as unknown as BattleMapConfig;

function setup(patch: Partial<BattleScene>) {
    const s = fakeScene({ isDM: true });

    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const scene = { ...s.battle, ...patch } as BattleScene;

    client.setQueryData(battleQueryKey('c1', 'b1'), scene);

    const Wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
            <IntlWrapper>{children}</IntlWrapper>
        </QueryClientProvider>
    );

    const hook = renderHook(() => useBattleSceneValue('c1', 'b1', 'u'), {
        wrapper: Wrapper,
    });

    return { client, scene, ...hook };
}

describe('ефективна карта в сцені', () => {
    it('inline: віднімає removedEdges зі стін без мережі', () => {
        const { result } = setup({
            map: { ...header, walls: ['1:1:e', '2:2:s'] },
            mapState: { removedEdges: ['1:1:e'], doors: {} },
        });

        expect(result.current.value?.battle.map?.walls).toEqual(['2:2:s']);
        expect(getBattleMapEdges).not.toHaveBeenCalled();
    });

    it('linked: поки ребра вантажаться, сцена не віддається', async () => {
        vi.mocked(getBattleMapEdges).mockReturnValue(new Promise(() => {}));

        const { result } = setup({
            map: header,
            mapRef: { mapId: 'm1', version: 1 },
        });

        expect(result.current.value).toBeNull();
        expect(result.current.loading).toBe(true);
    });

    it('linked: помилка завантаження ребер не лишає вічний лоадер', async () => {
        vi.mocked(getBattleMapEdges).mockRejectedValue(new Error('boom'));

        const { result } = setup({
            map: header,
            mapRef: { mapId: 'm1', version: 1 },
        });

        await waitFor(() => expect(result.current.loading).toBe(false));

        expect(result.current.value).toBeNull();
        expect(result.current.error).toBeInstanceOf(Error);

        vi.mocked(getBattleMapEdges).mockResolvedValue({
            walls: ['1:1:e'],
            bars: [],
        } as never);

        act(() => result.current.retry());

        await waitFor(() => expect(result.current.value).not.toBeNull());

        expect(result.current.error).toBeNull();
    });

    it('linked: після завантаження компонує ребра бібліотеки мінус стан', async () => {
        vi.mocked(getBattleMapEdges).mockResolvedValue({
            walls: ['1:1:e', '3:3:e'],
            bars: ['0:0:s'],
        } as never);

        const { result } = setup({
            map: header,
            mapRef: { mapId: 'm1', version: 1 },
            mapState: { removedEdges: ['3:3:e'], doors: {} },
        });

        await waitFor(() => expect(result.current.value).not.toBeNull());

        expect(result.current.value?.battle.map?.walls).toEqual(['1:1:e']);
        expect(result.current.value?.battle.map?.bars).toEqual(['0:0:s']);
        expect(getBattleMapEdges).toHaveBeenCalledWith('c1', 'm1', 1);
    });

    it('linked: додає блокувальні тайли пінованої версії до карти бою', async () => {
        vi.mocked(getBattleMapEdges).mockResolvedValue({
            walls: [],
            bars: [],
        } as never);

        const cells = new Uint16Array(256);

        cells[3 * 16 + 2] = 5;

        vi.mocked(getBattleMapTiles).mockResolvedValue({
            version: 1,
            chunks: { objects: { '0:0': encodeTileChunk(cells) } },
        });

        const { result } = setup({
            map: header,
            mapRef: { mapId: 'm1', version: 1 },
        });

        await waitFor(() =>
            expect(result.current.value?.tileChunks).toBeTruthy()
        );
        expect(result.current.value?.battle.map?.blocked).toContain('2:3');
        expect(result.current.value?.tileChunks?.objects?.['0:0']?.[50]).toBe(
            5
        );
    });

    it('a tile this build does not know leaves the cell open instead of failing the scene', async () => {
        vi.mocked(getBattleMapEdges).mockResolvedValue({
            walls: [],
            bars: [],
        } as never);

        const cells = new Uint16Array(256);

        cells[0] = 65000;
        cells[3 * 16 + 2] = 5;

        vi.mocked(getBattleMapTiles).mockResolvedValue({
            version: 1,
            chunks: { objects: { '0:0': encodeTileChunk(cells) } },
        });

        const { result } = setup({
            map: header,
            mapRef: { mapId: 'm1', version: 1 },
        });

        await waitFor(() =>
            expect(result.current.value?.battle.map?.blocked).toEqual(['2:3'])
        );
    });

    it('an HP delta keeps the map object of a battle with blocking tiles', async () => {
        vi.mocked(getBattleMapEdges).mockResolvedValue({
            walls: ['1:1:e'],
            bars: [],
        } as never);

        const cells = new Uint16Array(256);

        cells[3 * 16 + 2] = 5;

        vi.mocked(getBattleMapTiles).mockResolvedValue({
            version: 1,
            chunks: { objects: { '0:0': encodeTileChunk(cells) } },
        });

        const { result, client, scene } = setup({
            map: header,
            mapRef: { mapId: 'm1', version: 1 },
        });

        await waitFor(() =>
            expect(result.current.value?.battle.map?.blocked).toContain('2:3')
        );

        const before = result.current.value?.battle.map;

        await act(async () => {
            await writeBattleDelta(client, battleQueryKey('c1', 'b1'), {
                battleId: 'b1',
                version: (scene.version ?? 0) + 1,
                scene: {
                    status: 'active',
                    round: 3,
                    turnIndex: 0,
                    pendingChoice: null,
                },
                upserted: [],
                patched: [{ id: 'gob', combatStats: { currentHp: 4 } }],
                removed: [],
                log: [],
            } as ClientBattleDelta);
        });

        await waitFor(() =>
            expect(
                result.current.value?.battle.initiativeOrder.find(
                    (p) => p.basicInfo.id === 'gob'
                )?.combatStats.currentHp
            ).toBe(4)
        );
        expect(result.current.value?.battle.map).toBe(before);
    });

    it('map-update-дельта з новою версією підтягує нові ребра', async () => {
        vi.mocked(getBattleMapEdges).mockImplementation(((
            _c: string,
            _m: string,
            v: number
        ) =>
            Promise.resolve({
                walls: v === 1 ? ['1:1:e'] : ['5:5:e'],
                bars: [],
            })) as never);

        const { result, client, scene } = setup({
            map: header,
            mapRef: { mapId: 'm1', version: 1 },
        });

        await waitFor(() =>
            expect(result.current.value?.battle.map?.walls).toEqual(['1:1:e'])
        );

        act(() =>
            client.setQueryData(battleQueryKey('c1', 'b1'), {
                ...scene,
                mapRef: { mapId: 'm1', version: 2 },
            })
        );

        await waitFor(() =>
            expect(result.current.value?.battle.map?.walls).toEqual(['5:5:e'])
        );
    });
    it('нова версія вантажиться: сцена не блимає лоадером, тримає попередні ребра', async () => {
        let release: (v: unknown) => void = () => {};

        vi.mocked(getBattleMapEdges).mockImplementation(((
            _c: string,
            _m: string,
            v: number
        ) =>
            v === 1
                ? Promise.resolve({ walls: ['1:1:e'], bars: [] })
                : new Promise((r) => {
                      release = r;
                  })) as never);

        const { result, client, scene } = setup({
            map: header,
            mapRef: { mapId: 'm1', version: 1 },
        });

        await waitFor(() => expect(result.current.value).not.toBeNull());

        act(() =>
            client.setQueryData(battleQueryKey('c1', 'b1'), {
                ...scene,
                mapRef: { mapId: 'm1', version: 2 },
            })
        );

        await waitFor(() => expect(getBattleMapEdges).toHaveBeenCalledTimes(2));

        expect(result.current.value?.battle.map?.walls).toEqual(['1:1:e']);
        expect(result.current.loading).toBe(false);

        await act(async () => release({ walls: ['5:5:e'], bars: [] }));

        await waitFor(() =>
            expect(result.current.value?.battle.map?.walls).toEqual(['5:5:e'])
        );
    });
});
