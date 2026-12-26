import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { castingAbilityOf, spellSaveDc } from '@/lib/utils/battle/spell/numbers/save-dc';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const wizard = (): BattleParticipant => {
    const base = makeParticipant({ id: 'c' });

    return {
        ...base,
        abilities: {
            ...base.abilities,
            proficiencyBonus: 2,
            modifiers: {
                ...base.abilities.modifiers,
                intelligence: 3,
                wisdom: 1,
            },
        },
        spellcasting: {
            ...base.spellcasting,
            spellcastingAbility: 'intelligence',
            spellSaveDC: 13,
            spellAttackBonus: 5,
            abilityBySpell: { 'sp-bound': 'wisdom' },
        },
    };
};

describe('per-spell casting ability', () => {
    it('castingAbilityOf prefers the bound ability over the grant one', () => {
        expect(castingAbilityOf(wizard(), 'sp-bound', 'charisma')).toBe('wisdom');
        expect(castingAbilityOf(wizard(), 'other', 'charisma')).toBe('charisma');
        expect(castingAbilityOf(wizard(), 'other')).toBeUndefined();
    });

    it('save DC follows the bound ability', () => {
        const c = wizard();

        expect(spellSaveDc(DEFAULT_RULES, c, castingAbilityOf(c, 'sp-bound'))).toBe(
            8 + 2 + 1
        );
        expect(spellSaveDc(DEFAULT_RULES, c, castingAbilityOf(c, 'other'))).toBe(13);
    });

    const attack = (id: string) => {
        const spell: CastableSpell = {
            id,
            name: 'Ray',
            level: 0,
            groupId: 'g',
            definition: {
                dice: 1,
                cost: 'action',
                targeting: { kind: 'enemy', range: 60 },
                resolution: { kind: 'attack' },
                effects: [
                    { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'fire' },
                ],
                raceModifiers: [],
            },
        };

        const caster = wizard();

        const e = makeParticipant({ id: 'e1', side: ParticipantSide.ENEMY, hp: 200, maxHp: 200 });

        const enemy = { ...e, combatStats: { ...e.combatStats, armorClass: 14 } };

        const r = castSpell({
            caster,
            spell,
            targetIds: ['e1'],
            allParticipants: [caster, enemy],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [4],
            dice: { count: 1, sides: 6 },
            attackRolls: [{ participantId: 'e1', roll: 10 }],
            rng: seq(0.5),
            rules: DEFAULT_RULES,
        });

        return r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e1')!
            .combatStats.currentHp;
    };

    it('attack bonus is proficiency plus the bound modifier; other spells use the stored bonus', () => {
        expect(attack('sp-bound')).toBe(200);
        expect(attack('other')).toBeLessThan(200);
    });
});
