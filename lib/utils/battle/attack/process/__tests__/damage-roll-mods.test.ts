import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { resetUsage } from '@/lib/utils/abilities/engine/core/run/usage';
import { processAttack } from '@/lib/utils/battle/attack/process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const gwf = resolved({
    id: 'gwf',
    trigger: { event: 'passive' },
    condition: {
        type: 'all',
        conditions: [
            { type: 'attackKind', kind: 'melee' },
            { type: 'weaponTrait', traits: ['twoHanded'] },
        ],
    },
    effects: [{ kind: 'rollModifier', roll: 'damage', mode: 'floor', min: 3 }],
} as never);

const savage = resolved({
    id: 'savage',
    trigger: { event: 'passive' },
    limits: { perTurn: 1 },
    effects: [{ kind: 'rollModifier', roll: 'damage', mode: 'keepHigher' }],
} as never);

const peerless = resolved({
    id: 'peerless',
    trigger: { event: 'passive' },
    limits: { perTurn: 1 },
    effects: [
        { kind: 'rollModifier', roll: 'attack', mode: 'missToHit', maxMiss: 4 },
    ],
} as never);

const maul: BattleAttack = {
    id: 'm',
    name: 'Maul',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '2d6',
    damageType: 'bludgeoning',
    traits: ['twoHanded'],
};

const bow: BattleAttack = {
    ...maul,
    id: 'b',
    type: AttackType.RANGED,
    traits: ['ammunition'],
};

const ac15 = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    combatStats: { ...p.combatStats, armorClass: 15 },
});

const target = ac15(
    makeParticipant({ id: 't', side: ParticipantSide.ENEMY, hp: 500, maxHp: 500 })
);

const run = (
    attacker: BattleParticipant,
    attack: BattleAttack,
    over: {
        d20?: number;
        rolls?: number[];
        all?: BattleParticipant[];
        rng?: () => number;
        rules?: typeof DEFAULT_RULES;
    } = {}
) =>
    processAttack({
        rules: over.rules ?? DEFAULT_RULES,
        attacker,
        target,
        attack,
        d20Roll: over.d20 ?? 15,
        damageRolls: over.rolls ?? [1, 2],
        allParticipants: over.all ?? [attacker, target],
        currentRound: 1,
        battleId: 'b1',
        rng: over.rng ?? seq(0.5),
    });

const owner = (abilities: ReturnType<typeof resolved>[], id = 'a') =>
    makeParticipant({ id, abilities });

const flat = (r: ReturnType<typeof run>) =>
    (r.battleAction.actionDetails.damageRolls ?? []).flatMap((d) => d.results);

describe('damage roll modifiers in processAttack', () => {
    it('floor applies to a two-handed melee attack', () => {
        const withMod = run(owner([gwf]), maul);

        const without = run(owner([]), maul);

        expect(withMod.damage?.totalDamage).toBe(
            (without.damage?.totalDamage as number) + 3
        );
        expect(flat(withMod)).toEqual([3, 3]);
    });

    it('does not touch a ranged or one-handed attack', () => {
        const a = run(owner([gwf]), bow);

        const b = run(owner([]), bow);

        expect(a.damage?.totalDamage).toBe(b.damage?.totalDamage);
    });

    it('crit doubling still floors the doubled dice', () => {
        const r = run(owner([gwf]), maul, {
            d20: 20,
            rolls: [1, 1],
            rng: seq(0),
            rules: {
                ...DEFAULT_RULES,
                criticals: { ...DEFAULT_RULES.criticals, doubleDice: true },
            },
        });

        expect(flat(r).length).toBeGreaterThan(2);
        expect(Math.min(...flat(r))).toBeGreaterThanOrEqual(3);
    });

    it('Savage Attacker: second attack of the turn has no effect, new turn restores it', () => {
        const a0 = owner([savage]);

        const first = run(a0, maul, { rolls: [1, 1], rng: seq(0.99, 0.99) });

        expect(first.attackerUpdated.battleData.abilityUsage?.[savage.key]?.turn).toBe(1);

        const second = run(first.attackerUpdated, maul, {
            rolls: [1, 1],
            rng: seq(0.99, 0.99),
            all: [first.attackerUpdated, first.targetUpdated],
        });

        expect(second.attackerUpdated.battleData.abilityUsage?.[savage.key]?.turn).toBe(1);
        expect(second.damage?.totalDamage).toBeLessThan(first.damage?.totalDamage as number);

        const reset = resetUsage(first.attackerUpdated, 'turn');

        const third = run(reset, maul, {
            rolls: [1, 1],
            rng: seq(0.99, 0.99),
            all: [reset, first.targetUpdated],
        });

        expect(third.damage?.totalDamage).toBe(first.damage?.totalDamage);
    });
});

describe('Peerless Aim through processAttack', () => {
    it('turns a near miss into a hit and spends the use', () => {
        const r = run(owner([peerless]), maul, { d20: 7 });

        expect(r.success).toBe(true);
        expect(r.attackerUpdated.battleData.abilityUsage?.[peerless.key]?.turn).toBe(1);
    });

    it('a clear miss stays a miss and costs nothing', () => {
        const r = run(owner([peerless]), maul, { d20: 5 });

        expect(r.success).toBe(false);
        expect(r.attackerUpdated.battleData.abilityUsage?.[peerless.key]).toBeUndefined();
    });

    it('a fumble stays a miss and the use is kept', () => {
        const r = run(owner([peerless]), maul, { d20: 1 });

        expect(r.success).toBe(false);
        expect(r.attackerUpdated.battleData.abilityUsage?.[peerless.key]).toBeUndefined();
    });
});

describe('no roll modifiers in data', () => {
    it('same result and rng consumption as an attacker without abilities', () => {
        const calls = { n: 0 };

        const counted = () => {
            calls.n++;

            return 0.5;
        };

        const a = run(owner([]), bow, { rng: counted });

        const first = calls.n;

        calls.n = 0;

        const b = run(owner([gwf]), bow, { rng: counted });

        expect(first).toBe(calls.n);
        expect(a.damage?.totalDamage).toBe(b.damage?.totalDamage);
    });
});
