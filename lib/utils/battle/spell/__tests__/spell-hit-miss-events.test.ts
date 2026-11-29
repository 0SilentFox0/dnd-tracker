import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { Effect } from '@/lib/utils/abilities/schema';
import type { Trigger } from '@/lib/utils/abilities/schema';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SpellResolutionSchema } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const damage: Effect = {
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType: 'fire',
};

const spellWith = (
    resolution: CastableSpell['definition']['resolution'],
    effects: Effect[] = [damage]
): CastableSpell => ({
    id: 'sp',
    name: 'Ray',
    level: 0,
    groupId: 'chaos',
    definition: {
        dice: 4,
        cost: 'action',
        targeting: { kind: 'enemy', range: 60 },
        resolution,
        effects,
        raceModifiers: [],
    },
});

const caster = (trigger: Trigger): BattleParticipant => {
    const p = makeParticipant({
        id: 'c',
        abilities: [
            resolved({
                trigger,
                effects: [{ kind: 'tempHp', amount: 7, target: 'self' }],
            }),
        ],
    });

    return {
        ...p,
        spellcasting: { ...p.spellcasting, spellAttackBonus: 5 },
    };
};

const enemy = makeParticipant({
    id: 'e1',
    side: ParticipantSide.ENEMY,
    hp: 200,
    maxHp: 200,
});

function cast(
    c: BattleParticipant,
    roll: number,
    spell: CastableSpell = spellWith({ kind: 'attack' })
) {
    return castSpell({
        caster: c,
        spell,
        targetIds: ['e1'],
        allParticipants: [c, enemy],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [4, 4, 4, 4],
        dice: { count: 4, sides: 4 },
        attackRolls: [{ participantId: 'e1', roll }],
        rng: seq(0.5),
        rules: DEFAULT_RULES,
    });
}

const hpOf = (r: ReturnType<typeof cast>) =>
    r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e1')?.combatStats
        .currentHp as number;

const tempOf = (r: ReturnType<typeof cast>) =>
    r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'c')?.combatStats
        .tempHp as number;

describe('spell attack miss event', () => {
    const miss: Trigger = { event: 'miss', role: 'attacker', source: 'spell' };

    it('fires on a spell miss with source spell', () => {
        expect(tempOf(cast(caster(miss), 2))).toBe(7);
    });

    it('does not fire on a spell hit', () => {
        expect(tempOf(cast(caster(miss), 15))).toBe(0);
    });
});

describe('spell attack hit event', () => {
    it('fires for source spell with the real damage', () => {
        const r = cast(
            caster({ event: 'hit', role: 'attacker', source: 'spell' }),
            15
        );

        expect(tempOf(r)).toBe(7);
        expect(hpOf(r)).toBe(184);
    });

    it('does not fire for a default (weapon) hit trigger', () => {
        const r = cast(caster({ event: 'hit', role: 'attacker' }), 15);

        expect(tempOf(r)).toBe(0);
    });

    it('fires with damage 0 for a spell without dealDamage', () => {
        const r = cast(
            caster({ event: 'hit', role: 'attacker', source: 'spell' }),
            15,
            spellWith({ kind: 'attack' }, [])
        );

        expect(tempOf(r)).toBe(7);
    });

    it('does not fire for a save spell', () => {
        const r = cast(
            caster({ event: 'hit', role: 'attacker', source: 'spell' }),
            15,
            spellWith({ kind: 'auto' })
        );

        expect(tempOf(r)).toBe(0);
    });
});

describe('halfOnMiss', () => {
    const plain = caster({ event: 'passive' });

    it('deals half of the rolled damage on a miss', () => {
        const r = cast(plain, 2, spellWith({ kind: 'attack', halfOnMiss: true }));

        expect(hpOf(r)).toBe(200 - 8);
    });

    it('deals nothing on a miss without the flag', () => {
        expect(hpOf(cast(plain, 2))).toBe(200);
    });

    it('does not apply dot effects on a half-damage miss', () => {
        const dot: Effect = {
            kind: 'dot',
            damagePerRound: 5,
            damageType: 'fire',
            duration: { rounds: 2 },
        };

        const r = cast(
            plain,
            2,
            spellWith({ kind: 'attack', halfOnMiss: true }, [damage, dot])
        );

        const e = r.allParticipantsUpdated.find(
            (p) => p.basicInfo.id === 'e1'
        );

        expect(e?.battleData.activeEffects).toHaveLength(0);
    });

    it('schema accepts an old attack row and the new flag', () => {
        expect(SpellResolutionSchema.safeParse({ kind: 'attack' }).success).toBe(
            true
        );
        expect(
            SpellResolutionSchema.safeParse({
                kind: 'attack',
                halfOnMiss: true,
            }).success
        ).toBe(true);
    });
});
