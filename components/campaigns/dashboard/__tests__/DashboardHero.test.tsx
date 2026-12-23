// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DashboardHero } from '../DashboardHero';

vi.mock('@/components/sessions/GameSessionButton', () => ({
    GameSessionButton: () => <div data-testid="session-button" />,
}));
vi.mock('@/components/sessions/PlayerCallButton', () => ({
    PlayerCallButton: () => <div data-testid="player-call" />,
}));
vi.mock('@/components/sessions/GameSessionPill', () => ({
    GameSessionPill: () => <span data-testid="session-pill" />,
}));
vi.mock('@/components/campaigns/CampaignCover', () => ({
    CampaignCover: () => null,
}));
vi.mock('@/components/campaigns/settings/CampaignSettingsButton', () => ({
    CampaignSettingsButton: ({ meta }: { meta: { canDelete: boolean } }) => (
        <div data-testid="settings" data-can-delete={String(meta.canDelete)} />
    ),
}));
vi.mock('../CampaignSummaryPanel', () => ({
    CampaignSummaryPanel: () => null,
}));

afterEach(cleanup);

const campaign = {
    name: 'Camp',
    description: null,
    coverImage: null,
    maxLevel: 20,
    allowPlayerEdit: false,
    critChoiceByDm: false,
    acquaintancesEnabled: false,
    mapLibraryEnabled: false,
    status: 'active',
    createdFromId: null,
    credits: null,
    inviteCode: null,
    members: [],
};

const t = ((key: string) => key) as never;

const renderHero = (state: {
    isDM: boolean;
    isTemplate: boolean;
    isDemoCopy: boolean;
    isOwner?: boolean;
}) =>
    render(
        <DashboardHero
            campaignId="c1"
            campaign={campaign as never}
            heroItems={[]}
            state={{ isOwner: false, ...state }}
            ruleSystemKey="dnd5e"
            t={t}
            tGameTerms={t}
        />
    );

describe('DashboardHero settings', () => {
    it.each([true, false])('lets only the owner delete: %s', (isOwner) => {
        renderHero({
            isDM: true,
            isTemplate: false,
            isDemoCopy: false,
            isOwner,
        });

        expect(screen.getByTestId('settings').dataset.canDelete).toBe(
            String(isOwner)
        );
    });
});

describe('DashboardHero session button', () => {
    it('shows for the DM of a regular campaign', () => {
        renderHero({ isDM: true, isTemplate: false, isDemoCopy: false });

        expect(screen.getByTestId('session-button')).toBeTruthy();
        expect(screen.getByTestId('session-pill')).toBeTruthy();
    });

    it.each([
        { isDM: true, isTemplate: true, isDemoCopy: false },
        { isDM: true, isTemplate: false, isDemoCopy: true },
    ])('is hidden for %o', (state) => {
        renderHero(state);

        expect(screen.queryByTestId('session-button')).toBeNull();
        expect(screen.queryByTestId('session-pill')).toBeNull();
        expect(screen.queryByTestId('player-call')).toBeNull();
    });

    it('gives a player the pill and the call button, not the DM controls', () => {
        renderHero({ isDM: false, isTemplate: false, isDemoCopy: false });

        expect(screen.getByTestId('player-call')).toBeTruthy();
        expect(screen.getByTestId('session-pill')).toBeTruthy();
        expect(screen.queryByTestId('session-button')).toBeNull();
    });
});
