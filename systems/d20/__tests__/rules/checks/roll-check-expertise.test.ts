import { describe, expect, it } from 'vitest';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { checkBonus } from '@/systems/d20/rules/checks/roll-check';
import type { BattleParticipant } from '@/types/battle';

const actor = (flags: object[], skillProficiencies: string[] = []) =>
    ({
        basicInfo: { id: 'a', side: 'ally' },
        abilities: {
            proficiencyBonus: 3,
            modifiers: {
                strength: 0,
                dexterity: 2,
                constitution: 0,
                intelligence: 0,
                wisdom: 1,
                charisma: 0,
            },
            skillProficiencies,
        },
        combatStats: { status: 'active', currentHp: 10, maxHp: 10 },
        battleData: {
            activeEffects: [],
            resolvedAbilities: flags.map((e, i) => ({
                id: `x${i}`,
                key: `character:choices:x${i}`,
                name: 'x',
                source: { type: 'character', id: 'choices', name: 'Вибори' },
                trigger: { event: 'passive' },
                effects: [e],
            })),
        },
    }) as unknown as BattleParticipant;

describe('checkBonus: expertise', () => {
    it('doubles proficiency only for a proficient skill', () => {
        const expert = {
            kind: 'flag',
            flag: 'skillExpertise',
            skills: ['stealth'],
        };

        expect(
            checkBonus(
                actor([expert], ['stealth']),
                { skill: 'stealth' },
                [],
                DEFAULT_RULES
            ).bonus
        ).toBe(6);
        expect(
            checkBonus(
                actor([], ['stealth']),
                { skill: 'stealth' },
                [],
                DEFAULT_RULES
            ).bonus
        ).toBe(3);
        expect(
            checkBonus(actor([expert]), { skill: 'stealth' }, [], DEFAULT_RULES)
                .bonus
        ).toBe(0);
        expect(
            checkBonus(
                actor([
                    expert,
                    {
                        kind: 'flag',
                        flag: 'skillProficiency',
                        skills: ['stealth'],
                    },
                ]),
                { skill: 'stealth' },
                [],
                DEFAULT_RULES
            ).bonus
        ).toBe(6);
    });
});

describe('checkBonus: half proficiency and manual expertise', () => {
    const withAbilities = (extra: object, profs: string[] = []) => {
        const a = actor([], profs);

        Object.assign(a.abilities, extra);

        return a;
    };

    const bonus = (a: BattleParticipant, skill: 'stealth' | 'arcana') =>
        checkBonus(a, { skill }, [], DEFAULT_RULES).bonus;

    it('manual expertise level doubles proficiency', () => {
        expect(
            bonus(
                withAbilities({ skillLevels: { stealth: 2 } }, ['stealth']),
                'stealth'
            )
        ).toBe(6);
    });

    it('class half proficiency adds floor(prof/2) to unproficient skills only', () => {
        const a = withAbilities({ halfProficiency: true }, ['stealth']);

        expect(bonus(a, 'arcana')).toBe(1);
        expect(bonus(a, 'stealth')).toBe(3);
    });

    it('manual 0.5 gives half without the class flag', () => {
        expect(
            bonus(withAbilities({ skillLevels: { arcana: 0.5 } }), 'arcana')
        ).toBe(1);
    });
});
