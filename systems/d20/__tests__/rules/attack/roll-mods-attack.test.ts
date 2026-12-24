import { describe, expect, it, vi } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { AttackPhaseInput } from '@/lib/utils/battle/attack-phase/phase-types';
import { runAttackPhase } from '@/lib/utils/battle/attack-phase/run-attack-phase';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';
import { resolveD20Attack } from '@/systems/d20/rules/attack/resolve';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const sword: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '1d6',
    damageType: 'slashing',
};

const peerless = resolved({
    id: 'peerless',
    trigger: { event: 'passive' },
    limits: { perTurn: 1 },
    effects: [
        { kind: 'rollModifier', roll: 'attack', mode: 'missToHit', maxMiss: 4 },
    ],
} as never);

const unlimited = resolved({
    id: 'free',
    trigger: { event: 'passive' },
    effects: [
        { kind: 'rollModifier', roll: 'attack', mode: 'missToHit', maxMiss: 4 },
    ],
} as never);

const withBonus = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    abilities: { ...p.abilities, proficiencyBonus: 0 },
});

const foe = () => {
    const p = makeParticipant({ id: 't', side: ParticipantSide.ENEMY, hp: 200, maxHp: 200 });

    return { ...p, combatStats: { ...p.combatStats, armorClass: 15 } };
};

const ctx = (
    abilities: ReturnType<typeof resolved>[],
    manualRoll: number,
    over: Partial<ResolveAttackCtx> = {}
): ResolveAttackCtx => {
    const attacker = withBonus(makeParticipant({ id: 'a', abilities }));

    const target = foe();

    return {
        attacker,
        target,
        attack: sword,
        participants: [attacker, target],
        rules: DEFAULT_RULES,
        rng: seq(0.5),
        manualRoll,
        round: 1,
        ...over,
    };
};

const total = (c: ResolveAttackCtx) =>
    resolveD20Attack(c).attackRoll.totalAttackValue;

describe('resolveD20Attack with rollModifier', () => {
    it('turns a near miss into a hit and reports the use', () => {
        const base = total(ctx([], 1));

        const needed = 15 - base;

        const roll = needed - 3;

        const miss = resolveD20Attack(ctx([], roll));

        expect(miss.isHit).toBe(false);

        const r = resolveD20Attack(ctx([peerless], roll));

        expect(r.isHit).toBe(true);
        expect(r.uses).toEqual([
            { ownerId: 'a', abilityKey: peerless.key },
        ]);
    });

    it('limited modifiers are skipped when the caller passes no round', () => {
        const roll = 15 - total(ctx([], 1)) - 3;

        const r = resolveD20Attack(ctx([peerless], roll, { round: undefined }));

        expect(r.isHit).toBe(false);
        expect(r.uses ?? []).toEqual([]);
    });

    it('an unlimited modifier works without a round and records no use', () => {
        const roll = 15 - total(ctx([], 1)) - 3;

        const r = resolveD20Attack(ctx([unlimited], roll, { round: undefined }));

        expect(r.isHit).toBe(true);
        expect(r.uses ?? []).toEqual([]);
    });

    it('a natural 1 stays a miss', () => {
        const r = resolveD20Attack(ctx([peerless], 1));

        expect(r.isHit).toBe(false);
        expect(r.uses ?? []).toEqual([]);
    });

    it('off-turn strikes honour the modifier too', () => {
        const noun = { message: 'x' };

        const run = (a: ReturnType<typeof resolved>[]) =>
            resolveD20Attack(ctx(a, 0, { offTurn: { noun }, rng: seq(0.5) }));

        expect(run([]).isHit).toBe(false);
    });
});

describe('WFRP', () => {
    it('has no d20 roll hooks', () => {
        const rules = RulesetSchema.parse(WFRP_RULES);

        const hooks = ruleSystemOf(rules).combat.attack;

        expect(hooks?.adjustDamageDice).toBeUndefined();
        expect(hooks?.adjustSpellAttack).toBeUndefined();
    });
});

describe('volley without roll modifiers', () => {
    const bow: BattleAttack = { ...sword, id: 'bow', type: AttackType.RANGED };

    const archer = (abilities: ReturnType<typeof resolved>[]) => {
        const p = makeParticipant({ id: 'a', abilities });

        return {
            ...p,
            combatStats: { ...p.combatStats, maxTargets: 2 },
            battleData: { ...p.battleData, attacks: [bow] },
        };
    };

    const mk = (id: string) =>
        makeParticipant({ id, side: ParticipantSide.ENEMY, hp: 50, maxHp: 50 });

    const volley = (a: BattleParticipant) => {
        const calls = { n: 0 };

        const next = seq(0.31, 0.77, 0.12, 0.9, 0.5, 0.64);

        const rng = () => (calls.n++, next());

        const input: AttackPhaseInput = {
            rules: DEFAULT_RULES,
            battle: {
                initiativeOrder: [a, mk('t1'), mk('t2')],
                currentRound: 1,
                currentTurnIndex: 0,
            },
            data: {
                attackerId: 'a',
                targetIds: ['t1', 't2'],
                damageRolls: [3, 4],
                attackRolls: [12, 9],
            },
            battleId: 'b',
            userId: 'u',
            isDM: true,
            rng,
        };

        return { r: runAttackPhase(input), calls: calls.n };
    };

    const noop = resolved({
        id: 'noop',
        trigger: { event: 'passive' },
        effects: [{ kind: 'rollModifier', roll: 'damage', mode: 'floor', min: 3 }],
        condition: { type: 'attackKind', kind: 'melee' },
    } as never);

    it('an inapplicable modifier changes neither actions nor rng use', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(0));

        const a = volley(archer([]));

        vi.setSystemTime(new Date(0));

        const b = volley(archer([noop]));

        expect(b.calls).toBe(a.calls);
        expect(JSON.stringify(b.r.allBattleActions)).toBe(
            JSON.stringify(a.r.allBattleActions)
        );
    });
});
