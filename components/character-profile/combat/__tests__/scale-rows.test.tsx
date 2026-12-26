// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScaleRows } from '../ScaleRows';

import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import type { CharacterSheet } from '@/types/characters/sheet';

const fatigue = {
    id: 'fatigue',
    name: 'Fatigue',
    enabled: true,
    appliesTo: 'all',
    keep: 'always',
    visibleTo: 'allies',
    thresholds: [{ id: 't', name: 'Tired', when: 'atLeast', value: 3 }],
};

const secret = { ...fatigue, id: 'dark', name: 'Dark', visibleTo: 'dm' };

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignScales: () => [fatigue, secret],
}));

const sheet = (isDM: boolean) =>
    ({
        viewer: { isDM, isOwner: !isDM },
        scales: { fatigue: { value: 4, min: 0, max: 6 } },
    }) as unknown as CharacterSheet;

const show = (isDM: boolean) =>
    render(
        <ProfileProvider
            campaignId="c"
            characterId="h"
            sheet={sheet(isDM)}
            canEdit={false}
        >
            <ScaleRows />
        </ProfileProvider>
    );

afterEach(cleanup);

describe('sheet scale rows', () => {
    it('shows the number, the active threshold and hides the DM one', () => {
        show(false);

        expect(screen.getByText('Fatigue')).toBeTruthy();
        expect(
            screen.getByText(/characterProfile\.scales\.thresholds/)
        ).toBeTruthy();
        expect(screen.getByText('characterProfile.scales.hidden')).toBeTruthy();
    });
});
