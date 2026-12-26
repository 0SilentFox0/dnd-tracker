// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { InventoryLogPanel } from '../../stash/InventoryLogPanel';
import { CharacterLogTab } from '../CharacterLogTab';

import { ProfileContext } from '@/components/character-profile/ProfileContext';
import type { CharacterSheet } from '@/types/characters/sheet';

const failed = vi.hoisted(() => () => ({
    data: undefined,
    isError: true,
    isPending: false,
    error: new Error('offline'),
    refetch: vi.fn(),
}));

vi.mock('@/lib/hooks/characters', () => ({
    useCharacterLog: failed,
    useInventoryLog: failed,
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
}));
vi.mock('@/lib/hooks/systems', () => ({
    useCurrency: () => ({ label: (c: string) => c }),
}));

afterEach(cleanup);

describe.each([
    ['character log', CharacterLogTab],
    ['inventory log', InventoryLogPanel],
])('a failed load of the %s', (_name, Panel) => {
    it('is shown as a failure, not as an empty log', () => {
        render(
            <ProfileContext.Provider
                value={{
                    campaignId: 'c',
                    characterId: 'h',
                    canEdit: false,
                    sheet: {} as CharacterSheet,
                }}
            >
                <Panel />
            </ProfileContext.Provider>
        );

        expect(screen.getByRole('alert').textContent).toContain('offline');
        expect(screen.queryByText(/log\.empty/)).toBeNull();
    });
});
