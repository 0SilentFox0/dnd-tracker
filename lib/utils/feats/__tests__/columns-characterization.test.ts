import type { Feat } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { toFeatData, toFeatEditData } from '@/lib/utils/feats/row';
import { toRace } from '@/lib/utils/races/to-race';

const choices = [
    {
        id: 'a',
        label: 'A',
        kind: 'option',
        options: [{ id: 'o', name: 'O', abilities: [{ broken: true }] }, {}],
    },
    { id: 'b', label: 'B', kind: 'unknown' },
    { id: 'c', label: 'C', kind: 'spell', level: 3, count: { scale: 'x' } },
    null,
];

const feat = (over: Record<string, unknown>) =>
    ({
        id: 'f',
        name: 'F',
        icon: null,
        type: 'nope',
        prerequisite: {
            level: 4,
            scores: { abilities: ['strength', 'luck'], min: 13 },
            manualText: ['x', 1],
            text: ' ',
            other: 1,
        },
        repeatable: false,
        description: null,
        abilities: [],
        choices,
        xpCost: null,
        maxRank: null,
        ...over,
    }) as unknown as Feat;

describe('what the stored feat and race columns answer', () => {
    it('a feat for the player and for the editor', () => {
        expect(toFeatData(feat({}))).toMatchSnapshot();
        expect(toFeatEditData(feat({}))).toMatchSnapshot();
        expect(toFeatData(feat({ type: 'epicBoon' })).type).toBe('epicBoon');
    });

    it('a race', () => {
        expect(
            toRace({
                id: 'r',
                campaignId: 'c',
                name: 'R',
                icon: null,
                color: null,
                availableSkills: null,
                disabledSkills: null,
                passiveAbility: null,
                spellSlotProgression: null,
                choices,
                createdAt: new Date(0),
                updatedAt: new Date(0),
            } as never).choices
        ).toMatchSnapshot();
    });
});
