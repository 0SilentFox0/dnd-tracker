import { describe, expect, it } from 'vitest';

import {
    AttackType,
    CombatStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { processAttack } from '@/lib/utils/battle/attack/process';
import { applyVampirism } from '@/lib/utils/battle/attack/process/hit/effects';
import { castSpell } from '@/lib/utils/battle/spell';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const vamp = (percent: number, hp = 10) =>
    makeParticipant({
        id: 'v',
        hp,
        maxHp: 30,
        abilities: [
            resolved({
                trigger: { event: 'passive' },
                effects: [{ kind: 'flag', flag: 'lifesteal', percent }],
            }),
        ],
    });

describe('lifesteal', () => {
    it('лікує на відсоток завданої шкоди, не вище max HP', () => {
        expect(
            applyVampirism([vamp(50)], 'v', 9, 'melee', DEFAULT_RULES)
        ).toMatchObject({
            vampirismHeal: 4,
            updatedAttacker: { combatStats: { currentHp: 14 } },
        });
        expect(
            applyVampirism([vamp(100, 28)], 'v', 9, 'melee', DEFAULT_RULES)
        ).toMatchObject({ vampirismHeal: 2 });
    });

    it('без прапорця, без шкоди чи від заклинання — нічого', () => {
        expect(
            applyVampirism(
                [makeParticipant({ id: 'v' })],
                'v',
                9,
                'melee',
                DEFAULT_RULES
            ).vampirismHeal
        ).toBe(0);
        expect(
            applyVampirism([vamp(50)], 'v', 0, 'melee', DEFAULT_RULES)
                .vampirismHeal
        ).toBe(0);
        expect(
            applyVampirism([vamp(50)], 'v', 9, 'magic', DEFAULT_RULES)
                .vampirismHeal
        ).toBe(0);
    });

    it('Вампіризм: заклинання вішає тимчасовий прапорець на союзника', () => {
        const caster: BattleParticipant = {
            ...makeParticipant({ id: 'c' }),
            spellcasting: {
                ...makeParticipant({ id: 'c' }).spellcasting,
                spellSlots: { '5': { max: 1, current: 1 } },
            },
        };

        const ally = makeParticipant({ id: 'a', hp: 10, maxHp: 30 });

        const spell = {
            id: 'vamp',
            name: 'Вампіризм',
            level: 5,
            groupId: null,
            definition: {
                dice: 0,
                cost: 'action' as const,
                targeting: { kind: 'ally' as const },
                resolution: { kind: 'auto' as const },
                effects: [
                    {
                        kind: 'flag' as const,
                        flag: 'lifesteal' as const,
                        percent: 50,
                        duration: { rounds: 3 },
                    },
                ],
                raceModifiers: [],
            },
        };

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster,
            spell,
            targetIds: ['a'],
            allParticipants: [
                caster,
                ally,
                makeParticipant({ id: 'e', side: ParticipantSide.ENEMY }),
            ],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: seq(0.5),
        });

        expect(
            applyVampirism(
                r.allParticipantsUpdated,
                'a',
                10,
                'ranged',
                DEFAULT_RULES
            ).vampirismHeal
        ).toBe(5);
    });

    describe('an attacker felled by thorns in the same hit', () => {
        const strike = {
            id: 'sw',
            name: 'Sword',
            type: AttackType.MELEE,
            attackBonus: 5,
            damageDice: '1d6',
            damageType: 'slashing',
        };

        const hit = (attacker: BattleParticipant, rules: Ruleset) => {
            const target = makeParticipant({
                id: 'e',
                side: ParticipantSide.ENEMY,
                hp: 50,
                maxHp: 50,
                abilities: [
                    resolved({
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'flag',
                                flag: 'thorns',
                                damage: 5,
                                damageType: 'cold',
                                attackKinds: ['melee'],
                            },
                        ],
                    }),
                ],
            });

            return processAttack({
                rules,
                attacker,
                target,
                attack: strike,
                d20Roll: 19,
                damageRolls: [4],
                allParticipants: [attacker, target],
                currentRound: 1,
                battleId: 'b',
                rng: seq(0.5),
            }).attackerUpdated;
        };

        const dnd5e = parseRules(initialRules({ key: 'dnd5e' }));

        it('a unit stays down without hit points', () => {
            const wolf = vamp(100, 3);

            const after = hit(
                {
                    ...wolf,
                    basicInfo: {
                        ...wolf.basicInfo,
                        sourceType: ParticipantSourceType.UNIT,
                    },
                },
                dnd5e
            );

            expect(after.combatStats.status).not.toBe(CombatStatus.ACTIVE);
            expect(after.combatStats.currentHp).toBe(0);
        });

        it('a dying hero comes round', () => {
            const after = hit(vamp(100, 3), dnd5e);

            expect(after.combatStats.status).toBe(CombatStatus.ACTIVE);
            expect(after.combatStats.currentHp).toBeGreaterThan(0);
        });
    });
});
