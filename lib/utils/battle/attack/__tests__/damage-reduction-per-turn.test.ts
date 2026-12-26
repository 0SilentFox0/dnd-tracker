import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { processAttack } from '@/lib/utils/battle/attack/process';
import { applyResistanceForAdditional } from '@/lib/utils/battle/attack/process/hit/damage';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const sword: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const withReduction = (
    over: Partial<StaticEffect> & Record<string, unknown> = {}
): BattleParticipant =>
    grantPassive(
        makeParticipant({
            id: 't',
            side: ParticipantSide.ENEMY,
            hp: 100,
            maxHp: 100,
        }),
        [
            {
                kind: 'flag',
                flag: 'damageReduction',
                amount: 3,
                perTurn: 1,
                ...over,
            },
        ] as StaticEffect[]
    );

const attacker = () => {
    const a = makeParticipant({ id: 'a' });

    return { ...a, battleData: { ...a.battleData, attacks: [sword] } };
};

const strike = (target: BattleParticipant, roll: number) => {
    const a = attacker();

    return processAttack({
        rules: DEFAULT_RULES,
        attacker: a,
        target,
        attack: sword,
        d20Roll: 15,
        damageRolls: [roll],
        allParticipants: [a, target],
        currentRound: 1,
        battleId: 'b1',
        rng: seq(0),
    });
};

const lost = (before: BattleParticipant, after: BattleParticipant) =>
    before.combatStats.currentHp - after.combatStats.currentHp;

describe('damageReduction perTurn through the attack flow', () => {
    it('reduces the first hit only and marks the target', () => {
        const t = withReduction();

        const first = strike(t, 6);

        const firstLost = lost(t, first.targetUpdated);

        expect(firstLost).toBeGreaterThan(0);
        expect(first.targetUpdated.battleData.damageReductionUsed).toBe(true);

        const plain = strike(
            makeParticipant({
                id: 't',
                side: ParticipantSide.ENEMY,
                hp: 100,
                maxHp: 100,
            }),
            6
        );

        expect(firstLost).toBe(lost(t, plain.targetUpdated) - 3);

        const second = strike(first.targetUpdated, 6);

        expect(lost(first.targetUpdated, second.targetUpdated)).toBe(
            lost(t, plain.targetUpdated)
        );
    });

    it('spends the reduction on a hit it brought to zero', () => {
        const t = withReduction({ amount: 50 });

        const first = strike(t, 2);

        expect(first.targetUpdated.battleData.damageReductionUsed).toBe(true);
    });

    it('does not spend a fire-only reduction on a slashing hit', () => {
        const t = withReduction({ damageTypes: ['fire'] });

        const r = strike(t, 6);

        expect(r.targetUpdated.battleData.damageReductionUsed).toBeUndefined();
    });

    it('consumes the reduction once across additional damage parts', () => {
        const t = withReduction({ damageTypes: ['fire'] });

        const parts = [
            { type: 'slashing', value: 6 },
            { type: 'fire', value: 6 },
            { type: 'fire', value: 6 },
        ];

        const r = applyResistanceForAdditional(
            t,
            parts,
            1,
            [t],
            undefined,
            DEFAULT_RULES
        );

        expect(r.totalAdditionalDamage).toBe(6 + 3 + 6);
        expect(r.perTurnSpent).toBe(true);

        const carried = applyResistanceForAdditional(
            t,
            parts,
            1,
            [t],
            undefined,
            DEFAULT_RULES,
            {
                perTurnSpent: true,
            }
        );

        expect(carried.totalAdditionalDamage).toBe(18);
    });
});

describe('damageReduction perTurn through the spell flow', () => {
    const spell: CastableSpell = {
        id: 'sp',
        name: 'Blade of Fire',
        level: 1,
        groupId: 'chaos',
        definition: {
            dice: 1,
            dieSides: 4,
            cost: 'action',
            targeting: { kind: 'enemy' },
            resolution: { kind: 'auto' },
            effects: [
                {
                    kind: 'dealDamage',
                    target: 'eventTarget',
                    amount: 10,
                    damageType: 'slashing',
                },
                {
                    kind: 'dealDamage',
                    target: 'eventTarget',
                    amount: 10,
                    damageType: 'fire',
                },
                {
                    kind: 'dealDamage',
                    target: 'eventTarget',
                    amount: 10,
                    damageType: 'fire',
                },
            ],
            raceModifiers: [],
        },
    } as CastableSpell;

    const cast = (target: BattleParticipant) => {
        const c = makeParticipant({ id: 'c' });

        const caster = {
            ...c,
            spellcasting: {
                ...c.spellcasting,
                spellSlots: { '1': { max: 2, current: 2 } },
            },
        };

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster,
            spell,
            targetIds: [target.basicInfo.id],
            allParticipants: [caster, target],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [1],
            rng: seq(0.5),
        });

        return r.allParticipantsUpdated.find(
            (p) => p.basicInfo.id === target.basicInfo.id
        ) as BattleParticipant;
    };

    it('fire-only reduction ignores slashing and is spent once by the fire parts', () => {
        const t = withReduction({ damageTypes: ['fire'] });

        const after = cast(t);

        expect(lost(t, after)).toBe(10 + (10 - 3) + 10);
        expect(after.battleData.damageReductionUsed).toBe(true);
    });

    it('a reduction matching every type reduces only the first part', () => {
        const t = withReduction();

        const after = cast(t);

        expect(lost(t, after)).toBe(7 + 10 + 10);
        expect(after.battleData.damageReductionUsed).toBe(true);
    });

    it('spends the reduction on a part reduced to zero', () => {
        const t = withReduction({ amount: 50 });

        const after = cast(t);

        expect(lost(t, after)).toBe(20);
        expect(after.battleData.damageReductionUsed).toBe(true);
    });
});
