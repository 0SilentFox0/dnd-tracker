// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/api/client', async (orig) => ({
    ...(await orig<Record<string, unknown>>()),
    campaignGet: vi.fn(() => new Promise(() => {})),
}));

const hitModelOf = vi.hoisted(() => vi.fn(() => ({})));

vi.mock('@/lib/utils/battle/balance/hit-model', async (orig) => ({
    ...(await orig<Record<string, unknown>>()),
    hitModelOf,
}));

import { useBattleSetup } from '../useBattleSetup';

import { campaignKeys } from '@/lib/hooks/campaigns';

let client: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
        <ConfirmProvider>{children}</ConfirmProvider>
    </QueryClientProvider>
);

beforeEach(() => {
    hitModelOf.mockClear();
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

describe('useBattleSetup before the campaign rules load', () => {
    it('reads the hit model of the seeded campaign system, not the fallback preset', () => {
        const seeded = { key: 'wfrp' };

        client.setQueryData(campaignKeys.system('c1'), seeded);

        renderHook(() => useBattleSetup('c1'), { wrapper });

        expect(hitModelOf).toHaveBeenCalledWith({ system: seeded });
    });
});
