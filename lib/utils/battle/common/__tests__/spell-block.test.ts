import { describe, expect, it } from 'vitest';

import { assertMayCast, castBanned } from '../spell-block';

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import type { BattleParticipant } from '@/types/battle';

const raging = (): BattleParticipant => {
    const p = makeParticipant({ id: 'b' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('rage', {
                    abilityEffects: [
                        { kind: 'flag', flag: 'noSpellcasting' },
                    ] as StaticEffect[],
                }),
            ],
        },
    };
};

describe('assertMayCast', () => {
    it('lets a normal caster cast', () => {
        const p = makeParticipant({ id: 'c' });

        expect(() => assertMayCast(p, [p])).not.toThrow();
    });

    it('rejects a caster under the noSpellcasting flag', () => {
        const p = raging();

        expect(() => assertMayCast(p, [p])).toThrow(
            expect.objectContaining({ code: 'action_rejected' })
        );
    });
});

describe('noSpellcasting with allowOwnUpToLevel', () => {
    const limited = (): BattleParticipant => {
        const p = makeParticipant({ id: 'orc' });

        return {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('passive', {
                        abilityEffects: [
                            {
                                kind: 'flag',
                                flag: 'noSpellcasting',
                                allowOwnUpToLevel: 0,
                            },
                        ] as StaticEffect[],
                    }),
                ],
            },
        };
    };

    it('lets an own level-0 spell through', () => {
        const p = limited();

        expect(() =>
            assertMayCast(p, [p], { level: 0, granted: false })
        ).not.toThrow();
    });

    it.each([
        ['an ordinary spell', { level: 1, granted: false }],
        ['a higher spell', { level: 3, granted: false }],
        ['a granted cantrip (artifact, scroll, ability)', { level: 0, granted: true }],
    ])('rejects %s', (_, cast) => {
        const p = limited();

        expect(() => assertMayCast(p, [p], cast)).toThrow(
            expect.objectContaining({ code: 'action_rejected' })
        );
    });

    it('without spell info only a total ban counts', () => {
        const p = limited();

        expect(castBanned(p, [p])).toBe(false);
        expect(castBanned(raging(), [raging()])).toBe(true);
    });

    it('a total ban still wins over the exception', () => {
        const p = limited();

        const both = {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    ...p.battleData.activeEffects,
                    ...raging().battleData.activeEffects,
                ],
            },
        };

        expect(
            castBanned(both, [both], { level: 0, granted: false })
        ).toBe(true);
    });

    it('a caster without the flag is unaffected', () => {
        const p = makeParticipant({ id: 'c' });

        expect(castBanned(p, [p], { level: 5, granted: true })).toBe(false);
    });
});

describe('damageBonus ability filter (Rage is Strength-only)', () => {
    const bonus = (ability?: 'strength' | 'dexterity') => {
        const p = makeParticipant({ id: 'b' });

        const self: BattleParticipant = {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('rage', {
                        abilityEffects: [
                            {
                                kind: 'damageBonus',
                                filter: { kind: 'melee', ability: 'strength' },
                                flat: 2,
                            },
                        ] as StaticEffect[],
                    }),
                ],
            },
        };

        return collectModifiers([self], 'b', {
            damage: { kind: 'melee', ability },
        }).flat;
    };

    it('applies to a Strength attack, not to a Dexterity one', () => {
        expect(bonus('strength')).toBe(2);
        expect(bonus('dexterity')).toBe(0);
    });

    it('applies when the attack ability is unknown', () => {
        expect(bonus()).toBe(2);
    });
});
