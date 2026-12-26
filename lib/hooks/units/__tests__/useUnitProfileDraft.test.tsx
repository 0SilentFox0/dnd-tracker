// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { unitKeys } from '../keys';
import { useUnitProfileDraft } from '../useUnitProfileDraft';

import { saveUnitProfile } from '@/lib/api/unit-profile';
import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/campaign/world';
import type { UnitProfileResponse } from '@/types/content/unit-profile';

vi.mock('@/lib/hooks/common/confirm/useUnsavedChangesGuard', () => ({
    useUnsavedChangesGuard: vi.fn(),
}));
vi.mock('@/lib/api/unit-profile', () => ({
    getUnitProfile: vi.fn(),
    saveUnitProfile: vi.fn(),
}));

const doc = { type: 'doc' as const, content: [] };

const response = (version: number): UnitProfileResponse => ({
    canEdit: true,
    profile: {
        unitId: 'u1',
        lore: doc,
        facts: { tags: [], fields: [], text: doc },
        gallery: [],
        version,
    },
});

describe('useUnitProfileDraft', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.mocked(saveUnitProfile).mockImplementation(async (_c, _u, body) =>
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
                useUnitProfileDraft({
                    campaignId: 'c1',
                    unitId: 'u1',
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

        expect(saveUnitProfile).toHaveBeenCalledWith('c1', 'u1', {
            expectedVersion: 0,
            gallery: ['/g.webp'],
        });
        expect(
            client.getQueryData<UnitProfileResponse>(
                unitKeys.profile('c1', 'u1')
            )?.profile.version
        ).toBe(1);
    });
});
