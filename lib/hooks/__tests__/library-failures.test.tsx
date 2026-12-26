// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const notify = vi.hoisted(() => vi.fn());

const refuse = vi.hoisted(() => () => Promise.reject(new Error('down')));

vi.mock('@/lib/hooks/common/confirm/useNotify', () => ({
    useOptionalNotify: () => notify,
}));
vi.mock('@/lib/hooks/common/confirm/useConfirm', () => ({
    useConfirm: () => () => Promise.resolve(true),
}));
vi.mock('@/lib/api/spells', async (original) => ({
    ...(await original<typeof import('@/lib/api/spells')>()),
    getSpellRows: () => Promise.resolve([]),
    getSpellGroups: () => Promise.resolve([]),
    moveSpellToGroup: refuse,
    removeSpellFromGroup: refuse,
    renameSpellGroup: refuse,
}));
vi.mock('@/lib/api/units', async (original) => ({
    ...(await original<typeof import('@/lib/api/units')>()),
    getUnitRows: () => Promise.resolve([]),
    deleteUnit: refuse,
    updateUnit: refuse,
}));
vi.mock('@/lib/api/races', async (original) => ({
    ...(await original<typeof import('@/lib/api/races')>()),
    getRaces: () => Promise.resolve([]),
    deleteRace: refuse,
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
    useCampaignSystemSelection: () => undefined,
}));

import { useRacesList } from '@/lib/hooks/races/useRacesList';
import { useSpellGroupActions } from '@/lib/hooks/spells/groups/useSpellGroupActions';
import { useSpellsList } from '@/lib/hooks/spells/list/useSpellsList';
import { useUnitsList } from '@/lib/hooks/units/useUnitsList';

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
        {children}
    </QueryClientProvider>
);

const said = async (key: string) => {
    await waitFor(() => expect(notify).toHaveBeenCalledWith(key));
    notify.mockClear();
};

beforeEach(() => notify.mockClear());

describe('a failed row action of a library says so', () => {
    it('spell: move and remove from school', async () => {
        const { result } = renderHook(() => useSpellsList('c'), { wrapper });

        act(() => result.current.actions.moveToGroup('s', 'g'));
        await said('common.confirm.failed');
        act(() => result.current.actions.removeFromGroup('s'));
        await said('common.confirm.failed');
    });

    it('school: rename', async () => {
        const { result } = renderHook(
            () =>
                useSpellGroupActions({
                    campaignId: 'c',
                    groupName: 'Old',
                    groupId: 'g',
                }),
            { wrapper }
        );

        act(() => result.current.state.setNewGroupName('New'));
        act(() => result.current.handlers.handleRenameGroup());
        await said('common.confirm.failed');
    });

    it('unit: delete and drag', async () => {
        const { result } = renderHook(() => useUnitsList('c', []), { wrapper });

        act(() => result.current.actions.deleteUnit('u'));
        await said('common.confirm.failed');
        act(() => result.current.actions.drop('u', { raceId: 'r' }));
        await said('common.confirm.failed');
    });

    it('race: delete', async () => {
        const { result } = renderHook(() => useRacesList('c'), { wrapper });

        await act(() => result.current.actions.deleteRace('r'));
        await said('common.confirm.failed');
    });
});
