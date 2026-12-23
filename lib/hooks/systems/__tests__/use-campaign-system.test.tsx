// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const getCampaignRules = vi.fn();

vi.mock('@/lib/api/rules', () => ({
    getCampaignRules: (...args: unknown[]) => getCampaignRules(...args),
    updateCampaignRules: vi.fn(),
}));

import { campaignKeys } from '@/lib/hooks/campaigns';
import { useCampaignSystem } from '@/lib/hooks/systems';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';

const withClient = (client: QueryClient) =>
    function Wrapper({ children }: { children: ReactNode }) {
        return (
            <QueryClientProvider client={client}>
                {children}
            </QueryClientProvider>
        );
    };

const newClient = () =>
    new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe('useCampaignSystem', () => {
    it('falls back to the sheet key until the rules load', () => {
        getCampaignRules.mockReturnValue(new Promise(() => {}));

        const { result } = renderHook(() => useCampaignSystem('c', 'dnd5e'), {
            wrapper: withClient(newClient()),
        });

        expect(result.current.ready).toBe(false);
        expect(result.current.system).toEqual({ key: 'dnd5e' });
        expect(result.current.def.key).toBe('dnd5e');
    });

    it('uses the seeded composition until the rules load', () => {
        getCampaignRules.mockReturnValue(new Promise(() => {}));

        const client = newClient();

        client.setQueryData(campaignKeys.system('c'), {
            key: 'dnd5e',
            modules: ['skilltrees'],
        });

        const { result } = renderHook(() => useCampaignSystem('c', 'dnd5e'), {
            wrapper: withClient(client),
        });

        expect(result.current.ready).toBe(false);
        expect(result.current.system.modules).toEqual(['skilltrees']);
        expect(statColumnsOf(result.current.def).has('personalSkillId')).toBe(
            true
        );
    });

    it('composes the modules of the campaign', async () => {
        getCampaignRules.mockResolvedValue({
            system: { key: 'dnd5e', modules: ['skilltrees'] },
        });

        const { result } = renderHook(() => useCampaignSystem('c', 'dnd5e'), {
            wrapper: withClient(newClient()),
        });

        await waitFor(() => expect(result.current.ready).toBe(true));

        expect(statColumnsOf(result.current.def).has('personalSkillId')).toBe(
            true
        );
        expect(result.current.system.modules).toEqual(['skilltrees']);
    });

    it('homm owns the archetype column', async () => {
        getCampaignRules.mockResolvedValue({ system: { key: 'homm' } });

        const { result } = renderHook(() => useCampaignSystem('c', 'homm'), {
            wrapper: withClient(newClient()),
        });

        await waitFor(() => expect(result.current.ready).toBe(true));

        expect(statColumnsOf(result.current.def).has('archetype')).toBe(true);
    });
});
