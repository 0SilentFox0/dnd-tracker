// @vitest-environment happy-dom

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

vi.mock('@/lib/hooks/campaigns', async (orig) => ({
    ...(await orig<object>()),
    useCampaignSystemSelection: () => undefined,
    useCampaignRules: () => ({ data: undefined }),
}));

import { sheetFixture } from '@/components/character-profile/__tests__/sheet-fixture';
import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import { CombatTab } from '@/components/character-profile/tabs/CombatTab';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { CharacterSheet, SheetRest } from '@/types/characters/sheet';

const rest: SheetRest = {
    persist: true,
    hp: { current: 10, max: 30, temp: 0 },
    dead: false,
    charges: [],
    xp: null,
};

const show = (
    system: string,
    over: Partial<SheetRest> = {},
    sheet: Partial<CharacterSheet> = {}
) =>
    renderWithConfirm(
        <ProfileProvider
            campaignId="c"
            characterId="ch"
            sheet={{
                ...sheetFixture,
                system,
                attacks: [],
                rest: { ...rest, ...over },
                ...sheet,
            }}
            canEdit={false}
        >
            <CombatTab />
        </ProfileProvider>
    );

const HEADING = 'characterProfile.combat.state';

const EXHAUSTION = 'characterProfile.combat.exhaustionLevel';

describe('initiative of the combat tab', () => {
    afterEach(cleanup);

    const row = (over: Partial<CharacterSheet>) => {
        show('dnd5e', {}, { initiative: 4, ...over });

        return screen.getByText('gameTerms.stats.initiative').parentElement;
    };

    it('a rolled initiative reads as a modifier, a fixed one as a number', () => {
        expect(row({ initiativeRolled: true })).toHaveTextContent('+4');
        cleanup();
        expect(row({})).not.toHaveTextContent('+4');
    });
});

describe('state section of the combat tab', () => {
    afterEach(cleanup);

    it('a 5e hero shows the exhaustion level out of six', () => {
        show('dnd5e', { exhaustion: 2 });

        expect(screen.getByText(HEADING)).toBeTruthy();
        expect(screen.getByText(EXHAUSTION)).toBeTruthy();
        expect(screen.getByText('2 / 6')).toBeTruthy();
    });

    it('a base without state rows shows the section for a dead hero only', () => {
        show('wfrp');
        expect(screen.queryByText(HEADING)).toBeNull();
        cleanup();

        show('wfrp', { dead: true });
        expect(screen.getByText('rest.badges.dead')).toBeTruthy();
        expect(screen.queryByText(EXHAUSTION)).toBeNull();
    });
});
