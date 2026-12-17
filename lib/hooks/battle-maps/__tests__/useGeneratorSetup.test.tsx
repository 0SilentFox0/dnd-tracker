// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useGeneratorSetup } from '../useGeneratorSetup';

import { createBattleMap, deleteBattleMap, getBattleMap } from '@/lib/api/battle-maps';

vi.mock('@/lib/api/battle-maps', () => ({ createBattleMap: vi.fn(), deleteBattleMap: vi.fn(), getBattleMap: vi.fn() }));
vi.mock('next-intl', () => ({
    useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k}:${JSON.stringify(v)}` : k),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createBattleMap).mockResolvedValue({ id: 'm9', version: 1 } as never);
    vi.mocked(deleteBattleMap).mockResolvedValue(undefined as never);
    vi.mocked(getBattleMap).mockResolvedValue({ id: 'm9', name: 'x', version: 1, map: { cols: 12, rows: 10 }, walls: [], bars: [] } as never);
});

describe('useGeneratorSetup', () => {
    it('generates a terrain scene with masks instead of saving a legacy art scene', () => {
        const { result } = renderHook(() => useGeneratorSetup('c1', vi.fn(), { cols: 12, rows: 10, gridType: 'square' }), {
            wrapper,
        });

        expect(result.current.terrain).toBeNull();

        act(() => result.current.accept.run());

        const generated = result.current.terrain?.generated;

        expect(generated?.scene.mode).toBe('battle');
        expect(generated?.masks.w).toBe(12 * 16);
        expect(createBattleMap).not.toHaveBeenCalled();
    });

    it('creates the map on the first save and gives a save base with the current server version', async () => {
        const { result } = renderHook(() => useGeneratorSetup('c1', vi.fn(), { cols: 12, rows: 10, gridType: 'square' }), {
            wrapper,
        });

        act(() => result.current.accept.run());

        const owner = result.current.terrain!.owner;

        expect(await owner.saveBase()).toBeUndefined();

        await act(async () => {
            expect(await owner.ensureOwner()).toEqual({ kind: 'battle', campaignId: 'c1', mapId: 'm9' });
            await owner.ensureOwner();
        });

        expect(createBattleMap).toHaveBeenCalledTimes(1);
        expect(await owner.saveBase()).toMatchObject({ expectedVersion: 1, name: expect.stringContaining('generator.mapName') });

        vi.mocked(getBattleMap).mockResolvedValue({ id: 'm9', name: 'x', version: 3, map: { cols: 12, rows: 10 }, walls: [], bars: [] } as never);

        expect(await owner.saveBase()).toMatchObject({ expectedVersion: 3 });
    });

    it('reports the new map when the session saved, deletes the empty map when it did not', async () => {
        const onSaved = vi.fn();

        const { result } = renderHook(() => useGeneratorSetup('c1', onSaved, { cols: 12, rows: 10, gridType: 'square' }), {
            wrapper,
        });

        act(() => result.current.accept.run());
        await act(() => result.current.terrain!.owner.ensureOwner());
        act(() => result.current.terrain!.close(true));

        expect(onSaved).toHaveBeenCalledWith('m9');
        expect(deleteBattleMap).not.toHaveBeenCalled();

        act(() => result.current.accept.run());
        await act(() => result.current.terrain!.owner.ensureOwner());
        await act(async () => result.current.terrain!.close(false));

        expect(onSaved).toHaveBeenCalledTimes(1);
        expect(deleteBattleMap).toHaveBeenCalledWith('c1', 'm9');
    });
});
