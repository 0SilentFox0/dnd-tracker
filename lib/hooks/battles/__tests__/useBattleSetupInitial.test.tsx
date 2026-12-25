// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { battleQueryKey } from '../keys';
import { useBattleSetupInitial } from '../setup/useBattleSetup';

import type { BattleScene } from '@/types/api';

const { getBattle, getBattleVersion } = vi.hoisted(() => ({
    getBattle: vi.fn(),
    getBattleVersion: vi.fn(),
}));

vi.mock('@/lib/api/battles', async (orig) => ({
    ...(await orig<object>()),
    getBattle,
    getBattleVersion,
}));

const scene = (name: string, version: number) =>
    ({ id: 'b1', name, status: 'prepared', participants: [{ id: 'h1' }], version }) as unknown as BattleScene;

describe('the form of a stored battle', () => {
    it('opens with what is stored now, not with what the cache remembers', async () => {
        const client = new QueryClient();

        client.setQueryData(battleQueryKey('c1', 'b1'), scene('Old', 5));
        getBattleVersion.mockResolvedValue({ version: 6 });
        getBattle.mockResolvedValue(scene('New', 6));

        const { result } = renderHook(() => useBattleSetupInitial('c1', 'b1'), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>{children}</QueryClientProvider>
            ),
        });

        // the form takes its values from the first answer that is not "loading"
        expect(result.current.loading).toBe(true);
        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.initial?.name).toBe('New');
    });
});
