import { describe, expect, it } from 'vitest';

import {
    modifiedAbilityScores,
    normalizePassiveAbility,
} from '@/lib/utils/races/race-summary';
import type { Race } from '@/types/content/races';

const race = {
    id: 'r1',
    name: 'Ельф',
    availableSkills: ['ms1'],
    passiveAbility: 'Темний зір',
} as unknown as Race;

describe('race summary', () => {
    it('normalizes a string passive ability and finds modified scores of an object one', () => {
        expect(normalizePassiveAbility(race)).toEqual({
            description: 'Темний зір',
            statImprovements: undefined,
            statModifiers: undefined,
        });

        const passive = normalizePassiveAbility({
            ...race,
            passiveAbility: {
                description: 'Сила',
                statModifiers: { strength: { bonus: 2 } },
            },
        } as unknown as Race);

        expect(modifiedAbilityScores(passive).map((a) => a.key)).toEqual([
            'strength',
        ]);
    });

    it('пасивка з порожнім описом і масивом модифікаторів — безпечні значення', () => {
        expect(
            normalizePassiveAbility({
                passiveAbility: { description: null, statModifiers: [] },
            })
        ).toEqual({
            description: '',
            statImprovements: undefined,
            statModifiers: undefined,
        });
        expect(normalizePassiveAbility({ passiveAbility: null })).toBeNull();
    });
});
