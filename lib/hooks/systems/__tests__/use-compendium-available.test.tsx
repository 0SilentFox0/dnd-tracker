// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { campaignKeys } from '@/lib/hooks/campaigns';
import { useCompendiumAvailable } from '@/lib/hooks/systems';

const available = (seed?: { key: string }) => {
    const client = new QueryClient();

    if (seed) client.setQueryData(campaignKeys.system('c'), seed);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return renderHook(() => useCompendiumAvailable('c'), { wrapper }).result
        .current;
};

describe('useCompendiumAvailable', () => {
    it.each([
        ['dnd5e', true],
        ['homm', true],
        ['wfrp', false],
    ])('%s: %s', (key, expected) => {
        expect(available({ key })).toBe(expected);
    });

    it('is off until the campaign system is known', () => {
        expect(available()).toBe(false);
    });
});
