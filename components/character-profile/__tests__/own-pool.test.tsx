// @vitest-environment happy-dom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture } from './sheet-fixture';

import { HeroResources } from '@/components/character-profile/summary/HeroResources';
import { MagicTab } from '@/components/character-profile/tabs/MagicTab';
import type { CharacterSheet } from '@/types/characters/sheet';

const h = vi.hoisted(() => ({
    sheet: undefined as CharacterSheet | undefined,
}));

vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({ campaignId: 'c1', characterId: 'h1', sheet: h.sheet }),
}));
vi.mock('@/lib/hooks/systems', async (orig) => ({
    ...(await orig<object>()),
    useCampaignSystem: () => ({ system: { key: 'homm' } }),
}));
vi.mock('@/lib/hooks/notifications', () => ({
    useSeenOnOpen: () => new Set<string>(),
}));
vi.mock('@/components/character-profile/rest/ChargesList', () => ({
    ChargesList: () => null,
    sheetCharges: () => [],
}));
vi.mock('@/components/character-profile/tabs/SlotPips', () => ({
    SlotPips: (p: Record<string, unknown>) => (
        <i>{[p.slotKey, p.level, p.max, p.current].join(':')}</i>
    ),
}));

afterEach(cleanup);

const withPact = (rest: CharacterSheet['rest']): CharacterSheet => ({
    ...sheetFixture,
    pact: { level: 3, max: 2, current: 1 },
    spells: [],
    rest,
});

const editable = { persist: true } as CharacterSheet['rest'];

describe.each([
    ['the magic tab', MagicTab],
    ['the hero resources', HeroResources],
])('the pool with a level of its own on %s', (_name, Screen) => {
    it.each([
        ['editable', editable],
        ['read only', null],
    ])('%s', (_case, rest) => {
        h.sheet = withPact(rest);

        expect(render(<Screen />).container.innerHTML).toMatchSnapshot();
    });
});
