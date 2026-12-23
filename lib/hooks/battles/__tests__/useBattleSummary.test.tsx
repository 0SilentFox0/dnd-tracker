// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { battleKeys } from '../keys';
import { useBattleSummary } from '../useBattleSummary';

import { getBattleSummary } from '@/lib/api/battles';
import type { BattleScene, BattleSummary } from '@/types/api';

vi.mock('@/lib/api/battles', () => ({ getBattleSummary: vi.fn() }));

const summary = (rounds: number) =>
    ({ outcome: 'victory', rounds, heroes: [] }) as BattleSummary;

function mount() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const write = (scene: Partial<BattleScene>) =>
        qc.setQueryData(battleKeys.scene('c1', 'b1'), scene);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );

    write({ status: 'completed', startedAt: 's1', completedAt: 'e1' });

    const view = renderHook(
        ({ open }) => useBattleSummary('c1', 'b1', open).data,
        { wrapper, initialProps: { open: true } }
    );

    return { write, view };
}

describe('useBattleSummary', () => {
    beforeEach(() => {
        vi.mocked(getBattleSummary)
            .mockReset()
            .mockResolvedValueOnce(summary(3))
            .mockResolvedValueOnce(summary(7));
    });

    afterEach(cleanup);

    it.each<[string, Partial<BattleScene>, Partial<BattleScene>]>([
        [
            'a reset and a second fight',
            { status: 'prepared' },
            { status: 'completed', startedAt: 's2', completedAt: 'e2' },
        ],
        [
            'the last action rolled back and the same fight finished again',
            { status: 'active', startedAt: 's1' },
            { status: 'completed', startedAt: 's1', completedAt: 'e2' },
        ],
    ])('%s: the summary is read again', async (_name, between, again) => {
        const { write, view } = mount();

        await waitFor(() => expect(view.result.current?.rounds).toBe(3));

        write(between);
        view.rerender({ open: false });
        write(again);
        view.rerender({ open: true });

        expect(view.result.current).toBeUndefined();
        await waitFor(() => expect(view.result.current?.rounds).toBe(7));
        expect(getBattleSummary).toHaveBeenCalledTimes(2);
    });

    it('the same finished fight is read once', async () => {
        const { view } = mount();

        await waitFor(() => expect(view.result.current?.rounds).toBe(3));
        view.rerender({ open: false });
        view.rerender({ open: true });

        expect(view.result.current?.rounds).toBe(3);
        expect(getBattleSummary).toHaveBeenCalledTimes(1);
    });
});
