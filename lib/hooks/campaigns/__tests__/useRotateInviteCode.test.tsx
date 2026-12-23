// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { removeCampaignMember, rotateInviteCode } from '@/lib/api/campaigns';
import {
    campaignKeys,
    useRemoveCampaignMember,
    useRotateInviteCode,
} from '@/lib/hooks/campaigns';

const refresh = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('@/lib/api/campaigns', () => ({
    rotateInviteCode: vi.fn(async () => ({ inviteCode: 'NEW234' })),
    removeCampaignMember: vi.fn(async () => ({ success: true })),
}));

const setup = <T,>(hook: () => T) => {
    const client = new QueryClient();

    client.setQueryData(campaignKeys.detail('c1'), { inviteCode: 'OLD234' });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return { client, ...renderHook(hook, { wrapper }) };
};

const expectFreshCode = (client: QueryClient) => {
    expect(refresh).toHaveBeenCalledOnce();
    expect(
        client.getQueryState(campaignKeys.detail('c1'))?.isInvalidated
    ).toBe(true);
};

describe('invite code refresh', () => {
    beforeEach(() => vi.clearAllMocks());

    it('rotation refreshes the server page and the campaign query', async () => {
        const { client, result } = setup(() => useRotateInviteCode('c1'));

        await act(() => result.current.mutateAsync());

        expect(rotateInviteCode).toHaveBeenCalledWith('c1');
        expectFreshCode(client);
    });

    it('removing a member refreshes them too', async () => {
        const { client, result } = setup(() => useRemoveCampaignMember('c1'));

        await act(() => result.current.mutateAsync('m1'));

        expect(removeCampaignMember).toHaveBeenCalledWith('c1', 'm1');
        expectFreshCode(client);
    });
});
