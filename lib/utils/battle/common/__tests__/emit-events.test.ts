import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Ability } from '@/lib/utils/abilities/schema';
import { processAttack } from '@/lib/utils/battle/attack/process';
import {
    damageTakenEvent,
    emitAtDepth0,
    healedEvent,
} from '@/lib/utils/battle/common/emit-events';
import { processTurnStart as processStartOfTurn } from '@/lib/utils/battle/turn/start/enter-source-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack } from '@/types/battle';

const sword: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const gainTemp = (trigger: Ability['trigger'], amount = 3) =>
    resolved({
        trigger,
        effects: [{ kind: 'tempHp', amount, target: 'self' }],
    });

function strike(
    attackerAbilities = [] as ReturnType<typeof resolved>[],
    targetAbilities = [] as ReturnType<typeof resolved>[]
) {
    const a = makeParticipant({ id: 'a', abilities: attackerAbilities });

    const attacker = {
        ...a,
        battleData: { ...a.battleData, attacks: [sword] },
    };

    const target = makeParticipant({
        id: 't',
        side: ParticipantSide.ENEMY,
        hp: 50,
        maxHp: 50,
        abilities: targetAbilities,
    });

    return processAttack({
        rules: DEFAULT_RULES,
        attacker,
        target,
        attack: sword,
        d20Roll: 15,
        damageRolls: [4],
        allParticipants: [attacker, target],
        currentRound: 1,
        battleId: 'b',
        rng: seq(0.25, 0.5),
    });
}

describe('event builders', () => {
    it('damageTakenEvent is null for amount 0', () => {
        expect(
            damageTakenEvent({ actorId: 'a', targetId: 't', amount: 0 })
        ).toBeNull();
    });

    it('healedEvent is null for amount 0', () => {
        expect(
            healedEvent({ actorId: 'a', targetId: 't', amount: 0 })
        ).toBeNull();
    });

    it('emitAtDepth0 skips nested contexts', () => {
        const ps = [makeParticipant({ id: 'a' })];

        const ev = damageTakenEvent({
            actorId: null,
            targetId: 'a',
            amount: 2,
        });

        const ctx = { round: 1, rng: seq(0), rules: DEFAULT_RULES };

        expect(emitAtDepth0(ps, ev, { ...ctx, depth: 1 })).toBeNull();
        expect(emitAtDepth0(ps, ev, ctx)).not.toBeNull();
    });
});

describe('damageTaken from a weapon attack', () => {
    it('fires the target ability exactly once', () => {
        const r = strike(
            [],
            [gainTemp({ event: 'damageTaken', role: 'target' })]
        );

        expect(r.targetUpdated.combatStats.tempHp).toBe(3);
    });

    it('fires the source ability on the attacker', () => {
        const r = strike([gainTemp({ event: 'damageTaken', role: 'source' })]);

        expect(r.attackerUpdated.combatStats.tempHp).toBe(3);
    });
});

describe('depth guard', () => {
    const thorns = resolved({
        trigger: { event: 'damageTaken', role: 'target' },
        effects: [{ kind: 'dealDamage', amount: 3, target: 'eventActor' }],
    });

    it('thorns-like ability damages the attacker once, without re-triggering', () => {
        const attackerOwn = gainTemp({ event: 'damageTaken', role: 'target' });

        const r = strike([attackerOwn], [thorns]);

        expect(r.attackerUpdated.combatStats.currentHp).toBe(17);
        expect(r.attackerUpdated.combatStats.tempHp).toBe(0);
    });

    it('mutual reflect gives exactly one reply per attack', () => {
        const reflect = resolved({
            trigger: { event: 'damageTaken', role: 'target' },
            effects: [
                {
                    kind: 'dealDamage',
                    amount: { percentOf: 'eventDamage', value: 100 },
                    target: 'eventActor',
                },
            ],
        });

        const r = strike([reflect], [reflect]);

        expect(r.attackerUpdated.combatStats.currentHp).toBe(11);
        expect(r.targetUpdated.combatStats.currentHp).toBe(41);
    });
});

describe('healed', () => {
    const heal = (hp: number, amount: number) => {
        const cast = resolved({
            trigger: { event: 'action' },
            effects: [{ kind: 'heal', amount, target: 'eventTarget' }],
        });

        const ps = [
            makeParticipant({ id: 'o', abilities: [cast] }),
            makeParticipant({
                id: 't',
                hp,
                maxHp: 10,
                abilities: [gainTemp({ event: 'healed', role: 'target' })],
            }),
        ];

        return runAbilities(
            ps,
            {
                type: 'action',
                actorId: 'o',
                abilityKey: cast.key,
                targetIds: ['t'],
            },
            { round: 1, rng: seq(0), rules: DEFAULT_RULES }
        );
    };

    it('does not fire when already at full HP', () => {
        expect(heal(10, 8).participants[1].combatStats.tempHp).toBe(0);
    });

    it('fires when HP actually grows (5/10 healed +8)', () => {
        const r = heal(5, 8);

        expect(r.participants[1].combatStats.currentHp).toBe(10);
        expect(r.participants[1].combatStats.tempHp).toBe(3);
    });
});

describe('healed from a heal over time', () => {
    it('fires at the start of the turn', () => {
        const t = makeParticipant({
            id: 't',
            hp: 5,
            maxHp: 10,
            abilities: [gainTemp({ event: 'healed', role: 'target' }, 2)],
        });

        const withHot = {
            ...t,
            battleData: {
                ...t.battleData,
                activeEffects: [
                    makeEffect('hot', {
                        type: 'buff',
                        hotHeal: { healPerRound: 3 },
                    }),
                ],
            },
        };

        const r = processStartOfTurn(
            withHot,
            2,
            [withHot],
            seq(0.5),
            null,
            DEFAULT_RULES
        );

        expect(r.participant.combatStats.currentHp).toBe(8);
        expect(r.participant.combatStats.tempHp).toBe(2);
    });
});
