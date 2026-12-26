import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { textsOf } from '@/lib/utils/battle/log/__tests__/event-text';
import {
    applyResistance,
    getCombinedResistancePercent,
} from '@/lib/utils/battle/resistance';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

function createParticipant(
    overrides?: Partial<BattleParticipant>
): BattleParticipant {
    return {
        basicInfo: {
            id: 'p1',
            battleId: 'b1',
            sourceId: 'c1',
            sourceType: 'character',
            name: 'Target',
            side: ParticipantSide.ENEMY,
            controlledBy: 'dm',
        },
        abilities: {
            level: 1,
            initiative: 10,
            baseInitiative: 10,
            strength: 10,
            dexterity: 10,
            constitution: 10,
            intelligence: 10,
            wisdom: 10,
            charisma: 10,
            modifiers: {
                strength: 0,
                dexterity: 0,
                constitution: 0,
                intelligence: 0,
                wisdom: 0,
                charisma: 0,
            },
            proficiencyBonus: 2,
            race: 'human',
        },
        combatStats: {
            maxHp: 30,
            currentHp: 30,
            tempHp: 0,
            armorClass: 14,
            speed: 30,
            status: 'active',
            minTargets: 1,
            maxTargets: 1,
        },
        spellcasting: { spellSlots: {}, knownSpells: [] },
        battleData: {
            attacks: [],
            activeEffects: [],
            equippedArtifacts: [],
            resolvedAbilities: [],
        },
        actionFlags: {
            hasUsedAction: false,
            hasUsedBonusAction: false,
            hasUsedReaction: false,
            hasExtraTurn: false,
        },
        ...overrides,
    };
}

describe('battle-resistance', () => {
    describe('getCombinedResistancePercent', () => {
        it('returns 0 when target has no extras or racial resistance', () => {
            const target = createParticipant();

            expect(
                getCombinedResistancePercent(target, 'slashing', {
                    rules: DEFAULT_RULES,
                })
            ).toBe(0);
            expect(
                getCombinedResistancePercent(target, 'spell', {
                    rules: DEFAULT_RULES,
                })
            ).toBe(0);
        });

        it('returns skill physical resistance from extras for physical damage type', () => {
            const target = createParticipant();

            grantPassive(target, [
                {
                    kind: 'flag',
                    flag: 'resistance',
                    damageType: 'physical',
                    percent: 30,
                },
            ]);
            expect(
                getCombinedResistancePercent(target, 'slashing', {
                    rules: DEFAULT_RULES,
                })
            ).toBe(30);
            expect(
                getCombinedResistancePercent(target, 'piercing', {
                    rules: DEFAULT_RULES,
                })
            ).toBe(30);
        });

        it('returns skill spell resistance from extras for spell damage type', () => {
            const target = createParticipant();

            grantPassive(target, [
                {
                    kind: 'flag',
                    flag: 'resistance',
                    damageType: 'spell',
                    percent: 25,
                },
            ]);
            expect(
                getCombinedResistancePercent(target, 'spell', {
                    rules: DEFAULT_RULES,
                })
            ).toBe(25);
        });
    });

    describe('applyResistance', () => {
        it('reduces damage by skill resistance when target has extras.resistances.physical', () => {
            const target = createParticipant();

            grantPassive(target, [
                {
                    kind: 'flag',
                    flag: 'resistance',
                    damageType: 'physical',
                    percent: 50,
                },
            ]);

            const r = applyResistance(target, 100, 'slashing', {
                rules: DEFAULT_RULES,
            });

            expect(r.finalDamage).toBe(50);
            expect(r.resistanceApplied).toBe(true);
        });

        it('when damage is applied to a hero with Захист (Defense) skill, the corresponding % is subtracted before applying', () => {
            const incomingDamage = 100;

            const target = createParticipant();

            grantPassive(target, [
                {
                    kind: 'flag',
                    flag: 'resistance',
                    damageType: 'physical',
                    percent: 30,
                },
            ]);

            expect(
                getCombinedResistancePercent(target, 'physical', {
                    rules: DEFAULT_RULES,
                })
            ).toBe(30);
            expect(
                getCombinedResistancePercent(target, 'piercing', {
                    rules: DEFAULT_RULES,
                })
            ).toBe(30);

            const result = applyResistance(target, incomingDamage, 'physical', {
                rules: DEFAULT_RULES,
            });

            expect(result.resistanceApplied).toBe(true);
            expect(result.finalDamage).toBe(70);
            expect(
                textsOf(result.breakdown).some(
                    (s) => s.includes('30') && s.includes('опір')
                )
            ).toBe(true);
        });
    });

    describe('resistance all', () => {
        it('reduces fire, slashing and spell damage by 20%', () => {
            const target = createParticipant();

            grantPassive(target, [
                {
                    kind: 'flag',
                    flag: 'resistance',
                    damageType: 'all',
                    percent: 20,
                },
            ]);

            for (const type of ['fire', 'slashing', 'spell']) {
                expect(
                    applyResistance(target, 10, type, {
                        rules: DEFAULT_RULES,
                        fromSpell: type === 'spell',
                    }).finalDamage
                ).toBe(8);
            }
        });
    });
});
