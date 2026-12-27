// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture } from './sheet-fixture';

import { MagicTab } from '@/components/character-profile/tabs/MagicTab';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import type { CharacterSheet } from '@/types/characters/sheet';

const h = vi.hoisted(() => ({
    pay: undefined as string | undefined,
}));

vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({
        campaignId: 'c1',
        characterId: 'h1',
        sheet: {
            ...sheetFixture,
            spells: [{ id: 'm', name: 'Mark', level: 1, dice: 1 }],
            slots: h.pay ? [] : [{ level: 1, count: 4, current: 4 }],
            ...(h.pay && { magicLayer: { pay: h.pay, castTitle: 'Cast' } }),
        } as CharacterSheet,
        canEdit: true,
    }),
}));
vi.mock('@/components/systems', () => ({ systemUiOf: () => ({}) }));
vi.mock('@/lib/hooks/systems', async (orig) => ({
    ...(await orig<object>()),
    useCampaignSystem: () => ({ system: { key: 'base' } }),
}));
vi.mock('@/lib/hooks/notifications', () => ({
    useSeenOnOpen: () => new Set<string>(),
}));
vi.mock('@/components/character-profile/magic/MagicPool', () => ({
    MagicPool: () => null,
}));
vi.mock('@/components/character-profile/tabs/SlotPips', () => ({
    SlotPips: () => null,
}));

const openBook = (pay?: string) => {
    h.pay = pay;
    mockMatchMedia(false);
    render(<MagicTab />);
    fireEvent.click(
        screen.getByRole('button', { name: 'characterProfile.magic.book' })
    );
};

const counters = () =>
    screen.queryAllByRole('button', { name: /spells\.book\.bookmark/ });

describe('slot counters of the sheet spell book', () => {
    afterEach(cleanup);

    it.each(['mana', 'copies', 'charges', 'health', 'scale', 'none'])(
        'are gone when the hero pays by %s',
        (pay) => {
            openBook(pay);

            expect(counters()).toEqual([]);
            expect(screen.getByRole('button', { name: 'I' })).toBeTruthy();
        }
    );

    it.each([undefined, 'system'])(
        'stay where slots are paid (%s)',
        (pay) => {
            openBook(pay);

            expect(counters().length).toBeGreaterThan(0);
        }
    );
});
