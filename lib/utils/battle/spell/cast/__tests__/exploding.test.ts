import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { textsOf } from '@/lib/utils/battle/log/__tests__/event-text';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';

const burst = (exploding?: NonNullable<SpellDefinition['casting']>['exploding']): CastableSpell => ({
    id: 'sb',
    name: 'Sorcerous Burst',
    level: 0,
    groupId: 'evocation',
    definition: {
        dice: 1,
        dieSides: 8,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        effects: [
            { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'force' },
        ],
        raceModifiers: [],
        ...(exploding && { casting: { exploding } }),
    } as CastableSpell['definition'],
});

const cast = (spell: CastableSpell) => {
    const base = makeParticipant({ id: 'c' });

    const caster = {
        ...base,
        abilities: {
            ...base.abilities,
            modifiers: { ...base.abilities.modifiers, charisma: 3 },
        },
    };

    const target = makeParticipant({
        id: 'v',
        side: ParticipantSide.ENEMY,
        hp: 200,
        maxHp: 200,
    });

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell,
        targetIds: ['v'],
        allParticipants: [caster, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [8],
        dice: { count: 1, sides: 8 },
        rng: seq(0.99),
    });

    const hp =
        r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'v')
            ?.combatStats.currentHp ?? -1;

    return { hp, messages: textsOf(r.messages) };
};

describe('exploding spell dice', () => {
    it('adds server-rolled dice per max face, capped by the formula', () => {
        const plain = cast(burst());

        const exploded = cast(burst({ max: { formula: 'cha_mod' } }));

        expect(plain.hp).toBe(192);
        expect(exploded.hp).toBe(200 - 32);
        expect(exploded.messages.join(' ')).toContain('3');
    });

    it('uses the safety cap without max', () => {
        expect(cast(burst({})).hp).toBe(200 - 8 * 11);
    });

    it('does nothing without exploding', () => {
        expect(cast(burst()).messages.join(' ')).not.toMatch(/xplod|Вибух/);
    });
});
