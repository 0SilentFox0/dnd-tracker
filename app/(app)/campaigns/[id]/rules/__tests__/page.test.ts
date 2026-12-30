import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import RuleBookPage from '@/app/(app)/campaigns/[id]/rules/page';
import type { BookSectionView } from '@/types/rule-book';

const access = vi.hoisted(() => ({
    isDM: false,
    campaign: { rules: { system: { key: 'homm' } } },
}));

vi.unmock('@/lib/i18n/translate/translator');
vi.mock('@/app/(app)/campaigns/[id]/campaign-game-shell', () => ({
    CampaignGameShell: () => null,
}));
vi.mock('@/components/rule-book/RuleBook', () => ({ RuleBook: () => null }));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: async () => 'uk',
}));
vi.mock('@/lib/server/campaigns/access', () => ({
    requireCampaignMember: async () => access,
}));
vi.mock('@/lib/server/campaigns/lore/store', () => ({
    readCampaignLore: async () => undefined,
}));

/** Whether any card sent to the client carries the DM's formula */
async function sendsFormula(isDM: boolean, view?: string) {
    access.isDM = isDM;

    const page = (await RuleBookPage({
        params: Promise.resolve({ id: 'c' }),
        searchParams: Promise.resolve({ view }),
    })) as ReactElement<{
        children: ReactElement<{ sections: BookSectionView[] }>;
    }>;

    return page.props.children.props.sections.some(
        (s) => s.kind === 'cards' && s.cards.some((card) => card.formula)
    );
}

describe('RuleBookPage', () => {
    it.each([
        ['the DM', true, undefined, true],
        ['the DM in the player view', true, 'player', false],
        ['a player', false, undefined, false],
        ['a player asking for the player view', false, 'player', false],
    ])('for %s', async (_who, isDM, view, expected) => {
        expect(await sendsFormula(isDM, view)).toBe(expected);
    });
});
