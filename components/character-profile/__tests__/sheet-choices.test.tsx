// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture } from './sheet-fixture';

import { FeatsBlock } from '@/components/character-profile/hero/FeatsBlock';
import type { CharacterSheet } from '@/types/characters/sheet';

const current = vi.hoisted(() => ({
    sheet: null as unknown as CharacterSheet,
}));

vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({
        campaignId: 'c1',
        characterId: 'h1',
        sheet: current.sheet,
        canEdit: true,
    }),
}));

const choices: NonNullable<CharacterSheet['choices']> = {
    pending: 2,
    canEdit: true,
    lineage: 'Wood Elf',
    feats: [
        {
            key: 'k',
            id: 'f-asi',
            name: 'Ability Score Improvement',
            type: 'general',
            from: {
                message: 'characterProfile.sheet.from.classLevel',
                params: { name: 'Rogue', level: 4 },
            },
            picks: [
                {
                    message: 'characterProfile.sheet.abilityPick',
                    params: { n: 2, ability: 'dexterity' },
                },
            ],
        },
    ],
    options: [
        {
            owner: 'Sorcerer',
            label: 'Metamagic',
            names: ['Quickened Spell', 'Twinned Spell'],
        },
    ],
    spellSources: {},
    expertise: ['stealth'],
};

describe('feats of the sheet', () => {
    afterEach(cleanup);

    it('no choices → nothing rendered', () => {
        current.sheet = sheetFixture;

        const { container } = render(<FeatsBlock />);

        expect(container.textContent).toBe('');
    });

    it('feats with source and picks, class options', () => {
        current.sheet = { ...sheetFixture, choices };

        render(<FeatsBlock />);

        expect(screen.getByText('Ability Score Improvement')).toBeTruthy();
        expect(
            screen.getByText(
                /from\.classLevel \{"name":"Rogue","level":4\} · characterProfile\.sheet\.abilityPick/
            )
        ).toBeTruthy();
        expect(
            screen.getByText('Metamagic: Quickened Spell, Twinned Spell')
        ).toBeTruthy();
    });
});
