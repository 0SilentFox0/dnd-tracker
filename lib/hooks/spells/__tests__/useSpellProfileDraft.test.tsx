// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { spellKeys } from '../keys';
import { useSpellProfileDraft } from '../useSpellProfileDraft';

import { saveSpellProfile } from '@/lib/api/spell-profile';
import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/campaign/world';
import type { SpellProfileResponse } from '@/types/content/spell-profile';

vi.mock('@/lib/hooks/common/confirm/useUnsavedChangesGuard', () => ({
    useUnsavedChangesGuard: vi.fn(),
}));
vi.mock('@/lib/api/spell-profile', () => ({
    getSpellProfile: vi.fn(),
    saveSpellProfile: vi.fn(),
}));

const doc = { type: 'doc' as const, content: [] };

const response = (version: number): SpellProfileResponse => ({
    canEdit: true,
    profile: {
        spellId: 'u1',
        lore: doc,
        facts: { tags: [], fields: [], text: doc },
        gallery: [],
        version,
    },
});

describe('useSpellProfileDraft', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.mocked(saveSpellProfile).mockImplementation(async (_c, _u, body) =>
            response(body.expectedVersion + 1)
        );
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it('writes the new version into the profile cache after a save', async () => {
        const client = new QueryClient();

        const { result } = renderHook(
            () =>
                useSpellProfileDraft({
                    campaignId: 'c1',
                    spellId: 'u1',
                    response: response(0),
                }),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={client}>
                        {children}
                    </QueryClientProvider>
                ),
            }
        );

        act(() => result.current.edit({ gallery: ['/g.webp'] }));
        await act(() => vi.advanceTimersByTimeAsync(LOCATION_AUTOSAVE_MS));

        expect(saveSpellProfile).toHaveBeenCalledWith('c1', 'u1', {
            expectedVersion: 0,
            gallery: ['/g.webp'],
        });
        expect(
            client.getQueryData<SpellProfileResponse>(
                spellKeys.profile('c1', 'u1')
            )?.profile.version
        ).toBe(1);
    });
});
