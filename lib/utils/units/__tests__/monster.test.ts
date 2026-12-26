import { describe, expect, it } from 'vitest';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import {
    bestMentalAbility,
    monsterSaveDc,
    multiattackAbilities,
    readSaveProficiencies,
    resolveUnitProficiency,
    unitXp,
} from '@/lib/utils/units/monster';

describe('monster helpers', () => {
    const rated = ruleSystemOf(DEFAULT_RULES);

    const unrated = {
        progression: { ...rated.progression, unitRating: undefined },
    };

    it('unitXp: a manual XP wins; no CR and no XP give null', () => {
        expect(unitXp({ cr: 5 }, rated)).toBe(1800);
        expect(unitXp({ cr: 5, xp: 2000 }, rated)).toBe(2000);
        expect(unitXp({ cr: null, xp: 300 }, rated)).toBe(300);
        expect(unitXp({ cr: null, xp: null }, rated)).toBeNull();
    });

    it('a system without ratings reads neither XP nor proficiency from the CR', () => {
        expect(unitXp({ cr: 5 }, unrated)).toBeNull();
        expect(unitXp({ cr: 5, xp: 2000 }, unrated)).toBe(2000);
        expect(resolveUnitProficiency({ cr: 9, level: 1 }, rated)).toBe(4);
        expect(resolveUnitProficiency({ cr: 9, level: 1 }, unrated)).toBe(2);
    });

    it('a system without a proficiency bonus stores none for a creature', () => {
        const bare = {
            progression: {
                ...rated.progression,
                unitRating: undefined,
                proficiency: undefined,
            },
        };

        expect(resolveUnitProficiency({ level: 5 }, bare)).toBe(0);
        expect(
            resolveUnitProficiency({ level: 5, proficiencyBonus: 3 }, bare)
        ).toBe(3);
    });

    it('СК = база + майстерність + найкращий мод. Інт/Мдр/Хар; нічия — Інт', () => {
        expect(
            bestMentalAbility({ intelligence: 8, wisdom: 14, charisma: 16 })
        ).toBe('charisma');
        expect(
            bestMentalAbility({ intelligence: 12, wisdom: 12, charisma: 12 })
        ).toBe('intelligence');
        expect(
            monsterSaveDc(8, 3, { intelligence: 8, wisdom: 14, charisma: 16 })
        ).toBe(14);
    });

    it('рятівні кидки: лише відомі ключі', () => {
        expect(
            readSaveProficiencies(['dexterity', 'bogus', 3, 'wisdom'])
        ).toEqual(['dexterity', 'wisdom']);
        expect(readSaveProficiencies(null)).toEqual([]);
    });

    it('мультиатака — пасивне вміння attacksPerAction = n − 1', () => {
        expect(
            multiattackAbilities({ id: 'u1', name: 'Огр', multiattack: 1 })
        ).toEqual([]);

        const [a] = multiattackAbilities({
            id: 'u1',
            name: 'Огр',
            multiattack: 3,
        });

        expect(a).toMatchObject({
            key: 'unit:u1:multiattack',
            trigger: { event: 'passive' },
            effects: [
                { kind: 'modifyStat', stat: 'attacksPerAction', flat: 2 },
            ],
            source: { type: 'unit', id: 'u1' },
        });
    });
});
